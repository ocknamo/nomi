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
	defaultLimit = 20
	maxLimit     = 100
	maxPerAuthor = 10  // 1回の検索で同じ投稿者を返す上限(authors指定時は適用しない)
	maxSearchLen = 256 // 検索語の長さの上限(バイト)
	maxListLen   = 500 // ids、authorsの要素数の上限
	maxFilters   = 5
	maxRounds    = 5 // 除外で件数が足りないときに追加取得する回数の上限
	maxConns     = 1000
	maxPerClient = 10 // 1人の訪問者が同時に張れる接続
	maxSearches  = 4  // 同時に動かす検索。Umbrel Homeのコア数に合わせている
	// 1人の訪問者が同時に動かせる検索。1人で全部の枠を使えないようにする。
	slotsPerClient = 2
	reqPerSec      = 5 // Quickwitへの問い合わせの数で数える
	reqBurst       = 20
	msgPerSec      = 50 // 検索しないメッセージも含めた、接続ごとの上限
	searchTimeout  = 10 * time.Second
)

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
	wait    time.Duration // 混んでいるときに、検索の順番を待つ時間
}

func NewAdapter(idx Searcher, del Deletions, info func() *site) *Adapter {
	if info == nil {
		info = func() *site { return &site{} }
	}
	return &Adapter{idx: idx, del: del, site: info, slots: make(chan struct{}, maxSearches), wait: 3 * time.Second}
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
	who, leave := a.clients.join(visitor(r))
	if who == nil {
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
	a.serve(r.Context(), ws, who)
}

func (a *Adapter) serve(ctx context.Context, ws *websocket.Conn, who *client) {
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
	messages := rate.NewLimiter(msgPerSec, 2*msgPerSec)
	for {
		_, msg, err := ws.Read(ctx)
		if err != nil || messages.Wait(ctx) != nil {
			return
		}
		if err := a.handle(ctx, who, msg, send); err != nil {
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

func (a *Adapter) handle(ctx context.Context, who *client, msg []byte, send func(...any) error) error {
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
		return a.req(ctx, who, sub, m[2:], send)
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

func (a *Adapter) req(ctx context.Context, who *client, sub string, raw []json.RawMessage, send func(...any) error) error {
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
		if err := who.limiter.Wait(ctx); err != nil {
			return err
		}
		leave := a.enter(ctx, who)
		if leave == nil {
			return send("CLOSED", sub, "rate-limited: the server is busy, try again later")
		}
		sctx, cancel := context.WithTimeout(ctx, searchTimeout)
		evs, rounds, err := a.search(sctx, f, time.Now())
		cancel()
		leave()
		// 取り直した分は、次の検索を待たせることで数える。
		if rounds > 1 {
			who.limiter.ReserveN(time.Now(), rounds-1)
		}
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

// enter は検索の順番を待ち、終わったあとに呼ぶ関数を返す。待ちきれなければnil。
func (a *Adapter) enter(ctx context.Context, who *client) (leave func()) {
	t := time.NewTimer(a.wait)
	defer t.Stop()
	select {
	case who.slots <- struct{}{}:
	case <-t.C:
		return nil
	case <-ctx.Done():
		return nil
	}
	select {
	case a.slots <- struct{}{}:
		return func() { <-a.slots; <-who.slots }
	case <-t.C:
	case <-ctx.Done():
	}
	<-who.slots
	return nil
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
// roundsは、Quickwitに問い合わせた回数。
//
// 同じ本文の投稿は1件にまとめ、古いほうを残す。後から写しただけの投稿で、
// 元の投稿を検索結果から外せないようにするため。
func (a *Adapter) search(ctx context.Context, f *filter, now time.Time) (out []*Event, rounds int, err error) {
	ids := map[string]bool{}
	texts := map[[32]byte]int{} // 本文のハッシュと、outの中の位置
	perAuthor := map[string]int{}
	size := f.limit * 2
	info, q := a.site(), f.Query
	q.NotAuthors = info.hiddenAuthors
	for rounds < maxRounds && len(out) < f.limit {
		hits, err := a.idx.Search(ctx, q, rounds*size, size)
		rounds++
		if err != nil {
			return nil, rounds, err
		}
		for i, h := range hits {
			hits[i].RawEvent = "" // 調べ終えた分から、メモリを空けられるようにする
			if err := ctx.Err(); err != nil {
				return nil, rounds, err
			}
			if ids[h.ID] {
				continue
			}
			ids[h.ID] = true
			e, err := ParseEvent([]byte(h.RawEvent))
			if err != nil {
				// 上限を下げる前に保存した大きな投稿など。この1件だけ飛ばし、検索全体は止めない。
				log.Printf("search: skip stored event %s: %v", h.ID, err)
				continue
			}
			// 2-gramのANDは「東京 京都」を「東京都」に一致させるため、本文で確かめる。
			if !ContainsAll(Normalize(e.Content), f.Terms) || e.Expired(now) || info.hides(e.ID, e.PubKey) {
				continue
			}
			text := textKey(e.Content)
			at, copied := texts[text]
			switch {
			case copied && out[at].CreatedAt <= e.CreatedAt:
				continue
			case copied: // 古いほうに差し替える
			case len(out) == f.limit:
				continue // 残りは、差し替えのためだけに見る
			case len(f.Authors) == 0 && perAuthor[e.PubKey] >= maxPerAuthor:
				continue
			}
			deleted, err := a.del.Deleted(e.ID, e.PubKey)
			if err != nil {
				return nil, rounds, err
			}
			if deleted {
				continue
			}
			perAuthor[e.PubKey]++
			if copied {
				perAuthor[out[at].PubKey]--
				out[at] = e
				continue
			}
			texts[text] = len(out)
			out = append(out, e)
		}
		if len(hits) < size {
			break
		}
	}
	return out, rounds, nil
}
