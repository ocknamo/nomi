// nomi はkind 1を対象にした、QuickwitによるNostrの全文検索(NIP-50)。
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

const usage = `usage: nomi <command> [flags]

  serve                    NIP-50リレーと検索画面を起動し、NOMI_RELAYSを購読して取り込み続ける
  backfill [-count N]      NOMI_RELAYSから過去に遡り、kind 1をN件取り込む(中断しても続きから再開)
  import [file.jsonl]      JSONL(nosdumpの出力など)を取り込む。省略時は標準入力
  reindex [-kv]            元データからインデックスを作り直す。-kvで既読IDと削除の記録も復元
  status                   収録範囲(リレーごとの期間)と件数を表示する
  purge                    削除済みの投稿をQuickwitから消す(serve中は1日1回、自動で行う)
  eval [-queries file] [-tokenizers a,b]
                           各方式の検索結果を、元データの全件走査と比べて評価する
  bench [-queries file]    検索の速度だけを測る(serveやbackfillの実行中も使える)

環境変数:
  NOMI_DATA       データの保存先(既定 ./data)
  NOMI_QUICKWIT   QuickwitのURL(既定 http://127.0.0.1:7280)
  NOMI_TOKENIZER  bigram か unicode_segmenter(既定 bigram)
  NOMI_LISTEN     待ち受けアドレス(既定 127.0.0.1:7777)
  NOMI_RELAYS     取得元リレーのURL(カンマ区切り)
  NOMI_BACKFILL   serve中に、索引がこの件数になるまで過去に遡って取り込む(既定 0 = 遡らない)
`

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func relays() []string {
	return strings.FieldsFunc(os.Getenv("NOMI_RELAYS"), func(r rune) bool { return r == ',' || r == ' ' })
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprint(os.Stderr, usage)
		os.Exit(2)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	data := env("NOMI_DATA", "data")
	idx, err := NewIndex(strings.TrimRight(env("NOMI_QUICKWIT", "http://127.0.0.1:7280"), "/"), env("NOMI_TOKENIZER", Bigram))
	if err == nil {
		err = run(ctx, os.Args[1], os.Args[2:], data, idx)
	}
	if err != nil && !errors.Is(err, context.Canceled) {
		log.Fatal(err)
	}
}

func run(ctx context.Context, cmd string, args []string, data string, idx *Index) error {
	fs := flag.NewFlagSet(cmd, flag.ExitOnError)
	switch cmd {
	case "serve":
		_ = fs.Parse(args)
		return serve(ctx, data, idx)
	case "backfill":
		count := fs.Int64("count", 1_000_000, "保存するkind 1の件数")
		_ = fs.Parse(args)
		if len(relays()) == 0 {
			return errors.New("NOMI_RELAYSを設定してください")
		}
		return ingest(ctx, data, idx, func(ctx context.Context, g *Ingestor) error {
			backfillAll(ctx, g, *count)
			return nil
		})
	case "import":
		_ = fs.Parse(args)
		var r io.Reader = os.Stdin
		if fs.NArg() > 0 {
			f, err := os.Open(fs.Arg(0))
			if err != nil {
				return err
			}
			defer f.Close()
			r = f
		}
		return ingest(ctx, data, idx, func(ctx context.Context, g *Ingestor) error {
			return eachLine(r, func(line []byte) error { return push(ctx, g.in, item{raw: line}) })
		})
	case "reindex":
		withKV := fs.Bool("kv", false, "Pebbleを失ったときに、既読IDと削除の記録も復元する")
		_ = fs.Parse(args)
		return reindex(ctx, data, idx, *withKV)
	case "status":
		_ = fs.Parse(args)
		return status(ctx, data, idx)
	case "purge":
		_ = fs.Parse(args)
		kv, err := OpenKV(data)
		if err != nil {
			return err
		}
		defer kv.Close()
		return Purge(ctx, kv, idx, time.Now().Unix()+1)
	case "eval":
		queries := fs.String("queries", "eval/queries.txt", "検索語のファイル(1行1件)")
		toks := fs.String("tokenizers", strings.Join(tokenizers, ","), "評価する方式(カンマ区切り)")
		_ = fs.Parse(args)
		kv, err := OpenKV(data)
		if err != nil {
			return err
		}
		defer kv.Close()
		return eval(ctx, data, kv, idx.base, *queries, strings.Split(*toks, ","))
	case "bench":
		queries := fs.String("queries", "eval/queries.txt", "検索語のファイル(1行1件)")
		repeat := fs.Int("repeat", 5, "2巡目以降に繰り返す回数")
		_ = fs.Parse(args)
		return bench(ctx, idx, *queries, *repeat)
	}
	fmt.Fprint(os.Stderr, usage)
	return fmt.Errorf("unknown command %q", cmd)
}

func backfillAll(ctx context.Context, g *Ingestor, count int64) {
	var wg sync.WaitGroup
	for _, url := range relays() {
		wg.Go(func() {
			if err := Backfill(ctx, g, url, count); err != nil && ctx.Err() == nil {
				log.Print(err)
			}
		})
	}
	wg.Wait()
}

func status(ctx context.Context, data string, idx *Index) error {
	st, err := idx.Stats(ctx)
	if err != nil {
		return err
	}
	fmt.Printf("%s: %d件、%.0f MB\n", idx.ID(), st.Docs, float64(st.Bytes)/1e6)
	kv, err := OpenKV(data)
	if err != nil {
		return err
	}
	defer kv.Close()
	ranges, err := kv.Ranges()
	if err != nil {
		return err
	}
	for _, r := range ranges {
		fmt.Printf("%s: %s 〜 %s\n", r.relay, rfc3339(r.from), rfc3339(r.to))
	}
	return nil
}

// ingest は取り込み用の資源を開き、sourceがg.inへ流したイベントをすべて保存する。
func ingest(ctx context.Context, data string, idx *Index, source func(context.Context, *Ingestor) error) error {
	if err := idx.Ensure(ctx); err != nil {
		return err
	}
	raw, err := NewRawWriter(data)
	if err != nil {
		return err
	}
	defer raw.Close()
	kv, err := OpenKV(data)
	if err != nil {
		return err
	}
	defer kv.Close()

	// 停止の合図ではsourceだけを止め、流し終えた分は最後まで保存する。
	g := NewIngestor(kv, raw, idx)
	srcCtx, cancel := context.WithCancel(ctx)
	defer cancel()
	go g.logProgress(srcCtx, 10*time.Second)
	srcErr := make(chan error, 1)
	go func() {
		srcErr <- source(srcCtx, g)
		close(g.in)
	}()
	runErr := g.Run(context.WithoutCancel(ctx))
	cancel()
	if runErr != nil {
		return runErr
	}
	log.Printf("done: received=%d invalid=%d stored=%d notes=%d", g.Received.Load(), g.Invalid.Load(), g.Stored.Load(), g.Notes.Load())
	return <-srcErr
}

func serve(ctx context.Context, data string, idx *Index) error {
	target, err := strconv.ParseInt(env("NOMI_BACKFILL", "0"), 10, 64)
	if err != nil {
		return fmt.Errorf("NOMI_BACKFILL: %w", err)
	}
	return ingest(ctx, data, idx, func(ctx context.Context, g *Ingestor) error {
		st, err := idx.Stats(ctx)
		if err != nil {
			return err
		}
		srv := &http.Server{
			Addr:              env("NOMI_LISTEN", "127.0.0.1:7777"),
			Handler:           NewWeb(NewAdapter(idx, g.kv), statsOf(idx, g.kv)),
			ReadHeaderTimeout: 10 * time.Second,
		}
		ctx, cancel := context.WithCancel(ctx)
		defer cancel()
		errc := make(chan error, 1)
		go func() {
			log.Printf("NIP-50 relay on ws://%s, search page on http://%s (index %s)", srv.Addr, srv.Addr, idx.ID())
			errc <- srv.ListenAndServe()
			cancel()
		}()
		var wg sync.WaitGroup
		for _, url := range relays() {
			wg.Go(func() { Follow(ctx, g.kv, url, g.in) })
		}
		wg.Go(func() { purgeDaily(ctx, g.kv, idx) })
		// 再起動のたびに遡り続けないよう、索引の件数を目標にする。
		if left := target - st.Docs; left > 0 {
			log.Printf("backfill: %d件まであと%d件", target, left)
			wg.Go(func() { backfillAll(ctx, g, left) })
		}
		<-ctx.Done()
		wg.Wait()
		_ = srv.Close()
		if err := <-errc; !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	})
}

func reindex(ctx context.Context, data string, idx *Index, restoreKV bool) error {
	start := time.Now()
	kv, err := OpenKV(data)
	if err != nil {
		return err
	}
	defer kv.Close()
	if restoreKV {
		if err := restoreDeletions(data, kv); err != nil {
			return err
		}
	}
	if err := idx.Recreate(ctx); err != nil {
		return err
	}
	// 停止のタイミングによっては元データにも重複が入るため、ここで除く。
	seen := map[uint64]struct{}{}
	var batch []*Event
	flush := func() error {
		var alive []*Event
		for _, e := range batch {
			deleted, err := kv.Deleted(e.ID, e.PubKey)
			if err != nil {
				return err
			}
			if !deleted {
				alive = append(alive, e)
			}
		}
		if err := idx.Ingest(ctx, alive); err != nil {
			return err
		}
		if restoreKV {
			if err := kv.Commit(batch, nil); err != nil {
				return err
			}
		}
		batch = batch[:0]
		return nil
	}
	err = ReadRaw(data, func(line []byte) error {
		e, err := ParseEvent(line)
		if err != nil {
			return err
		}
		if _, ok := seen[IDKey(e.ID)]; ok || e.Kind != 1 {
			return nil
		}
		seen[IDKey(e.ID)] = struct{}{}
		if batch = append(batch, e); len(batch) >= batchEvents {
			return flush()
		}
		return nil
	})
	if err == nil {
		err = flush()
	}
	if err != nil {
		return err
	}
	d := time.Since(start)
	log.Printf("reindexed %d notes into %s in %v (%.0f/s)", len(seen), idx.ID(), d.Round(time.Second), float64(len(seen))/d.Seconds())
	return nil
}
