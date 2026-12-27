package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"path/filepath"
	"sync/atomic"
	"time"
)

/* 索引の項目が変わったときの入れ替え

古い索引で検索を続けながら、元データから新しい索引を作り、できたら入れ替える。

1. 始めるときに元データのファイルを区切る。それまでのファイルは読み直し、
   それより後に届いた投稿は、両方の索引に入れる。
2. 済んだ行数をKVに残し、止まっても続きから行う。
3. 新しい索引がそろったら切り替え、古い索引を消す。
   古い索引が残っていれば、入れ替えは終わっていない(Index.Locate)。
*/

const (
	// 入れ替えの間も残しておくディスクの空き。
	renewFloor = 5 << 30
	// 索引をまとめ直す作業で、一時的に使われる分。1,003万件では、5GBの索引を作るのに13GB減った。
	renewWork = 10 << 30
)

// renewed は入れ替えの進み具合(%)。動いていなければ-1。
var renewed atomic.Int64

func init() { renewed.Store(-1) }

var (
	errNoRoom     = errors.New("ディスクの空きが足りない")
	errIncomplete = errors.New("元データから作った索引の件数が、今の索引より大幅に少ない")
	renewRetry    = 10 * time.Minute
	// 索引に入れた分がすべて検索に出るまでの猶予。commit_timeout_secs(index.yaml)より長くする。
	renewSettle = 90 * time.Second
)

func (g *Ingestor) renewing() bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.next != nil
}

func (g *Ingestor) setNext(x *Index) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.next = x
}

// resumeRenewal は、入れ替えの途中で止まっていたなら、届いた投稿を両方の索引に入れるようにする。
// 新しい投稿を受け取り始める前に呼ぶ。
func (g *Ingestor) resumeRenewal(ctx context.Context) error {
	if !g.idx.outdated() || g.kv.readOnly {
		return nil
	}
	next := g.idx.latest()
	if _, ok, err := g.renewalMark(ctx, next); err != nil || !ok {
		return err
	}
	g.setNext(next)
	return nil
}

// renewalMark は、続きから行えるなら、済んだ行数を返す。
func (g *Ingestor) renewalMark(ctx context.Context, next *Index) (lines int64, ok bool, err error) {
	if _, ok, err = g.kv.Checkpoint('m', next.ID()); err != nil || !ok {
		return 0, false, err
	}
	if lines, _, err = g.kv.Checkpoint('n', next.ID()); err != nil || lines == 0 {
		return 0, false, err
	}
	ok, err = next.exists(ctx, indexVersion)
	return lines, ok, err
}

// keepIndexCurrent は、索引が古ければ新しくする。空きが足りなければ、できるまで待つ。
func (g *Ingestor) keepIndexCurrent(ctx context.Context, data string) {
	for ; g.idx.outdated() && !g.kv.readOnly && ctx.Err() == nil; _ = sleep(ctx, renewRetry) {
		err := g.roomForRenewal(ctx)
		if err == nil {
			err = g.renewIndex(ctx, data)
		}
		renewed.Store(-1)
		switch {
		case err == nil:
			unwarn("renew")
			return
		case ctx.Err() != nil:
			return
		case errors.Is(err, errNoRoom), errors.Is(err, errIncomplete):
			// 作りかけを消して、場所を空ける。
			g.setNext(nil)
			next := g.idx.latest()
			log.Printf("renew: %v", errors.Join(err, next.drop(ctx, indexVersion), g.kv.Forget('m', next.ID()), g.kv.Forget('n', next.ID())))
			if errors.Is(err, errIncomplete) {
				warn("renew", "[[検索の索引を新しくできませんでした。検索は今までどおり使えます。詳しくはログにあります。||The search index could not be renewed. Searching works as before. See the log for details.]]")
				return
			}
		default:
			log.Printf("renew: %v", err)
		}
	}
}

// roomForRenewal は、2つの索引を並べて置ける空きがあるかを確かめる。
func (g *Ingestor) roomForRenewal(ctx context.Context) error {
	old, err := g.idx.Stats(ctx)
	if err != nil {
		return err
	}
	need := old.Bytes * 12 / 10
	if g.renewing() {
		if done, err := g.idx.latest().Stats(ctx); err == nil {
			need = max(need-done.Bytes, 0)
		}
	}
	need += renewWork + renewFloor
	free, err := g.free()
	if err != nil {
		return err
	}
	if short := need - int64(free); short > 0 {
		gb := (short + 1<<30 - 1) >> 30
		warn("renew", fmt.Sprintf("[[検索の索引を新しくするには、ディスクの空きがあと約%[1]dGB必要です。空くと自動で始めます。それまでも、検索は今までどおり使えます。||Renewing the search index needs about %[1]d GB more free disk space. It starts by itself once there is room. Searching works as before until then.]]", gb))
		return fmt.Errorf("%w: あと約%dGB必要", errNoRoom, gb)
	}
	unwarn("renew")
	return nil
}

// renewIndex は新しい索引を作り、入れ替える。
func (g *Ingestor) renewIndex(ctx context.Context, data string) error {
	next := g.idx.latest()
	files, skip, err := g.beginRenewal(ctx, data, next)
	if err != nil {
		return err
	}
	renewed.Store(0)
	began := time.Now()
	log.Printf("renew: %sを元データから作る(%d行まで済み)。その間も%sで検索できる", next.ID(), skip, g.idx.ID())
	r := &Rebuild{data: data, idx: next, kv: g.kv, files: files}
	err = r.fill(ctx, next, skip, func(_ []*Event, lines, total int64) error {
		renewed.Store(lines * 100 / max(total, 1))
		if free, err := g.free(); err == nil && free < renewFloor/2 {
			return errNoRoom
		}
		return g.kv.Commit(nil, []checkpoint{{'n', next.ID(), max(lines, 1)}})
	})
	if err != nil {
		return err
	}
	if err := next.settle(ctx); err != nil {
		return err
	}
	was, now, err := g.compareSizes(ctx, next)
	if err != nil {
		return err
	}
	if now.Docs < was.Docs*9/10 {
		return fmt.Errorf("%w: %d件と%d件", errIncomplete, now.Docs, was.Docs)
	}
	old := g.idx.version.Load()
	g.mu.Lock() // 取り込みの合間に切り替える
	g.idx.version.Store(indexVersion)
	g.next = nil
	g.mu.Unlock()
	log.Printf("renew: %sに入れ替えた(%d件、%v)", next.ID(), now.Docs, time.Since(began).Round(time.Second))
	for g.idx.drop(ctx, old) != nil {
		if err := sleep(ctx, time.Second); err != nil {
			return nil // 古い索引が残っていれば、次の起動で入れ替えの最後だけをやり直す
		}
	}
	return errors.Join(g.kv.Forget('m', next.ID()), g.kv.Forget('n', next.ID()))
}

// compareSizes は、新しい索引の件数が今の索引に追いつくのを待ち、両方の大きさを返す。
// Quickwitは複数の経路で並行して索引に入れることがあり、settleが待つのはそのうち1つだけ。
// 削除済みの投稿などで元から少ないこともあるため、時間が来たら待つのをやめる。
func (g *Ingestor) compareSizes(ctx context.Context, next *Index) (was, now Stats, err error) {
	for end := time.Now().Add(renewSettle); ; {
		if was, err = g.idx.Stats(ctx); err != nil {
			return was, now, err
		}
		if now, err = next.Stats(ctx); err != nil || now.Docs >= was.Docs || time.Now().After(end) {
			return was, now, err
		}
		if err := sleep(ctx, time.Second); err != nil {
			return was, now, err
		}
	}
}

// beginRenewal は元データのファイルを区切り、これから届く投稿が両方の索引に入るようにする。
// 前回の続きがあれば、同じ区切りを使う。
func (g *Ingestor) beginRenewal(ctx context.Context, data string, next *Index) (files []string, skip int64, err error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	skip, ok, err := g.renewalMark(ctx, next)
	if err != nil {
		return nil, 0, err
	}
	if !ok {
		skip, g.next = 0, nil
		// 次の投稿からは新しいファイルに書かれる。
		if err := g.raw.Close(); err != nil {
			return nil, 0, err
		}
		if err := g.kv.Commit(nil, []checkpoint{{'m', next.ID(), time.Now().UnixNano()}, {'n', next.ID(), 0}}); err != nil {
			return nil, 0, err
		}
		if err := next.drop(ctx, indexVersion); err != nil {
			return nil, 0, err
		}
		if err := next.create(ctx); err != nil {
			return nil, 0, err
		}
	}
	cut, _, err := g.kv.Checkpoint('m', next.ID())
	if err != nil {
		return nil, 0, err
	}
	all, err := RawFiles(data)
	if err != nil {
		return nil, 0, err
	}
	for _, f := range all {
		if filepath.Base(f) < rawName(cut) {
			files = append(files, f)
		}
	}
	g.next = next
	return files, skip, nil
}
