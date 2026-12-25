package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
)

// 1リレーにつき接続を1本張るため、選べる数を抑える。
const maxRelays = 20

func settingsFile(data string) string { return filepath.Join(data, "settings.json") }

type settings struct {
	Relays []string `json:"relays"`
}

// loadRelays は画面で選んだリレーを返す。まだ選んでいなければfallbackを使う。
func loadRelays(data string, fallback []string) ([]string, error) {
	b, err := os.ReadFile(settingsFile(data))
	if errors.Is(err, fs.ErrNotExist) {
		return fallback, nil
	}
	var s settings
	if err == nil {
		err = json.Unmarshal(b, &s)
	}
	if err != nil {
		return nil, fmt.Errorf("%s: %w", settingsFile(data), err)
	}
	return s.Relays, nil
}

// checkRelays はURLの書き方を揃え、重複を除く。
// 取得済みの期間をURLごとに記録しているため、同じリレーは同じ書き方にする。
func checkRelays(urls []string) ([]string, error) {
	out := []string{}
	for _, s := range urls {
		u, err := url.Parse(strings.TrimSpace(s))
		if err != nil || (u.Scheme != "wss" && u.Scheme != "ws") || u.Hostname() == "" || u.User != nil || u.Fragment != "" || len(s) > 200 {
			return nil, fmt.Errorf("リレーのURLとして読めません: %.200s", s)
		}
		u.Host = strings.ToLower(u.Host)
		if u.Path == "/" {
			u.Path = ""
		}
		if s := u.String(); !slices.Contains(out, s) {
			out = append(out, s)
		}
	}
	if len(out) > maxRelays {
		return nil, fmt.Errorf("選べるリレーは%d個までです", maxRelays)
	}
	return out, nil
}

// Collector は選ばれたリレーから集め続ける。選び直すと、その場でつなぎ替える。
type Collector struct {
	g      *Ingestor
	data   string
	Target int64 // 索引がこの件数になるまで過去へ遡る

	mu   sync.Mutex
	urls []string
	ctx  context.Context // Startするまでと、Stopした後はnil
	left int64
	jobs map[string]*job
}

type job struct {
	relay *Relay
	stop  func() // 終わるまで待つ
}

func NewCollector(g *Ingestor, data string, fallback []string, target int64) (*Collector, error) {
	urls, err := loadRelays(data, fallback)
	return &Collector{g: g, data: data, Target: target, urls: urls, jobs: map[string]*job{}}, err
}

// Start は集め始める。leftは、目標の件数までの残り。
func (c *Collector) Start(ctx context.Context, left int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.ctx, c.left = ctx, left
	c.apply()
}

// Stop はすべてのリレーとの処理が終わるまで待つ。
func (c *Collector) Stop() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.ctx, c.urls = nil, nil
	c.apply()
}

func (c *Collector) Relays() []string {
	c.mu.Lock()
	defer c.mu.Unlock()
	return slices.Clone(c.urls)
}

// SetRelays は選択を保存してから切り替える。外したリレーの投稿と取得済みの期間は残す。
func (c *Collector) SetRelays(urls []string) error {
	b, err := json.Marshal(settings{urls})
	if err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := writeFileAtomic(settingsFile(c.data), b); err != nil {
		return err
	}
	c.urls = urls
	c.apply()
	return nil
}

func (c *Collector) apply() {
	for url, j := range c.jobs {
		if !slices.Contains(c.urls, url) {
			j.stop()
			delete(c.jobs, url)
		}
	}
	if c.ctx == nil {
		return
	}
	for _, url := range c.urls {
		if c.jobs[url] != nil {
			continue
		}
		ctx, cancel := context.WithCancel(c.ctx)
		r, done := &Relay{g: c.g, url: url, live: true, target: c.left}, make(chan struct{})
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
	for _, url := range c.urls {
		s := relayState{progress: progress{URL: url}, Enabled: true}
		if j := c.jobs[url]; j != nil {
			s.Error, _ = j.relay.failure.Load().(string)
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
