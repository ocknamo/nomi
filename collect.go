package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// 1リレーにつき接続を1本張るため、選べる数を抑える。
const maxRelays = 20

// 1件あたり約0.8KBなので、これで約400GBになる。
const maxTarget = 500_000_000

func settingsFile(data string) string { return filepath.Join(data, "settings.json") }

// settings は画面で変えられる設定。
type settings struct {
	Relays []string `json:"relays"`
	Target int64    `json:"target"` // 索引がこの件数になるまで過去へ遡る。0なら遡らない

	Contact string   `json:"contact"` // 公開するときに見せる連絡先
	Hidden  []string `json:"hidden"`  // 検索結果に出さない投稿と投稿者

	HideBridged bool `json:"hide_bridged"` // ほかのSNSから転送された投稿を、検索結果に出さない
}

// loadSettings は画面で保存した設定を返す。まだ保存していなければfallback(環境変数)を使う。
func loadSettings(data string, fallback settings) (settings, error) {
	initial := func() (settings, error) {
		urls, err := checkRelays(fallback.Relays)
		if err != nil {
			return settings{}, fmt.Errorf("NOMI_RELAYS: %s", inLang(err.Error(), "ja"))
		}
		fallback.Relays = urls
		return fallback, nil
	}
	b, err := os.ReadFile(settingsFile(data))
	if errors.Is(err, fs.ErrNotExist) {
		return initial()
	}
	if err != nil {
		return settings{}, err
	}
	var s settings
	if err := json.Unmarshal(b, &s); err != nil {
		// 起動できないと画面からも直せないため、壊れたものは別名で残して続ける。
		broken := fmt.Sprintf("%s.broken-%d", settingsFile(data), time.Now().Unix())
		log.Printf("settings: 読めないため、最初の設定で起動する(元のファイルは %s): %v", broken, err)
		if err := os.Rename(settingsFile(data), broken); err != nil {
			return settings{}, err
		}
		warn("settings", "[[設定のファイルが壊れていたため、最初の設定で動いています。連絡先と、検索結果に出さない投稿の指定も消えています。設定を確かめて、保存し直してください。||The settings file was damaged, so nomi is running with the original settings. The contact and the list of hidden notes are gone too. Please check the settings and save them again.]]")
		return initial()
	}
	if urls, err := checkRelays(s.Relays); err == nil { // 書き方の揃え方を変えたあとも、同じURLになるようにする
		s.Relays = urls
	}
	return s, nil
}

func (s settings) check() (settings, error) {
	if s.Target < 0 || s.Target > maxTarget {
		return s, fmt.Errorf("[[集める件数は0から%d億件までです||The number of notes must be between 0 and %d million]]", maxTarget/100_000_000, maxTarget/1_000_000)
	}
	urls, err := checkRelays(s.Relays)
	if err != nil {
		return s, err
	}
	contact, err := checkContact(s.Contact)
	if err != nil {
		return s, err
	}
	hidden, err := checkHidden(s.Hidden)
	return settings{urls, s.Target, contact, hidden, s.HideBridged}, err
}

// checkRelays はURLの書き方を揃え、重複を除く。
// 取得済みの期間をURLごとに記録しているため、同じリレーは同じ書き方にする。
func checkRelays(urls []string) ([]string, error) {
	out := []string{}
	for _, s := range urls {
		u, err := url.Parse(strings.TrimSpace(s))
		if err != nil || (u.Scheme != "wss" && u.Scheme != "ws") || u.Hostname() == "" || u.User != nil || u.Fragment != "" || len(s) > 200 {
			return nil, fmt.Errorf("[[リレーのURLとして読めません||Not a relay URL]]: %.200s", s)
		}
		u.Host = strings.ToLower(u.Host)
		if port := u.Port(); (u.Scheme == "wss" && port == "443") || (u.Scheme == "ws" && port == "80") {
			u.Host = strings.TrimSuffix(u.Host, ":"+port) // 画面で足すと、ブラウザが省く
		}
		if u.Path == "/" {
			u.Path = ""
		}
		if s := u.String(); !slices.Contains(out, s) {
			out = append(out, s)
		}
	}
	if len(out) > maxRelays {
		return nil, fmt.Errorf("[[選べるリレーは%[1]d個までです||You can choose up to %[1]d relays]]", maxRelays)
	}
	return out, nil
}

// Collector は選ばれたリレーから集め続ける。設定を変えると、その場で切り替える。
type Collector struct {
	g    *Ingestor
	data string

	mu   sync.Mutex
	set  settings
	ctx  context.Context // Startするまでと、Stopした後はnil
	base int64           // Startしたときの件数
	jobs map[string]*job
	site atomic.Pointer[site]
}

type job struct {
	relay *Relay
	stop  func() // 終わるまで待つ
}

func NewCollector(g *Ingestor, data string, fallback settings) (*Collector, error) {
	set, err := loadSettings(data, fallback)
	c := &Collector{g: g, data: data, set: set, jobs: map[string]*job{}}
	c.site.Store(newSite(set))
	return c, err
}

// Start は集め始める。haveは、いま索引にある件数。
func (c *Collector) Start(ctx context.Context, have int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.ctx, c.base = ctx, have
	log.Printf("collect: %d件あり、%d件になるまで過去へ遡る", have, c.set.Target)
	c.apply()
}

// Stop はすべてのリレーとの処理が終わるまで待つ。
func (c *Collector) Stop() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.ctx = nil
	c.stopExcept(nil)
}

func (c *Collector) Settings() settings {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.set
}

// Save は設定を保存してから切り替える。外したリレーの投稿と取得済みの期間は残す。
func (c *Collector) Save(set settings) error {
	b, err := json.Marshal(set)
	if err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := writeFileAtomic(settingsFile(c.data), b); err != nil {
		return err
	}
	keep := set.Relays
	if set.Target != c.set.Target {
		keep = nil // 件数は接続の途中で変えられないため、つなぎ直す
	}
	unwarn("settings")
	c.set = set
	c.site.Store(newSite(set))
	c.stopExcept(keep)
	c.apply()
	return nil
}

func (c *Collector) stopExcept(keep []string) {
	for url, j := range c.jobs {
		if !slices.Contains(keep, url) {
			j.stop()
			delete(c.jobs, url)
		}
	}
}

func (c *Collector) apply() {
	if c.ctx == nil {
		return
	}
	for _, url := range c.set.Relays {
		if c.jobs[url] != nil {
			continue
		}
		ctx, cancel := context.WithCancel(c.ctx)
		r, done := &Relay{g: c.g, url: url, live: true, target: max(c.set.Target-c.base, 0)}, make(chan struct{})
		go func() {
			defer close(done)
			r.Run(ctx)
		}()
		c.jobs[url] = &job{r, func() { cancel(); <-done }}
	}
}

// relayState は画面に出すリレーごとの状態。
type relayState struct {
	progress
	Enabled bool   `json:"enabled"`
	Error   string `json:"error,omitempty"` // つながらないときの理由
	// 取得済みの期間に抜けがないかを点検中なら、確かめ終えた位置。
	Checking int64 `json:"checking,omitempty"`
}

// States は、選んでいるリレーと、過去に取り込んだことのあるリレーの状態を返す。
func (c *Collector) States() ([]relayState, error) {
	ranges, err := progressOf(c.g.kv)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	out := []relayState{}
	for _, url := range c.set.Relays {
		s := relayState{progress: progress{URL: url}, Enabled: true}
		if j := c.jobs[url]; j != nil {
			s.Error, _ = j.relay.failure.Load().(string)
			s.Checking = j.relay.checking.Load()
		}
		out = append(out, s)
	}
	for _, p := range ranges {
		i := slices.IndexFunc(out, func(s relayState) bool { return s.URL == p.URL })
		if i < 0 {
			out = append(out, relayState{progress: p})
			continue
		}
		out[i].progress = p
	}
	return out, nil
}
