package main

import (
	"bytes"
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sync/atomic"
	"time"
)

// Rebuild は索引(と、失っていればKV)を元データから作り直す。
type Rebuild struct {
	data  string
	idx   *Index
	kv    *KV
	files []string
}

// rebuilt は作り直しの進み具合。動いていなければ-1。画面に出すために使う。
var rebuilt atomic.Int64

func init() { rebuilt.Store(-1) }

func NewRebuild(data string, idx *Index, kv *KV) *Rebuild {
	return &Rebuild{data: data, idx: idx, kv: kv}
}

// Check は作り直しが必要かを調べ、必要なら印を付ける。取り込みを始める前に呼ぶ。
// バックアップからの復元では元データだけが戻るため、索引とKVがないことで見分ける。
func (r *Rebuild) Check(indexCreated bool) (err error) {
	// これから書かれるファイルは対象にしない。通常の取り込みで索引に入るため。
	if r.files, err = RawFiles(r.data); err != nil || len(r.files) == 0 {
		return err
	}
	empty, err := r.kv.Empty()
	if err != nil || (!empty && !indexCreated) {
		return err
	}
	// KVの復元中に止まっていたなら、KVは空でなくても足りない。
	unfinished, _, err := r.kv.Checkpoint('r', "")
	if err != nil {
		return err
	}
	return r.kv.SetRebuild(empty || unfinished == 1)
}

// IfNeeded は、印があれば作り直す。
func (r *Rebuild) IfNeeded(ctx context.Context) error {
	restoreKV, needed, err := r.kv.Checkpoint('r', "")
	if err != nil || !needed {
		return err
	}
	log.Printf("rebuild: 索引を元データから作り直す")
	return r.run(ctx, restoreKV == 1)
}

// Run は無条件に作り直す。
func (r *Rebuild) Run(ctx context.Context, restoreKV bool) (err error) {
	if r.files, err = RawFiles(r.data); err != nil {
		return err
	}
	return r.run(ctx, restoreKV)
}

func (r *Rebuild) run(ctx context.Context, restoreKV bool) error {
	start := time.Now()
	rebuilt.Store(0)
	defer rebuilt.Store(-1)
	if err := r.kv.SetRebuild(restoreKV); err != nil {
		return err
	}
	if restoreKV {
		if err := r.restoreDeletions(ctx); err != nil {
			return err
		}
	}
	if err := r.idx.Recreate(ctx); err != nil {
		return err
	}
	twice, err := r.findRepeated(ctx)
	if err != nil {
		return err
	}
	err = r.each(ctx, func(line []byte) (*Event, error) {
		e, err := ParseEvent(line)
		if err != nil || e.Kind != 1 {
			return nil, err
		}
		if done, ok := twice[IDKey(e.ID)]; ok {
			if done {
				return nil, nil
			}
			twice[IDKey(e.ID)] = true
		}
		return e, nil
	}, func(batch []*Event) error {
		var alive []*Event
		for _, e := range batch {
			deleted, err := r.kv.Deleted(e.ID, e.PubKey)
			if err != nil {
				return err
			}
			if !deleted {
				alive = append(alive, e)
			}
		}
		if err := r.idx.Ingest(ctx, alive); err != nil {
			return err
		}
		rebuilt.Add(int64(len(batch)))
		if !restoreKV {
			return nil
		}
		return r.kv.Commit(batch, nil)
	})
	if err != nil {
		return err
	}
	if restoreKV {
		if err := restoreProgress(r.data, r.kv); err != nil {
			return err
		}
	}
	d, n := time.Since(start), rebuilt.Load()
	log.Printf("reindexed %d notes into %s in %v (%.0f/s)", n, r.idx.ID(), d.Round(time.Second), float64(n)/d.Seconds())
	return r.kv.ClearRebuild()
}

// each は元データを順に読み、pickが返したイベントをまとめてflushに渡す。
func (r *Rebuild) each(ctx context.Context, pick func(line []byte) (*Event, error), flush func([]*Event) error) error {
	var batch []*Event
	err := ReadRaw(r.files, func(line []byte) error {
		e, err := pick(line)
		if err != nil || e == nil {
			return err
		}
		if batch = append(batch, e); len(batch) < batchEvents {
			return nil
		}
		err = flush(batch)
		batch = batch[:0]
		return errors.Join(err, ctx.Err())
	})
	if err != nil {
		return err
	}
	return flush(batch)
}

// restoreDeletions は、元データのkind 5から削除の記録(とkind 5自身の既読ID)を復元する。
func (r *Rebuild) restoreDeletions(ctx context.Context) error {
	return r.each(ctx, func(line []byte) (*Event, error) {
		if !bytes.Contains(line, []byte(`"kind":5`)) { // 大半を占めるkind 1の解釈を省く
			return nil, nil
		}
		e, err := ParseEvent(line)
		if err != nil || e.Kind != 5 {
			return nil, err
		}
		return e, nil
	}, func(batch []*Event) error { return r.kv.Commit(batch, nil) })
}

// findRepeated は、元データに2回以上現れるかもしれないIDを返す。
// 停止のタイミングによっては、同じ投稿が元データにも二重に入る。
// 全IDを持つと2億件で5GBを超えるため、ブルームフィルタで候補(約1%以下)まで絞る。
func (r *Rebuild) findRepeated(ctx context.Context) (map[uint64]bool, error) {
	var size int64
	for _, f := range r.files {
		st, err := os.Stat(f)
		if err != nil {
			return nil, err
		}
		size += st.Size()
	}
	filter := newIDFilter(size / 200) // 1件は圧縮後で平均250B前後
	twice := map[uint64]bool{}
	n := 0
	err := ReadRaw(r.files, func(line []byte) error {
		if n++; n%100000 == 0 && ctx.Err() != nil {
			return ctx.Err()
		}
		id, ok := quickID(line)
		if !ok {
			e, err := ParseEvent(line)
			if err != nil {
				return err
			}
			id = e.ID
		}
		if filter.testAndAdd(id) {
			twice[IDKey(id)] = false
		}
		return nil
	})
	return twice, err
}

// quickID はJSON全体を解釈せずにIDを取り出す。本文の中の引用符はエスケープされているため、
// この並びは本文には現れない。
func quickID(line []byte) (string, bool) {
	_, rest, ok := bytes.Cut(line, []byte(`"id":"`))
	if !ok || len(rest) < 65 || rest[64] != '"' {
		return "", false
	}
	if _, err := hex.Decode(make([]byte, 32), rest[:64]); err != nil {
		return "", false
	}
	return string(rest[:64]), true
}

// idFilter は1件あたり10ビットのブルームフィルタ。IDはハッシュ値なので、そのまま位置に使える。
type idFilter struct{ bits []uint64 }

func newIDFilter(keys int64) *idFilter { return &idFilter{make([]uint64, max(keys, 1<<20)*10/64)} }

func (b *idFilter) testAndAdd(id string) bool {
	h1, h2 := IDKey(id), IDKey(id[16:])|1
	all := true
	for range 7 {
		at := h1 % uint64(len(b.bits)*64)
		if b.bits[at/64]&(1<<(at%64)) == 0 {
			all = false
			b.bits[at/64] |= 1 << (at % 64)
		}
		h1 += h2
	}
	return all
}

/* リレーごとの進み具合の控え */

const progressEvery = 10 * time.Minute

type progress struct {
	URL  string `json:"url"`
	From int64  `json:"from"`
	To   int64  `json:"to"`
}

func progressFile(data string) string { return filepath.Join(data, "raw", "progress.json") }

func progressOf(kv *KV) ([]progress, error) {
	ranges, err := kv.Ranges()
	out := []progress{}
	for _, r := range ranges {
		out = append(out, progress{r.relay, r.from, r.to})
	}
	return out, err
}

// keepProgress は進み具合を元データの隣に控え続ける。バックアップから戻したときに、
// どこから取り直せばよいかを知るために使う。
// 元データより先の位置を控えると、戻したときに抜けが残る。そのため1回前の値を書く。
func keepProgress(ctx context.Context, data string, kv *KV, every time.Duration) {
	last, err := progressOf(kv)
	for sleep(ctx, every) == nil {
		if err == nil && len(last) > 0 {
			err = writeProgress(data, last)
		}
		if err != nil {
			log.Printf("progress: %v", err)
		}
		last, err = progressOf(kv)
	}
}

func writeProgress(data string, ps []progress) error {
	b, err := json.Marshal(ps)
	if err != nil {
		return err
	}
	name := progressFile(data)
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(name+".tmp", b, 0o644); err != nil {
		return err
	}
	return os.Rename(name+".tmp", name)
}

func restoreProgress(data string, kv *KV) error {
	b, err := os.ReadFile(progressFile(data))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	var ps []progress
	if err := json.Unmarshal(b, &ps); err != nil {
		log.Printf("progress: 読めないため使わない: %v", err)
		return nil
	}
	var cps []checkpoint
	for _, p := range ps {
		cps = append(cps, checkpoint{'l', p.URL, p.From}, checkpoint{'h', p.URL, p.To})
	}
	return kv.Commit(nil, cps)
}
