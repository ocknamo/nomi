package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"slices"
	"strings"
	"sync"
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
	maxRounds    = 5   // 除外で件数が足りないときに追加取得する回数の上限
	maxHits      = 400 // 1回の問い合わせで取る件数の上限
	maxConns     = 1000
	maxPerClient = 10 // 1人の訪問者が同時に張れる接続
	maxSearches  = 4  // 同時に動かす検索。Umbrel Homeのコア数に合わせている
	// 1人の訪問者が同時に動かせる検索。1人で全部の枠を使えないようにする。
	slotsPerClient = 2
	maxPending     = 10 // 1つの接続で同時に受け付ける検索
	reqPerSec      = 5  // Quickwitへの問い合わせの数で数える
	reqBurst       = 20
	msgPerSec      = 50 // 検索しないメッセージも含めた、接続ごとの上限
	searchTimeout  = 10 * time.Second
	searchWiden    = 2 * time.Second // これより長くかかっていたら、範囲を広げて探すのをやめる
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
	wait    time.Duration // 検索の順番を待つ時間。過ぎたら断る
}

func NewAdapter(idx Searcher, del Deletions, info func() *site) *Adapter {
	if info == nil {
		info = func() *site { return &site{} }
	}
	return &Adapter{idx: idx, del: del, site: info, slots: make(chan struct{}, maxSearches), wait: 3 * time.Second}
}

func (a *Adapter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") {
		h := w.Header() // NIP-11は、この3つを送るよう求めている
		h.Set("Access-Control-Allow-Origin", "*")
		h.Set("Access-Control-Allow-Headers", "*")
		h.Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if strings.Contains(r.Header.Get("Accept"), "application/nostr+json") {
			w.Header().Set("Content-Type", "application/nostr+json")
			info := map[string]any{
				"name": "nomi", "description": "Full-text search for kind 1 (NIP-50). Read only.",
				"software": "https://github.com/ocknamo/nomi", "version": version, "supported_nips": []int{1, 9, 11, 40, 50},
				"limitation": map[string]any{"max_limit": maxLimit, "default_limit": defaultLimit, "max_filters": maxFilters, "max_subscriptions": maxPending, "restricted_writes": true},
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
	s := &session{a: a, who: who, send: send, hangUp: cancel, subs: map[string]*running{}}
	defer s.wg.Wait()
	defer cancel()
	messages := rate.NewLimiter(msgPerSec, 2*msgPerSec)
	for {
		_, msg, err := ws.Read(ctx)
		if err != nil || messages.Wait(ctx) != nil {
			return
		}
		if err := s.handle(ctx, msg); err != nil {
			return
		}
	}
}

// session は1つの接続。検索は別に動かし、その間も受信を続ける。
// CLOSEや切断にすぐ気づいて検索をやめ、pongも受け取れるようにするため。
type session struct {
	a      *Adapter
	who    *client
	send   func(...any) error
	hangUp func() // 接続を終わらせる
	wg     sync.WaitGroup

	mu      sync.Mutex
	subs    map[string]*running
	pending int // 終わっていない検索。取り消した直後のものも含む
}

type running struct {
	cancel context.CancelFunc
	done   chan struct{}
}

// stop は検索を取り消す。取り消した検索の返事は、もう送らない。
func (s *session) stop(sub string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if r := s.subs[sub]; r != nil {
		r.cancel()
	}
}

// start は検索を始める。同じIDの検索が動いていれば、置き換える。多すぎるならfalse。
func (s *session) start(ctx context.Context, sub string, filters []*filter) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	old := s.subs[sub]
	if old != nil {
		old.cancel()
	}
	if s.pending >= maxPending {
		return false
	}
	ctx, cancel := context.WithCancel(ctx)
	r := &running{cancel, make(chan struct{})}
	s.subs[sub] = r
	s.pending++
	s.wg.Go(func() {
		if old != nil {
			<-old.done // 前の検索の返事と混ざらないようにする
		}
		if err := s.a.req(ctx, s.who, sub, filters, s.send); err != nil {
			s.hangUp()
		}
		cancel()
		close(r.done)
		s.mu.Lock()
		defer s.mu.Unlock()
		s.pending--
		if s.subs[sub] == r {
			delete(s.subs, sub)
		}
	})
	return true
}

// encode はHTMLエスケープをしない。イベントの本文を元のまま返すため。
func encode(v any) ([]byte, error) {
	var sb strings.Builder
	enc := json.NewEncoder(&sb)
	enc.SetEscapeHTML(false)
	err := enc.Encode(v)
	return []byte(strings.TrimSuffix(sb.String(), "\n")), err
}

func (s *session) handle(ctx context.Context, msg []byte) error {
	send := s.send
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
		filters, err := parseFilters(m[2:])
		if err != nil {
			s.stop(sub)
			return send("CLOSED", sub, err.Error())
		}
		if !s.start(ctx, sub, filters) {
			return send("CLOSED", sub, "rate-limited: too many searches at once")
		}
		return nil
	case "CLOSE":
		var sub string
		_ = json.Unmarshal(m[1], &sub)
		s.stop(sub)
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

func parseFilters(raw []json.RawMessage) (filters []*filter, err error) {
	if len(raw) == 0 || len(raw) > maxFilters {
		return nil, fmt.Errorf("invalid: 1 to %d filters are required", maxFilters)
	}
	for _, r := range raw {
		f, err := parseFilter(r)
		if err != nil {
			return nil, err
		}
		filters = append(filters, f)
	}
	return filters, nil
}

// req は検索し、結果を送る。ctxは検索ごとのもので、取り消されたら何も送らずに終わる。
// 送信には使わない。送信の途中で取り消すと、接続ごと切れるため。
func (a *Adapter) req(ctx context.Context, who *client, sub string, filters []*filter, send func(...any) error) error {
	reply := func(v ...any) error {
		if ctx.Err() != nil {
			return nil
		}
		return send(v...)
	}
	sent := map[string]bool{}
	for _, f := range filters {
		if f.empty {
			continue
		}
		leave := a.enter(ctx, who)
		if leave == nil {
			return reply("CLOSED", sub, "rate-limited: the server is busy, try again later")
		}
		sctx, cancel := context.WithTimeout(ctx, searchTimeout)
		evs, rounds, err := a.search(sctx, f, time.Now())
		cancel()
		// 取り直した分は、次の検索を待たせることで数える。
		if rounds > 1 {
			who.limiter.ReserveN(time.Now(), rounds-1)
		}
		leave()
		if err != nil {
			if ctx.Err() == nil {
				log.Printf("search: %v", err)
			}
			return reply("CLOSED", sub, "error: search failed")
		}
		for _, e := range evs {
			if sent[e.ID] {
				continue
			}
			sent[e.ID] = true
			if err := reply("EVENT", sub, json.RawMessage(e.Raw)); err != nil {
				return err
			}
		}
	}
	return reply("EOSE", sub)
}

// enter は検索の順番を待ち、終わったあとに呼ぶ関数を返す。待ちきれなければnil。
// 回数の制限は、本人の枠を取ってから数える。先に数えると、同時に待っている検索の
// 取り直しの分が数えられないまま、まとめて通ってしまう。
func (a *Adapter) enter(ctx context.Context, who *client) (leave func()) {
	ctx, cancel := context.WithTimeout(ctx, a.wait)
	defer cancel()
	select {
	case who.slots <- struct{}{}:
	case <-ctx.Done():
		return nil
	}
	if who.limiter.Wait(ctx) == nil {
		select {
		case a.slots <- struct{}{}:
			return func() { <-a.slots; <-who.slots }
		case <-ctx.Done():
		}
	}
	<-who.slots
	return nil
}

type filter struct {
	Query
	limit       int
	empty       bool     // 対象外のkindなど、必ず0件になる
	hideBridged bool     // ほかのSNSから転送された投稿を除く
	protocols   []string // 元のプロトコルがこのどれかのものだけ。空なら区別しない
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
	// NIP-50では、キーと値の組で検索の仕方を足せる。知らないものはQueryTermsが無視する。
	// protocol: はDittoのリレーと同じ書き方。bridged:false は protocol:nostr と同じ。
	for _, word := range strings.Fields(f.Search) {
		if p, ok := strings.CutPrefix(word, "protocol:"); ok && p != "" {
			out.protocols = append(out.protocols, strings.ToLower(p))
		}
		out.hideBridged = out.hideBridged || word == "bridged:false"
	}
	if len(out.protocols) == 1 && out.protocols[0] == protocolNostr {
		out.hideBridged, out.protocols = true, nil
	}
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
	info, q := a.site(), f.Query
	hideBridged := f.hideBridged || info.hideBridged
	from, size := 0, f.limit*2
	began := time.Now()
	q.NotAuthors = info.hiddenAuthors
	if hideBridged {
		q.NotFlags = append(q.NotFlags, flagBridged)
	}
	if !slices.Contains(f.protocols, protocolNostr) {
		q.Protocols = f.protocols
	}
	// くり返しの投稿は、ほかの投稿で足りないときにだけ出す。投稿者を選んだときは区別しない。
	var later []Query
	flags, _ := a.idx.(interface{ HasFlags() bool })
	if flags != nil && flags.HasFlags() && len(f.Authors) == 0 && len(f.IDs) == 0 {
		repeats := q
		repeats.Flags = append(slices.Clone(q.Flags), flagRepeat)
		later = append(later, repeats)
		q.NotFlags = append(slices.Clone(q.NotFlags), flagRepeat)
	}
	// それでも足りなければ、簡体字と繁体字のもう一方で書かれた投稿を足す。
	for _, terms := range hanVariants(f.Terms) {
		variant := q
		variant.Terms = terms
		later = append(later, variant)
	}
	terms := foldAll(q.Terms)
	for rounds < maxRounds && len(out) < f.limit {
		hits, err := a.idx.Search(ctx, q, from, size)
		rounds++
		if err != nil {
			// 広げて探している途中で時間が切れたら、見つかった分を返す。
			if len(out) > 0 && errors.Is(err, context.DeadlineExceeded) {
				break
			}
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
			if !ContainsAll(Fold(Normalize(e.Content)), terms) || e.Expired(now) || info.hides(e.ID, e.PubKey) || (hideBridged && e.Bridged()) ||
				(len(f.protocols) > 0 && !slices.Contains(f.protocols, e.Protocol())) {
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
		if time.Since(began) > searchWiden {
			break
		}
		if len(hits) < size {
			if len(later) == 0 {
				break
			}
			q, later = later[0], later[1:]
			terms = foldAll(q.Terms)
			from, size = 0, f.limit*2
			continue
		}
		// 足りないときほど、範囲を広げて取り直す。
		from, size = from+size, min(size*2, maxHits)
	}
	return out, rounds, nil
}
