package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/nbd-wtf/go-nostr"
	"github.com/nbd-wtf/go-nostr/nip19"
)

//go:embed web
var webFiles embed.FS

// webCSP は、画面が自分自身のファイルと検索だけを使うように制限する。
// 投稿の本文に何が書かれていても、外部への読み込みやスクリプトの実行は起きない。
// 例外は検索画面の画像で、決めた中継サーバーからだけ読み込む(imageServer)。
const webCSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

// zapCSP は、Zapの画面(web/zap、anyzap)が要る分だけwebCSPを広げる。リレーと、送り先のウォレットのサーバーに
// つなぐ。スクリプトと画像は、nomi自身のものだけのまま変えない。相手のアイコンは出ないが、見る人のIPアドレスも渡らない。
var zapCSP = strings.NewReplacer("style-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self'", "img-src 'self' data:",
	"connect-src 'self'", "connect-src 'self' https: wss:").Replace(webCSP) + "; frame-src https://nosskey.app"

type webStats struct {
	Notes      int64        `json:"notes"`
	Rebuilding int64        `json:"rebuilding"` // 作り直しで済んだ件数。動いていなければ-1
	FreeBytes  uint64       `json:"free_bytes"`
	Now        int64        `json:"now"`
	Target     int64        `json:"target"`
	Relays     []relayState `json:"relays"`
	Contact    string       `json:"contact,omitempty"`
	Version    string       `json:"version"`
	Renewing   *int64       `json:"renewing,omitempty"` // 索引を入れ替えている途中なら、進み具合(%)
	Warnings   []string     `json:"warnings,omitempty"`
	// 転送された投稿を運営者が外している。画面では、外すかどうかを選べないようにする。
	HidesBridged bool `json:"hides_bridged,omitempty"`
	Public       bool `json:"public,omitempty"` // 外から見ている。運営に関わる情報は出さない
}

// NewWeb は検索画面と設定画面を返す。WebSocketとNIP-11の要求はrelayに渡す。
// umbrelOSでは、/settingsの下だけログインを求める(ocknamo-nomi/docker-compose.yml)。
func NewWeb(relay http.Handler, stats func(context.Context) (webStats, error), c *Collector) http.Handler {
	files, _ := fs.Sub(webFiles, "web")
	static := http.FileServerFS(files)
	images, err := imageServer(os.Getenv("NOMI_IMAGE_OPTIMIZER"))
	if err != nil {
		log.Printf("NOMI_IMAGE_OPTIMIZER: %v: 画像を出さずに続ける", err)
	}
	pages := map[string]map[string]string{} // 言語とパスごとのHTML
	for _, dir := range []string{"/", "/about/", "/settings/"} {
		page, _ := fs.ReadFile(files, strings.TrimPrefix(dir+"index.html", "/"))
		// Cloudflareはno-cacheを上書きして、スクリプトとCSSをブラウザに数時間覚えさせる。
		// 更新したら別のURLになるようにして、古いものと新しいHTMLが混ざらないようにする。
		html := strings.ReplaceAll(string(page), "{{v}}", url.QueryEscape(version))
		html = strings.ReplaceAll(html, "{{images}}", images)
		for _, lang := range []string{"ja", "en"} {
			if pages[lang] == nil {
				pages[lang] = map[string]string{}
			}
			pages[lang][dir] = inLang(html, lang)
		}
	}
	config := http.NewCrossOriginProtection().Handler(configAPI(c, splitConfigHosts(os.Getenv("NOMI_ALLOWED_HOSTS"))))
	cached := cacheStats(stats, 5*time.Second)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// ほかのサイトのクライアントは、NIP-11の情報を読む前にOPTIONSで許可を確かめることがある。設定のほうには許可しない。
		preflight := r.Method == http.MethodOptions && r.URL.Path == "/"
		if preflight || strings.EqualFold(r.Header.Get("Upgrade"), "websocket") || strings.Contains(r.Header.Get("Accept"), "application/nostr+json") {
			relay.ServeHTTP(w, r)
			return
		}
		h := w.Header()
		h.Set("Content-Security-Policy", webCSP)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-cache")
		public, lang := visitor(r) != "", langOf(r)
		// 転送先を間違えて認証のない経路につないでも、外からは設定に触れないようにする。
		if public && strings.HasPrefix(strings.ToLower(path.Clean("/"+r.URL.Path)), "/settings") {
			http.Error(w, inLang("[[設定は、公開用のアドレスからは変えられません||The settings cannot be changed from the public address]]", lang), http.StatusForbidden)
			return
		}
		switch r.URL.Path {
		case "/stats":
		case "/settings/config":
			config.ServeHTTP(w, r)
			return
		default:
			page, ok := pages[lang][r.URL.Path]
			if !ok {
				if r.URL.Path == "/og.png" && chosenLang(r) == "en" { // 許可するパスを増やさずに済むように、同じパスで出し分ける
					http.ServeFileFS(w, r, files, "og.en.png")
					return
				}
				static.ServeHTTP(w, r)
				return
			}
			csp, zap := webCSP, ""
			if public && r.URL.Path == "/" && c != nil {
				if zap = zapRecipient(c.Settings().Contact); zap != "" {
					csp = zapCSP
				}
			}
			if images != "" && r.URL.Path == "/" {
				csp = strings.Replace(csp, "img-src 'self'", "img-src 'self' "+images, 1)
			}
			h.Set("Content-Security-Policy", csp)
			h.Set("Content-Type", "text/html; charset=utf-8")
			h.Set("Vary", "Accept-Language, Cookie")
			rememberLang(w, r)
			_, _ = io.WriteString(w, strings.NewReplacer("{{ogp}}", ogp(r), "{{zap}}", zap).Replace(page))
			return
		}
		st, err := cached(r.Context())
		if err != nil {
			http.Error(w, "unavailable", http.StatusServiceUnavailable)
			return
		}
		if public {
			st.Public, st.FreeBytes, st.Target, st.Relays = true, 0, 0, []relayState{}
			st.Warnings, st.Renewing = nil, nil
		}
		// 元の値は、ほかの要求と分け合っている。
		st.Warnings, st.Relays = slices.Clone(st.Warnings), slices.Clone(st.Relays)
		for i, text := range st.Warnings {
			st.Warnings[i] = inLang(text, lang)
		}
		for i := range st.Relays {
			st.Relays[i].Error = inLang(st.Relays[i].Error, lang)
		}
		h.Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(st)
	})
}

// zapRecipient は、連絡先がNostrのアカウントなら、Zapの送り先にするnpubを返す。
func zapRecipient(contact string) string {
	prefix, v, err := nip19.Decode(contact)
	switch {
	case err == nil && prefix == "npub":
		return contact
	case err == nil && prefix == "nprofile":
		npub, _ := nip19.EncodePublicKey(v.(nostr.ProfilePointer).PublicKey)
		return npub
	}
	return ""
}

var imageServerRe = regexp.MustCompile(`^https://[a-z0-9.-]+(:[0-9]+)?/([A-Za-z0-9._~-]+/)*$`)

// imageServer は、投稿の画像を小さくして中継するサーバー(nostr-image-optimizer)のURLを確かめる。
// 空なら、画像を出さない。CSPとHTMLにそのまま書くため、使える文字を絞る。
func imageServer(s string) (string, error) {
	if s != "" && !imageServerRe.MatchString(s) {
		return "", fmt.Errorf("https:// で始まり / で終わるURLではありません: %.200q", s)
	}
	return s, nil
}

var hostRe = regexp.MustCompile(`^[a-z0-9.-]+(:[0-9]+)?$`)

// ogp は、リンクを貼られたときに出る見出しと画像を返す。画像は絶対URLで書く必要があり、
// nomiは自分の公開アドレスを知らないため、開かれたアドレスから組み立てる。
// 読みに来るのは人のブラウザではないため、言語はURLで選んだときだけ変える。
func ogp(r *http.Request) string {
	host := strings.ToLower(r.Host)
	if !hostRe.MatchString(host) {
		return ""
	}
	origin := "http://" + host
	if r.TLS != nil || visitor(r) != "" || r.Header.Get("X-Forwarded-Proto") == "https" {
		origin = "https://" + host
	}
	title, description := "[[nomi - Nostrの全文検索||nomi - Full-text search for Nostr]]", "[[Nostrの投稿を全文検索できます。日本語は1文字から探せます。||Search the full text of Nostr notes, with solid support for Japanese.]]"
	if r.URL.Path == "/about/" {
		title, description = "[[nomiのしくみ||How nomi works]]", "[[Nostrの投稿を集めて全文検索できるようにする、nomiの構成と動き。||How nomi collects Nostr notes and makes them searchable.]]"
	}
	return inLang(fmt.Sprintf(`<meta property="og:type" content="website">
<meta property="og:site_name" content="nomi">
<meta property="og:title" content="%s">
<meta property="og:description" content="%s">
<meta property="og:url" content="%s[[||?lang=en]]">
<meta property="og:image" content="%s/og.png[[||?lang=en]]">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
`, title, description, origin+r.URL.Path, origin), chosenLang(r))
}

// 検索結果に出さないもの(maxHidden件)が、すべてneventのリンクでも収まる大きさ。
const maxConfigBytes = 1 << 20

// configAPI は設定を返し、書き換える。allowHosts は、手元から届くHostのほかに許すもの。
func configAPI(c *Collector, allowHosts []string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// umbrelOSは /settings/* の変更にログインを課すが、2.1.0未満のapp-proxyは
		// 復号前の生パスでブラックリストを照合するため、/%73ettings/config のような
		// 別表記はログインを素通りしてここへ届く。r.URL.Pathは復号済みなので、
		// 正規表記以外は提供しない。どのバージョンでもプロキシがブラックリストに載せる
		// /settings/config だけに応じることで、別表記による認証回避を防ぐ。
		fail := func(text string, status int) { http.Error(w, inLang(text, langOf(r)), status) }
		if r.URL.EscapedPath() != "/settings/config" {
			http.NotFound(w, r)
			return
		}
		// CrossOriginProtectionは通常のクロスオリジン書き込みを防ぐが、
		// DNSリバインディング(攻撃者が持つ公開ホスト名を手元のIPへ向け、
		// Origin==Hostを成立させる)はすり抜ける。手元から届くHostに限ることで塞ぐ。
		// 検索結果から外したものの一覧も含むため、読み取りも同じく制限する。
		if !configAllowsHost(r.Host, allowHosts) {
			fail("[[このアドレスからは設定を開けません||The settings cannot be opened from this address]]", http.StatusForbidden)
			return
		}
		switch r.Method {
		case http.MethodGet:
		case http.MethodPut:
			var s settings
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxConfigBytes)).Decode(&s); err != nil {
				if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
					fail("[[内容が大きすぎます。検索結果に出さないものを減らしてください||The request is too large. Please hide fewer notes and authors]]", http.StatusRequestEntityTooLarge)
					return
				}
				fail("[[読み取れない内容です||Could not read the request]]", http.StatusBadRequest)
				return
			}
			s, err := s.check()
			if err != nil {
				fail(err.Error(), http.StatusBadRequest)
				return
			}
			if err := c.Save(s); err != nil {
				log.Printf("settings: %v", err)
				fail("[[保存できませんでした||Could not save]]", http.StatusInternalServerError)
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

// splitConfigHosts はNOMI_ALLOWED_HOSTSを、設定変更を許すHostの一覧に分ける。
func splitConfigHosts(s string) []string {
	var out []string
	for _, f := range strings.FieldsFunc(s, func(r rune) bool { return r == ',' || r == ' ' }) {
		out = append(out, strings.ToLower(f))
	}
	return out
}

// configAllowsHost は、このHostからの設定変更を許すかを返す。公開FQDNを使う
// DNSリバインディングを防ぐため、手元から届くHost(IPアドレス、localhost、ドットを
// 含まない単一ラベル名、LANやTailscaleで使う名前)と、extraに挙げたHostだけを許す。
func configAllowsHost(host string, extra []string) bool {
	h := host
	if name, _, err := net.SplitHostPort(host); err == nil {
		h = name
	}
	h = strings.ToLower(strings.TrimSuffix(strings.Trim(h, "[]"), "."))
	if h == "" {
		return false
	}
	if slices.Contains(extra, h) {
		return true
	}
	if net.ParseIP(h) != nil || h == "localhost" || !strings.Contains(h, ".") {
		return true
	}
	for _, suffix := range []string{".local", ".lan", ".home", ".home.arpa", ".internal", ".ts.net", ".onion"} {
		if strings.HasSuffix(h, suffix) {
			return true
		}
	}
	return false
}

// 状態を取れなくなっても、この間は前の値を返す。
const statsKept = time.Minute

// cacheStats は、画面が何度開かれてもQuickwitへの問い合わせをttlに1回までにする。
// 同時に来た要求は1回の問い合わせの結果を分け合い、失敗もttlの間は覚えておく。
func cacheStats(stats func(context.Context) (webStats, error), ttl time.Duration) func(context.Context) (webStats, error) {
	var (
		mu      sync.Mutex
		last    webStats
		err     error
		good    time.Time     // lastを取れた時刻
		tried   time.Time     // 最後に問い合わせ終えた時刻
		running chan struct{} // 問い合わせが終わると閉じる
	)
	ask := func(done chan struct{}) {
		// 待っている人がいなくなっても、次の人のために最後まで行う。
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		st, serr := stats(ctx)
		if serr != nil {
			log.Printf("stats: %v", serr)
		}
		mu.Lock()
		defer mu.Unlock()
		if err, tried = serr, time.Now(); err == nil {
			last, good = st, tried
		}
		running = nil
		close(done)
	}
	return func(ctx context.Context) (webStats, error) {
		mu.Lock()
		defer mu.Unlock()
		if running == nil && time.Since(tried) >= ttl {
			running = make(chan struct{})
			go ask(running)
		}
		if done := running; done != nil {
			mu.Unlock()
			select {
			case <-done:
			case <-ctx.Done():
			}
			mu.Lock()
			if ctx.Err() != nil {
				return webStats{}, ctx.Err()
			}
		}
		if err != nil && time.Since(good) >= statsKept {
			return webStats{}, err
		}
		return last, nil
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
		var renewing *int64
		if n := renewed.Load(); n >= 0 {
			renewing = &n
		}
		return webStats{
			Renewing: renewing,
			Notes:    st.Docs, Rebuilding: rebuilt.Load(), FreeBytes: free, Now: time.Now().Unix(),
			Target: set.Target, Relays: relays, Contact: set.Contact, Version: version,
			Warnings: currentWarnings(), HidesBridged: set.HideBridged,
		}, err
	}
}
