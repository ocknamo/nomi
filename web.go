package main

import (
	"context"
	"embed"
	"encoding/json"
	"io/fs"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFiles embed.FS

// webCSP は、画面が自分自身のファイルと検索だけを使うように制限する。
// 投稿の本文に何が書かれていても、外部への読み込みやスクリプトの実行は起きない。
const webCSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

type webStats struct {
	Notes      int64      `json:"notes"`
	Rebuilding int64      `json:"rebuilding"` // 作り直しで済んだ件数。動いていなければ-1
	FreeBytes  uint64     `json:"free_bytes"`
	Now        int64      `json:"now"`
	Relays     []progress `json:"relays"`
}

// NewWeb は検索画面を返す。WebSocketとNIP-11の要求はrelayに渡す。
func NewWeb(relay http.Handler, stats func(context.Context) (webStats, error)) http.Handler {
	files, _ := fs.Sub(webFiles, "web")
	static := http.FileServerFS(files)
	cached := cacheStats(stats, 10*time.Second)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.EqualFold(r.Header.Get("Upgrade"), "websocket") || strings.Contains(r.Header.Get("Accept"), "application/nostr+json") {
			relay.ServeHTTP(w, r)
			return
		}
		h := w.Header()
		h.Set("Content-Security-Policy", webCSP)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-cache")
		if r.URL.Path != "/stats" {
			static.ServeHTTP(w, r)
			return
		}
		st, err := cached(r.Context())
		if err != nil {
			log.Printf("stats: %v", err)
			http.Error(w, "unavailable", http.StatusServiceUnavailable)
			return
		}
		h.Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(st)
	})
}

// cacheStats は、画面が何度開かれてもQuickwitへの問い合わせをttlに1回までにする。
func cacheStats(stats func(context.Context) (webStats, error), ttl time.Duration) func(context.Context) (webStats, error) {
	var mu sync.Mutex
	var last webStats
	var at time.Time
	return func(ctx context.Context) (webStats, error) {
		mu.Lock()
		defer mu.Unlock()
		if time.Since(at) < ttl {
			return last, nil
		}
		ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()
		st, err := stats(ctx)
		if err == nil {
			last, at = st, time.Now()
		}
		return st, err
	}
}

// statsOf は、画面に出す件数、空き容量、リレーごとの取得済みの期間をまとめる。
func statsOf(data string, idx *Index, kv *KV) func(context.Context) (webStats, error) {
	return func(ctx context.Context) (webStats, error) {
		st, err := idx.Stats(ctx)
		if err != nil {
			return webStats{}, err
		}
		relays, err := progressOf(kv)
		if err != nil {
			return webStats{}, err
		}
		free, err := freeBytes(data)
		return webStats{st.Docs, rebuilt.Load(), free, time.Now().Unix(), relays}, err
	}
}
