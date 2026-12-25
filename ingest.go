package main

import (
	"context"
	"log"
	"runtime"
	"sync"
	"sync/atomic"
	"time"
)

const (
	batchEvents = 5000
	batchBytes  = 8 << 20
)

// 試験で短くするため変数にしている。
var batchWait = time.Second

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
	kv  *KV
	raw *RawWriter
	idx *Index
	in  chan item
	dir string // 空き容量を見る場所

	// Notesは保存したkind 1、Storedはkind 5を含む保存件数。
	Received, Invalid, Stored, Notes atomic.Int64
}

func NewIngestor(kv *KV, raw *RawWriter, idx *Index) *Ingestor {
	return &Ingestor{kv: kv, raw: raw, idx: idx, in: make(chan item, batchEvents)}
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

	if err := g.raw.Append(evs); err != nil {
		return err
	}
	alive, err := g.withoutDeleted(evs)
	if err != nil {
		return err
	}
	if err := g.idx.Ingest(ctx, alive); err != nil {
		return err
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
