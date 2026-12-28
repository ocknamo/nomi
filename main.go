// nomi はkind 1を対象にした、QuickwitによるNostrの全文検索(NIP-50)。
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

// version は、イメージを作るときにタグのバージョンが入る。
var version = "dev"

const usage = `usage: nomi <command> [flags]

  serve                    NIP-50リレーと検索画面を起動し、NOMI_RELAYSを購読して取り込み続ける
  backfill [-count N]      NOMI_RELAYSから過去に遡り、kind 1をN件取り込む(中断しても続きから再開)
  import [file.jsonl]      JSONL(nosdumpの出力など)を取り込む。省略時は標準入力
  reindex [-kv]            元データからインデックスを作り直す。-kvで既読IDと削除の記録も復元
  status                   収録範囲(リレーごとの期間)と件数を表示する
  purge                    削除済みの投稿をQuickwitから消す(serve中は週に1回、自動で行う)
  eval [-queries file] [-tokenizers a,b]
                           各方式の検索結果を、元データの全件走査と比べて評価する
  bench [-queries file]    検索の速度だけを測る(serveやbackfillの実行中も使える)

環境変数:
  NOMI_DATA       データの保存先(既定 ./data)
  NOMI_QUICKWIT   QuickwitのURL(既定 http://127.0.0.1:7280)
  NOMI_TOKENIZER  bigram か unicode_segmenter(既定 bigram)
  NOMI_LISTEN     待ち受けアドレス(既定 127.0.0.1:7777)
  NOMI_ALLOWED_HOSTS 設定を開けるHostの追加(カンマ区切り)。既定は手元から届くHostのみ
  NOMI_RELAYS     取得元リレーのURL(カンマ区切り)。画面で選ぶと、そちらを優先する
  NOMI_IMAGE_OPTIMIZER 投稿の画像を小さくして中継するサーバーのURL(既定は空 = 画像を出さない)
  NOMI_BACKFILL   serve中に、索引がこの件数になるまで過去に遡って取り込む(既定 0 = 遡らない)。画面で選ぶと、そちらを優先する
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
		set, err := loadSettings(data, settings{Relays: relays()})
		if err != nil {
			return err
		}
		if len(set.Relays) == 0 {
			return errors.New("NOMI_RELAYSを設定するか、画面でリレーを選んでください")
		}
		return ingest(ctx, data, idx, false, func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error {
			if _, err := repair(ctx); err != nil {
				return err
			}
			backfillAll(ctx, g, set.Relays, *count)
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
		return ingest(ctx, data, idx, false, func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error {
			if _, err := repair(ctx); err != nil {
				return err
			}
			return eachLine(r, func(line []byte) error { return g.add(ctx, line) })
		})
	case "reindex":
		withKV := fs.Bool("kv", false, "Pebbleを失ったときに、既読IDと削除の記録も復元する")
		_ = fs.Parse(args)
		kv, err := OpenKV(data)
		if err != nil {
			return err
		}
		defer kv.Close()
		return NewRebuild(data, idx, kv).Run(ctx, *withKV)
	case "status":
		_ = fs.Parse(args)
		return status(ctx, data, idx)
	case "purge":
		_ = fs.Parse(args)
		if _, err := idx.Locate(ctx); err != nil {
			return err
		}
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
		if _, err := idx.Locate(ctx); err != nil {
			return err
		}
		return bench(ctx, idx, *queries, *repeat)
	}
	fmt.Fprint(os.Stderr, usage)
	return fmt.Errorf("unknown command %q", cmd)
}

func backfillAll(ctx context.Context, g *Ingestor, urls []string, count int64) {
	var wg sync.WaitGroup
	for _, url := range urls {
		wg.Go(func() {
			(&Relay{g: g, url: url, target: count}).Run(ctx)
		})
	}
	wg.Wait()
}

func status(ctx context.Context, data string, idx *Index) error {
	if _, err := idx.Locate(ctx); err != nil {
		return err
	}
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
// sourceは、新しいイベントを流す前にrepairを呼び、失われた索引やKVを元データから戻す。
// servingなら、ディスクが満杯などで保存できない間も終わらない。検索は続けられるため。
func ingest(ctx context.Context, data string, idx *Index, serving bool, source func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error) error {
	created, err := idx.Ensure(ctx)
	if err != nil {
		return err
	}
	raw, err := NewRawWriter(data)
	if err != nil {
		return err
	}
	defer raw.Close()
	kv, err := OpenKV(data)
	if serving && errors.Is(err, syscall.ENOSPC) {
		log.Printf("%v: 空きが戻るまで、検索だけを行う", err)
		kv, err = OpenKVReadOnly(data)
	}
	if err != nil {
		return err
	}
	defer kv.Close()

	rebuild := NewRebuild(data, idx, kv)
	if err := rebuild.Check(created); err != nil {
		return err
	}
	// 停止の合図ではsourceだけを止め、流し終えた分は最後まで保存する。
	g := NewIngestor(kv, raw, idx)
	g.keep, g.stopping = serving, ctx.Done()
	g.free = func() (uint64, error) { return freeBytes(data) }
	srcCtx, cancel := context.WithCancel(ctx)
	defer cancel()
	go g.logProgress(srcCtx, 10*time.Second)
	srcErr := make(chan error, 1)
	go func() {
		srcErr <- source(srcCtx, g, func(ctx context.Context) (int64, error) {
			n, err := rebuild.IfNeeded(ctx)
			return n, errors.Join(err, g.resumeRenewal(ctx), kv.unifyRelays())
		})
		close(g.in)
	}()
	runErr := g.Run(context.WithoutCancel(ctx))
	cancel()
	if runErr != nil {
		// kvを閉じる前に、使っている側を終わらせる。標準入力を待っていて終わらないこともある。
		select {
		case <-srcErr:
		case <-time.After(10 * time.Second):
		}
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
	return ingest(ctx, data, idx, true, func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error {
		col, err := NewCollector(g, data, settings{Relays: relays(), Target: target})
		if err != nil {
			return err
		}
		srv := &http.Server{
			Addr:              env("NOMI_LISTEN", "127.0.0.1:7777"),
			Handler:           NewWeb(NewAdapter(idx, g.kv, col.site.Load), statsOf(data, idx, col), col),
			ReadHeaderTimeout: 10 * time.Second,
		}
		// ポートがほかで使われていれば、ここで終わる。
		ln, err := net.Listen("tcp", srv.Addr)
		if err != nil {
			return err
		}
		ctx, cancel := context.WithCancel(ctx)
		defer cancel()
		errc := make(chan error, 1)
		go func() {
			log.Printf("NIP-50 relay on ws://%s, search page on http://%s (index %s)", srv.Addr, srv.Addr, idx.ID())
			errc <- srv.Serve(ln)
			cancel()
		}()
		// 先に待ち受けが止まっていたら、その理由を返す。続く処理は、止められたことしか知らせない。
		shut := func(err error) error {
			_ = srv.Close()
			if serr := <-errc; !errors.Is(serr, http.ErrServerClosed) {
				return serr
			}
			return err
		}
		// 作り直しは長くかかるため、その間も画面と検索は使えるようにしておく。
		restored, err := repair(ctx)
		if err != nil {
			return shut(err)
		}
		st, err := idx.Stats(ctx)
		if err != nil {
			return shut(err)
		}
		var wg sync.WaitGroup
		wg.Go(func() { keepProgress(ctx, data, g.kv, progressEvery) })
		wg.Go(func() { purgeWeekly(ctx, g) })
		wg.Go(func() { g.keepIndexCurrent(ctx, data) })
		// 作り直した直後は、索引の件数にまだ表れていない分がある。
		col.Start(ctx, max(st.Docs, restored))
		<-ctx.Done()
		col.Stop()
		wg.Wait()
		return shut(nil)
	})
}
