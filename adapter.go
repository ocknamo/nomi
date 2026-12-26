package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"github.com/nbd-wtf/go-nostr"
	"golang.org/x/time/rate"
)

const (
	defaultLimit  = 20
	maxLimit      = 100
	maxPerAuthor  = 10  // 1回の検索で同じ投稿者を返す上限(authors指定時は適用しない)
	maxSearchLen  = 256 // 検索語の長さの上限(バイト)
	maxListLen    = 500 // ids、authorsの要素数の上限
	maxFilters    = 5
	maxRounds     = 5 // 除外で件数が足りないときに追加取得する回数の上限
	maxConns      = 1000
	maxPerClient  = 10 // 1人の訪問者が同時に張れる接続
	maxSearches   = 4  // 同時に動かす検索。Umbrel Homeのコア数に合わせている
	reqPerSec     = 5
	reqBurst      = 20
	searchTimeout = 10 * time.Second
)

// 混んでいるときに、検索の順番を待つ時間。
var searchWait = 3 * time.Second

// Searcher はIndexのうちAdapterが使う部分。
type Searcher interface {
	Search(ctx context.Context, q Query, from, size int) ([]Hit, error)
}

type Deletions interface {
	Deleted(id, pubkey string) (bool, error)
}

// Adapter は検索だけに応える読み取り専用のNostrリレー。
type Adapter struct {
	idx     Searcher
	del     Deletions
	site    func() *site
	conns   atomic.Int64
	clients clients
	slots   chan struct{}
}

func NewAdapter(idx Searcher, del Deletions, info func() *site) *Adapter {
	if info == nil {
		info = func() *site { return &site{} }
	}
	return &Adapter{idx: idx, del: del, site: info, slots: make(chan struct{}, maxSearches)}
}

func (a *Adapter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		if strings.Contains(r.Header.Get("Accept"), "application/nostr+json") {
			w.Header().Set("Content-Type", "application/nostr+json")
			info := map[string]any{
				"name": "nomi", "description": "Full-text search for kind 1 (NIP-50). Read only.",
				"software": "https://github.com/ocknamo/nomi", "version": version, "supported_nips": []int{1, 9, 11, 40, 50},
				"limitation": map[string]any{"max_limit": maxLimit, "default_limit": defaultLimit, "max_filters": maxFilters, "restricted_writes": true},
			}
			a.site().describe(info)
			_ = json.NewEncoder(w).Encode(info)
			return
		}
		fmt.Fprintln(w, "nomi: NIP-50 search relay. Connect with a Nostr client.")
		return
	}
	if a.conns.Add(1) > maxConns {
		a.conns.Add(-1)
		http.Error(w, "too many connections", http.StatusServiceUnavailable)
		return
	}
	defer a.conns.Add(-1)
	limiter, leave := a.clients.join(visitor(r))
	if limiter == nil {
		http.Error(w, "too many connections from you", http.StatusTooManyRequests)
		return
	}
	defer leave()
	// リレーはどのWebクライアントからも使われるため、Originは制限しない。
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
	if err != nil {
		return
	}
	defer ws.CloseNow()
	ws.SetReadLimit(128 << 10)
	a.serve(r.Context(), ws, limiter)
}

func (a *Adapter) serve(ctx context.Context, ws *websocket.Conn, limiter *rate.Limiter) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	go func() { // 応答しない接続を切る
		defer cancel()
		for sleep(ctx, 30*time.Second) == nil {
			pctx, done := context.WithTimeout(ctx, 20*time.Second)
			err := ws.Ping(pctx)
			done()
			if err != nil {
				return
			}
		}
	}()
	send := func(v ...any) error {
		b, err := encode(v)
		if err != nil {
			return err
		}
		wctx, done := context.WithTimeout(ctx, 20*time.Second)
		defer done()
		return ws.Write(wctx, websocket.MessageText, b)
	}
	for {
		_, msg, err := ws.Read(ctx)
		if err != nil || limiter.Wait(ctx) != nil {
			return
		}
		if err := a.handle(ctx, msg, send); err != nil {
			return
		}
	}
}

// encode はHTMLエスケープをしない。イベントの本文を元のまま返すため。
func encode(v any) ([]byte, error) {
	var sb strings.Builder
	enc := json.NewEncoder(&sb)
	enc.SetEscapeHTML(false)
	err := enc.Encode(v)
	return []byte(strings.TrimSuffix(sb.String(), "\n")), err
}

func (a *Adapter) handle(ctx context.Context, msg []byte, send func(...any) error) error {
	var m []json.RawMessage
	var typ string
	if json.Unmarshal(msg, &m) != nil || len(m) < 2 || json.Unmarshal(m[0], &typ) != nil {
		return send("NOTICE", "invalid: could not parse message")
	}
	switch typ {
	case "REQ":
		var sub string
		if json.Unmarshal(m[1], &sub) != nil || sub == "" || len(sub) > 64 {
			return send("NOTICE", "invalid: bad subscription id")
		}
		return a.req(ctx, sub, m[2:], send)
	case "CLOSE": // 検索はEOSEで完結するため、閉じるものがない
		return nil
	case "EVENT":
		var e struct {
			ID string `json:"id"`
		}
		_ = json.Unmarshal(m[1], &e)
		return send("OK", e.ID, false, "blocked: this relay is read only")
	}
	return send("NOTICE", "unsupported: "+typ)
}

func (a *Adapter) req(ctx context.Context, sub string, raw []json.RawMessage, send func(...any) error) error {
	if len(raw) == 0 || len(raw) > maxFilters {
		return send("CLOSED", sub, fmt.Sprintf("invalid: 1 to %d filters are required", maxFilters))
	}
	var filters []*filter
	for _, r := range raw {
		f, err := parseFilter(r)
		if err != nil {
			return send("CLOSED", sub, err.Error())
		}
		filters = append(filters, f)
	}
	sent := map[string]bool{}
	for _, f := range filters {
		if f.empty {
			continue
		}
		if !a.enter(ctx) {
			return send("CLOSED", sub, "rate-limited: the server is busy, try again later")
		}
		sctx, cancel := context.WithTimeout(ctx, searchTimeout)
		evs, err := a.search(sctx, f, time.Now())
		cancel()
		<-a.slots
		if err != nil {
			log.Printf("search: %v", err)
			return send("CLOSED", sub, "error: search failed")
		}
		for _, e := range evs {
			if sent[e.ID] {
				continue
			}
			sent[e.ID] = true
			if err := send("EVENT", sub, json.RawMessage(e.Raw)); err != nil {
				return err
			}
		}
	}
	return send("EOSE", sub)
}

// enter は検索の順番を待つ。取れたら、終わったあとでslotsから1つ取り出す。
func (a *Adapter) enter(ctx context.Context) bool {
	t := time.NewTimer(searchWait)
	defer t.Stop()
	select {
	case a.slots <- struct{}{}:
		return true
	case <-t.C:
	case <-ctx.Done():
	}
	return false
}

type filter struct {
	Query
	limit int
	empty bool // 対象外のkindなど、必ず0件になる
}

func parseFilter(raw []byte) (*filter, error) {
	var f struct {
		IDs     []string `json:"ids"`
		Authors []string `json:"authors"`
		Kinds   *[]int   `json:"kinds"`
		Since   *int64   `json:"since"`
		Until   *int64   `json:"until"`
		Limit   *int     `json:"limit"`
		Search  string   `json:"search"`
	}
	var keys map[string]json.RawMessage
	if json.Unmarshal(raw, &f) != nil || json.Unmarshal(raw, &keys) != nil {
		return nil, errors.New("invalid: could not parse filter")
	}
	if strings.TrimSpace(f.Search) == "" {
		return nil, errors.New("unsupported: this relay only answers filters with search (NIP-50)")
	}
	// 条件を黙って無視すると、合わないイベントを返してしまう。
	for k := range keys {
		if strings.HasPrefix(k, "#") {
			return nil, errors.New("unsupported: tag filters cannot be combined with search")
		}
	}
	if len(f.Search) > maxSearchLen {
		return nil, fmt.Errorf("invalid: search is longer than %d bytes", maxSearchLen)
	}
	if len(f.IDs) > maxListLen || len(f.Authors) > maxListLen {
		return nil, fmt.Errorf("invalid: more than %d ids or authors", maxListLen)
	}
	for _, k := range append(append([]string{}, f.IDs...), f.Authors...) {
		if !nostr.IsValid32ByteHex(k) {
			return nil, errors.New("invalid: ids and authors must be 64 lowercase hex characters")
		}
	}
	out := &filter{limit: defaultLimit}
	out.Terms = QueryTerms(f.Search)
	out.IDs, out.Authors, out.Since, out.Until = f.IDs, f.Authors, f.Since, f.Until
	if f.Limit != nil {
		out.limit = min(*f.Limit, maxLimit)
	}
	_, hasIDs := keys["ids"]
	_, hasAuthors := keys["authors"]
	out.empty = out.limit <= 0 || len(out.Terms) == 0 ||
		(hasIDs && len(f.IDs) == 0) || (hasAuthors && len(f.Authors) == 0) ||
		(f.Kinds != nil && !contains(*f.Kinds, 1))
	for _, t := range []*int64{f.Since, f.Until} {
		if t != nil { // 年が4桁に収まる範囲に丸める
			*t = max(0, min(*t, 253402300799))
		}
	}
	return out, nil
}

func contains(s []int, v int) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}

// search は関連度順に、削除済み、期限切れ、重複を除いてlimit件まで集める。
func (a *Adapter) search(ctx context.Context, f *filter, now time.Time) ([]*Event, error) {
	var out []*Event
	ids := map[string]bool{}
	texts := map[string]bool{}
	perAuthor := map[string]int{}
	size := f.limit * 2
	info, q := a.site(), f.Query
	q.NotAuthors = info.hiddenAuthors
	for round := range maxRounds {
		hits, err := a.idx.Search(ctx, q, round*size, size)
		if err != nil {
			return nil, err
		}
		for _, h := range hits {
			if ids[h.ID] {
				continue
			}
			ids[h.ID] = true
			e, err := ParseEvent([]byte(h.RawEvent))
			if err != nil {
				// 保存時のJSONマーシャルで不正なUTF-8がU+FFFDに展開され、取得時に
				// maxEventBytesを超えることがある。この1件だけ飛ばし、検索全体は止めない。
				log.Printf("search: skip stored event %s: %v", h.ID, err)
				continue
			}
			text := Normalize(e.Content)
			// 2-gramのANDは「東京 京都」を「東京都」に一致させるため、本文で確かめる。
			if !ContainsAll(text, f.Terms) || e.Expired(now) || texts[text] || info.hides(e.ID, e.PubKey) {
				continue
			}
			if len(f.Authors) == 0 && perAuthor[e.PubKey] >= maxPerAuthor {
				continue
			}
			deleted, err := a.del.Deleted(e.ID, e.PubKey)
			if err != nil {
				return nil, err
			}
			if deleted {
				continue
			}
			texts[text] = true
			perAuthor[e.PubKey]++
			if out = append(out, e); len(out) == f.limit {
				return out, nil
			}
		}
		if len(hits) < size {
			break
		}
	}
	return out, nil
}
