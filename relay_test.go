package main

import (
	"cmp"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/nbd-wtf/go-nostr"
	"github.com/nbd-wtf/go-nostr/nip19"
)

// fakeRelay は1回にcap件までしか返さないリレー。REQには1から番号を振り、
// dropAtに当たれば接続を切り、rejectAtに当たればCLOSEDで断る。
type fakeRelay struct {
	mu               sync.Mutex
	events           []*Event // 新しい順
	cap              int
	dropAt, rejectAt map[int]bool
	odd              map[int]string // 番号のREQに、まれに起きるおかしな応答を返す

	reqs, conns, open, maxOpen int
	untils                     []int64 // kind 1だけを遡るREQのuntil
	late                       chan *Event

	url    string
	before func(url string)
}

func (r *fakeRelay) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	ws, err := websocket.Accept(w, req, nil)
	if err != nil {
		return
	}
	r.mu.Lock()
	r.conns++
	r.open++
	r.maxOpen = max(r.maxOpen, r.open)
	r.mu.Unlock()
	done := make(chan struct{})
	defer func() {
		close(done)
		r.mu.Lock()
		r.open--
		r.mu.Unlock()
		ws.CloseNow()
	}()
	send := func(s string) { _ = ws.Write(req.Context(), websocket.MessageText, []byte(s)) }
	for {
		_, b, err := ws.Read(req.Context())
		if err != nil {
			return
		}
		var m []json.RawMessage
		_ = json.Unmarshal(b, &m)
		if string(m[0]) != `"REQ"` {
			continue
		}
		r.mu.Lock()
		r.reqs++
		n := r.reqs
		drop, reject, odd := r.dropAt[n], r.rejectAt[n], r.odd[n]
		r.mu.Unlock()
		if drop {
			return
		}
		if reject {
			send(fmt.Sprintf(`["CLOSED",%s,"rate-limited: slow down"]`, m[1]))
			continue
		}
		sent := map[string]bool{}
		for _, raw := range m[2:] {
			var f nostr.Filter
			if err := json.Unmarshal(raw, &f); err != nil {
				panic(err)
			}
			if len(f.Kinds) == 1 && f.Kinds[0] == 1 {
				r.mu.Lock()
				r.untils = append(r.untils, int64(*f.Until))
				r.mu.Unlock()
			}
			events := r.events
			switch odd {
			case "outlier": // 離れた時期の1件が混ざる
				old := events[len(events)-20]
				sent[old.ID] = true
				send(fmt.Sprintf(`["EVENT",%s,%s]`, m[1], old.Raw))
			case "older": // 丸ごと古いページになる
				events = events[len(events)-60:]
			case "empty":
				events = nil
			}
			n := 0
			for _, e := range events {
				if n < min(r.cap, f.Limit) && f.Matches(&e.Event) {
					n++
					if !sent[e.ID] {
						sent[e.ID] = true
						send(fmt.Sprintf(`["EVENT",%s,%s]`, m[1], e.Raw))
					}
				}
			}
		}
		send(fmt.Sprintf(`["EOSE",%s]`, m[1]))
		if string(m[1]) == `"live"` && r.late != nil {
			send(`["EOSE","live"]`) // 2回送るリレーがあっても切らない
			go func() {
				select {
				case e := <-r.late:
					send(fmt.Sprintf(`["EVENT","live",%s]`, e.Raw))
				case <-done:
				}
			}()
		}
	}
}

// fastRetry は、待ち時間を試験用に短くする。
func fastRetry(t *testing.T) {
	pause, reconnect, rejected := pagePause, reconnectWait, rejectedWait
	t.Cleanup(func() { pagePause, reconnectWait, rejectedWait = pause, reconnect, rejected })
	pagePause = time.Millisecond
	reconnectWait = backoff{first: time.Millisecond, max: 10 * time.Millisecond}
	rejectedWait = reconnectWait
}

func TestBackoff(t *testing.T) {
	b := backoff{first: 5 * time.Second, max: 30 * time.Second}
	var got []time.Duration
	for range 5 {
		got = append(got, b.next()/time.Second)
	}
	b.reset()
	got = append(got, b.next()/time.Second)
	if want := []time.Duration{5, 10, 20, 30, 30, 5}; !slices.Equal(got, want) {
		t.Errorf("waits = %v, want %v", got, want)
	}
}

func signedAt(t *testing.T, at int64, kind int, content string, tags ...nostr.Tag) *Event {
	t.Helper()
	e := nostr.Event{Kind: kind, Content: content, CreatedAt: nostr.Timestamp(at), Tags: append(nostr.Tags{}, tags...)}
	if err := e.Sign(keyA); err != nil {
		t.Fatal(err)
	}
	b, _ := encode(e)
	out, err := ParseEvent(b)
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func TestBackfill(t *testing.T) {
	fastRetry(t)
	now := time.Now().Unix()
	relay := &fakeRelay{cap: 4, dropAt: map[int]bool{4: true}, rejectAt: map[int]bool{2: true, 6: true, 7: true}}
	target := strings.Repeat("a", 64)
	wantNotes := 0
	for i := range 20 {
		at := now - 100 - int64(i/3)*10 // 3件ずつ同じ秒
		relay.events = append(relay.events, signedAt(t, at, 1, fmt.Sprint("投稿", i)))
		wantNotes++
		relay.events = append(relay.events, signedAt(t, at, 5, fmt.Sprint(i), nostr.Tag{"e", target}, nostr.Tag{"k", "1"})) // 過去の分は取得しない
	}
	sort.SliceStable(relay.events, func(i, j int) bool { return relay.events[i].CreatedAt > relay.events[j].CreatedAt })
	rs := httptest.NewServer(relay)
	defer rs.Close()
	url := "ws" + strings.TrimPrefix(rs.URL, "http")

	qw := &fakeQuickwit{}
	qs := httptest.NewServer(qw)
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	raw, _ := NewRawWriter(dir)
	defer raw.Close()

	run := func(count int64) (notes, stored int64) {
		g := NewIngestor(kv, raw, idx)
		done := make(chan error, 1)
		go func() { done <- g.Run(context.Background()) }()
		(&Relay{g: g, url: url, target: count}).Run(context.Background())
		close(g.in)
		if err := <-done; err != nil {
			t.Fatal(err)
		}
		return g.Notes.Load(), g.Stored.Load()
	}
	// 途中で接続が切れても、再接続して最後まで取得する。
	notes, stored := run(1000)
	if notes != int64(wantNotes) || stored != notes {
		t.Errorf("notes = %d, stored = %d, want %d", notes, stored, wantNotes)
	}
	// 張り直すのは切られたときだけで、断られたときはつないだまま待つ。
	if relay.conns != 2 {
		t.Errorf("relay got %d connections, want 2", relay.conns)
	}
	// 再開しても、取得済みの分は増えない。
	if notes, stored = run(1000); notes != 0 || stored != 0 {
		t.Errorf("second run stored %d notes, %d events", notes, stored)
	}
	r, _ := kv.Ranges()
	oldest := int64(relay.events[len(relay.events)-1].CreatedAt)
	if len(r) != 1 || r[0].from > oldest || r[0].to < now {
		t.Errorf("ranges = %+v, oldest %d", r, oldest)
	}
}

// serve中は、新着の購読、止まっていた間の穴埋め、過去への遡りを1本の接続で行う。
func TestRelayUsesOneConnection(t *testing.T) {
	fastRetry(t)
	now := time.Now().Unix()
	relay := &fakeRelay{cap: 5, dropAt: map[int]bool{4: true, 12: true}, late: make(chan *Event)}
	const each = 30
	for i := range each { // 止まっていた1時間の分
		relay.events = append(relay.events, signedAt(t, now-60-int64(i)*100, 1, fmt.Sprint("停止中", i)))
	}
	for i := range each { // まだ遡っていない分
		relay.events = append(relay.events, signedAt(t, now-20000-int64(i)*100, 1, fmt.Sprint("過去", i)))
	}
	rs := httptest.NewServer(relay)
	defer rs.Close()
	url := "ws" + strings.TrimPrefix(rs.URL, "http")
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	if err := kv.Commit(nil, []checkpoint{{'h', url, now - 3600}, {'l', url, now - 10000}, {'c', url, 0}}); err != nil {
		t.Fatal(err)
	}
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	g := NewIngestor(kv, raw, idx)
	ingested := make(chan error, 1)
	go func() { ingested <- g.Run(context.Background()) }()
	ctx, cancel := context.WithCancel(context.Background())
	stopped := make(chan struct{})
	go func() { (&Relay{g: g, url: url, live: true, target: 1000}).Run(ctx); close(stopped) }()

	until := func(what string, ok func() bool) {
		t.Helper()
		for range 1000 {
			if ok() {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatalf("timed out waiting for %s (notes=%d)", what, g.Notes.Load())
	}
	until("the gap and the past", func() bool { return g.Notes.Load() == 2*each })
	relay.late <- signedAt(t, now, 1, "新着")
	until("a live note", func() bool { return g.Notes.Load() == 2*each+1 })
	until("the newer edge", func() bool { hi, _, _ := kv.Checkpoint('h', url); return hi >= now })
	cancel()
	<-stopped
	close(g.in)
	if err := <-ingested; err != nil {
		t.Fatal(err)
	}
	relay.mu.Lock()
	defer relay.mu.Unlock()
	if relay.conns != 3 || relay.maxOpen != 1 {
		t.Errorf("connections = %d (at most %d at once), want 3 and 1", relay.conns, relay.maxOpen)
	}
	// 切れても、遡った位置から続ける。
	if !slices.IsSortedFunc(relay.untils, func(a, b int64) int { return cmp.Compare(b, a) }) {
		t.Errorf("went back to newer pages: %v", relay.untils)
	}
}

// 位置を記録する直前に切れても、遡り終えたことにしない。
func TestBackfillInterruptedAtCheckpoint(t *testing.T) {
	relay := &fakeRelay{cap: 5, events: []*Event{signedAt(t, time.Now().Unix()-100, 1, "過去")}}
	rs := httptest.NewServer(relay)
	defer rs.Close()
	kv, err := OpenKV(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	g := NewIngestor(kv, nil, nil)
	g.in = make(chan item)
	r := &Relay{g: g, url: "ws" + strings.TrimPrefix(rs.URL, "http"), target: 1000}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- r.connect(ctx) }()
	for (<-g.in).raw == nil { // 投稿が来るまでの2つは、最初の位置の記録
	}
	time.Sleep(100 * time.Millisecond) // 次の記録を渡そうとして待っているところで切る
	cancel()
	if err := <-done; err == nil {
		t.Error("connect returned nil after a cut")
	}
	if r.pastDone {
		t.Error("the backfill was marked done")
	}
}

// 画面でリレーを選び直すと、保存され、その場でつなぎ替わる。
func TestRelaySettings(t *testing.T) {
	fastRetry(t)
	now := time.Now().Unix()
	var relays [2]*fakeRelay
	var urls [2]string
	for i := range relays {
		relays[i] = &fakeRelay{cap: 5, events: []*Event{signedAt(t, now-100, 1, fmt.Sprint("リレー", i))}}
		srv := httptest.NewServer(relays[i])
		defer srv.Close()
		urls[i] = "ws" + strings.TrimPrefix(srv.URL, "http")
	}
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	g := NewIngestor(kv, raw, idx)
	ingested := make(chan error, 1)
	go func() { ingested <- g.Run(context.Background()) }()
	col, err := NewCollector(g, dir, settings{Relays: urls[:1], Target: 1000})
	if err != nil {
		t.Fatal(err)
	}
	web := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return webStats{}, nil }, col))
	defer web.Close()
	put := func(body, origin string) (int, string) {
		t.Helper()
		req, _ := http.NewRequest("PUT", web.URL+"/settings/config", strings.NewReader(body))
		req.Header.Set("Origin", origin)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, strings.TrimSpace(string(b))
	}
	open := func() (out [2]int) {
		for i, r := range relays {
			r.mu.Lock()
			out[i] = r.open
			r.mu.Unlock()
		}
		return out
	}
	until := func(what string, ok func() bool) {
		t.Helper()
		for range 500 {
			if ok() {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatalf("timed out waiting for %s (open=%v notes=%d)", what, open(), g.Notes.Load())
	}

	col.Start(context.Background(), 0)
	until("the first relay", func() bool { return g.Notes.Load() == 1 && open() == [2]int{1, 0} })

	// ほかのサイトから書き換えられず、読めないURLは何も変えない。
	good := fmt.Sprintf(`{"relays":[%q],"target":1000}`, urls[1])
	if code, _ := put(good, "http://evil.example"); code != 403 {
		t.Errorf("cross-origin: %d", code)
	}
	for _, bad := range []string{`x`, `{"relays":["https://a"]}`, `{"relays":["wss://"]}`, `{"relays":["wss://u:p@a"]}`, `{"relays":["yabu.me"]}`, `{"relays":[],"target":-1}`, `{"relays":[],"target":9000000000}`} {
		if code, _ := put(bad, web.URL); code != 400 {
			t.Errorf("%s: %d", bad, code)
		}
	}
	// 上限いっぱいの指定は保存でき、大きすぎれば、そう伝える。
	links := make([]string, maxHidden)
	for i := range links {
		link, _ := nip19.EncodeEvent(fmt.Sprintf("%064x", i+1), []string{urls[0], "wss://relay.example.com", "wss://another-relay.example.com"}, fmt.Sprintf("%064x", i+1))
		links[i] = "https://njump.me/" + link
	}
	hide := func(links []string) string {
		b, _ := json.Marshal(settings{Relays: urls[:1], Target: 1000, Hidden: links})
		return string(b)
	}
	if code, body := put(hide(links), web.URL); code != 200 || len(col.Settings().Hidden) != maxHidden {
		t.Errorf("%d hidden notes: %d %.200s", maxHidden, code, body)
	}
	if code, body := put(hide(slices.Repeat(links, 6)), web.URL); code != 413 || !strings.Contains(body, "大きすぎます") {
		t.Errorf("a huge request: %d %.200s", code, body)
	}
	if got := col.Settings().Relays; !slices.Equal(got, urls[:1]) {
		t.Errorf("relays = %v", got)
	}

	code, body := put(fmt.Sprintf(`{"relays":[%q,%q],"target":1000}`, urls[1]+"/", urls[1]), web.URL)
	if want := fmt.Sprintf(`{"relays":[%q],"target":1000,"contact":"","hidden":[],"hide_bridged":false}`, urls[1]); code != 200 || body != want {
		t.Errorf("put: %d %s, want %s", code, body, want)
	}
	until("the switch", func() bool { return g.Notes.Load() == 2 && open() == [2]int{0, 1} })
	until("the ranges", func() bool { rs, _ := kv.Ranges(); return len(rs) == 2 })
	st, err := col.States()
	if err != nil || len(st) != 2 || st[0].URL != urls[1] || !st[0].Enabled || st[0].To == 0 || st[1].URL != urls[0] || st[1].Enabled {
		t.Errorf("states = %+v (%v)", st, err)
	}
	// 1つも選ばなければ、取り込みを止める。
	if code, _ := put(`{"relays":[],"target":1000}`, web.URL); code != 200 {
		t.Errorf("empty: %d", code)
	}
	until("the pause", func() bool { return open() == [2]int{} })
	if got, err := loadSettings(dir, settings{Relays: urls[:]}); err != nil || len(got.Relays) != 0 || got.Target != 1000 {
		t.Errorf("saved settings = %+v (%v)", got, err)
	}
	put(good, web.URL)
	until("the restart", func() bool { return open() == [2]int{0, 1} })
	col.Stop()
	put(good, web.URL) // 終了の途中で保存されても、つなぎ直さない
	if len(col.jobs) != 0 {
		t.Error("a relay was started after Stop")
	}
	close(g.in)
	if err := <-ingested; err != nil {
		t.Fatal(err)
	}
	if relays[0].conns != 1 || relays[0].maxOpen != 1 || relays[1].maxOpen != 1 {
		t.Errorf("connections: %d, at most %d and %d at once", relays[0].conns, relays[0].maxOpen, relays[1].maxOpen)
	}
}

// 環境変数のURLも、画面で保存したときと同じ書き方に揃える。
func TestRelayURLs(t *testing.T) {
	got, err := checkRelays([]string{"wss://Yabu.me/", "wss://yabu.me:443", " wss://a/inbox/ ", "ws://b:80/?x=1", "wss://c:8443/"})
	if want := []string{"wss://yabu.me", "wss://a/inbox/", "ws://b?x=1", "wss://c:8443"}; err != nil || !slices.Equal(got, want) {
		t.Errorf("checkRelays = %q (%v), want %q", got, err, want)
	}
	dir := t.TempDir()
	if s, err := loadSettings(dir, settings{Relays: []string{"wss://yabu.me/"}, Target: 5}); err != nil || !slices.Equal(s.Relays, []string{"wss://yabu.me"}) || s.Target != 5 {
		t.Errorf("from the environment: %+v (%v)", s, err)
	}
	bad := settings{Relays: []string{"yabu.me"}}
	if _, err := loadSettings(dir, bad); err == nil || !strings.HasPrefix(err.Error(), "NOMI_RELAYS: リレー") {
		t.Errorf("a bad URL: %v", err)
	}
	// 画面で保存してあれば、環境変数は使わない。
	if err := writeFileAtomic(settingsFile(dir), []byte(`{"relays":["wss://a:443/"],"target":7}`)); err != nil {
		t.Fatal(err)
	}
	if s, err := loadSettings(dir, bad); err != nil || !slices.Equal(s.Relays, []string{"wss://a"}) || s.Target != 7 {
		t.Errorf("saved: %+v (%v)", s, err)
	}
}

// 揃っていない書き方で残っている記録は、取得済みの期間を失わずに移す。
func TestUnifyRelays(t *testing.T) {
	const old, url = "wss://a/", "wss://a"
	type marks struct{ l, h, c int64 } // -1なら、記録がない
	none := marks{-1, -1, -1}
	for name, x := range map[string]struct{ old, now, want marks }{
		"移すだけ":           {marks{100, 900, 0}, none, marks{100, 900, 0}},
		"点検の途中":          {marks{100, 900, 500}, none, marks{100, 900, 500}},
		"点検の前":           {marks{100, 900, -1}, none, marks{100, 900, -1}},
		"重なっていれば合わせる":    {marks{100, 900, 0}, marks{800, 2000, 0}, marks{100, 2000, 0}},
		"点検していない側に合わせる":  {marks{100, 900, -1}, marks{800, 2000, 0}, marks{100, 2000, -1}},
		"離れていれば長いほう(古い)": {marks{100, 900, 0}, marks{1000, 1200, 0}, marks{100, 900, 0}},
		"離れていれば長いほう(新)":  {marks{100, 200, 0}, marks{1000, 2000, 5}, marks{1000, 2000, 5}},
		"つないだばかり":        {marks{100, -1, 0}, none, none},
		"古いほうがつないだばかり":   {marks{2000, -1, 0}, marks{100, 900, 0}, marks{100, 900, 0}},
		"新しいほうがつないだばかり":  {marks{100, 900, 0}, marks{950, -1, 0}, marks{100, 900, 0}},
	} {
		kv, err := OpenKV(t.TempDir())
		if err != nil {
			t.Fatal(err)
		}
		set := func(url string, m marks) {
			for edge, at := range map[byte]int64{'l': m.l, 'h': m.h, 'c': m.c} {
				if at >= 0 {
					_ = kv.Commit(nil, []checkpoint{{edge, url, at}})
				}
			}
		}
		get := func(url string) marks {
			var out [3]int64
			for i, edge := range []byte("lhc") {
				at, ok, _ := kv.Checkpoint(edge, url)
				if out[i] = at; !ok {
					out[i] = -1
				}
			}
			return marks{out[0], out[1], out[2]}
		}
		set(old, x.old)
		set(url, x.now)
		set("wss://b", marks{1, 2, 0})
		for range 2 { // 2回目は何もしない
			if err := kv.unifyRelays(); err != nil {
				t.Fatal(err)
			}
			if got := get(url); got != x.want || get(old) != none || get("wss://b") != (marks{1, 2, 0}) {
				t.Errorf("%s: %+v, want %+v (old: %+v)", name, got, x.want, get(old))
			}
		}
		kv.Close()
	}
}

// 件数を増やすと、止まっていた遡りが続きから始まる。減らしても、集めた投稿は残る。
func TestTargetSetting(t *testing.T) {
	fastRetry(t)
	wait := batchWait
	defer func() { batchWait = wait }()
	batchWait, pagePause = 5*time.Millisecond, 50*time.Millisecond
	now := time.Now().Unix()
	relay := &fakeRelay{cap: 5}
	for i := range 40 {
		relay.events = append(relay.events, signedAt(t, now-100000-int64(i)*10, 1, fmt.Sprint("過去", i)))
	}
	rs := httptest.NewServer(relay)
	defer rs.Close()
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	g := NewIngestor(kv, raw, idx)
	ingested := make(chan error, 1)
	go func() { ingested <- g.Run(context.Background()) }()
	set := settings{Relays: []string{"ws" + strings.TrimPrefix(rs.URL, "http")}, Target: 1010}
	col, err := NewCollector(g, dir, set)
	if err != nil {
		t.Fatal(err)
	}
	pages := func() int { relay.mu.Lock(); defer relay.mu.Unlock(); return len(relay.untils) }
	// settled は、要求が止まるまで待って、集めた件数を返す。
	settled := func() int64 {
		for last := -1; last != pages() || last == 0; time.Sleep(1200 * time.Millisecond) {
			last = pages()
		}
		return g.Notes.Load()
	}
	col.Start(context.Background(), 1000) // すでに1000件ある
	first := settled()
	if first < 10 || first >= 40 {
		t.Errorf("collected %d notes for a target of 10 more", first)
	}
	set.Target = 1005
	if err := col.Save(set); err != nil {
		t.Fatal(err)
	}
	if n := settled(); n != first {
		t.Errorf("lowering the target collected %d more", n-first)
	}
	set.Target = 5000
	if err := col.Save(set); err != nil {
		t.Fatal(err)
	}
	if n := settled(); n != 40 {
		t.Errorf("collected %d notes after raising the target, want 40", n)
	}
	col.Stop()
	close(g.in)
	if err := <-ingested; err != nil {
		t.Fatal(err)
	}
	if !slices.IsSortedFunc(relay.untils, func(a, b int64) int { return cmp.Compare(b, a) }) {
		t.Errorf("went back to newer pages: %v", relay.untils)
	}
}

// collectAll は、リレーから遡り終えるまで動かして、集めた件数を返す。
func collectAll(t *testing.T, relay *fakeRelay, kv *KV, dir string) int64 {
	t.Helper()
	rs := httptest.NewServer(relay)
	defer rs.Close()
	relay.url = "ws" + strings.TrimPrefix(rs.URL, "http")
	if relay.before != nil {
		relay.before(relay.url)
	}
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	g := NewIngestor(kv, raw, idx)
	done := make(chan error, 1)
	go func() { done <- g.Run(context.Background()) }()
	(&Relay{g: g, url: relay.url, target: 1 << 40}).Run(context.Background())
	close(g.in)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	return g.Notes.Load()
}

// timeline は、now-startから古いほうへ、every秒おきにn件並べる。
func timeline(t *testing.T, start, every int64, n int) (out []*Event) {
	now := time.Now().Unix()
	for i := range n {
		out = append(out, signedAt(t, now-start-int64(i)*every, 1, fmt.Sprint(start, "-", i)))
	}
	return out
}

// リレーがおかしなページを返しても、間の期間を飛ばさない。
func TestBackfillDoesNotJump(t *testing.T) {
	fastRetry(t)
	events := timeline(t, 100, 600, 200)
	events = append(events, timeline(t, 10*86400, 600, 200)...) // 間は、本当に投稿がない
	for _, odd := range []string{"", "outlier", "older", "empty"} {
		relay := &fakeRelay{cap: 20, events: events, odd: map[int]string{1: odd, 4: odd, 5: odd, 15: odd}}
		dir := t.TempDir()
		kv, err := OpenKV(dir)
		if err != nil {
			t.Fatal(err)
		}
		if n := collectAll(t, relay, kv, dir); n != int64(len(events)) {
			t.Errorf("%q: collected %d of %d", odd, n, len(events))
		}
		if relay.reqs > 45 {
			t.Errorf("%q: %d requests for %d pages", odd, relay.reqs, len(events)/relay.cap)
		}
		kv.Close()
	}
}

// 以前のバージョンが飛ばした期間だけを見つけて埋め、終わったら繰り返さない。
func TestRecheckFillsSkippedRange(t *testing.T) {
	fastRetry(t)
	events := timeline(t, 100, 100, 6000) // 約7日分
	have := append(append([]*Event{}, events[:2000]...), events[2700:]...)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	if err := kv.Commit(have, nil); err != nil {
		t.Fatal(err)
	}
	relay := &fakeRelay{cap: 50, events: events}
	relay.before = func(url string) {
		now := time.Now().Unix()
		if err := kv.Commit(nil, []checkpoint{{'h', url, now}, {'l', url, int64(events[len(events)-1].CreatedAt)}}); err != nil {
			t.Fatal(err)
		}
	}
	if n := collectAll(t, relay, kv, dir); n != 700 {
		t.Errorf("filled %d notes, want 700", n)
	}
	// 全部を取り直せば120ページかかる。
	if relay.reqs > 50 {
		t.Errorf("%d requests to fill 14 pages", relay.reqs)
	}
	at, ok, _ := kv.Checkpoint('c', relay.url)
	if !ok || at != 0 {
		t.Errorf("recheck not marked as finished: %d %v", at, ok)
	}
}

func TestFindHole(t *testing.T) {
	var sparse []int64
	for i := range 25 {
		sparse = append(sparse, 290000-int64(i)*10000)
	}
	for _, c := range []struct {
		until int64
		times []int64
		want  int
	}{
		{100000, []int64{99990, 99980, 99970}, -1},
		{100000, []int64{99990, 99980, 50000}, 2},
		{100000, []int64{50000, 49990, 49980}, 0},
		{100000, []int64{50000}, 0},
		{300000, sparse, -1}, // もともとまばらなら疑わない
	} {
		if got := findHole(c.until, c.times); got != c.want {
			t.Errorf("findHole(%d, %v) = %d, want %d", c.until, c.times, got, c.want)
		}
	}
}

// 短い停止の穴埋めで空のページが返っても、取得済みにしない。
func TestShortGapSurvivesEmptyPage(t *testing.T) {
	fastRetry(t)
	const hours = 6
	relay := &fakeRelay{cap: 20, events: timeline(t, 700, hours*3600/50, 50), odd: map[int]string{2: "empty", 3: "empty"}}
	rs := httptest.NewServer(relay)
	defer rs.Close()
	url := "ws" + strings.TrimPrefix(rs.URL, "http")
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	now := time.Now().Unix()
	if err := kv.Commit(nil, []checkpoint{{'h', url, now - hours*3600 - 700}, {'l', url, 1}, {'c', url, 0}}); err != nil {
		t.Fatal(err)
	}
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	g := NewIngestor(kv, raw, idx)
	done := make(chan error, 1)
	go func() { done <- g.Run(context.Background()) }()
	ctx, cancel := context.WithCancel(context.Background())
	stopped := make(chan struct{})
	go func() { (&Relay{g: g, url: url, live: true}).Run(ctx); close(stopped) }()
	for range 500 {
		if hi, _, _ := kv.Checkpoint('h', url); hi >= now {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	cancel()
	<-stopped
	close(g.in)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if hi, _, _ := kv.Checkpoint('h', url); hi < now {
		t.Errorf("the newer edge did not advance")
	}
	if n := g.Notes.Load(); n != 50 {
		t.Errorf("collected %d of 50 notes", n)
	}
}

// 固まったリレーからは自分から切る。ただし、こちらの保存が詰まっているだけなら切らない。
func TestHungRelayIsDropped(t *testing.T) {
	every, pong := pingEvery, pongTimeout
	defer func() { pingEvery, pongTimeout = every, pong }()
	pingEvery, pongTimeout = 50*time.Millisecond, 300*time.Millisecond
	note := signedAt(t, time.Now().Unix(), 1, "新着")
	for _, c := range []struct {
		name  string
		notes int // 固まる前に送る件数。保存側は1件も受け取らない
		eose  bool
		drop  bool
	}{{"購読に応えない", 0, false, true}, {"購読した後に固まる", 0, true, true}, {"保存側が詰まっている", 50, false, false}} {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ws, err := websocket.Accept(w, r, nil)
			if err != nil {
				return
			}
			defer ws.CloseNow()
			ctx := context.Background()
			_, _, _ = ws.Read(ctx)
			for range c.notes {
				_ = ws.Write(ctx, websocket.MessageText, []byte(`["EVENT","live",`+string(note.Raw)+`]`))
			}
			if c.eose {
				_ = ws.Write(ctx, websocket.MessageText, []byte(`["EOSE","live"]`))
			}
			time.Sleep(3 * time.Second) // 何も読まないため、pongも返さない
		}))
		kv, err := OpenKV(t.TempDir())
		if err != nil {
			t.Fatal(err)
		}
		g := NewIngestor(kv, nil, nil)
		g.in = make(chan item, 5)
		ctx, cancel := context.WithTimeout(context.Background(), 1500*time.Millisecond)
		began := time.Now()
		err = (&Relay{g: g, url: "ws" + strings.TrimPrefix(srv.URL, "http"), live: true}).connect(ctx)
		dropped := ctx.Err() == nil
		cancel()
		if dropped != c.drop {
			t.Errorf("%s: dropped=%v after %v (%v), want %v", c.name, dropped, time.Since(began).Round(time.Millisecond), err, c.drop)
		}
		kv.Close()
		srv.CloseClientConnections()
		srv.Close()
	}
}
