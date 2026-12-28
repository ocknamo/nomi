package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/binary"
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
	"regexp"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"testing"
	"time"

	"github.com/cockroachdb/pebble"
	"github.com/coder/websocket"
	"github.com/nbd-wtf/go-nostr"
	"github.com/nbd-wtf/go-nostr/nip19"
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

// アクセント記号だけを外し、日本語の濁点やほかの文字の記号には触れない。
func TestFold(t *testing.T) {
	for in, want := range map[string]string{
		"Você não":       "voce nao",
		"MAÑANA":         "manana",
		"Straße Øl Łódź": "strasse ol lodz",
		"tiếng Việt":     "tieng viet",
		"ё й":            "е й",
		"x\u0301\u0327y": "xy", // 1文字にまとめられない組み合わせ
		"ガギ が":           "ガギ が",
		"สวัสดี 한국어 हिन्दी": "สวัสดี 한국어 हिन्दी",
	} {
		if got := Fold(Normalize(in)); got != want {
			t.Errorf("Fold(%q) = %q, want %q", in, got, want)
		}
	}
	for in, want := range map[string]string{
		"año nuevo":          "ano nuevo año",
		"今日はcaféで、são paulo": "今日はcafeで、sao paulo café são",
		"plain 日本語":          "plain 日本語",
	} {
		if got := foldText(in); got != want {
			t.Errorf("foldText(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestHanVariants(t *testing.T) {
	for in, want := range map[string][][]string{
		"比特币 价格":  {{"比特幣", "價格"}},
		"比特幣":     {{"比特币"}},
		"台灣":      {{"台湾"}},
		"学習 時間":   {{"学习", "时间"}, {"學習", "時間"}},
		"電車 おくれ":  nil, // かながあれば日本語
		"東京タワー":   nil,
		"bitcoin": nil,
		"天気":      nil,
	} {
		if got := hanVariants(strings.Fields(in)); !reflect.DeepEqual(got, want) {
			t.Errorf("hanVariants(%q) = %q, want %q", in, got, want)
		}
	}
}

// textSearch は、語を含むものを順に返す。
type textSearch struct {
	docs  []doc
	asked []string
}

func (s *textSearch) Search(_ context.Context, q Query, from, size int) (hits []Hit, err error) {
	s.asked = append(s.asked, strings.Join(q.Terms, " "))
	for _, d := range s.docs {
		if ContainsAll(d.SearchText, q.Terms) {
			hits = append(hits, Hit{ID: d.ID, RawEvent: d.RawEvent})
		}
	}
	hits = hits[min(from, len(hits)):]
	return hits[:min(size, len(hits))], nil
}

// もう一方の字体の投稿は、打ったとおりの投稿で足りないときにだけ、その後ろに出す。
func TestOtherHanFormsComeLast(t *testing.T) {
	s := &textSearch{}
	for _, text := range []string{"比特幣的價格", "比特币的价格", "比特币", "比特幣"} {
		e := signed(t, keyA, 1, text)
		s.docs = append(s.docs, doc{ID: e.ID, SearchText: text, RawEvent: string(e.Raw)})
	}
	for _, c := range []struct {
		search      string
		limit       int
		want, asked string
	}{
		{"比特币", 10, "比特币的价格|比特币|比特幣的價格|比特幣", "比特币|比特幣"},
		{"比特币", 2, "比特币的价格|比特币", "比特币"},
		{"比特幣 價格", 10, "比特幣的價格|比特币的价格", "比特幣 價格|比特币 价格"},
	} {
		s.asked = nil
		f, err := parseFilter(fmt.Appendf(nil, `{"search":%q,"limit":%d}`, c.search, c.limit))
		if err != nil {
			t.Fatal(err)
		}
		evs, _, err := NewAdapter(s, fakeDel{}, nil).search(context.Background(), f, time.Now())
		var got []string
		for _, e := range evs {
			got = append(got, e.Content)
		}
		if strings.Join(got, "|") != c.want || strings.Join(s.asked, "|") != c.asked || err != nil {
			t.Errorf("%s, limit %d: %q after asking %q (%v)", c.search, c.limit, got, s.asked, err)
		}
	}
}

// 入れ替えが終わるまでは、古い索引に合う入れ方と探し方をする。
func TestFoldFollowsTheIndex(t *testing.T) {
	var last string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		last = string(b)
		fmt.Fprint(w, `{}`)
	}))
	defer srv.Close()
	ctx := context.Background()
	note := entries([]*Event{signed(t, keyA, 1, "Você", nostr.Tag{"proxy", "x", "RSS"})}, newRepeats())
	q := Query{Terms: []string{"você", "bom"}, Protocols: []string{"rss", "web"}}
	odd := Query{Terms: []string{"bom"}, Protocols: []string{"rss", "?"}}
	for version, want := range map[int32]struct{ text, must, should, flags, odd string }{
		2: {`"search_text":"você "`, `você bom`, ``, `bridged`, `bridged`},
		3: {`"search_text":"voce você "`, `voce bom`, `você`, `protocol:rss protocol:web`, `bridged`},
	} {
		x, _ := NewIndex(srv.URL, Bigram)
		x.version.Store(version)
		if err := x.Ingest(ctx, note); err != nil || !strings.Contains(last, want.text) {
			t.Errorf("version %d was given %s (%v)", version, last, err)
		}
		ask := func(q Query) (must, should, flags string) {
			t.Helper()
			if _, _, err := x.Newest(ctx, q, 1); err != nil {
				t.Fatal(err)
			}
			type match struct {
				Match struct {
					Text struct{ Query string } `json:"search_text"`
				}
			}
			var body struct {
				Query struct {
					Bool struct {
						Must, Should []match
						Filter       []struct{ Terms struct{ Flags []string } }
					}
				}
			}
			if err := json.Unmarshal([]byte(last), &body); err != nil {
				t.Fatal(err)
			}
			words := func(ms []match) string {
				var out []string
				for _, m := range ms {
					out = append(out, m.Match.Text.Query)
				}
				return strings.Join(out, " ")
			}
			for _, f := range body.Query.Bool.Filter {
				flags += strings.Join(f.Terms.Flags, " ")
			}
			return words(body.Query.Bool.Must), words(body.Query.Bool.Should), flags
		}
		if must, should, flags := ask(q); must != want.must || should != want.should || flags != want.flags {
			t.Errorf("version %d was asked for %q, %q, %q", version, must, should, flags)
		}
		if _, _, flags := ask(odd); flags != want.odd {
			t.Errorf("version %d, odd protocol: %q", version, flags)
		}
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
	docs    []doc // 今のバージョンの索引
	fail    int
	noIndex bool // 今のバージョンの索引がまだない

	hasOld bool // バージョン1の索引がある
	old    []doc
	posts  int
	refuse func(posts int) bool // trueなら、そのときの投入を断る
}

func (f *fakeQuickwit) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.Lock()
	defer f.Unlock()
	if f.fail > 0 {
		f.fail--
		w.WriteHeader(503)
		return
	}
	docs := &f.docs
	isOld := !strings.Contains(r.URL.Path, fmt.Sprint("-v", indexVersion))
	if isOld {
		docs = &f.old
	}
	if !strings.HasSuffix(r.URL.Path, "/ingest") {
		missing := f.noIndex
		if isOld {
			missing = !f.hasOld
		}
		switch {
		case r.Method == "POST" && r.URL.Path == "/api/v1/indexes":
			f.noIndex = false
		case missing:
			w.WriteHeader(404)
		case r.Method == "DELETE" && isOld:
			f.hasOld, f.old = false, nil
		case r.Method == "DELETE":
			f.noIndex, f.docs = true, nil
		}
		fmt.Fprintf(w, `{"num_published_docs":%d}`, len(*docs))
		return
	}
	if f.posts++; f.refuse != nil && f.refuse(f.posts) {
		w.WriteHeader(400)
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
		if r.URL.Query().Get("commit") == "" { // 待つためだけに入れる1件は数えない
			*docs = append(*docs, d)
		}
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
		err := ingest(ctx, dir, idx, false, func(ctx context.Context, g *Ingestor, repair func(context.Context) (int64, error)) error {
			n, err := repair(ctx)
			if err != nil {
				return err
			}
			restored = n
			for _, e := range evs {
				_ = g.add(context.Background(), e.Raw)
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
	got, lines, err := r.findRepeated(context.Background())
	if err != nil || lines != 20002 {
		t.Fatal(lines, err)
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
	a := NewAdapter(&fakeSearch{hits: hits}, fakeDel{del.ID + del.PubKey: true, byOther.ID + b.PubKey: true}, nil)

	contents := func(f *filter) (out []string) {
		evs, _, err := a.search(context.Background(), f, time.Now())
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

// 記号の有無が違っても、本文の確認で落とさない。
func TestSearchIgnoresAccents(t *testing.T) {
	s := &flagSearch{}
	for _, text := range []string{"Você é bom", "voce e bom", "vocal"} {
		e := signed(t, keyA, 1, text)
		s.docs = append(s.docs, doc{ID: e.ID, RawEvent: string(e.Raw)})
	}
	for _, q := range []string{"voce", "VOCÊ", "você é"} {
		f, err := parseFilter(fmt.Appendf(nil, `{"search":%q}`, q))
		if err != nil {
			t.Fatal(err)
		}
		if got, _, err := NewAdapter(s, fakeDel{}, nil).search(context.Background(), f, time.Now()); err != nil || len(got) != 2 {
			t.Errorf("%s: %d notes (%v)", q, len(got), err)
		}
	}
}

func TestAdapterProtocol(t *testing.T) {
	ev := signed(t, keyA, 1, "ビットコイン <&>")
	fs := &fakeSearch{hits: []*Event{ev}}
	srv := httptest.NewServer(NewAdapter(fs, fakeDel{}, nil))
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
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) {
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
	for path, want := range map[string]string{"/": "text/html", "/app.js": "text/javascript", "/style.css": "text/css", "/icon.svg": "image/svg+xml", "/settings/": "text/html", "/settings/settings.js": "text/javascript", "/robots.txt": "text/plain", "/og.png": "image/png", "/about/": "text/html", "/about/about.css": "text/css", "/about/about.js": "text/javascript"} {
		code, h, _ := get(path, "*/*")
		if code != 200 || !strings.HasPrefix(h.Get("Content-Type"), want) || h.Get("Content-Security-Policy") != webCSP {
			t.Errorf("%s: %d %v", path, code, h)
		}
	}
	if code, _, _ := get("/none", "*/*"); code != 404 {
		t.Errorf("/none: %d", code)
	}
	for range 2 {
		if _, _, b := get("/stats", "*/*"); strings.TrimSpace(b) != `{"notes":7,"rebuilding":-1,"free_bytes":0,"now":0,"target":0,"relays":[{"url":"wss://a","from":1,"to":2,"enabled":true}],"version":""}` {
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

// ほかのサイトで動くクライアントも、リレーの情報を読める。設定には触れさせない。
func TestCORS(t *testing.T) {
	h := NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return webStats{}, nil }, nil)
	ask := func(method, path, accept string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, nil)
		r.Header.Set("Origin", "https://client.example")
		r.Header.Set("Accept", accept)
		if method == "OPTIONS" {
			r.Header.Set("Access-Control-Request-Method", "GET")
			r.Header.Set("Access-Control-Request-Headers", "x-client")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	names := []string{"Access-Control-Allow-Origin", "Access-Control-Allow-Headers", "Access-Control-Allow-Methods"}
	for _, w := range []*httptest.ResponseRecorder{ask("OPTIONS", "/", "*/*"), ask("GET", "/", "application/nostr+json")} {
		for _, name := range names {
			if w.Header().Get(name) == "" {
				t.Errorf("%d: %s is missing", w.Code, name)
			}
		}
	}
	if w := ask("OPTIONS", "/", "*/*"); w.Code != 204 || w.Body.Len() != 0 {
		t.Errorf("OPTIONS: %d %q", w.Code, w.Body)
	}
	for _, w := range []*httptest.ResponseRecorder{ask("OPTIONS", "/settings/config", "*/*"), ask("OPTIONS", "/stats", "*/*"), ask("GET", "/", "text/html"), ask("GET", "/stats", "*/*")} {
		for _, name := range names {
			if got := w.Header().Get(name); got != "" {
				t.Errorf("%s = %q", name, got)
			}
		}
	}
}

// ポートがほかで使われていれば、理由を返して終わる。
func TestPortInUse(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	t.Setenv("NOMI_LISTEN", ln.Addr().String())
	if err := serve(t.Context(), t.TempDir(), idx); !errors.Is(err, syscall.EADDRINUSE) {
		t.Errorf("serve = %v", err)
	}
}

func TestHiddenAndContact(t *testing.T) {
	spam, ok1, ok2, bad := signed(t, keyA, 1, "猫 宣伝"), signed(t, keyB, 1, "猫 1"), signed(t, keyB, 1, "猫 2"), signed(t, keyB, 1, "猫 消してほしい")
	npub, _ := nip19.EncodePublicKey(spam.PubKey)
	note, _ := nip19.EncodeNote(bad.ID)
	nevent, _ := nip19.EncodeEvent(bad.ID, nil, bad.PubKey)
	nprofile, _ := nip19.EncodeProfile(spam.PubKey, []string{"wss://a"})

	// 書き方の違いを揃える。
	got, err := checkHidden([]string{" " + npub, "", "nostr:" + nprofile, "https://njump.me/" + nevent, note, strings.ToUpper(bad.ID)})
	if want := []string{npub, note, bad.ID}; err != nil || !slices.Equal(got, want) {
		t.Errorf("checkHidden = %v (%v), want %v", got, err, want)
	}
	for _, s := range []string{"abc", "npub1xyz", "https://example.com/", "nsec1vl029mgpspedva04g90vltkh6fvh240zqtv9k0t9af8935ke9laqsnlfe5"} {
		if _, err := checkHidden([]string{s}); err == nil {
			t.Errorf("%s was accepted", s)
		}
	}
	if s, err := checkContact(strings.Repeat("猫", 200)); err != nil || len(s) != 600 { // バイト数ではなく文字数で数える
		t.Errorf("a contact of 200 characters: %v", err)
	}
	if _, err := checkContact("a\nb"); err == nil {
		t.Error("a two-line contact was accepted")
	}

	fs := &fakeSearch{hits: []*Event{spam, ok1, bad, ok2}}
	info := &site{}
	a := NewAdapter(fs, fakeDel{}, func() *site { return info })
	search := func() (out []string) {
		evs, _, err := a.search(context.Background(), &filter{Query: Query{Terms: []string{"猫"}}, limit: 10}, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range evs {
			out = append(out, e.Content)
		}
		return out
	}
	if got := search(); len(got) != 4 {
		t.Errorf("before hiding: %q", got)
	}
	info = newSite(settings{Hidden: []string{npub, note}})
	if got, want := search(), []string{"猫 1", "猫 2"}; !slices.Equal(got, want) {
		t.Errorf("after hiding: %q, want %q", got, want)
	}
	// 隠した投稿者の投稿で候補が埋まらないよう、検索の条件でも除く。
	if !slices.Equal(fs.last.NotAuthors, []string{spam.PubKey}) {
		t.Errorf("NotAuthors = %v", fs.last.NotAuthors)
	}

	for contact, want := range map[string][2]any{
		"": {nil, nil}, "a@example.com": {"mailto:a@example.com", nil}, "https://example.com/c": {"https://example.com/c", nil}, npub: {"nostr:" + npub, spam.PubKey},
		"https://njump.me/" + npub: {"https://njump.me/" + npub, spam.PubKey}, spam.PubKey: {"nostr:" + npub, spam.PubKey}, nprofile: {"nostr:" + npub, spam.PubKey},
		"https://example.com/" + spam.PubKey: {"https://example.com/" + spam.PubKey, nil}, note: {note, nil}, "猫に聞く": {"猫に聞く", nil},
	} {
		m := map[string]any{}
		newSite(settings{Contact: contact}).describe(m)
		if m["contact"] != want[0] || m["pubkey"] != want[1] {
			t.Errorf("contact %q: %v, want %v", contact, m, want)
		}
	}
}

type slowSearch struct{ running, most atomic.Int64 }

func (s *slowSearch) Search(ctx context.Context, _ Query, _, _ int) ([]Hit, error) {
	n := s.running.Add(1)
	defer s.running.Add(-1)
	for m := s.most.Load(); n > m && !s.most.CompareAndSwap(m, n); m = s.most.Load() {
	}
	return nil, sleep(ctx, 150*time.Millisecond)
}

// 公開したときに、混雑や1人の使いすぎで全体が止まらないようにする。
func TestPublicLimits(t *testing.T) {
	slow := &slowSearch{}
	a := NewAdapter(slow, fakeDel{}, nil)
	a.wait = 250 * time.Millisecond
	srv := httptest.NewServer(NewWeb(a, func(context.Context) (webStats, error) {
		return webStats{FreeBytes: 9, Target: 5, Contact: "npub1", Relays: []relayState{{progress: progress{URL: "wss://a"}, Error: "dial wss://a"}}}, nil
	}, nil))
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	dial := func(ip string) (*websocket.Conn, int) {
		h := http.Header{}
		if ip != "" {
			h.Set("CF-Connecting-IP", ip)
		}
		ws, res, err := websocket.Dial(ctx, srv.URL, &websocket.DialOptions{HTTPHeader: h})
		if err != nil {
			return nil, res.StatusCode
		}
		return ws, 101
	}
	// 同時に動く検索は上限までで、待ちきれなければ断る。
	var wg sync.WaitGroup
	var done, busy atomic.Int64
	for i := range 20 {
		wg.Go(func() {
			ws, _ := dial(fmt.Sprintf("192.0.2.%d", i))
			defer ws.CloseNow()
			_ = ws.Write(ctx, websocket.MessageText, []byte(`["REQ","s",{"search":"猫"}]`))
			_, b, err := ws.Read(ctx)
			switch {
			case err != nil:
				t.Error(err)
			case string(b) == `["EOSE","s"]`:
				done.Add(1)
			case strings.HasPrefix(string(b), `["CLOSED","s","rate-limited:`):
				busy.Add(1)
			default:
				t.Errorf("got %s", b)
			}
		})
	}
	wg.Wait()
	if slow.most.Load() != maxSearches || done.Load() < maxSearches || busy.Load() == 0 || done.Load()+busy.Load() != 20 {
		t.Errorf("at once %d, done %d, busy %d", slow.most.Load(), done.Load(), busy.Load())
	}
	// 1人の訪問者の接続は上限まで。IPv6は/64でまとめ、ほかの人とLAN内には影響しない。
	for i := range maxPerClient {
		ws, code := dial(fmt.Sprintf("2001:db8:1:2::%x", i+1))
		if code != 101 {
			t.Fatalf("connection %d: %d", i, code)
		}
		defer ws.CloseNow()
	}
	if _, code := dial("2001:db8:1:2:ffff::1"); code != 429 {
		t.Errorf("one too many: %d", code)
	}
	for _, ip := range []string{"2001:db8:1:3::1", ""} {
		if ws, code := dial(ip); code != 101 {
			t.Errorf("%q: %d", ip, code)
		} else {
			ws.CloseNow()
		}
	}

	get := func(path, ip string) (int, string) {
		req, _ := http.NewRequest("GET", srv.URL+path, nil)
		if ip != "" {
			req.Header.Set("CF-Connecting-IP", ip)
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, string(b)
	}
	// 外からは、転送先を間違えていても設定に触れない。
	for _, p := range []string{"/settings", "/settings/", "/Settings/config", "/settings/config", "/x/%2e%2e/settings/config", "//settings/config"} {
		if code, _ := get(p, "192.0.2.1"); code != 403 {
			t.Errorf("%s from outside: %d", p, code)
		}
	}
	if code, _ := get("/settings/", ""); code != 200 {
		t.Errorf("/settings/ from the LAN: %d", code)
	}
	if _, b := get("/stats", "192.0.2.1"); !strings.Contains(b, `"free_bytes":0`) || !strings.Contains(b, `"public":true`) || !strings.Contains(b, `"contact":"npub1"`) ||
		!strings.Contains(b, `"relays":[]`) || strings.Contains(b, "wss://a") {
		t.Errorf("/stats from outside: %s", b)
	}
	if _, b := get("/stats", ""); !strings.Contains(b, `"free_bytes":9`) || !strings.Contains(b, "wss://a") || strings.Contains(b, "public") {
		t.Errorf("/stats from the LAN: %s", b)
	}
}

func TestClientsForgotten(t *testing.T) {
	var c clients
	for i := range 2*maxConns + 10 {
		_, leave := c.join(fmt.Sprint(i))
		leave()
	}
	if len(c.seen) > 2*maxConns {
		t.Errorf("remembering %d visitors", len(c.seen))
	}
}

// 停電などで壊れたファイルがあっても、起動して、読める分は使う。
func TestBrokenFiles(t *testing.T) {
	dir := t.TempDir()
	fallback := settings{Relays: []string{"wss://a"}, Target: 7}
	for _, broken := range []string{"", "{", "\x00\x00\x00"} {
		if err := os.WriteFile(settingsFile(dir), []byte(broken), 0o644); err != nil {
			t.Fatal(err)
		}
		c, err := NewCollector(&Ingestor{}, dir, fallback)
		if err != nil || c.Settings().Target != 7 {
			t.Fatalf("%q: %+v (%v)", broken, c, err)
		}
		if len(currentWarnings()) != 1 {
			t.Errorf("%q: warnings = %q", broken, currentWarnings())
		}
		if kept, _ := filepath.Glob(settingsFile(dir) + ".broken-*"); len(kept) == 0 {
			t.Errorf("%q: the broken file was not kept", broken)
		}
		if err := c.Save(settings{Relays: []string{}, Target: 9}); err != nil || len(currentWarnings()) != 0 {
			t.Errorf("%q: after saving: %v, warnings = %q", broken, err, currentWarnings())
		}
		if s, err := loadSettings(dir, fallback); err != nil || s.Target != 9 {
			t.Errorf("%q: saved %+v (%v)", broken, s, err)
		}
	}

	frame := func(n int) (*RawWriter, string) {
		w, err := NewRawWriter(dir)
		if err != nil {
			t.Fatal(err)
		}
		for i := range 3 {
			if err := w.Append([]*Event{signed(t, keyA, 1, fmt.Sprint(n, "-", i))}); err != nil {
				t.Fatal(err)
			}
		}
		name := w.f.Name()
		w.Close()
		return w, name
	}
	_, first := frame(1)
	frame(2)
	good, _ := os.ReadFile(first)
	defer unwarn("raw")
	for name, c := range map[string]struct {
		body []byte
		want int // 傷のないファイルの3件を含む
	}{
		"末尾に0が続く":  {append(append([]byte{}, good...), make([]byte, 500)...), 6},
		"最後が0になった": {append(append([]byte{}, good[:len(good)-100]...), make([]byte, 100)...), 5},
		"末尾が切れた":   {good[:len(good)-5], 5},
		"先頭から読めない": {bytes.Repeat([]byte("x"), 300), 3},
		"空のファイル":   {nil, 3},
	} {
		if err := os.WriteFile(first, c.body, 0o644); err != nil {
			t.Fatal(err)
		}
		files, _ := RawFiles(dir)
		n := 0
		if err := ReadRaw(files, func([]byte) error { n++; return nil }); err != nil || n != c.want {
			t.Errorf("%s: read %d lines (%v), want %d", name, n, err, c.want)
		}
	}
	// 受け取る側の失敗は、壊れたファイルと取り違えない。
	files, _ := RawFiles(dir)
	stop := errors.New("stop")
	if err := ReadRaw(files, func([]byte) error { return stop }); !errors.Is(err, stop) {
		t.Errorf("callback error = %v", err)
	}
}

// 後から写した投稿で、元の投稿を隠せないようにする。
func TestSameText(t *testing.T) {
	old := signedAt(t, 1700000000, 1, "猫の名言です")
	copied := signed(t, keyB, 1, "猫の名言です")
	link1, link2 := signed(t, keyB, 1, "猫の写真 https://a.example/1"), signed(t, keyB, 1, "猫の写真 https://a.example/2")
	full := make([]*Event, 0, 12)
	for i := range 10 {
		full = append(full, signed(t, keyB, 1, fmt.Sprint("猫", i)))
	}
	for _, c := range []struct {
		name  string
		hits  []*Event
		limit int
		del   fakeDel
		want  []*Event
	}{
		{"古いほうを残す", []*Event{copied, old}, 10, nil, []*Event{old}},
		{"順番が逆でも同じ", []*Event{old, copied}, 10, nil, []*Event{old}},
		{"件数が埋まった後でも差し替える", []*Event{copied, link1, old}, 2, nil, []*Event{old, link1}},
		{"元の投稿が削除されていれば、写しを返す", []*Event{copied, old}, 10, fakeDel{old.ID + old.PubKey: true}, []*Event{copied}},
		{"リンク先だけが違えば、別の投稿", []*Event{link1, link2}, 10, nil, []*Event{link1, link2}},
		{"差し替えた分は、同じ投稿者の上限に数えない", append(append([]*Event{copied, old}, full...), link1), 20, nil, append([]*Event{old}, full...)},
	} {
		a := NewAdapter(&fakeSearch{hits: c.hits}, c.del, nil)
		got, _, err := a.search(context.Background(), &filter{Query: Query{Terms: []string{"猫"}}, limit: c.limit}, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		if !slices.EqualFunc(got, c.want, func(a, b *Event) bool { return a.ID == b.ID }) {
			var texts []string
			for _, e := range got {
				texts = append(texts, e.Content)
			}
			t.Errorf("%s: got %q", c.name, texts)
		}
	}
}

type countingSearch struct{ calls atomic.Int64 }

func (c *countingSearch) Search(_ context.Context, _ Query, from, size int) ([]Hit, error) {
	c.calls.Add(1)
	hits := make([]Hit, size)
	for i := range hits { // どれも条件に合わず、上限まで取り直させる
		hits[i] = Hit{ID: fmt.Sprint(from + i), RawEvent: `{"id":"` + strings.Repeat("a", 64) + `","pubkey":"` + strings.Repeat("b", 64) + `","content":"犬"}`}
	}
	return hits, nil
}

// 制限は、メッセージの数ではなく、Quickwitへの問い合わせの数で数える。
func TestSearchesAreCounted(t *testing.T) {
	cs := &countingSearch{}
	srv := httptest.NewServer(NewAdapter(cs, fakeDel{}, nil))
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	ws, _, err := websocket.Dial(ctx, srv.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()
	for i := range 40 {
		msg := fmt.Sprintf(`["REQ","%d",{"search":"a"},{"search":"b"},{"search":"c"},{"search":"d"},{"search":"e"}]`, i)
		if err := ws.Write(ctx, websocket.MessageText, []byte(msg)); err != nil {
			t.Fatal(err)
		}
	}
	for { // 時間が切れるまで受け取り続ける
		if _, _, err := ws.Read(ctx); err != nil {
			break
		}
	}
	// 最初にまとめて使える分と、3秒間に増える分。最後に同時に動いた検索の取り直しだけは、はみ出す。
	if n, most := cs.calls.Load(), int64(reqBurst+3*reqPerSec+slotsPerClient*maxRounds); n > most || n < reqBurst {
		t.Errorf("%d searches in 3 seconds, want at most %d", n, most)
	}
}

// 1人の訪問者が、全部の枠を使えないようにする。
func TestSlotsPerClient(t *testing.T) {
	a := NewAdapter(&fakeSearch{}, fakeDel{}, nil)
	a.wait = 50 * time.Millisecond
	one, other := newClient(), newClient()
	var leave []func()
	for i := range slotsPerClient {
		l := a.enter(context.Background(), one)
		if l == nil {
			t.Fatalf("search %d was refused", i)
		}
		leave = append(leave, l)
	}
	if a.enter(context.Background(), one) != nil {
		t.Error("one visitor took more than their share")
	}
	if l := a.enter(context.Background(), other); l == nil {
		t.Error("another visitor was refused")
	} else {
		l()
	}
	leave[0]()
	if a.enter(context.Background(), one) == nil {
		t.Error("a finished search did not free its slot")
	}
}

// リンクを貼られたときの画像は、開かれたアドレスの絶対URLで書く。
func TestLinkPreview(t *testing.T) {
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return webStats{}, nil }, nil))
	defer srv.Close()
	get := func(path, host string, header ...string) string {
		req, _ := http.NewRequest("GET", srv.URL+path, nil)
		req.Host = host
		for i := 0; i < len(header); i += 2 {
			req.Header.Set(header[i], header[i+1])
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		if res.StatusCode != 200 || res.Header.Get("Content-Security-Policy") != webCSP || strings.Contains(string(b), "{{") {
			t.Errorf("%s from %s: %d", path, host, res.StatusCode)
		}
		return string(b)
	}
	for _, c := range []struct {
		page string
		want []string
	}{
		{get("/", "search.example.com", "CF-Connecting-IP", "192.0.2.1"), []string{`content="https://search.example.com/og.png"`, `content="https://search.example.com/"`, `content="nomi - Nostrの全文検索"`, `src="app.js?v=dev"`, `href="style.css?v=dev"`}},
		{get("/?q=x", "umbrel.local:7777"), []string{`content="http://umbrel.local:7777/og.png"`}},
		{get("/about/", "a.example", "X-Forwarded-Proto", "https"), []string{`content="https://a.example/og.png"`, `content="https://a.example/about/"`, `content="nomiのしくみ"`, `src="about.js?v=dev"`, `href="about.css?v=dev"`}},
	} {
		for _, want := range c.want {
			if !strings.Contains(c.page, want) {
				t.Errorf("missing %s", want)
			}
		}
	}
	// 書き換えに使われないよう、ホスト名として読めないものは使わない。
	for _, host := range []string{`a"><script>`, "a b", "[::1]:7777"} {
		r := httptest.NewRequest("GET", "/", nil)
		r.Host = host
		if got := ogp(r); got != "" {
			t.Errorf("%q: %s", host, got)
		}
	}
}

// heldSearch は、取り消されるか、release が閉じられるまで返らない。語が「速い」ならすぐ返す。
type heldSearch struct {
	started, cancelled atomic.Int64
	release            chan struct{}
}

func (h *heldSearch) Search(ctx context.Context, q Query, _, _ int) ([]Hit, error) {
	if q.Terms[0] == "速い" {
		return nil, nil
	}
	h.started.Add(1)
	select {
	case <-ctx.Done():
		h.cancelled.Add(1)
		return nil, ctx.Err()
	case <-h.release:
		return nil, nil
	}
}

func eventually(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for range 300 {
		if ok() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Errorf("never happened: %s", what)
}

// 検索の間も受信を続け、CLOSE、同じIDのREQ、切断で検索をやめる。
func TestSearchIsCancelled(t *testing.T) {
	h := &heldSearch{release: make(chan struct{})}
	a := NewAdapter(h, fakeDel{}, nil)
	srv := httptest.NewServer(a)
	defer srv.Close()
	ctx, stop := context.WithTimeout(context.Background(), 10*time.Second)
	defer stop()
	ws, _, err := websocket.Dial(ctx, srv.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()
	send := func(msg string) {
		t.Helper()
		if err := ws.Write(ctx, websocket.MessageText, []byte(msg)); err != nil {
			t.Fatal(err)
		}
	}
	expect := func(want string) {
		t.Helper()
		if _, b, err := ws.Read(ctx); err != nil || !strings.HasPrefix(string(b), want) {
			t.Errorf("got %s (%v), want %s", b, err, want)
		}
	}
	send(`["REQ","a",{"search":"遅い"}]`)
	eventually(t, "the first search starts", func() bool { return h.started.Load() == 1 })
	send(`["REQ","b",{"search":"速い"}]`) // 前の検索を待たない
	expect(`["EOSE","b"]`)
	send(`["CLOSE","a"]`)
	eventually(t, "CLOSE cancels", func() bool { return h.cancelled.Load() == 1 })

	send(`["REQ","a",{"search":"遅い"}]`)
	eventually(t, "the second search starts", func() bool { return h.started.Load() == 2 })
	send(`["REQ","a",{"search":"速い"}]`) // 置き換えた検索の返事だけが届く
	expect(`["EOSE","a"]`)
	send(`["REQ","a",{"search":"遅い"}]`)
	eventually(t, "the third search starts", func() bool { return h.started.Load() == 3 })
	send(`["REQ","a",{}]`) // 読めないREQでも、前の検索は残さない
	expect(`["CLOSED","a","unsupported`)
	eventually(t, "replacing cancels", func() bool { return h.cancelled.Load() == 3 })

	send(`["REQ","c",{"search":"遅い"},{"search":"遅い"}]`)
	eventually(t, "the last search starts", func() bool { return h.started.Load() == 4 })
	ws.CloseNow()
	eventually(t, "a disconnect cancels", func() bool { return h.cancelled.Load() == 4 && a.conns.Load() == 0 && len(a.slots) == 0 })
	if n := h.started.Load(); n != 4 {
		t.Errorf("%d searches started, want 4: a filter was searched after the disconnect", n)
	}
}

// 1つの接続が溜められる検索には上限がある。
func TestPendingSearches(t *testing.T) {
	h := &heldSearch{release: make(chan struct{})}
	srv := httptest.NewServer(NewAdapter(h, fakeDel{}, nil))
	defer srv.Close()
	ctx, stop := context.WithTimeout(context.Background(), 10*time.Second)
	defer stop()
	ws, _, err := websocket.Dial(ctx, srv.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()
	for i := range maxPending + 1 {
		if err := ws.Write(ctx, websocket.MessageText, fmt.Appendf(nil, `["REQ","s%d",{"search":"遅い"}]`, i)); err != nil {
			t.Fatal(err)
		}
	}
	if _, b, err := ws.Read(ctx); err != nil || string(b) != fmt.Sprintf(`["CLOSED","s%d","rate-limited: too many searches at once"]`, maxPending) {
		t.Errorf("got %s (%v)", b, err)
	}
	close(h.release)
}

// Quickwitが返事をしないとき、同時に来た要求を1つずつ待たせない。
func TestStatsWhileStuck(t *testing.T) {
	var calls atomic.Int64
	var broken atomic.Bool
	broken.Store(true)
	get := cacheStats(func(context.Context) (webStats, error) {
		calls.Add(1)
		time.Sleep(200 * time.Millisecond)
		if broken.Load() {
			return webStats{}, errors.New("stuck")
		}
		return webStats{Notes: 7}, nil
	}, 100*time.Millisecond)
	ask := func(n int) (failed int64) {
		var bad atomic.Int64
		var wg sync.WaitGroup
		for range n {
			wg.Go(func() {
				if _, err := get(context.Background()); err != nil {
					bad.Add(1)
				}
			})
		}
		wg.Wait()
		return bad.Load()
	}
	began := time.Now()
	if failed := ask(20); failed != 20 || calls.Load() != 1 || time.Since(began) > time.Second {
		t.Errorf("%d of 20 failed after %d calls and %v", failed, calls.Load(), time.Since(began))
	}
	if ask(1); calls.Load() != 1 {
		t.Error("a failure was not remembered")
	}
	broken.Store(false)
	time.Sleep(150 * time.Millisecond)
	if failed := ask(5); failed != 0 {
		t.Errorf("%d failed after it recovered", failed)
	}
	broken.Store(true) // 短い不調の間は、前の値を返す
	time.Sleep(150 * time.Millisecond)
	if st, err := get(context.Background()); err != nil || st.Notes != 7 {
		t.Errorf("during a hiccup: %+v (%v)", st, err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	time.Sleep(150 * time.Millisecond)
	if _, err := get(ctx); err == nil {
		t.Error("a visitor who left was answered")
	}
}

// 取り込みが止まっている間に、大きなイベントを溜め込まない。
func TestQueueIsBounded(t *testing.T) {
	g := NewIngestor(nil, nil, nil)
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	for range 100 {
		if err := g.add(ctx, make([]byte, maxEventBytes+1)); err != nil {
			t.Fatal(err)
		}
	}
	if len(g.in) != 0 || g.Invalid.Load() != 100 {
		t.Errorf("queued %d oversized events", len(g.in))
	}
	total := 0
	for g.add(ctx, make([]byte, maxEventBytes)) == nil {
		total += maxEventBytes
	}
	if total != queueBytes {
		t.Errorf("queued %d bytes, want %d", total, queueBytes)
	}
}

// ディスクの空きが足りない間は取り込みを止め、戻ったら続きから保存する。
func TestDiskFull(t *testing.T) {
	every := spaceWait
	defer func() { spaceWait = every }()
	spaceWait = 10 * time.Millisecond
	defer unwarn("disk")
	qs := httptest.NewServer(&fakeQuickwit{})
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := NewRawWriter(dir)
	defer raw.Close()
	var free atomic.Uint64
	free.Store(pauseBytes - 1)
	run := func(kv *KV) (*Ingestor, chan struct{}, chan error) {
		g, stop, done := NewIngestor(kv, raw, idx), make(chan struct{}), make(chan error, 1)
		g.keep, g.stopping = true, stop
		g.free = func() (uint64, error) { return free.Load(), nil }
		go func() { done <- g.Run(context.Background()) }()
		_ = g.add(context.Background(), signed(t, keyA, 1, "満杯の間に届いた").Raw)
		_ = push(context.Background(), g.in, item{cp: &checkpoint{'h', "wss://a", 100}})
		return g, stop, done
	}
	g, stop, done := run(kv)
	eventually(t, "a warning is shown", func() bool { return len(currentWarnings()) == 1 })
	free.Store(resumeBytes - 1) // 少し戻っただけでは、再開と停止を繰り返さないように待つ
	time.Sleep(50 * time.Millisecond)
	if _, ok, _ := kv.Checkpoint('h', "wss://a"); ok || g.Notes.Load() != 0 {
		t.Error("something was stored while the disk was full")
	}
	free.Store(resumeBytes)
	eventually(t, "ingestion resumes", func() bool { at, _, _ := kv.Checkpoint('h', "wss://a"); return at == 100 && g.Notes.Load() == 1 })
	if w := currentWarnings(); len(w) != 0 {
		t.Errorf("warnings = %q", w)
	}
	close(g.in)
	if err := <-done; err != nil {
		t.Error(err)
	}

	// 止まっている間でも、終了の合図で終われる。
	free.Store(0)
	_, stop, done = run(kv)
	eventually(t, "a warning is shown again", func() bool { return len(currentWarnings()) == 1 })
	close(stop)
	if err := <-done; !errors.Is(err, context.Canceled) {
		t.Errorf("stopped with %v", err)
	}
	kv.Close()

	// 満杯のまま起動したときは読み取り専用で開き、空きが戻ったら起動し直す。
	if kv, err = OpenKVReadOnly(dir); err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	if _, err := OpenKV(dir); err == nil || !strings.Contains(err.Error(), "別のnomi") {
		t.Errorf("opened twice: %v", err)
	}
	if ok, err := kv.Seen(signed(t, keyA, 1, "x").ID); ok || err != nil {
		t.Errorf("read only: %v (%v)", ok, err)
	}
	_, stop, done = run(kv)
	defer close(stop)
	time.Sleep(30 * time.Millisecond)
	free.Store(resumeBytes)
	if err := <-done; err == nil || errors.Is(err, context.Canceled) {
		t.Errorf("read only: ended with %v", err)
	}
}

// Quickwitが投入を断っても、serveは終わらない。元データには1回だけ書く。
func TestIngestIsRetried(t *testing.T) {
	defer unwarn("ingest")
	var refuse atomic.Bool
	refuse.Store(true)
	qw := &fakeQuickwit{}
	qs := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if refuse.Load() && strings.HasSuffix(r.URL.Path, "/ingest") {
			http.Error(w, "no", http.StatusBadRequest)
			return
		}
		qw.ServeHTTP(w, r)
	}))
	defer qs.Close()
	idx, _ := NewIndex(qs.URL, Bigram)
	for _, keep := range []bool{false, true} {
		dir := t.TempDir()
		kv, err := OpenKV(dir)
		if err != nil {
			t.Fatal(err)
		}
		defer kv.Close()
		raw, _ := NewRawWriter(dir)
		defer raw.Close()
		g, done := NewIngestor(kv, raw, idx), make(chan error, 1)
		g.keep = keep
		refuse.Store(true)
		go func() { done <- g.Run(context.Background()) }()
		_ = g.add(context.Background(), signed(t, keyA, 1, "断られる").Raw)
		if !keep {
			if err := <-done; err == nil {
				t.Error("a command hid the failure")
			}
			continue
		}
		eventually(t, "a warning is shown", func() bool { return len(currentWarnings()) == 1 })
		refuse.Store(false)
		eventually(t, "it is stored", func() bool { return g.Notes.Load() == 1 && len(currentWarnings()) == 0 })
		close(g.in)
		<-done
		files, _ := RawFiles(dir)
		lines := 0
		_ = ReadRaw(files, func([]byte) error { lines++; return nil })
		if lines != 1 {
			t.Errorf("%d lines in the raw files, want 1", lines)
		}
	}
}

// Pebbleが落ちるのに使う経路でも、満杯だったことがわかる。
func TestFatalKeepsTheCause(t *testing.T) {
	defer func() {
		if err := openError(recover().(error)); !errors.Is(err, syscall.ENOSPC) || !strings.Contains(err.Error(), "空きがない") {
			t.Errorf("got %v", err)
		}
	}()
	quietLogger{}.Fatalf("%s", fmt.Errorf("MANIFEST: %w", syscall.ENOSPC))
}

// 画像は、決めた中継サーバーからだけ読み込む。
func TestImageServer(t *testing.T) {
	for s, ok := range map[string]bool{
		"": true, "https://img.example.com/image/": true, "https://img.example.com:8443/": true,
		"http://img.example.com/image/": false, "https://img.example.com/image": false, "https://a.example/ https://b.example/": false,
		"https://a.example/;script-src *": false, `https://a.example/"><script>/`: false, "https://*.example/": false,
	} {
		if got, err := imageServer(s); (err == nil) != ok || (ok && got != s) || (!ok && got != "") {
			t.Errorf("%q: %q (%v)", s, got, err)
		}
	}
	const base = "https://img.example.com/image/"
	for _, set := range []string{"", base} {
		t.Setenv("NOMI_IMAGE_OPTIMIZER", set)
		h := NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return webStats{}, nil }, nil)
		for _, path := range []string{"/", "/about/"} {
			w := httptest.NewRecorder()
			h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
			allowed := strings.Contains(w.Header().Get("Content-Security-Policy"), "img-src 'self' "+base+";")
			if want := set != "" && path == "/"; allowed != want {
				t.Errorf("%q %s: images allowed = %v", set, path, allowed)
			}
			if path == "/" && !strings.Contains(w.Body.String(), `<meta name="images" content="`+set+`">`) {
				t.Errorf("%q: the page does not know the server", set)
			}
		}
	}
}

// 転送された投稿は、設定したときだけ除く。大半が転送でも、残りで件数を埋める。
func TestHideBridged(t *testing.T) {
	bridged := func(i int) *Event {
		return signed(t, keyB, 1, fmt.Sprint("猫の転送", i), nostr.Tag{"proxy", fmt.Sprint("https://example.com/", i), "activitypub"})
	}
	var hits []*Event
	for i := range 40 {
		hits = append(hits, bridged(i))
	}
	hits = append(hits, signed(t, keyA, 1, "猫1"), signed(t, keyA, 1, "猫2"))
	for _, c := range []struct {
		search   string
		operator bool
		hide     bool
	}{{"猫", false, false}, {"猫", true, true}, {"猫 bridged:false", false, true}, {"猫 bridged:true", false, false}, {"猫 protocol:nostr", false, true}, {"猫 protocol:nostr protocol:activitypub", false, false}} {
		hide := c.hide
		a := NewAdapter(&fakeSearch{hits: hits}, fakeDel{}, func() *site { return newSite(settings{HideBridged: c.operator}) })
		f, err := parseFilter(fmt.Appendf(nil, `{"search":%q,"limit":10}`, c.search))
		if err != nil || !slices.Equal(f.Terms, []string{"猫"}) {
			t.Fatalf("%s: terms = %q (%v)", c.search, f.Terms, err)
		}
		got, _, err := a.search(context.Background(), f, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		for _, e := range got {
			if e.Bridged() {
				n++
			}
		}
		if hide && (n != 0 || len(got) != 2) || !hide && n == 0 {
			t.Errorf("%+v: %d of %d are bridged", c, n, len(got))
		}
	}
	s, err := settings{Relays: []string{"wss://a"}, HideBridged: true}.check()
	if err != nil || !s.HideBridged {
		t.Errorf("the setting was dropped: %+v (%v)", s, err)
	}
}

// 範囲を広げて探す途中で時間が切れても、見つかった分は返す。
func TestPartialResults(t *testing.T) {
	first := []Hit{}
	for i := range 20 {
		e := signed(t, keyA, 1, fmt.Sprint("猫", i), nostr.Tag{"proxy", "https://example.com/", "rss"})
		if i == 0 {
			e = signed(t, keyA, 1, "猫だけ")
		}
		first = append(first, Hit{ID: e.ID, RawEvent: string(e.Raw)})
	}
	slow := searchFunc(func(ctx context.Context, from, size int) ([]Hit, error) {
		if from == 0 {
			return first[:size], nil
		}
		<-ctx.Done()
		return nil, fmt.Errorf("quickwit: %w", ctx.Err())
	})
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	f := &filter{Query: Query{Terms: []string{"猫"}}, limit: 10, hideBridged: true}
	if got, _, err := NewAdapter(slow, fakeDel{}, nil).search(ctx, f, time.Now()); err != nil || len(got) != 1 {
		t.Errorf("got %d notes (%v), want 1", len(got), err)
	}
	// 何も見つからないうちに時間が切れたら、失敗として伝える。
	none := searchFunc(func(ctx context.Context, _, _ int) ([]Hit, error) { <-ctx.Done(); return nil, ctx.Err() })
	if _, _, err := NewAdapter(none, fakeDel{}, nil).search(ctx, f, time.Now()); err == nil {
		t.Error("a timeout looked like an empty result")
	}
}

type searchFunc func(ctx context.Context, from, size int) ([]Hit, error)

func (f searchFunc) Search(ctx context.Context, _ Query, from, size int) ([]Hit, error) {
	return f(ctx, from, size)
}

var japanese = regexp.MustCompile(`[\p{Hiragana}\p{Katakana}\p{Han}]+`)

func TestLangOf(t *testing.T) {
	for _, c := range []struct{ url, cookie, accept, want string }{
		{"/", "", "", "ja"}, {"/", "", "*", "ja"}, {"/", "", "ja,en-US;q=0.9", "ja"}, {"/", "", "en-US,en;q=0.9,ja;q=0.8", "en"},
		{"/", "", "fr-FR,fr;q=0.9", "en"}, {"/", "", "fr,ja;q=0.5", "ja"}, {"/", "", ";;;", "ja"},
		{"/", "en", "ja", "en"}, {"/", "xx", "ja", "ja"}, {"/?lang=ja", "en", "en", "ja"}, {"/?lang=xx", "", "en", "en"},
	} {
		r := httptest.NewRequest("GET", c.url, nil)
		r.Header.Set("Accept-Language", c.accept)
		if c.cookie != "" {
			r.AddCookie(&http.Cookie{Name: "lang", Value: c.cookie})
		}
		if got := langOf(r); got != c.want {
			t.Errorf("%+v: %s", c, got)
		}
	}
}

// どの画面も、日本語と英語のどちらかだけで出す。訳し忘れもここで見つける。
func TestPagesInBothLanguages(t *testing.T) {
	shared := webStats{Warnings: []string{"[[警告||warning]]"}, Relays: []relayState{{Error: "rejected: [[警告||warning]] 1m0s"}}}
	h := NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return shared, nil }, nil)
	get := func(path, accept string) (string, http.Header) {
		r := httptest.NewRequest("GET", path, nil)
		r.Header.Set("Accept-Language", accept)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 200 {
			t.Errorf("%s: %d", path, w.Code)
		}
		return w.Body.String(), w.Header()
	}
	for _, path := range []string{"/", "/about/", "/settings/"} {
		ja, head := get(path, "ja")
		en, _ := get(path, "en")
		if !strings.Contains(ja, `<html lang="ja">`) || !strings.Contains(en, `<html lang="en">`) || head.Get("Vary") == "" {
			t.Errorf("%s: the language is not marked", path)
		}
		for _, page := range []string{ja, en} {
			if strings.Contains(page, "[[") || strings.Contains(page, "||") || strings.Contains(page, "]]") || strings.Contains(page, "{{") {
				t.Errorf("%s: markup is left in the page", path)
			}
		}
		_, body, _ := strings.Cut(en, `twitter:card`) // リンクのプレビューは、URLで選んだときだけ英語にする
		for _, left := range japanese.FindAllString(body, -1) {
			if !slices.Contains([]string{"日本語", "東京都", "東京", "京都", "の天気", "から", "へ"}, left) {
				t.Errorf("%s: not translated: %s", path, left)
			}
		}
	}
	for accept, want := range map[string]string{"ja": "警告", "en": "warning"} {
		if body, _ := get("/stats", accept); !strings.Contains(body, `"warnings":["`+want+`"]`) || !strings.Contains(body, `"error":"rejected: `+want+` 1m0s"`) {
			t.Errorf("%s: %s", accept, body)
		}
	}
	page, head := get("/?lang=en", "ja")
	for _, want := range []string{`content="nomi - Full-text search for Nostr"`, `/og.png?lang=en"`, `content="http://example.com/?lang=en"`} {
		if !strings.Contains(page, want) {
			t.Errorf("/?lang=en: missing %s", want)
		}
	}
	if !strings.HasPrefix(head.Get("Set-Cookie"), "lang=en;") {
		t.Errorf("cookie = %q", head.Get("Set-Cookie"))
	}
	if page, _ := get("/", "en"); !strings.Contains(page, `og:title" content="nomi - Nostrの全文検索"`) {
		t.Error("the preview depends on who reads it")
	}
	a, _ := get("/og.png", "en")
	b, _ := get("/og.png?lang=en", "ja")
	if a == b || !strings.HasPrefix(b, "\x89PNG") {
		t.Error("the English preview image is not served")
	}
}

// スクリプトの文と、サーバーが返すエラーも両方の言語を持つ。
func TestMessagesInBothLanguages(t *testing.T) {
	comment := regexp.MustCompile(`(^|\s)//.*|/\*.*?\*/`)
	for _, name := range []string{"web/app.js", "web/settings/settings.js", "web/about/about.js"} {
		b, err := webFiles.ReadFile(name)
		if err != nil {
			t.Fatal(err)
		}
		for i, line := range strings.Split(string(b), "\n") {
			if line = comment.ReplaceAllString(line, ""); japanese.MatchString(line) && !strings.Contains(line, "tr(") && !strings.Contains(line, "? tr(") {
				t.Errorf("%s:%d: not translated: %s", name, i+1, line)
			}
		}
	}
	many := make([]string, 1001)
	for i := range many {
		many[i] = fmt.Sprintf("%064x", i+1)
	}
	relays := make([]string, maxRelays+1)
	for i := range relays {
		relays[i] = fmt.Sprintf("wss://r%d.example", i)
	}
	for _, s := range []settings{{Target: -1}, {Relays: []string{"x"}}, {Relays: relays}, {Contact: strings.Repeat("a", 201)}, {Hidden: many}, {Hidden: []string{"zzz"}}} {
		_, err := s.check()
		if err == nil {
			t.Errorf("%+v was accepted", s)
			continue
		}
		ja, en := inLang(err.Error(), "ja"), inLang(err.Error(), "en")
		if !japanese.MatchString(ja) || japanese.MatchString(en) || strings.ContainsAny(ja+en, "[]|") || strings.Contains(ja+en, "%!") {
			t.Errorf("%q / %q", ja, en)
		}
	}
}

// 時報のように数字だけ違うものは、同じ人の3回目から印を付ける。
func TestRepeats(t *testing.T) {
	r := newRepeats()
	flags := func(e *Event) []string { return entries([]*Event{e}, r)[0].flags }
	for i := range 5 {
		want := []string(nil)
		if i >= 2 {
			want = []string{flagRepeat}
		}
		if got := flags(signed(t, keyA, 1, fmt.Sprintf("%d時をお知らせします", i))); !slices.Equal(got, want) {
			t.Errorf("time signal %d: %q", i, got)
		}
	}
	for i := range 5 { // 短いあいさつは、別の人どうしなら区別する
		key := fmt.Sprintf("%064x", i+10)
		if got := flags(signed(t, key, 1, "おはよう")); got != nil {
			t.Errorf("greeting by author %d: %q", i, got)
		}
		got := flags(signed(t, key, 1, "いま話題のお得な情報はこちらからどうぞ"))
		if want := i >= 2; slices.Contains(got, flagRepeat) != want {
			t.Errorf("copied text by author %d: %q", i, got)
		}
	}
	if got := flags(signed(t, keyB, 1, "転送", nostr.Tag{"proxy", "https://example.com/", "rss"})); !slices.Equal(got, []string{flagBridged, "protocol:rss"}) {
		t.Errorf("bridged: %q", got)
	}
	if got := entries([]*Event{signed(t, keyA, 1, "https://example.com/a.jpg"), signed(t, keyA, 5, "x")}, r); len(got) != 0 {
		t.Errorf("%d notes that no search can find", len(got))
	}
	// 記憶を入れ替えても、直前までの分は覚えている。
	r.n = repeatWindow
	if got := flags(signed(t, keyA, 1, "9時をお知らせします")); !slices.Contains(got, flagRepeat) {
		t.Error("forgot at the turn of the window")
	}
	wrong := 0
	for i := range 20000 {
		if r.seen(entry{Event: &Event{Event: nostr.Event{PubKey: "x", Content: fmt.Sprintf("%x", sha256.Sum256([]byte{byte(i), byte(i >> 8)}))}}, text: strings.Repeat("あ", i%7) + string(rune('一'+i))}) {
			wrong++
		}
	}
	if wrong > 5 {
		t.Errorf("%d of 20000 different notes were taken for repeats", wrong)
	}
}

// flagSearch は印の付いた索引のふりをする。
type flagSearch struct {
	docs    []doc
	queries []Query
}

func (s *flagSearch) HasFlags() bool { return true }

func (s *flagSearch) Search(_ context.Context, q Query, from, size int) (hits []Hit, err error) {
	s.queries = append(s.queries, q)
	has := func(d doc, flags []string) bool {
		return slices.ContainsFunc(flags, func(f string) bool { return slices.Contains(d.Flags, f) })
	}
	for _, d := range s.docs {
		all := !slices.ContainsFunc(q.Flags, func(f string) bool { return !slices.Contains(d.Flags, f) })
		if all && !has(d, q.NotFlags) && (len(q.Protocols) == 0 || has(d, []string{flagBridged})) {
			hits = append(hits, Hit{ID: d.ID, RawEvent: d.RawEvent})
		}
	}
	hits = hits[min(from, len(hits)):]
	return hits[:min(size, len(hits))], nil
}

// くり返しは後回しにするが、見つからなくはしない。
func TestRepeatsComeLast(t *testing.T) {
	s := &flagSearch{}
	var ids []string
	add := func(e *Event, flags ...string) {
		s.docs = append(s.docs, doc{ID: e.ID, RawEvent: string(e.Raw), Flags: flags})
		ids = append(ids, e.ID)
	}
	for i := range 8 {
		add(signed(t, keyB, 1, fmt.Sprint("猫の時報", i)), flagRepeat)
	}
	add(signed(t, keyA, 1, "猫の転送", nostr.Tag{"proxy", "x", "rss"}), flagBridged)
	add(signed(t, keyA, 1, "猫だ"))
	search := func(f *filter) (out []int) {
		t.Helper()
		s.queries = nil
		f.Terms = []string{"猫"}
		got, _, err := NewAdapter(s, fakeDel{}, nil).search(context.Background(), f, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range got {
			out = append(out, slices.Index(ids, e.ID))
		}
		return out
	}
	if got := search(&filter{limit: 2}); !slices.Equal(got, []int{8, 9}) || len(s.queries) != 1 {
		t.Errorf("enough notes: %v in %d queries", got, len(s.queries))
	}
	if got := search(&filter{limit: 4, hideBridged: true}); !slices.Equal(got, []int{9, 0, 1, 2}) {
		t.Errorf("filled up with repeats: %v", got)
	}
	if got := search(&filter{limit: 3, Query: Query{Authors: []string{"x"}}}); !slices.Equal(got, []int{0, 1, 2}) {
		t.Errorf("one author: %v", got)
	}
}

// 古い索引で検索を続けながら新しい索引を作り、できたら入れ替える。
func TestRenewIndex(t *testing.T) {
	retry := renewRetry
	defer func() { renewRetry = retry }()
	renewRetry = 5 * time.Millisecond
	defer unwarn("renew")
	const many = 3 * batchEvents // 3回に分けて入る
	ctx := context.Background()
	dir := t.TempDir()
	raw, _ := NewRawWriter(dir)
	var evs []*Event
	for i := range many {
		id := fmt.Sprintf("%x", sha256.Sum256([]byte{byte(i), byte(i >> 8), 1}))
		evs = append(evs, &Event{Raw: fmt.Appendf(nil, `{"id":"%s","pubkey":"%064x","created_at":1700000000,"kind":1,"tags":[],"content":"昔の投稿%c","sig":""}`, id, i, rune('一'+i))})
	}
	if err := raw.Append(append(evs, evs[3])); err != nil {
		t.Fatal(err)
	}
	raw.Close()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	qw := &fakeQuickwit{hasOld: true, noIndex: true, old: make([]doc, many)}
	srv := httptest.NewServer(qw)
	defer srv.Close()
	var free atomic.Uint64
	// openは、起動し直したときと同じように始める。
	open := func() *Ingestor {
		t.Helper()
		idx, _ := NewIndex(srv.URL, Bigram)
		if created, err := idx.Ensure(ctx); err != nil || created || idx.ID() != "kind1-bigram" {
			t.Fatalf("using %s, created = %v (%v)", idx.ID(), created, err)
		}
		w, _ := NewRawWriter(dir)
		g := NewIngestor(kv, w, idx)
		g.free = func() (uint64, error) { return free.Load(), nil }
		if err := g.resumeRenewal(ctx); err != nil {
			t.Fatal(err)
		}
		return g
	}
	live := func(g *Ingestor, text string) *Event {
		t.Helper()
		e := signed(t, keyA, 1, text)
		if err := g.flush(ctx, []item{{raw: e.Raw}}); err != nil {
			t.Fatal(err)
		}
		return e
	}
	count := func(id string) (old, now int) {
		qw.Lock()
		defer qw.Unlock()
		for _, d := range qw.old {
			if d.ID == id {
				old++
				if d.Flags != nil {
					t.Error("the old index was given flags")
				}
			}
		}
		for _, d := range qw.docs {
			if d.ID == id {
				now++
			}
		}
		return old, now
	}

	// 空きが足りなければ始めず、足りない分を知らせる。
	g := open()
	short, stop := context.WithTimeout(ctx, 50*time.Millisecond)
	g.keepIndexCurrent(short, dir)
	stop()
	if w := currentWarnings(); len(w) != 1 || !strings.Contains(inLang(w[0], "en"), "about 15 GB more") || !qw.noIndex || g.renewing() {
		t.Errorf("no room: warnings = %q", w)
	}

	// 途中で止まる。2回目の投入から先は断られる。
	free.Store(renewWork + renewFloor)
	qw.posts, qw.refuse = 0, func(n int) bool { return n == 2 }
	if err := g.renewIndex(ctx, dir); err == nil {
		t.Fatal("the renewal went on past a failure")
	}
	qw.refuse = nil
	if !g.idx.outdated() || len(qw.docs) != batchEvents {
		t.Errorf("stopped with %d notes in the new index", len(qw.docs))
	}
	during := live(g, "入れ替え中に届いた")
	if old, now := count(during.ID); old != 1 || now != 1 {
		t.Errorf("during the renewal: %d in the old index, %d in the new", old, now)
	}

	// 起動し直すと続きから行う。それまでに届いた投稿も両方に入る。
	g = open()
	if !g.renewing() {
		t.Error("the renewal was forgotten")
	}
	resumed := live(g, "起動し直した後に届いた")
	g.keepIndexCurrent(ctx, dir)
	if g.idx.outdated() || g.renewing() || qw.hasOld || renewed.Load() != -1 || len(currentWarnings()) != 0 {
		t.Errorf("not finished: using %s, old index = %v, warnings = %q", g.idx.ID(), qw.hasOld, currentWarnings())
	}
	after := live(g, "入れ替えた後に届いた")
	seen := map[string]int{}
	for _, d := range qw.docs {
		seen[d.ID]++
	}
	if len(seen) != many+3 || len(qw.docs) != many+3 {
		t.Errorf("%d notes (%d different), want %d", len(qw.docs), len(seen), many+3)
	}
	for _, e := range []*Event{during, resumed, after} {
		if seen[e.ID] != 1 {
			t.Errorf("%s: %d times in the new index", e.Content, seen[e.ID])
		}
	}
	idx, _ := NewIndex(srv.URL, Bigram)
	if created, err := idx.Ensure(ctx); err != nil || created || idx.outdated() {
		t.Errorf("after a restart: using %s, created = %v (%v)", idx.ID(), created, err)
	}
	for _, edge := range []byte{'m', 'n'} {
		if _, ok, _ := kv.Checkpoint(edge, idx.ID()); ok {
			t.Errorf("mark %c is left", edge)
		}
	}
}

// 入れた分が遅れて検索に出ても、欠けているとは判断しない。
func TestRenewWaitsForLateNotes(t *testing.T) {
	asked := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		docs := 100
		if strings.Contains(r.URL.Path, fmt.Sprint("-v", indexVersion)) {
			if asked++; asked < 3 {
				docs = 60
			}
		}
		fmt.Fprintf(w, `{"num_published_docs":%d}`, docs)
	}))
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	idx.version.Store(indexVersion - 1)
	was, now, err := (&Ingestor{idx: idx}).compareSizes(context.Background(), idx.latest())
	if err != nil || was.Docs != 100 || now.Docs != 100 || asked != 3 {
		t.Errorf("%d and %d notes after asking %d times (%v)", was.Docs, now.Docs, asked, err)
	}
}

// 元データが欠けていて件数が大きく減るなら、今の索引を使い続ける。
func TestRenewKeepsTheBetterIndex(t *testing.T) {
	defer unwarn("renew")
	defer func(d time.Duration) { renewSettle = d }(renewSettle)
	renewSettle = 0
	dir := t.TempDir()
	kv, err := OpenKV(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	raw, _ := NewRawWriter(dir)
	if err := raw.Append([]*Event{signed(t, keyA, 1, "残っていた1件")}); err != nil {
		t.Fatal(err)
	}
	qw := &fakeQuickwit{hasOld: true, noIndex: true, old: make([]doc, 100)}
	srv := httptest.NewServer(qw)
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	if _, err := idx.Ensure(context.Background()); err != nil {
		t.Fatal(err)
	}
	g := NewIngestor(kv, raw, idx)
	g.free = func() (uint64, error) { return 1 << 40, nil }
	g.keepIndexCurrent(context.Background(), dir)
	if !idx.outdated() || !qw.hasOld || !qw.noIndex || g.renewing() || len(currentWarnings()) != 1 {
		t.Errorf("using %s, new index left = %v, warnings = %q", idx.ID(), !qw.noIndex, currentWarnings())
	}
}

// protocol: で、転送元のプロトコルを選べる。
func TestProtocol(t *testing.T) {
	s := &flagSearch{}
	var ids []string
	add := func(text, protocol string, flags ...string) {
		tags := nostr.Tags{}
		if protocol != "" {
			tags = append(tags, nostr.Tag{"proxy", "https://example.com/", protocol})
			flags = append(flags, flagBridged)
		}
		e := signed(t, keyA, 1, text, tags...)
		s.docs = append(s.docs, doc{ID: e.ID, RawEvent: string(e.Raw), Flags: flags})
		ids = append(ids, e.ID)
	}
	add("猫0", "")
	add("猫1", "activitypub")
	add("猫2", "atproto")
	add("猫3", "ActivityPub", flagRepeat)
	add("猫4", "", flagRepeat)
	for search, want := range map[string][]int{
		"猫":                                    {0, 1, 2, 3, 4},
		"猫 protocol:nostr":                     {0, 4},
		"猫 protocol:activitypub":               {1, 3},
		"protocol:ActivityPub 猫":               {1, 3},
		"猫 protocol:atproto protocol:nostr":    {0, 2, 4},
		"猫 protocol:rss":                       nil,
		"猫 protocol:activitypub bridged:false": nil,
	} {
		f, err := parseFilter(fmt.Appendf(nil, `{"search":%q,"limit":20}`, search))
		if err != nil {
			t.Fatal(err)
		}
		got, _, err := NewAdapter(s, fakeDel{}, nil).search(context.Background(), f, time.Now())
		if err != nil {
			t.Fatal(err)
		}
		var at []int
		for _, e := range got {
			at = append(at, slices.Index(ids, e.ID))
		}
		if !slices.Equal(at, want) {
			t.Errorf("%s: %v, want %v (terms %q)", search, at, want, f.Terms)
		}
	}
	// 運営者が除いているなら、選んでも出ない。
	f, _ := parseFilter([]byte(`{"search":"猫 protocol:activitypub"}`))
	if got, _, _ := NewAdapter(s, fakeDel{}, func() *site { return newSite(settings{HideBridged: true}) }).search(context.Background(), f, time.Now()); len(got) != 0 {
		t.Errorf("%d notes in spite of the setting", len(got))
	}
}

// 1週間分をまとめて消す。索引にないものは頼まず、終わったものは待ち行列から除く。
func TestPurge(t *testing.T) {
	kv, err := OpenKV(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer kv.Close()
	const many = purgeTaskIDs + 500
	b := kv.db.NewBatch()
	at := binary.BigEndian.AppendUint64(nil, 100)
	for i := range many + 1 {
		key := delKey(fmt.Sprintf("%064x", i), strings.Repeat("a", 64))
		key[0] = 'q'
		if i == many {
			at = binary.BigEndian.AppendUint64(nil, 300) // まだ新しい
		}
		_ = b.Set(key, at, nil)
	}
	if err := b.Commit(pebble.Sync); err != nil {
		t.Fatal(err)
	}
	missing := fmt.Sprintf("%064x", 7)
	var tasks []int
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		ids := regexp.MustCompile(`[0-9a-f]{64}`).FindAllString(string(body), -1)
		if strings.HasSuffix(r.URL.Path, "/delete-tasks") {
			tasks = append(tasks, len(ids))
			if slices.Contains(ids, missing) {
				t.Error("asked to delete a note that is not in the index")
			}
			fmt.Fprint(w, `{}`)
			return
		}
		var hits []string
		for _, id := range ids {
			if id != missing {
				hits = append(hits, fmt.Sprintf(`{"_source":{"id":"%s","pubkey":"%s"}}`, id, strings.Repeat("a", 64)))
			}
		}
		fmt.Fprintf(w, `{"hits":{"total":{"value":%d},"hits":[%s]}}`, len(hits), strings.Join(hits, ","))
	}))
	defer srv.Close()
	idx, _ := NewIndex(srv.URL, Bigram)
	if err := Purge(context.Background(), kv, idx, 200); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(tasks, []int{purgeTaskIDs, 499}) {
		t.Errorf("tasks = %v", tasks)
	}
	if left, _ := kv.Queued(1000, 10); len(left) != 1 {
		t.Errorf("%d left in the queue, want 1", len(left))
	}
}

// Zapのボタンは、公開サイトのトップにだけ、連絡先がNostrのアカウントのときだけ出す。CSPを広げるのもそのときだけ。
func TestZapButton(t *testing.T) {
	pub, _ := nostr.GetPublicKey(keyA)
	npub, _ := nip19.EncodePublicKey(pub)
	nprofile, _ := nip19.EncodeProfile(pub, []string{"wss://relay.example.com"})
	nsec, _ := nip19.EncodePrivateKey(keyA)
	note, _ := nip19.EncodeNote(pub)
	for _, c := range []struct{ contact, path, visitor, want string }{
		{npub, "/", "192.0.2.1", npub},
		{nprofile, "/", "192.0.2.1", npub},
		{npub, "/", "", ""}, // LANで開いた画面
		{npub, "/about/", "192.0.2.1", ""},
		{"", "/", "192.0.2.1", ""},
		{"me@example.com", "/", "192.0.2.1", ""},
		{nsec, "/", "192.0.2.1", ""},
		{note, "/", "192.0.2.1", ""},
		{npub + `"><script>`, "/", "192.0.2.1", ""},
	} {
		h := NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), func(context.Context) (webStats, error) { return webStats{}, nil }, &Collector{set: settings{Contact: c.contact}})
		r := httptest.NewRequest("GET", c.path, nil)
		if c.visitor != "" {
			r.Header.Set("CF-Connecting-IP", c.visitor)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		csp, want := w.Header().Get("Content-Security-Policy"), webCSP
		if c.want != "" {
			want = zapCSP
		}
		if csp != want {
			t.Errorf("%q %s: CSP = %s", c.contact, c.path, csp)
		}
		if c.path == "/" && !strings.Contains(w.Body.String(), `<meta name="zap" content="`+c.want+`">`) {
			t.Errorf("%q: the page does not have the recipient %q", c.contact, c.want)
		}
	}
	for _, keep := range []string{"script-src 'self';", "img-src 'self' data:;", "default-src 'none';", "frame-ancestors 'none'"} {
		if !strings.Contains(zapCSP, keep) {
			t.Errorf("zapCSP lost %q", keep)
		}
	}
	// app.jsが読み込むファイルがあること。
	js, _ := webFiles.ReadFile("web/app.js")
	m := regexp.MustCompile(`import\("\./(zap/[^"]+)"\)`).FindSubmatch(js)
	if m == nil {
		t.Fatal("app.js does not load the Zap screen")
	}
	for _, f := range []string{string(m[1]), filepath.Dir(string(m[1])) + "/login.js"} {
		if _, err := webFiles.ReadFile("web/" + f); err != nil {
			t.Error(err)
		}
	}
}
