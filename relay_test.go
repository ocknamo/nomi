package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/nbd-wtf/go-nostr"
)

// fakeRelay は1回にcap件までしか返さないリレー。dropAfterを超えるREQで接続を切る。
type fakeRelay struct {
	events    []*Event
	cap       int
	reqs      int
	dropAfter int
}

func (r *fakeRelay) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	ws, err := websocket.Accept(w, req, nil)
	if err != nil {
		return
	}
	defer ws.CloseNow()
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
		if r.reqs++; r.reqs == r.dropAfter {
			return
		}
		sent := map[string]bool{}
		for _, raw := range m[2:] {
			var f nostr.Filter
			if err := json.Unmarshal(raw, &f); err != nil {
				panic(err)
			}
			n := 0
			for _, e := range r.events { // 新しい順に並んでいる
				if n < min(r.cap, f.Limit) && f.Matches(&e.Event) {
					n++
					if !sent[e.ID] {
						sent[e.ID] = true
						_ = ws.Write(req.Context(), websocket.MessageText, []byte(fmt.Sprintf(`["EVENT",%s,%s]`, m[1], e.Raw)))
					}
				}
			}
		}
		_ = ws.Write(req.Context(), websocket.MessageText, []byte(fmt.Sprintf(`["EOSE",%s]`, m[1])))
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
	now := time.Now().Unix()
	relay := &fakeRelay{cap: 4, dropAfter: 4}
	target := strings.Repeat("a", 64)
	var wantNotes, wantDels int
	for i := range 20 {
		at := now - 100 - int64(i/3)*10 // 3件ずつ同じ秒
		relay.events = append(relay.events, signedAt(t, at, 1, fmt.Sprint("投稿", i)))
		wantNotes++
		if i%4 == 0 {
			relay.events = append(relay.events, signedAt(t, at, 5, fmt.Sprint(i), nostr.Tag{"e", target}, nostr.Tag{"k", "1"}))
			wantDels++
		}
		relay.events = append(relay.events, signedAt(t, at, 5, fmt.Sprint(i), nostr.Tag{"e", target}, nostr.Tag{"k", "30000"}))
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
		if err := Backfill(context.Background(), g, url, count); err != nil {
			t.Fatal(err)
		}
		close(g.in)
		if err := <-done; err != nil {
			t.Fatal(err)
		}
		return g.Notes.Load(), g.Stored.Load()
	}
	// 途中で接続が切れても、再接続して最後まで取得する。
	notes, stored := run(1000)
	if notes != int64(wantNotes) || stored != int64(wantNotes+wantDels) {
		t.Errorf("notes = %d, stored = %d, want %d and %d", notes, stored, wantNotes, wantNotes+wantDels)
	}
	if relay.reqs <= relay.dropAfter {
		t.Errorf("relay got %d requests, want a reconnect", relay.reqs)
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
