package main

import (
	"context"
	"embed"
	"encoding/json"
	"io/fs"
	"log"
	"net/http"
	"path"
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
	Notes      int64        `json:"notes"`
	Rebuilding int64        `json:"rebuilding"` // 作り直しで済んだ件数。動いていなければ-1
	FreeBytes  uint64       `json:"free_bytes"`
	Now        int64        `json:"now"`
	Target     int64        `json:"target"`
	Relays     []relayState `json:"relays"`
	Contact    string       `json:"contact,omitempty"`
	Version    string       `json:"version"`
	Public     bool         `json:"public,omitempty"` // 外から見ている。設定と空き容量は出さない
}

// NewWeb は検索画面と設定画面を返す。WebSocketとNIP-11の要求はrelayに渡す。
// umbrelOSでは、/settingsの下だけログインを求める(ocknamo-nomi/docker-compose.yml)。
func NewWeb(relay http.Handler, stats func(context.Context) (webStats, error), c *Collector) http.Handler {
	files, _ := fs.Sub(webFiles, "web")
	static := http.FileServerFS(files)
	config := http.NewCrossOriginProtection().Handler(configAPI(c))
	cached := cacheStats(stats, 5*time.Second)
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
		public := visitor(r) != ""
		// 転送先を間違えて認証のない経路につないでも、外からは設定に触れないようにする。
		if public && strings.HasPrefix(strings.ToLower(path.Clean("/"+r.URL.Path)), "/settings") {
			http.Error(w, "設定は、公開用のアドレスからは変えられません", http.StatusForbidden)
			return
		}
		switch r.URL.Path {
		case "/stats":
		case "/settings/config":
			config.ServeHTTP(w, r)
			return
		default:
			static.ServeHTTP(w, r)
			return
		}
		st, err := cached(r.Context())
		if err != nil {
			log.Printf("stats: %v", err)
			http.Error(w, "unavailable", http.StatusServiceUnavailable)
			return
		}
		if public {
			st.Public, st.FreeBytes = true, 0
		}
		h.Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(st)
	})
}

// configAPI は設定を返し、書き換える。
func configAPI(c *Collector) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet:
		case http.MethodPut:
			var s settings
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&s); err != nil {
				http.Error(w, "読み取れない内容です", http.StatusBadRequest)
				return
			}
			s, err := s.check()
			if err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			if err := c.Save(s); err != nil {
				log.Printf("settings: %v", err)
				http.Error(w, "保存できませんでした", http.StatusInternalServerError)
				return
			}
			log.Printf("settings: target = %d, relays = %s", s.Target, strings.Join(s.Relays, " "))
		default:
			w.Header().Set("Allow", "GET, PUT")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(c.Settings())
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
func statsOf(data string, idx *Index, c *Collector) func(context.Context) (webStats, error) {
	return func(ctx context.Context) (webStats, error) {
		st, err := idx.Stats(ctx)
		if err != nil {
			return webStats{}, err
		}
		relays, err := c.States()
		if err != nil {
			return webStats{}, err
		}
		free, err := freeBytes(data)
		set := c.Settings()
		return webStats{
			Notes: st.Docs, Rebuilding: rebuilt.Load(), FreeBytes: free, Now: time.Now().Unix(),
			Target: set.Target, Relays: relays, Contact: set.Contact, Version: version,
		}, err
	}
}
