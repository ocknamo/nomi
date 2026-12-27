package main

import (
	"context"
	"log"
	"time"
)

const (
	purgeEvery = 24 * time.Hour
	// 投入から検索できるまでの遅れ(約30秒)を十分に超える時間。これより新しい削除は次回に回す。
	purgeDelay = 10 * time.Minute
	purgeBatch = 1000
	// 1つの削除タスクにまとめる件数。タスクの数だけ索引の走査が走るため、大きくまとめる。
	purgeTaskIDs = 10000
)

// Purge はbeforeより前に受け取った削除を、Quickwitの削除タスクにまとめて流す。
// 結果からの除外はAdapterが済ませているため、急ぐ必要はない。
func Purge(ctx context.Context, kv *KV, idx *Index, before int64) error {
	queued, err := kv.Queued(before, purgeTaskIDs)
	if err != nil || len(queued) == 0 {
		return err
	}
	var ids []string
	for i := 0; i < len(queued); i += purgeBatch {
		found, err := idx.Indexed(ctx, queued[i:min(i+purgeBatch, len(queued))])
		if err != nil {
			return err
		}
		ids = append(ids, found...)
	}
	if len(ids) > 0 {
		if err := idx.Delete(ctx, ids); err != nil {
			return err
		}
	}
	log.Printf("purge: queued=%d deleting=%d", len(queued), len(ids))
	return kv.Unqueue(queued)
}

// purgeDaily は1日1回Purgeを行う。前回の時刻をKVに残し、再起動しても回数を増やさない。
// 消すには索引を書き直す余地が要るため、ディスクの空きが足りない間は見送る。
// 索引を入れ替える間も、新しい索引に消し残しが出ないように、終わるまで待つ。
func purgeDaily(ctx context.Context, g *Ingestor) {
	kv, idx := g.kv, g.idx
	for ; ctx.Err() == nil; _ = sleep(ctx, 10*time.Minute) {
		if free, err := g.free(); kv.readOnly || (err == nil && free < resumeBytes) || g.renewing() {
			continue
		}
		last, _, err := kv.Checkpoint('p', "")
		if now := time.Now(); err == nil && now.Sub(time.Unix(last, 0)) >= purgeEvery {
			if err = Purge(ctx, kv, idx, now.Add(-purgeDelay).Unix()); err == nil {
				err = kv.Commit(nil, []checkpoint{{'p', "", now.Unix()}})
			}
		}
		if err != nil && ctx.Err() == nil {
			log.Printf("purge: %v", err)
		}
	}
}
