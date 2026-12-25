package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/nbd-wtf/go-nostr"
)

var keyA, keyB = nostr.GeneratePrivateKey(), nostr.GeneratePrivateKey()

func signed(t *testing.T, key string, kind int, content string, tags ...nostr.Tag) *Event {
	t.Helper()
	e := nostr.Event{Kind: kind, Content: content, CreatedAt: nostr.Now(), Tags: tags}
	if e.Tags == nil {
		e.Tags = nostr.Tags{}
	}
	if err := e.Sign(key); err != nil {
		t.Fatal(err)
	}
	b, _ := encode(e)
	out, err := ParseEvent(b)
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func TestNormalize(t *testing.T) {
	for in, want := range map[string]string{
		"ﾋﾞｯﾄｺｲﾝ ＢＴＣ":                                      "ビットコイン btc",
		"見て https://example.com/a?b=cです\nnostr:npub1abcだよ": "見て です だよ",
	} {
		if got := Normalize(in); got != want {
			t.Errorf("Normalize(%q) = %q, want %q", in, got, want)
		}
	}
	got := QueryTerms(`"ＢＴＣ" 価格 language:ja btc https://example.com`)
	if want := []string{"btc", "価格"}; !reflect.DeepEqual(got, want) {
		t.Errorf("QueryTerms = %q, want %q", got, want)
	}
}

func TestContainsAll(t *testing.T) {
	for _, c := range []struct {
		text, term string
		want       bool
	}{
		{"he said again", "ai", false}, {"said ai", "ai", true}, {"生成aiの話", "ai", true}, {"#zaps", "zap", true},
		{"ライトニングネットワーク", "ネット", true}, {"東京 京都", "東京都", false},
	} {
		if got := ContainsAll(c.text, []string{c.term}); got != c.want {
			t.Errorf("ContainsAll(%q, %q) = %v", c.text, c.term, got)
		}
	}
}

// fakeQuickwit は投入された文書を覚え、failの回数だけ503を返す。
type fakeQuickwit struct {
	sync.Mutex
	docs []doc
	fail int
}

func (f *fakeQuickwit) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.Lock()
	defer f.Unlock()
	if f.fail > 0 {
		f.fail--
		w.WriteHeader(503)
		return
	}
	if !strings.HasSuffix(r.URL.Path, "/ingest") {
		fmt.Fprint(w, `{}`)
		return
	}
	dec := json.NewDecoder(r.Body)
	for {
		var d doc
		if err := dec.Decode(&d); err == io.EOF {
			break
		} else if err != nil {
			w.WriteHeader(400)
			return
		}
		f.docs = append(f.docs, d)
	}
	fmt.Fprint(w, `{}`)
}

func TestIngest(t *testing.T) {
	dir := t.TempDir()
	qw := &fakeQuickwit{fail: 2}
	srv := httptest.NewServer(qw)
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	raw, _ := NewRawWriter(dir)
	g := NewIngestor(kv, raw, idx)

	good := signed(t, keyA, 1, "おはよう <b>&")
	forged := []byte(strings.Replace(string(good.Raw), "おはよう", "偽物", 1))
	del := signed(t, keyA, 5, "", nostr.Tag{"e", good.ID})
	other := signed(t, keyA, 7, "+")
	flush := func(raws ...[]byte) {
		t.Helper()
		batch := []item{{cp: &checkpoint{'h', "wss://r", 123}}}
		for _, r := range raws {
			batch = append(batch, item{raw: r})
		}
		if err := g.flush(context.Background(), batch); err != nil {
			t.Fatal(err)
		}
	}
	for range 2 { // 2回目はすべて既読になる
		flush(forged, good.Raw, good.Raw, other.Raw, []byte("{"))
		flush(del.Raw)
	}
	if len(qw.docs) != 1 || qw.docs[0].RawEvent != string(good.Raw) || qw.docs[0].SearchText != "おはよう <b>& " {
		t.Errorf("indexed docs = %+v", qw.docs)
	}
	if g.Stored.Load() != 2 {
		t.Errorf("stored = %d, want 2", g.Stored.Load())
	}
	if ok, _ := kv.Deleted(good.ID, good.PubKey); !ok {
		t.Error("deletion not recorded")
	}
	flush() // チェックポイントだけのバッチ
	if err := kv.Commit(nil, []checkpoint{{'l', "wss://r", 100}}); err != nil {
		t.Fatal(err)
	}
	if r, _ := kv.Ranges(); !reflect.DeepEqual(r, []coverage{{"wss://r", 100, 123}}) {
		t.Errorf("ranges = %+v", r)
	}
	want := []deletion{{good.ID, good.PubKey}}
	if q, _ := kv.Queued(time.Now().Unix()+1, 10); !reflect.DeepEqual(q, want) {
		t.Errorf("queued = %v, want %v", q, want)
	}
	if q, _ := kv.Queued(time.Now().Unix()-60, 10); len(q) != 0 {
		t.Errorf("queued before = %v, want none", q)
	}
	if err := kv.Unqueue(want); err != nil {
		t.Fatal(err)
	}
	if at, ok, _ := kv.Checkpoint('h', "wss://r"); !ok || at != 123 {
		t.Errorf("checkpoint = %d %v", at, ok)
	}

	// 最後のフレーム(del)の途中で切れたファイルがあっても、残りの元データは読める。
	raw.Close()
	files, _ := filepath.Glob(filepath.Join(dir, "raw", "*"))
	b, _ := os.ReadFile(files[0])
	os.WriteFile(filepath.Join(dir, "raw", "0.jsonl.zst"), append(append([]byte{}, b...), b[:len(b)-5]...), 0o644)
	var lines []string
	if err := ReadRaw(dir, func(l []byte) error { lines = append(lines, string(l)); return nil }); err != nil {
		t.Fatal(err)
	}
	if want := []string{string(good.Raw), string(del.Raw), string(good.Raw), string(good.Raw), string(del.Raw)}; !reflect.DeepEqual(lines, want) {
		t.Errorf("raw lines = %d, want %d", len(lines), len(want))
	}

	// 削除が先に、または同じバッチで届いた投稿は索引に入れず、消す予定にも積まない。
	late, same, byOther := signed(t, keyA, 1, "後から届く"), signed(t, keyA, 1, "同時に届く"), signed(t, keyA, 1, "他人の削除")
	flush(signed(t, keyA, 5, "", nostr.Tag{"e", late.ID}).Raw)
	flush(late.Raw, same.Raw, byOther.Raw, signed(t, keyA, 5, "", nostr.Tag{"e", same.ID}).Raw, signed(t, keyB, 5, "", nostr.Tag{"e", byOther.ID}).Raw)
	if len(qw.docs) != 2 || qw.docs[1].ID != byOther.ID {
		t.Errorf("indexed docs = %+v", qw.docs)
	}
	if q, _ := kv.Queued(time.Now().Unix()+1, 10); len(q) != 0 {
		t.Errorf("queued = %v, want none", q)
	}
}

func TestReindex(t *testing.T) {
	ctx, dir := context.Background(), t.TempDir()
	qw := &fakeQuickwit{}
	srv := httptest.NewServer(qw)
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	raw, _ := NewRawWriter(dir)
	keep, gone := signed(t, keyA, 1, "残る"), signed(t, keyA, 1, "消した")
	del := signed(t, keyA, 5, "", nostr.Tag{"e", gone.ID})
	byOther := signed(t, keyB, 5, "", nostr.Tag{"e", keep.ID})
	// 停止の前後で同じバッチが二重に書かれた場合。
	for range 2 {
		if err := raw.Append([]*Event{keep, gone, del, byOther}); err != nil {
			t.Fatal(err)
		}
	}
	raw.Close()
	// Pebbleが空でも、元データだけから索引と記録を復元できる。
	if err := reindex(ctx, dir, idx, true); err != nil {
		t.Fatal(err)
	}
	if len(qw.docs) != 1 || qw.docs[0].ID != keep.ID {
		t.Errorf("indexed docs = %+v", qw.docs)
	}
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range []*Event{keep, gone, del, byOther} {
		if ok, _ := kv.Seen(e.ID); !ok {
			t.Errorf("kind %d %q not restored as seen", e.Kind, e.Content)
		}
	}
	if ok, _ := kv.Deleted(gone.ID, gone.PubKey); !ok {
		t.Error("deletion not restored")
	}
	kv.Close()
	// 復元した記録を使った2回目も同じ結果になる。
	qw.docs = nil
	if err := reindex(ctx, dir, idx, false); err != nil {
		t.Fatal(err)
	}
	if len(qw.docs) != 1 || qw.docs[0].ID != keep.ID {
		t.Errorf("second run indexed docs = %+v", qw.docs)
	}
}

type fakeSearch struct {
	hits []*Event
	last Query
}

func (f *fakeSearch) Search(_ context.Context, q Query, from, size int) ([]Hit, error) {
	f.last = q
	var out []Hit
	for i := from; i < min(from+size, len(f.hits)); i++ {
		out = append(out, Hit{ID: f.hits[i].ID, RawEvent: string(f.hits[i].Raw)})
	}
	return out, nil
}

type fakeDel map[string]bool

func (f fakeDel) Deleted(id, pubkey string) (bool, error) { return f[id+pubkey], nil }

func TestSearchFiltersAndRefills(t *testing.T) {
	del := signed(t, keyA, 1, "猫 削除済み")
	byOther := signed(t, keyA, 1, "猫 他人が削除を試みた")
	dup := signed(t, keyA, 1, "猫 重複")
	hits := []*Event{
		del, byOther, dup, dup,
		signed(t, keyB, 1, "猫 重複"), // 同じ本文
		signed(t, keyA, 1, "猫 期限切れ", nostr.Tag{"expiration", "1700000000"}),
		signed(t, keyA, 1, "犬"), // 索引の誤ヒット
	}
	for i := range 10 {
		hits = append(hits, signed(t, keyB, 1, fmt.Sprintf("猫 %d", i)))
	}
	hits = append(hits, signed(t, keyA, 1, "猫 最後"))
	b := signed(t, keyB, 1, "")
	a := NewAdapter(&fakeSearch{hits: hits}, fakeDel{del.ID + del.PubKey: true, byOther.ID + b.PubKey: true})

	contents := func(f *filter) (out []string) {
		evs, err := a.search(context.Background(), f, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range evs {
			out = append(out, strings.TrimPrefix(e.Content, "猫 "))
		}
		return out
	}
	q := Query{Terms: []string{"猫"}}
	want := []string{"他人が削除を試みた", "重複", "0", "1", "2", "3", "4", "最後"}
	if got := contents(&filter{Query: q, limit: 8}); !reflect.DeepEqual(got, want) {
		t.Errorf("got %q, want %q", got, want)
	}
	if got := contents(&filter{Query: q, limit: 3}); !reflect.DeepEqual(got, want[:3]) {
		t.Errorf("limit 3: got %q", got)
	}
	q.Authors = []string{b.PubKey}
	if got := contents(&filter{Query: q, limit: 100}); len(got) != 13 {
		t.Errorf("authors: got %d, want 13 (no per-author cap)", len(got))
	}
}

func TestAdapterProtocol(t *testing.T) {
	ev := signed(t, keyA, 1, "ビットコイン <&>")
	fs := &fakeSearch{hits: []*Event{ev}}
	srv := httptest.NewServer(NewAdapter(fs, fakeDel{}))
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	ws, _, err := websocket.Dial(ctx, srv.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()

	event := `["EVENT","s",` + string(ev.Raw) + `]`
	eose := `["EOSE","s"]`
	pk := strings.Repeat("a", 64)
	for _, c := range []struct {
		send string
		want []string // 前方一致
	}{
		{`["REQ","s",{"search":"ビットコイン"}]`, []string{event, eose}},
		{`["REQ","s",{"kinds":[0,1],"search":"ビットコイン","authors":["` + pk + `"],"since":1,"until":2}]`, []string{event, eose}},
		{`["REQ","s",{"search":"ビットコイン"},{"search":"ビットコイン"}]`, []string{event, eose}},
		{`["REQ","s",{"kinds":[0],"search":"x"}]`, []string{eose}},
		{`["REQ","s",{"search":"x","limit":0}]`, []string{eose}},
		{`["REQ","s",{"search":"x","authors":[]}]`, []string{eose}},
		{`["REQ","s",{"search":"language:ja"}]`, []string{eose}},
		{`["REQ","s",{"kinds":[1]}]`, []string{`["CLOSED","s","unsupported:`}},
		{`["REQ","s",{"search":"x","#t":["a"]}]`, []string{`["CLOSED","s","unsupported:`}},
		{`["REQ","s",{"search":"x","authors":["A"]}]`, []string{`["CLOSED","s","invalid:`}},
		{`["REQ","s",{"search":"` + strings.Repeat("x", 300) + `"}]`, []string{`["CLOSED","s","invalid:`}},
		{`["EVENT",` + string(ev.Raw) + `]`, []string{`["OK","` + ev.ID + `",false,"blocked:`}},
		{`nonsense`, []string{`["NOTICE",`}},
	} {
		if err := ws.Write(ctx, websocket.MessageText, []byte(c.send)); err != nil {
			t.Fatal(err)
		}
		for _, want := range c.want {
			_, got, err := ws.Read(ctx)
			if err != nil || !strings.HasPrefix(string(got), want) {
				t.Fatalf("%s:\n got %s (%v)\nwant %s", c.send, got, err, want)
			}
		}
	}
	if fs.last.Terms[0] != "ビットコイン" {
		t.Errorf("last query = %+v", fs.last)
	}
}

func TestWeb(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}), func(context.Context) (webStats, error) {
		calls++
		return webStats{Notes: 7, Relays: []webRange{{"wss://a", 1, 2}}}, nil
	}))
	defer srv.Close()
	get := func(path, accept string) (int, http.Header, string) {
		req, _ := http.NewRequest("GET", srv.URL+path, nil)
		req.Header.Set("Accept", accept)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, res.Header, string(b)
	}
	for path, want := range map[string]string{"/": "text/html", "/app.js": "text/javascript", "/style.css": "text/css", "/icon.svg": "image/svg+xml"} {
		code, h, _ := get(path, "*/*")
		if code != 200 || !strings.HasPrefix(h.Get("Content-Type"), want) || h.Get("Content-Security-Policy") != webCSP {
			t.Errorf("%s: %d %v", path, code, h)
		}
	}
	if code, _, _ := get("/none", "*/*"); code != 404 {
		t.Errorf("/none: %d", code)
	}
	for range 2 {
		if _, _, b := get("/stats", "*/*"); strings.TrimSpace(b) != `{"notes":7,"relays":[{"url":"wss://a","from":1,"to":2}]}` {
			t.Errorf("/stats: %s", b)
		}
	}
	if calls != 1 {
		t.Errorf("stats called %d times, want 1 (cached)", calls)
	}
	// 同じアドレスで、リレーとしての動作は変わらない。
	if _, h, b := get("/", "application/nostr+json"); h.Get("Content-Type") != "application/nostr+json" || !strings.Contains(b, "supported_nips") {
		t.Errorf("NIP-11: %v %s", h, b)
	}
	ws, _, err := websocket.Dial(context.Background(), srv.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	ws.CloseNow()
}
