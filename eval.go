package main

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	evalMaxHits = 2000 // 正解と照合する件数の上限(新しい順)
	evalRepeats = 5
)

type evalQuery struct {
	text   string
	terms  []string
	folded []string         // 本文と照合するための、記号を外したterms
	truth  map[uint64]int64 // 正解のIDKey → created_at
}

type evalScore struct {
	hits, good, truth int // 照合した期間での件数
	total             int // 索引が返した全件数
	returned          int // Adapterが返した件数
	first             time.Duration
}

func readQueries(file string) ([]*evalQuery, error) {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil, err
	}
	var qs []*evalQuery
	for _, l := range strings.Split(string(b), "\n") {
		if l = strings.TrimSpace(l); l != "" && !strings.HasPrefix(l, "#") {
			terms := QueryTerms(l)
			qs = append(qs, &evalQuery{l, terms, foldAll(terms), map[uint64]int64{}})
		}
	}
	if len(qs) == 0 {
		return nil, fmt.Errorf("%s: 検索語がない", file)
	}
	return qs, nil
}

// bench はAdapterの検索処理の時間を、1巡目と2巡目以降に分けて測る。
func bench(ctx context.Context, x *Index, queryFile string, repeat int) error {
	qs, err := readQueries(queryFile)
	if err != nil {
		return err
	}
	st, err := x.Stats(ctx)
	if err != nil {
		return err
	}
	fmt.Printf("%s: %d件、%.0f MB(%.0f B/件)\n", x.ID(), st.Docs, float64(st.Bytes)/1e6, ratio(int(st.Bytes), int(st.Docs)))
	adapter := NewAdapter(x, noDeletions{}, nil)
	pass := func(n int, name string) error {
		type timing struct {
			q string
			d time.Duration
		}
		var ts []timing
		for range n {
			for _, q := range qs {
				t := time.Now()
				if _, _, err := adapter.search(ctx, &filter{Query: Query{Terms: q.terms}, limit: defaultLimit}, t); err != nil {
					return fmt.Errorf("%s: %w", q.text, err)
				}
				ts = append(ts, timing{q.text, time.Since(t)})
			}
		}
		if len(ts) == 0 {
			return nil
		}
		sort.Slice(ts, func(i, j int) bool { return ts[i].d < ts[j].d })
		last := ts[len(ts)-1]
		fmt.Printf("%s(%d回): p50 %.0f ms、p95 %.0f ms、最大 %.0f ms(%s)\n", name, len(ts),
			ms(ts[len(ts)/2].d), ms(ts[len(ts)*95/100].d), ms(last.d), last.q)
		return nil
	}
	if err := pass(1, "1巡目"); err != nil {
		return err
	}
	return pass(repeat, "2巡目以降")
}

// eval は元データの全件走査(ContainsAll)を正解として、各方式を評価する。
func eval(ctx context.Context, data string, kv *KV, base, queryFile string, tokenizers []string) error {
	qs, err := readQueries(queryFile)
	if err != nil {
		return err
	}
	docs, err := findTruth(data, kv, qs)
	if err != nil {
		return err
	}
	fmt.Printf("元データのkind 1: %d件、検索語: %d件\n", docs, len(qs))
	fmt.Println("\n| 方式 | ヒットした検索語 | 平均再現率 | 平均適合率(索引のみ) | Adapterの平均件数(最大20) | 索引容量 | 1件あたり | p50 | p95 | 初回の最大 |")
	fmt.Println("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")

	scores := map[string][]evalScore{}
	for _, tok := range tokenizers {
		x, err := NewIndex(base, tok)
		if err != nil {
			return err
		}
		if _, err := x.Locate(ctx); err != nil {
			return err
		}
		st, err := x.Stats(ctx)
		if err != nil {
			return err
		}
		// 入れ替えた索引には、終わりを待つための目印が1件入っている(Index.settle)。
		if extra := st.Docs - int64(docs); extra < 0 || extra > 1 {
			return fmt.Errorf("%sの公開済み件数は%d件で、元データと一致しない(索引の確定を待つか、reindexする)", x.ID(), st.Docs)
		}
		ss, lat, err := evalIndex(ctx, x, qs)
		if err != nil {
			return err
		}
		scores[tok] = ss
		var hitQ, judged, nP, returned int
		var sumR, sumP float64
		var first time.Duration
		for i, s := range ss {
			first = max(first, s.first)
			if s.hits > 0 {
				nP++
				sumP += ratio(s.good, s.hits)
			}
			if len(qs[i].truth) > 0 {
				judged++
				sumR += ratio(s.good, s.truth)
				returned += s.returned
				if s.good > 0 {
					hitQ++
				}
			}
		}
		fmt.Printf("| %s | %d/%d | %.1f%% | %.1f%% | %.1f | %.0f MB | %.0f B | %.0f ms | %.0f ms | %.0f ms |\n", tok, hitQ, judged,
			100*sumR/float64(judged), 100*sumP/float64(nP), float64(returned)/float64(judged),
			float64(st.Bytes)/1e6, ratio(int(st.Bytes), int(st.Docs)), ms(lat[len(lat)/2]), ms(lat[len(lat)*95/100]), ms(first))
	}
	fmt.Print("\n| 検索語 | 正解数 |")
	for _, t := range tokenizers {
		fmt.Printf(" %s: 索引の件数 | 再現率 | 適合率 | Adapter |", t)
	}
	fmt.Println("\n| --- | --- |" + strings.Repeat(" --- | --- | --- | --- |", len(tokenizers)))
	for i, q := range qs {
		fmt.Printf("| %s | %d |", q.text, len(q.truth))
		for _, t := range tokenizers {
			s := scores[t][i]
			fmt.Printf(" %d | %s | %s | %d |", s.total, pct(s.good, s.truth), pct(s.good, s.hits), s.returned)
		}
		fmt.Println()
	}
	return nil
}

func evalIndex(ctx context.Context, x *Index, qs []*evalQuery) ([]evalScore, []time.Duration, error) {
	out := make([]evalScore, len(qs))
	var lat []time.Duration
	adapter := NewAdapter(x, noDeletions{}, nil)
	for i, q := range qs {
		f := &filter{Query: Query{Terms: q.terms}, limit: defaultLimit}
		for r := range evalRepeats {
			t := time.Now()
			evs, _, err := adapter.search(ctx, f, t)
			if err != nil {
				return nil, nil, fmt.Errorf("%s: %w", q.text, err)
			}
			d := time.Since(t)
			lat = append(lat, d)
			if r == 0 {
				out[i].returned, out[i].first = len(evs), d
			}
		}
	}
	sort.Slice(lat, func(i, j int) bool { return lat[i] < lat[j] })

	errs := make([]error, len(qs))
	var wg sync.WaitGroup
	slots := make(chan struct{}, runtime.NumCPU())
	for i, q := range qs {
		wg.Go(func() {
			slots <- struct{}{}
			defer func() { <-slots }()
			s := &out[i]
			hits, total, err := x.Newest(ctx, Query{Terms: q.terms}, evalMaxHits)
			if err != nil {
				errs[i] = err
				return
			}
			s.total = total
			// 上限で切れたときは、全件がそろっている期間だけで照合する。
			var since int64
			if total > len(hits) {
				since = hits[len(hits)-1].CreatedAt + 1
			}
			for _, h := range hits {
				if h.CreatedAt >= since {
					s.hits++
					if _, ok := q.truth[IDKey(h.ID)]; ok {
						s.good++
					}
				}
			}
			for _, at := range q.truth {
				if at >= since {
					s.truth++
				}
			}
		})
	}
	wg.Wait()
	for i, err := range errs {
		if err != nil {
			return nil, nil, fmt.Errorf("%s: %w", qs[i].text, err)
		}
	}
	return out, lat, nil
}

// findTruth は元データを並列に走査して各検索語の正解を集め、kind 1の件数を返す。
func findTruth(data string, kv *KV, qs []*evalQuery) (int, error) {
	var mu sync.Mutex
	var wg sync.WaitGroup
	seen := map[uint64]struct{}{}
	var firstErr error
	chunks := make(chan [][]byte, 8)
	for range runtime.NumCPU() {
		wg.Go(func() {
			for chunk := range chunks {
				for _, line := range chunk {
					e, err := parseStored(line)
					if err != nil || e.Kind != 1 {
						if err != nil {
							mu.Lock()
							firstErr = err
							mu.Unlock()
						}
						continue
					}
					// 削除済みの投稿は、索引に入っていないか、消されるのを待っている。
					if deleted, _ := kv.Deleted(e.ID, e.PubKey); deleted {
						continue
					}
					text := Fold(Normalize(e.Content))
					if text == "" || len(line) > maxEventBytes { // 索引に入れないもの
						continue
					}
					var match []*evalQuery
					for _, q := range qs {
						if ContainsAll(text, q.folded) {
							match = append(match, q)
						}
					}
					mu.Lock()
					seen[IDKey(e.ID)] = struct{}{}
					for _, q := range match {
						q.truth[IDKey(e.ID)] = int64(e.CreatedAt)
					}
					mu.Unlock()
				}
			}
		})
	}
	var chunk [][]byte
	files, err := RawFiles(data)
	if err != nil {
		return 0, err
	}
	err = ReadRaw(files, func(line []byte) error {
		if chunk = append(chunk, line); len(chunk) == 1000 {
			chunks <- chunk
			chunk = nil
		}
		return nil
	})
	chunks <- chunk
	close(chunks)
	wg.Wait()
	if err == nil {
		err = firstErr
	}
	return len(seen), err
}

type noDeletions struct{}

func (noDeletions) Deleted(string, string) (bool, error) { return false, nil }

func ms(d time.Duration) float64 { return float64(d.Microseconds()) / 1000 }

func ratio(a, b int) float64 {
	if b == 0 {
		return 0
	}
	return float64(a) / float64(b)
}

func pct(a, b int) string {
	if b == 0 {
		return "-"
	}
	return fmt.Sprintf("%.0f%%", 100*ratio(a, b))
}
