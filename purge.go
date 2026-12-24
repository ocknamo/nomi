package main

import (
	"bytes"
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
func purgeDaily(ctx context.Context, kv *KV, idx *Index) {
	for ctx.Err() == nil {
		last, _, err := kv.Checkpoint('p', "")
		if now := time.Now(); err == nil && now.Sub(time.Unix(last, 0)) >= purgeEvery {
			if err = Purge(ctx, kv, idx, now.Add(-purgeDelay).Unix()); err == nil {
				err = kv.Commit(nil, []checkpoint{{'p', "", now.Unix()}})
			}
		}
		if err != nil && ctx.Err() == nil {
			log.Printf("purge: %v", err)
		}
		_ = sleep(ctx, 10*time.Minute)
	}
}

// readDeletions は正本のkind 5から、削除の対象と削除者の組をすべて集める。
func readDeletions(data string) (map[deletion]bool, error) {
	out := map[deletion]bool{}
	err := ReadRaw(data, func(line []byte) error {
		if !bytes.Contains(line, []byte(`"kind":5`)) { // 大半を占めるkind 1の解釈を省く
			return nil
		}
		e, err := ParseEvent(line)
		if err != nil || e.Kind != 5 {
			return err
		}
		for _, id := range e.DeletedIDs() {
			out[deletion{id, e.PubKey}] = true
		}
		return nil
	})
	return out, err
}
