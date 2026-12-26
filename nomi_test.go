package main

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"slices"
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
	docs    []doc
	fail    int
	noIndex bool // 索引がまだない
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
		switch {
		case r.Method == "GET" && f.noIndex:
			w.WriteHeader(404)
		case r.Method == "POST":
			f.noIndex = false
		case r.Method == "DELETE":
			f.noIndex, f.docs = true, nil
		}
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
	rawFiles, _ := RawFiles(dir)
	if err := ReadRaw(rawFiles, func(l []byte) error { lines = append(lines, string(l)); return nil }); err != nil {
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

// バックアップから戻すと、元データだけがあり、索引とKVはない。
func TestRestore(t *testing.T) {
	ctx, dir := context.Background(), t.TempDir()
	qw := &fakeQuickwit{noIndex: true}
	srv := httptest.NewServer(qw)
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	// startはコマンドと同じ経路で起動し、必要なら直してからevsを取り込む。
	var restored int64
	start := func(evs ...*Event) {
		t.Helper()
		err := ingest(ctx, dir, idx, func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error {
			n, err := repair(ctx)
			if err != nil {
				return err
			}
			restored = n
			for _, e := range evs {
				g.in <- item{raw: e.Raw}
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	indexed := func() (out []string) {
		for _, d := range qw.docs {
			out = append(out, d.ID)
		}
		slices.Sort(out)
		return out
	}
	want := func(name string, evs ...*Event) {
		t.Helper()
		var ids []string
		for _, e := range evs {
			ids = append(ids, e.ID)
		}
		slices.Sort(ids)
		if got := indexed(); !slices.Equal(got, ids) {
			t.Errorf("%s: indexed %d docs, want %d", name, len(got), len(ids))
		}
	}
	withKV := func(fn func(kv *KV)) {
		t.Helper()
		kv, err := OpenKV(dir)
		if err != nil {
			t.Fatal(err)
		}
		defer kv.Close()
		fn(kv)
	}

	keep, gone, fresh := signed(t, keyA, 1, "残る"), signed(t, keyA, 1, "消した"), signed(t, keyA, 1, "復元後に届いた")
	del := signed(t, keyA, 5, "", nostr.Tag{"e", gone.ID})
	byOther := signed(t, keyB, 5, "", nostr.Tag{"e", keep.ID})
	start(keep, gone)
	start(del, byOther)
	want("before", keep, gone) // 索引から消すのは1日1回の処理に任せる
	// 停止の前後で同じバッチが二重に書かれた場合。
	raw, _ := NewRawWriter(dir)
	if err := raw.Append([]*Event{keep, gone}); err != nil {
		t.Fatal(err)
	}
	raw.Close()
	if err := writeProgress(dir, []progress{{"wss://a", 10, 20}}); err != nil {
		t.Fatal(err)
	}

	if err := os.RemoveAll(filepath.Join(dir, "kv")); err != nil {
		t.Fatal(err)
	}
	qw.noIndex, qw.docs = true, nil
	start(keep, fresh)
	want("restored", keep, fresh)
	if restored != 2 { // 削除済みの1件を含む
		t.Errorf("restored %d notes, want 2", restored)
	}
	withKV(func(kv *KV) {
		for _, e := range []*Event{keep, gone, del, byOther, fresh} {
			if ok, _ := kv.Seen(e.ID); !ok {
				t.Errorf("kind %d %q not restored as seen", e.Kind, e.Content)
			}
		}
		if ok, _ := kv.Deleted(gone.ID, gone.PubKey); !ok {
			t.Error("deletion not restored")
		}
		if rs, _ := kv.Ranges(); !reflect.DeepEqual(rs, []coverage{{"wss://a", 10, 20}}) {
			t.Errorf("progress = %+v", rs)
		}
	})

	// 何も失っていなければ、作り直さない。
	qw.docs = qw.docs[:1]
	start()
	if len(qw.docs) != 1 {
		t.Errorf("rebuilt without need: %d docs", len(qw.docs))
	}
	if restored != 0 {
		t.Errorf("restored %d notes without a rebuild", restored)
	}
	// 索引だけを失った場合と、作り直しの途中で止まった場合。
	qw.noIndex, qw.docs = true, nil
	start()
	want("index lost", keep, fresh)
	withKV(func(kv *KV) {
		if err := kv.SetRebuild(false); err != nil {
			t.Fatal(err)
		}
	})
	qw.docs = nil
	start()
	want("interrupted", keep, fresh)
	// KVの復元中、索引を消した直後に止まった場合。KVの復元も最後までやり直す。
	if err := os.RemoveAll(filepath.Join(dir, "kv")); err != nil {
		t.Fatal(err)
	}
	withKV(func(kv *KV) {
		if err := errors.Join(kv.SetRebuild(true), kv.Commit([]*Event{del}, nil)); err != nil {
			t.Fatal(err)
		}
	})
	qw.noIndex, qw.docs = true, nil
	start()
	want("interrupted while restoring", keep, fresh)
	withKV(func(kv *KV) {
		if ok, _ := kv.Seen(keep.ID); !ok {
			t.Error("seen IDs not restored after an interruption")
		}
	})
}

func TestFindRepeated(t *testing.T) {
	dir := t.TempDir()
	raw, _ := NewRawWriter(dir)
	var evs []*Event
	for i := range 20000 {
		id := fmt.Sprintf("%x", sha256.Sum256([]byte{byte(i), byte(i >> 8)}))
		evs = append(evs, &Event{Raw: []byte(`{"content":"\"id\":\"x\"","id":"` + id + `","kind":1}`)})
	}
	if err := raw.Append(append(evs, evs[7], evs[19999])); err != nil {
		t.Fatal(err)
	}
	raw.Close()
	r := NewRebuild(dir, nil, nil)
	r.files, _ = RawFiles(dir)
	got, err := r.findRepeated(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, i := range []int{7, 19999} {
		id, _ := quickID(evs[i].Raw)
		if _, ok := got[IDKey(id)]; !ok {
			t.Errorf("event %d not reported", i)
		}
	}
	if len(got) > 10 { // 誤検出はわずかなら構わない
		t.Errorf("%d candidates, want about 2", len(got))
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
	for i := range 20 {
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
	want := []string{"他人が削除を試みた", "重複", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "最後"}
	if got := contents(&filter{Query: q, limit: 13}); !reflect.DeepEqual(got, want) {
		t.Errorf("got %q, want %q", got, want)
	}
	if got := contents(&filter{Query: q, limit: 3}); !reflect.DeepEqual(got, want[:3]) {
		t.Errorf("limit 3: got %q", got)
	}
	q.Authors = []string{b.PubKey}
	if got := contents(&filter{Query: q, limit: 100}); len(got) != 23 {
		t.Errorf("authors: got %d, want 23 (no per-author cap)", len(got))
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
		return webStats{Notes: 7, Rebuilding: -1, Relays: []relayState{{progress: progress{"wss://a", 1, 2}, Enabled: true}}}, nil
	}, nil))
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
	for path, want := range map[string]string{"/": "text/html", "/app.js": "text/javascript", "/style.css": "text/css", "/icon.svg": "image/svg+xml", "/settings/": "text/html", "/settings/settings.js": "text/javascript"} {
		code, h, _ := get(path, "*/*")
		if code != 200 || !strings.HasPrefix(h.Get("Content-Type"), want) || h.Get("Content-Security-Policy") != webCSP {
			t.Errorf("%s: %d %v", path, code, h)
		}
	}
	if code, _, _ := get("/none", "*/*"); code != 404 {
		t.Errorf("/none: %d", code)
	}
	for range 2 {
		if _, _, b := get("/stats", "*/*"); strings.TrimSpace(b) != `{"notes":7,"rebuilding":-1,"free_bytes":0,"now":0,"target":0,"relays":[{"url":"wss://a","from":1,"to":2,"enabled":true}]}` {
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

// rawWire は不正なUTF-8を本文に含む生イベントを、署名は本物のまま組む。
func rawWire(t *testing.T, content string) []byte {
	t.Helper()
	e := nostr.Event{Kind: 1, Content: content, CreatedAt: nostr.Now(), Tags: nostr.Tags{}}
	if err := e.Sign(keyA); err != nil {
		t.Fatal(err)
	}
	return []byte(fmt.Sprintf(`{"id":%q,"pubkey":%q,"created_at":%d,"kind":1,"tags":[],"content":"%s","sig":%q}`,
		e.ID, e.PubKey, e.CreatedAt, e.Content, e.Sig))
}

// TestValidRejectsInvalidUTF8 は、不正なUTF-8を含むイベントを取り込みで弾くことを確かめる。
// 保存時のマーシャルでU+FFFDに展開され、取得時にmaxEventBytesを超えて壊れるのを防ぐ。
func TestValidRejectsInvalidUTF8(t *testing.T) {
	if good := signed(t, keyA, 1, "ビットコイン"); !good.Valid() {
		t.Fatal("正常なイベントがValidでない")
	}
	bad, err := ParseEvent(rawWire(t, "x"+strings.Repeat("\xff", 10)))
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	if bad.Valid() {
		t.Error("不正なUTF-8のイベントがValidと判定された")
	}
}

// TestSearchSkipsUnparseableHit は、索引に壊れたイベントが1件あっても、検索全体を
// 落とさずその1件だけ飛ばすことを確かめる(索引ポイズニングによる検索DoSの防止)。
func TestSearchSkipsUnparseableHit(t *testing.T) {
	good := signed(t, keyA, 1, "猫 正常")
	bad := &Event{Raw: []byte(`{"id":"` + strings.Repeat("b", 64) + `","content":"` + strings.Repeat("x", maxEventBytes) + `"}`)}
	bad.ID = strings.Repeat("b", 64)
	a := NewAdapter(&fakeSearch{hits: []*Event{bad, good}}, fakeDel{})
	evs, err := a.search(context.Background(), &filter{Query: Query{Terms: []string{"猫"}}, limit: 20}, time.Now())
	if err != nil {
		t.Fatalf("壊れた1件で検索全体が失敗した: %v", err)
	}
	if len(evs) != 1 || evs[0].ID != good.ID {
		t.Errorf("正常なイベントが返らない: %d件", len(evs))
	}
}

// TestConfigPathEncoding は、設定の書き込みを正規表記のパスだけに限ることを確かめる。
// umbrelOS 2.1.0未満のapp-proxyは生パスで認証を判定するため、別表記で素通りさせないため。
func TestConfigPathEncoding(t *testing.T) {
	c := &Collector{data: t.TempDir(), jobs: map[string]*job{}}
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}), nil, c))
	defer srv.Close()
	put := func(target string) int {
		conn, err := net.Dial("tcp", srv.Listener.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		body := `{"relays":["ws://10.0.0.1:1"],"target":5}`
		fmt.Fprintf(conn, "PUT %s HTTP/1.1\r\nHost: nomi.local\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s", target, len(body), body)
		line, err := bufio.NewReader(conn).ReadString('\n')
		if err != nil {
			t.Fatal(err)
		}
		var code int
		fmt.Sscanf(line, "HTTP/1.1 %d", &code)
		return code
	}
	for _, alias := range []string{"/%73ettings/config", "/settings%2fconfig"} {
		if code := put(alias); code != 404 {
			t.Errorf("PUT %s = %d, want 404(別表記は提供しない)", alias, code)
		}
	}
	if got := c.Settings().Target; got != 0 {
		t.Fatalf("別表記のパスで設定が書き換わった: target=%d", got)
	}
	if code := put("/settings/config"); code != 200 {
		t.Errorf("PUT /settings/config = %d, want 200", code)
	}
	if got := c.Settings().Target; got != 5 {
		t.Errorf("正規表記で保存されていない: target=%d", got)
	}
}

// TestConfigRejectsRebindHost は、設定変更を手元から届くHostに限り、公開FQDN
// (DNSリバインディングの経路)からの書き込みを拒むことを確かめる。
func TestConfigRejectsRebindHost(t *testing.T) {
	c := &Collector{data: t.TempDir(), jobs: map[string]*job{}}
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}), nil, c))
	defer srv.Close()
	put := func(host string) int {
		conn, err := net.Dial("tcp", srv.Listener.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		body := `{"relays":[],"target":3}`
		fmt.Fprintf(conn, "PUT /settings/config HTTP/1.1\r\nHost: %s\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s", host, len(body), body)
		line, err := bufio.NewReader(conn).ReadString('\n')
		if err != nil {
			t.Fatal(err)
		}
		var code int
		fmt.Sscanf(line, "HTTP/1.1 %d", &code)
		return code
	}
	for _, host := range []string{"umbrel.local", "umbrel.local:7777", "127.0.0.1:7777", "nomi", "box.ts.net"} {
		if code := put(host); code != 200 {
			t.Errorf("Host %q = %d, want 200(手元からのアクセス)", host, code)
		}
	}
	for _, host := range []string{"evil.example", "evil.example:7777", "attacker.co.jp"} {
		if code := put(host); code != 403 {
			t.Errorf("Host %q = %d, want 403(公開FQDNからの書き込みは拒否)", host, code)
		}
	}
}
