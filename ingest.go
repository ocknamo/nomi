package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"runtime"
	"sync"
	"sync/atomic"
	"time"

	"golang.org/x/sync/semaphore"
)

const (
	batchEvents = 5000
	batchBytes  = 8 << 20
	// 取り込みの順番を待つイベントの合計。Quickwitが止まっている間などに、メモリを使い切らないようにする。
	queueBytes = 32 << 20

	// 空きがpauseBytesを切ったら新着も含めて取り込みを止め、resumeBytesまで戻ったら再開する。
	// 使い切ると、KVが壊れないように止まり、検索まで使えなくなるため。
	pauseBytes  = 2 << 30
	resumeBytes = 3 << 30
)

// 試験で短くするため変数にしている。
var (
	batchWait = time.Second
	spaceWait = 10 * time.Second // 空きが戻ったかを確かめる間隔
)

// checkpoint はリレーごとの取得済み期間の端。edgeは'h'(新しい端)か'l'(古い端)。
type checkpoint struct {
	edge  byte
	relay string
	at    int64
}

// item は取り込み対象の生イベントか、それより前のイベントを記録し終えたときに進めるチェックポイント。
type item struct {
	raw []byte
	cp  *checkpoint
}

type Ingestor struct {
	kv     *KV
	raw    *RawWriter
	idx    *Index
	in     chan item
	queued *semaphore.Weighted // inに入っているイベントの大きさ
	seen   *repeats

	mu   sync.Mutex // 1回分の保存と、索引の入れ替えを重ねない
	next *Index     // 作っている途中の新しい索引。届いた投稿はこちらにも入れる

	free     func() (uint64, error) // ディスクの空き。nilなら調べない
	keep     bool                   // 保存できなくても終わらず、できるようになるまで待つ
	stopping <-chan struct{}        // 閉じられたら、待つのをやめる

	// Notesは保存したkind 1、Storedはkind 5を含む保存件数。
	Received, Invalid, Stored, Notes atomic.Int64
}

func NewIngestor(kv *KV, raw *RawWriter, idx *Index) *Ingestor {
	return &Ingestor{kv: kv, raw: raw, idx: idx, in: make(chan item, batchEvents), queued: semaphore.NewWeighted(queueBytes), seen: newRepeats()}
}

// add は、受け取ったイベントを取り込みの順番待ちに入れる。いっぱいなら空くまで待つ。
// 大きすぎるものはここで捨てる。順番が来てから調べるのでは、それまでメモリを使い続けるため。
func (g *Ingestor) add(ctx context.Context, raw []byte) error {
	if len(raw) > maxEventBytes {
		g.Received.Add(1)
		g.Invalid.Add(1)
		return nil
	}
	if err := g.queued.Acquire(ctx, int64(len(raw))); err != nil {
		return err
	}
	err := push(ctx, g.in, item{raw: raw})
	if err != nil {
		g.queued.Release(int64(len(raw)))
	}
	return err
}

// Run はinが閉じられるかctxが終わるまで、バッチごとに取り込む。
func (g *Ingestor) Run(ctx context.Context) error {
	var batch []item
	size := 0
	tick := time.NewTicker(batchWait)
	defer tick.Stop()
	flush := func() error {
		err := g.flush(ctx, batch)
		batch, size = nil, 0
		return err
	}
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case it, ok := <-g.in:
			if !ok {
				return flush()
			}
			g.queued.Release(int64(len(it.raw)))
			batch = append(batch, it)
			size += len(it.raw)
			if len(batch) < batchEvents && size < batchBytes {
				continue
			}
		case <-tick.C:
		}
		if err := flush(); err != nil {
			return err
		}
	}
}

func (g *Ingestor) flush(ctx context.Context, batch []item) error {
	if len(batch) == 0 {
		return nil
	}
	if err := g.waitForSpace(ctx); err != nil {
		return err
	}
	var cps []checkpoint
	var fresh []*Event
	for _, it := range batch {
		if it.cp != nil {
			cps = append(cps, *it.cp)
			continue
		}
		g.Received.Add(1)
		e, err := ParseEvent(it.raw)
		if err != nil || (e.Kind != 1 && e.Kind != 5) {
			g.Invalid.Add(1)
			continue
		}
		if e.Kind == 5 && !e.MayDeleteNotes() {
			continue
		}
		// 既読IDは検証済みのものしか入らないため、重い署名検証より先に照合してよい。
		seen, err := g.kv.Seen(e.ID)
		if err != nil {
			return err
		}
		if !seen {
			fresh = append(fresh, e)
		}
	}
	// バッチ内の重複は検証後に除く。先に除くと、同じIDを名乗る不正なイベントが本物を隠せてしまう。
	valid := verifyAll(fresh)
	g.Invalid.Add(int64(len(fresh) - len(valid)))
	evs := dedupe(valid)

	g.mu.Lock()
	defer g.mu.Unlock()
	if err := g.persist(ctx, func() error { return g.raw.Append(evs) }); err != nil {
		return err
	}
	alive, err := g.withoutDeleted(evs)
	if err != nil {
		return err
	}
	notes := entries(alive, g.seen)
	for _, x := range []*Index{g.idx, g.next} {
		if x == nil {
			continue
		}
		if err := g.persist(ctx, func() error { return x.Ingest(ctx, notes) }); err != nil {
			return err
		}
	}
	if err := g.kv.Commit(evs, cps); err != nil {
		return err
	}
	g.Stored.Add(int64(len(evs)))
	for _, e := range evs {
		if e.Kind == 1 {
			g.Notes.Add(1)
		}
	}
	return nil
}

// waitForSpace は、ディスクの空きが足りなければ、戻るまで待つ。
// 待つ間はチェックポイントも進まないため、その間の投稿は後で取り直せる。
func (g *Ingestor) waitForSpace(ctx context.Context) error {
	if g.free == nil || !g.keep {
		return nil
	}
	for need, paused := uint64(pauseBytes), false; ; {
		free, err := g.free()
		if err != nil || free >= need {
			if paused {
				log.Printf("ingest: ディスクの空きが戻ったため、取り込みを再開する")
				unwarn("disk")
			}
			if g.kv.readOnly {
				return errors.New("ディスクの空きが戻ったため、書き込めるように起動し直す")
			}
			return nil
		}
		if !paused {
			need, paused = resumeBytes, true
			log.Printf("ingest: ディスクの空きが%dGBを切ったため、取り込みを止める", pauseBytes>>30)
			warn("disk", fmt.Sprintf("[[ディスクの空きが%[1]dGBを切ったため、新着の取り込みを止めています。検索はできます。空きが%[2]dGBまで戻ると、自動で再開します。||Less than %[1]d GB of disk space is free, so nomi has stopped collecting new notes. Searching still works. It resumes by itself once %[2]d GB is free.]]", pauseBytes>>30, resumeBytes>>30))
		}
		if err := g.pause(ctx, spaceWait); err != nil {
			return err
		}
	}
}

// persist は、保存に失敗してもserveを終わらせず、間を空けてやり直す。検索は続けられるため。
func (g *Ingestor) persist(ctx context.Context, save func() error) error {
	retry := backoff{first: time.Second, max: time.Minute}
	for failed := false; ; failed = true {
		err := save()
		if err == nil {
			if failed {
				unwarn("ingest")
			}
			return nil
		}
		if !g.keep || ctx.Err() != nil {
			return err
		}
		wait := retry.next()
		log.Printf("ingest: 保存できないため、%v後にやり直す: %v", wait, err)
		warn("ingest", "[[投稿を保存できないため、取り込みを止めています。検索はできます。詳しくはログにあります。||Notes cannot be saved, so nomi has stopped collecting. Searching still works. See the log for details.]]")
		if err := g.pause(ctx, wait); err != nil {
			return err
		}
	}
}

func (g *Ingestor) pause(ctx context.Context, d time.Duration) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-g.stopping:
		return context.Canceled
	case <-time.After(d):
		return nil
	}
}

// withoutDeleted は、削除が先に(または同じバッチで)届いている投稿を除く。
// 索引に入れなければ、後で消す必要もない。
func (g *Ingestor) withoutDeleted(evs []*Event) ([]*Event, error) {
	inBatch := map[deletion]bool{}
	for _, e := range evs {
		if e.Kind == 5 {
			for _, id := range e.DeletedIDs() {
				inBatch[deletion{id, e.PubKey}] = true
			}
		}
	}
	var out []*Event
	for _, e := range evs {
		deleted, err := g.kv.Deleted(e.ID, e.PubKey)
		if err != nil {
			return nil, err
		}
		if !deleted && !inBatch[deletion{e.ID, e.PubKey}] {
			out = append(out, e)
		}
	}
	return out, nil
}

func verifyAll(evs []*Event) []*Event {
	ok := make([]bool, len(evs))
	var next atomic.Int64
	var wg sync.WaitGroup
	for range runtime.NumCPU() {
		wg.Go(func() {
			for {
				i := int(next.Add(1)) - 1
				if i >= len(evs) {
					return
				}
				ok[i] = evs[i].Valid()
			}
		})
	}
	wg.Wait()
	var out []*Event
	for i, e := range evs {
		if ok[i] {
			out = append(out, e)
		}
	}
	return out
}

func dedupe(evs []*Event) []*Event {
	seen := make(map[string]bool, len(evs))
	var out []*Event
	for _, e := range evs {
		if !seen[e.ID] {
			seen[e.ID] = true
			out = append(out, e)
		}
	}
	return out
}

func (g *Ingestor) logProgress(ctx context.Context, every time.Duration) {
	var last int64
	for sleep(ctx, every) == nil {
		n := g.Notes.Load()
		if n != last {
			log.Printf("received=%d invalid=%d stored=%d notes=%d (%.0f/s)", g.Received.Load(), g.Invalid.Load(), g.Stored.Load(), n, float64(n-last)/every.Seconds())
		}
		last = n
	}
}
