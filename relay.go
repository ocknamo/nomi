package main

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"slices"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
)

const (
	// リレー側の上限が小さければ、その件数で返ってくる。
	pageLimit = 1000
	// 再接続時に、遅れて届いたイベントを拾うために重ねて取得する秒数。
	overlapSec = 600
	// 接続がこれより長く続いたら、次に張り直すまでの待ち時間を最短に戻す。
	stableConn = 5 * time.Minute
)

// リレーにかける負荷を決める待ち時間。
var (
	// 過去分を遡るとき、ページごとに休む時間の下限。応答に長くかかったリレーでは、同じ長さだけ休む。
	pagePause = time.Second
	// リレーがこの時間だけ何も返さなければ、そのページをいったん諦める。
	pageTimeout = time.Minute
	// 接続を確かめる間隔と、応えを待つ時間。
	pingEvery   = 30 * time.Second
	pongTimeout = time.Minute
	// 続けて失敗するあいだ、待ち時間を倍にしていく。
	reconnectWait = backoff{first: 5 * time.Second, max: 15 * time.Minute}
	rejectedWait  = backoff{first: time.Minute, max: 30 * time.Minute}
)

type backoff struct{ first, max, last time.Duration }

func (b *backoff) next() time.Duration {
	b.last = min(max(b.last*2, b.first), b.max)
	return b.last
}

func (b *backoff) reset() { b.last = 0 }

// 空きがこれを下回ったら遡るのをやめる。索引をまとめ直す余地と、同じSSDを使う
// ほかのアプリの分を残す。新着の購読は量が少ないため、pauseBytesを切るまで続ける。
var minFreeBytes uint64 = 20 << 30

/* 接続 */

// relayConn は1本の接続。複数の購読を同時に流せるよう、届いたイベントを購読ごとに振り分ける。
type relayConn struct {
	url   string
	ws    *websocket.Conn
	pages int

	received atomic.Int64 // 受け取ったメッセージの数
	busy     atomic.Bool  // 受け取ったものを保存側に渡すのを待っている

	mu   sync.Mutex
	subs map[string]*subscription
}

type subscription struct {
	event func(raw json.RawMessage) error
	end   chan error // EOSEならnil、断られたらerrRejected
	last  time.Time  // 最後にイベントを処理し終えた時刻
}

// errRejected は、接続は生きているが、要求に応えてもらえなかったことを表す。
var errRejected = errors.New("rejected")

func dialRelay(ctx context.Context, url string) (*relayConn, error) {
	dctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	ws, _, err := websocket.Dial(dctx, url, nil)
	if err != nil {
		return nil, err
	}
	ws.SetReadLimit(4 << 20)
	return &relayConn{url: url, ws: ws, subs: map[string]*subscription{}}, nil
}

func (c *relayConn) send(ctx context.Context, v ...any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return c.ws.Write(ctx, websocket.MessageText, b)
}

func (c *relayConn) open(ctx context.Context, id string, event func(json.RawMessage) error, filters ...any) (*subscription, error) {
	s := &subscription{event: event, end: make(chan error, 1), last: time.Now()}
	c.mu.Lock()
	c.subs[id] = s
	c.mu.Unlock()
	return s, c.send(ctx, append([]any{"REQ", id}, filters...)...)
}

// forget の後に届いたイベントは捨てる。
func (c *relayConn) forget(id string) {
	c.mu.Lock()
	delete(c.subs, id)
	c.mu.Unlock()
}

// read は接続が切れるまで受信し続ける。
func (c *relayConn) read(ctx context.Context) error {
	for {
		_, b, err := c.ws.Read(ctx)
		if err != nil {
			return err
		}
		c.received.Add(1)
		c.busy.Store(true)
		err = c.dispatch(b)
		c.busy.Store(false)
		if err != nil {
			return err
		}
	}
}

// ping は、相手が応えるまで待つ。pongTimeoutの間、何も届かなければエラーを返す。
// こちらの保存が詰まっている間はpongも読めないため、相手が応えないとはみなさない。
func (c *relayConn) ping(ctx context.Context) error {
	for {
		before := c.received.Load()
		pctx, cancel := context.WithTimeout(ctx, pongTimeout)
		err := c.ws.Ping(pctx)
		cancel()
		if err == nil || ctx.Err() != nil || !errors.Is(err, context.DeadlineExceeded) {
			return err
		}
		if !c.busy.Load() && c.received.Load() == before {
			return fmt.Errorf("[[%[1]vの間、何も届かない||nothing received for %[1]v]]", pongTimeout)
		}
	}
}

func (c *relayConn) dispatch(b []byte) error {
	var m []json.RawMessage
	if json.Unmarshal(b, &m) != nil || len(m) < 2 {
		return nil
	}
	var typ, id string
	_ = json.Unmarshal(m[0], &typ)
	_ = json.Unmarshal(m[1], &id)
	if typ == "NOTICE" {
		log.Printf("%s: %.200s", c.url, b)
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.subs[id]
	if s == nil {
		return nil
	}
	var end error
	switch {
	case typ == "EVENT" && len(m) >= 3:
		err := s.event(m[2])
		s.last = time.Now()
		return err
	case typ == "CLOSED":
		end = fmt.Errorf("%w: %.200s", errRejected, b)
	case typ != "EOSE":
		return nil
	}
	select {
	case s.end <- end:
	default:
	}
	return nil
}

// wait は購読がEOSEかCLOSEDで終わるまで待つ。
func (c *relayConn) wait(ctx context.Context, s *subscription) error {
	tick := time.NewTicker(pageTimeout / 4)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case err := <-s.end:
			return err
		case <-tick.C:
			// こちらの保存が詰まっている間はロックを待つため、その時間は数えない。
			c.mu.Lock()
			idle := time.Since(s.last)
			c.mu.Unlock()
			if idle > pageTimeout {
				return fmt.Errorf("%[1]w: [[%[2]vの間、応答がない||no response for %[2]v]]", errRejected, pageTimeout)
			}
		}
	}
}

// page は1ページの結果。
type page struct {
	times []int64 // 届いたイベントの時刻。新しい順
	seen  int     // そのうち、すでに持っていたもの
}

// held は、この範囲をすでに取得済みとみなせるかを返す。
func (p page) held() bool { return p.seen*5 >= len(p.times)*4 }

// page はsinceからuntilまでの新しいほうから、最大limit件を読む。gがnilなら、読むだけで捨てる。
func (c *relayConn) page(ctx context.Context, kinds []int, since, until int64, limit int, has func(id string) bool, g *Ingestor) (p page, err error) {
	f := map[string]any{"kinds": kinds, "until": until, "limit": limit}
	if since > 0 {
		f["since"] = since
	}
	c.pages++
	id := fmt.Sprintf("p%d", c.pages)
	s, err := c.open(ctx, id, func(raw json.RawMessage) error {
		var e struct {
			ID        string `json:"id"`
			CreatedAt int64  `json:"created_at"`
		}
		if json.Unmarshal(raw, &e) == nil {
			p.times = append(p.times, e.CreatedAt)
			if len(e.ID) == 64 && has(e.ID) {
				p.seen++
			}
		}
		if g == nil {
			return nil
		}
		return g.add(ctx, raw)
	}, f)
	if err == nil {
		err = c.wait(ctx, s)
	}
	c.forget(id)
	if err != nil && !errors.Is(err, errRejected) {
		return page{}, err
	}
	if cerr := c.send(ctx, "CLOSE", id); cerr != nil || err != nil {
		return page{}, errors.Join(cerr, err)
	}
	slices.SortFunc(p.times, func(a, b int64) int { return cmp.Compare(b, a) })
	return p, nil
}

func push(ctx context.Context, out chan<- item, it item) error {
	select {
	case out <- it:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

/* 取得 */

// Relay は1つのリレーから集める。接続は1本だけ張り、新着の購読、止まっていた間の穴埋め、
// 過去への遡りをすべてその上で行う。切れたら、待ち時間をのばしながら張り直して続きから再開する。
type Relay struct {
	g      *Ingestor
	url    string
	live   bool  // 新着を購読し続ける。falseなら、遡り終えたところで終わる
	target int64 // kind 1をこの件数だけ保存するまで遡る。0なら遡らない

	checking atomic.Int64 // 点検中なら、確かめ終えた位置
	failure  atomic.Value // つながっていない理由(string。両方の言語を並べて書く)。つながっていれば空

	since    int64  // いまの接続を張った時刻
	gaps     []span // 取れていない期間。取得が進むたびにtoが縮む
	past     *span  // 遡っている期間
	pastDone bool
	check    *span // 抜けがないかを、これから確かめる期間
}

type span struct{ from, to int64 }

func (r *Relay) Run(ctx context.Context) {
	retry := reconnectWait
	for {
		started := time.Now()
		err := r.connect(ctx)
		if err == nil || ctx.Err() != nil || (!r.live && !r.wantsPast()) {
			return
		}
		if time.Since(started) > stableConn {
			retry.reset()
		}
		wait := retry.next()
		r.failure.Store(err.Error())
		log.Printf("%s: %s (reconnect in %v)", r.url, inLang(err.Error(), "ja"), wait)
		if sleep(ctx, wait) != nil {
			return
		}
	}
}

// connect は1本の接続を使い切るまで動かす。起動したgoroutineはすべて終わらせてから返る。
func (r *Relay) connect(ctx context.Context) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	c, err := dialRelay(ctx, r.url)
	if err != nil {
		return err
	}
	errc := make(chan error, 3)
	var wg sync.WaitGroup
	run := func(f func() error) { wg.Go(func() { errc <- f() }) }
	caughtUp := make(chan struct{}) // 止まっていた間の分を埋め終えたら閉じる
	run(func() error { return c.read(ctx) })
	run(func() error { return r.keepAlive(ctx, c, caughtUp) })
	run(func() error {
		if err := r.begin(ctx); err != nil {
			return err
		}
		if r.live {
			if err := r.follow(ctx, c); err != nil {
				return err
			}
			close(caughtUp)
		}
		if err := r.recheck(ctx, c); err != nil {
			return err
		}
		if err := r.backfill(ctx, c); err != nil || !r.live {
			return err
		}
		<-ctx.Done()
		return ctx.Err()
	})
	err = <-errc
	cancel()
	_ = c.ws.CloseNow()
	wg.Wait()
	return err
}

// begin は、これまでに取得した期間から、埋めるべき期間と遡り始める位置を決める。
func (r *Relay) begin(ctx context.Context) error {
	now := time.Now().Unix()
	hi, known, err := r.g.kv.Checkpoint('h', r.url)
	if err != nil {
		return err
	}
	if r.past == nil {
		lo, ok, err := r.g.kv.Checkpoint('l', r.url)
		if err != nil {
			return err
		}
		at, checked, err := r.g.kv.Checkpoint('c', r.url)
		if err != nil {
			return err
		}
		if !checked {
			at = hi
		}
		if !ok || !known {
			lo, at = now, 0
			if err := push(ctx, r.g.in, item{cp: &checkpoint{'l', r.url, now}}); err != nil {
				return err
			}
			if !r.live {
				if err := push(ctx, r.g.in, item{cp: &checkpoint{'h', r.url, now}}); err != nil {
					return err
				}
			}
		}
		r.past = &span{0, lo}
		if at > lo {
			r.check = &span{lo, at}
		} else if err := push(ctx, r.g.in, item{cp: &checkpoint{'c', r.url, 0}}); err != nil {
			return err
		}
	}
	if r.live && (known || r.since > 0) {
		from := hi
		// 前の穴埋めが残っていれば、hiからではなく、前の接続より後の分だけを足す。
		if !known || len(r.gaps) > 0 {
			from = r.since
		}
		r.gaps = append(r.gaps, span{from - overlapSec, now})
	}
	r.since = now
	return nil
}

// follow は新着を購読し、切断や停止の間に届いた分を遡って埋める。
func (r *Relay) follow(ctx context.Context, c *relayConn) error {
	live, err := c.open(ctx, "live", func(raw json.RawMessage) error {
		return r.g.add(ctx, raw)
	}, map[string]any{"kinds": []int{1, 5}, "since": r.since - 60})
	if err != nil {
		return err
	}
	if err := c.wait(ctx, live); err != nil {
		return err
	}
	r.failure.Store("")
	log.Printf("%s: subscribed", r.url)
	for len(r.gaps) > 0 {
		if err := r.pageBack(ctx, c, []int{1, 5}, &r.gaps[0], func(page) bool { return true }); err != nil {
			return fmt.Errorf("gap fill: %w", err)
		}
		r.gaps = r.gaps[1:]
	}
	return nil
}

// keepAlive は接続を確かめ続ける。止まっていた間の分を埋め終えたら、
// 新しい端のチェックポイントも進める。
func (r *Relay) keepAlive(ctx context.Context, c *relayConn, caughtUp <-chan struct{}) error {
	waiting, live := caughtUp, (*subscription)(nil)
	for {
		now := time.Now().Unix()
		if err := c.ping(ctx); err != nil {
			return err
		}
		if live != nil {
			select {
			case err := <-live.end:
				if err != nil {
					return err
				}
			default:
			}
			if err := push(ctx, r.g.in, item{cp: &checkpoint{'h', r.url, now}}); err != nil {
				return err
			}
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(pingEvery):
		case <-waiting:
			waiting = nil // 閉じたチャネルを何度も受け取らないようにする
			c.mu.Lock()
			live = c.subs["live"]
			c.mu.Unlock()
		}
	}
}

func (r *Relay) wantsPast() bool { return !r.pastDone && r.g.Notes.Load() < r.target }

func (r *Relay) roomLeft() bool {
	if r.g.free == nil {
		return true
	}
	if free, err := r.g.free(); err == nil && free < minFreeBytes {
		log.Printf("%s: ディスクの空きが%dGBを切ったため、遡るのを止める", r.url, minFreeBytes>>30)
		r.pastDone = true
		return false
	}
	return true
}

// backfill は取得済み期間の古い端から遡る。
// 過去のkind 5は取得しない。リレーが削除済みの投稿をすでに除いているため大半は役に立たず、
// kind 1の削除に絞るタグ検索は、リレーによっては数分かかるほど重い(eval/sources.md)。
func (r *Relay) backfill(ctx context.Context, c *relayConn) error {
	if !r.wantsPast() {
		return nil
	}
	err := r.pageBack(ctx, c, []int{1}, r.past, func(page) bool {
		if push(ctx, r.g.in, item{cp: &checkpoint{'l', r.url, r.past.to}}) != nil {
			return false
		}
		return r.wantsPast() && r.roomLeft()
	})
	if err = errors.Join(err, ctx.Err()); err != nil {
		return err // 切れただけなら、つなぎ直して続ける
	}
	r.pastDone = true
	if lo := r.past.to; lo < 0 {
		log.Printf("%s: backfill reached the oldest note", r.url)
	} else {
		log.Printf("%s: backfill stopped at %s", r.url, rfc3339(lo))
	}
	return nil
}

// pageBack はspの新しいほうから遡ってイベントを流し、進むたびにsp.toを縮める。
// 1ページ終えるごとにonPageを呼び、falseが返れば止める。
func (r *Relay) pageBack(ctx context.Context, c *relayConn, kinds []int, sp *span, onPage func(p page) bool) error {
	for empty := 0; sp.to >= sp.from; {
		p, err := r.fetch(ctx, c, kinds, *sp, pageLimit, r.g)
		if err != nil {
			return err
		}
		if len(p.times) == 0 {
			// 一時的に空が返ることもあるため、もう投稿がないとみなす前に確かめる。
			// 短い穴埋めでも省かない。取得済みと記録すると、二度と取り直さないため。
			if empty++; empty < 3 {
				if err := sleep(ctx, 10*pagePause); err != nil {
					return err
				}
				continue
			}
			sp.to = sp.from - 1
			return nil
		}
		empty = 0
		if sp.to, err = r.advance(ctx, c, kinds, *sp, p.times); err != nil {
			return err
		}
		if !onPage(p) {
			return nil
		}
	}
	return nil
}

// fetch は1ページ取り、続けて要求しないように休む。断られたら待ってやり直す。
func (r *Relay) fetch(ctx context.Context, c *relayConn, kinds []int, sp span, limit int, g *Ingestor) (page, error) {
	has := func(id string) bool { ok, _ := r.g.kv.Seen(id); return ok }
	for retry := rejectedWait; ; {
		began := time.Now()
		p, err := c.page(ctx, kinds, sp.from, sp.to, limit, has, g)
		if errors.Is(err, errRejected) {
			// 張り直すとかえって負荷になるため、つないだまま待ってからやり直す。
			wait := retry.next()
			log.Printf("%s: %s (retry in %v from %s)", r.url, inLang(err.Error(), "ja"), wait, rfc3339(sp.to))
			if err := sleep(ctx, wait); err != nil {
				return page{}, err
			}
			continue
		}
		if err != nil {
			return page{}, err
		}
		return p, sleep(ctx, max(pagePause, time.Since(began)))
	}
}

// advance は、届いたイベントの時刻から次に読む位置を決める。
//
// リレーはまれに、離れた時期のイベントを含むページを返す。それをそのまま信じると、
// 間の期間をすべて飛ばしてしまう。不自然な空白があれば、その期間だけを取り直して確かめる。
func (r *Relay) advance(ctx context.Context, c *relayConn, kinds []int, sp span, times []int64) (next int64, err error) {
	until := sp.to
	for {
		i := findHole(until, times)
		if i < 0 {
			break
		}
		hole := span{times[i] + 1, until}
		if i > 0 {
			hole.to = times[i-1]
		}
		var found page
		for try := 0; try < 2 && len(found.times) == 0; try++ {
			// 端のイベントは手元にあるため、それより古いものがあるかを見る。
			if found, err = r.fetch(ctx, c, kinds, span{hole.from, hole.to - 1}, pageLimit, r.g); err != nil {
				return 0, err
			}
		}
		if len(found.times) > 0 {
			log.Printf("%s: %sから%sへ飛ぶところを取り直した", r.url, rfc3339(hole.to), rfc3339(times[i]))
			until, times = hole.to, found.times
			continue
		}
		until, times = times[i], times[i:] // 本当に投稿がない期間
	}
	// 同じ秒のイベントがページをまたぐため、境界の秒は次のページでも取得する。
	if next = times[len(times)-1]; next >= sp.to {
		next = sp.to - 1
	}
	return next, nil
}

// findHole は、周りと比べて不自然に長い空白を探し、その古い側の位置を返す。なければ-1。
func findHole(until int64, times []int64) int {
	gaps := make([]int64, len(times))
	prev := until
	for i, t := range times {
		gaps[i], prev = prev-t, t
	}
	limit := int64(3600)
	if len(gaps) >= 20 { // 少なければ、もともとまばらなのかを判断できない
		sorted := slices.Sorted(slices.Values(gaps))
		limit = max(limit, 50*sorted[len(sorted)/2])
	}
	return slices.IndexFunc(gaps, func(g int64) bool { return g > limit })
}

/* 抜けの点検 */

const (
	probeStep  = 86400 // 点検する間隔
	probeLimit = 50
)

// recheck は、取得済みのはずの期間に抜けがないかを、1日ごとに少しだけ取って確かめ、抜けていれば埋める。
// 0.1.3までは、途中を飛ばしたまま取得済みと記録することがあったため、更新後に1度だけ行う。
func (r *Relay) recheck(ctx context.Context, c *relayConn) error {
	defer r.checking.Store(0)
	save := func() error {
		r.checking.Store(r.check.to)
		return push(ctx, r.g.in, item{cp: &checkpoint{'c', r.url, r.check.to}})
	}
	for r.check != nil && r.wantsPast() {
		r.checking.Store(r.check.to)
		if r.check.to <= r.check.from {
			log.Printf("%s: 抜けの点検が終わった", r.url)
			r.check = nil
			return push(ctx, r.g.in, item{cp: &checkpoint{'c', r.url, 0}})
		}
		at := max(r.check.to-probeStep, r.check.from)
		ok, err := r.holds(ctx, c, at)
		if err != nil {
			return err
		}
		if ok {
			r.check.to = at
			if err := save(); err != nil {
				return err
			}
			continue
		}
		// 抜けの新しい側の端を絞り込み、そこから取得済みの期間に着くまで集める。
		fill := span{r.check.from, r.check.to}
		for fill.to-at > 600 {
			mid := (fill.to + at) / 2
			if ok, err = r.holds(ctx, c, mid); err != nil {
				return err
			}
			if ok {
				fill.to = mid
			} else {
				at = mid
			}
		}
		log.Printf("%s: %sから抜けていたため、集め直す", r.url, rfc3339(fill.to))
		var saveErr error
		pages, found := 0, false
		err = r.pageBack(ctx, c, []int{1}, &fill, func(p page) bool {
			r.check.to = fill.to
			saveErr = save()
			pages++
			found = found || !p.held()
			// 最初の数ページは、端の手前の取得済みの分を含む。
			reached := p.held() && (found || pages >= 3)
			return saveErr == nil && r.wantsPast() && r.roomLeft() && !reached
		})
		if err = errors.Join(err, saveErr, ctx.Err()); err != nil {
			return err
		}
		r.check.to = min(r.check.to, fill.to)
	}
	return nil
}

// holds は、atより前の投稿をすでに持っているかを確かめる。
func (r *Relay) holds(ctx context.Context, c *relayConn, at int64) (bool, error) {
	p, err := r.fetch(ctx, c, []int{1}, span{r.check.from, at}, probeLimit, nil)
	return p.held(), err
}
