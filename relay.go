package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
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
// ほかのアプリの分を残す。新着の購読は量が少ないため続ける。
var minFreeBytes uint64 = 20 << 30

/* 接続 */

// relayConn は1本の接続。複数の購読を同時に流せるよう、届いたイベントを購読ごとに振り分ける。
type relayConn struct {
	url   string
	ws    *websocket.Conn
	pages int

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
		if err := c.dispatch(b); err != nil {
			return err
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
				return fmt.Errorf("%w: %vの間、応答がない", errRejected, pageTimeout)
			}
		}
	}
}

// cursor は1つのフィルタで過去へ遡る位置。kindが重ならなければ、1回のREQに並べられる。
type cursor struct {
	kinds []int
	tagK  string // 空でなければ、kタグがこの値のものに絞る
	until int64
}

func (c *cursor) filter(since int64) map[string]any {
	f := map[string]any{"kinds": c.kinds, "until": c.until, "limit": pageLimit}
	if c.tagK != "" {
		f["#k"] = []string{c.tagK}
	}
	if since > 0 {
		f["since"] = since
	}
	return f
}

// page は1ページ読んで各cursorを進め、先頭のcursorにまだ続きがありうるかを返す。
// 途中で失敗したらcursorを進めないため、同じページからやり直せる。
func (c *relayConn) page(ctx context.Context, since int64, cursors []*cursor, out chan<- item) (more bool, err error) {
	var filters []any
	oldest := make([]int64, len(cursors))
	count := make([]int, len(cursors))
	for i, cur := range cursors {
		filters = append(filters, cur.filter(since))
		oldest[i] = cur.until
	}
	c.pages++
	id := fmt.Sprintf("p%d", c.pages)
	s, err := c.open(ctx, id, func(raw json.RawMessage) error {
		var e struct {
			Kind      int   `json:"kind"`
			CreatedAt int64 `json:"created_at"`
		}
		if json.Unmarshal(raw, &e) == nil {
			for i, cur := range cursors {
				if contains(cur.kinds, e.Kind) {
					count[i]++
					oldest[i] = min(oldest[i], e.CreatedAt)
				}
			}
		}
		return push(ctx, out, item{raw: raw})
	}, filters...)
	if err == nil {
		err = c.wait(ctx, s)
	}
	c.forget(id)
	if err != nil && !errors.Is(err, errRejected) {
		return false, err
	}
	if cerr := c.send(ctx, "CLOSE", id); cerr != nil || err != nil {
		return false, errors.Join(cerr, err)
	}
	for i, cur := range cursors {
		switch {
		case count[i] == 0:
			cur.until = since - 1
		// 同じ秒のイベントがページをまたぐため、境界の秒は次のページでも取得する。
		case oldest[i] < cur.until:
			cur.until = oldest[i]
		default:
			cur.until--
		}
	}
	return count[0] > 0, nil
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

	failure atomic.Value // つながっていない理由(string)。つながっていれば空

	since    int64     // いまの接続を張った時刻
	gaps     []span    // 取れていない期間。取得が進むたびにtoが縮む
	past     []*cursor // 遡っている位置。先頭がkind 1
	pastDone bool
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
		log.Printf("%s: %v (reconnect in %v)", r.url, err, wait)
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
	run(func() error { return c.read(ctx) })
	run(func() error {
		if err := r.begin(ctx); err != nil {
			return err
		}
		if r.live {
			if err := r.follow(ctx, c); err != nil {
				return err
			}
			run(func() error { return r.keepAlive(ctx, c) })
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
		if !ok || !known {
			lo = now
			if err := push(ctx, r.g.in, item{cp: &checkpoint{'l', r.url, now}}); err != nil {
				return err
			}
			if !r.live {
				if err := push(ctx, r.g.in, item{cp: &checkpoint{'h', r.url, now}}); err != nil {
					return err
				}
			}
		}
		// リレーは削除済みの投稿をすでに除いているため、過去のkind 5の大半は役に立たない。
		// 別のリレーに残った投稿の分として、kind 1の削除だと明示されたものだけを取得する。
		r.past = []*cursor{{kinds: []int{1}, until: lo}, {kinds: []int{5}, tagK: "1", until: lo}}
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
		return push(ctx, r.g.in, item{raw: raw})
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
		gap := &r.gaps[0]
		err := r.pageBack(ctx, c, gap.from, []*cursor{{kinds: []int{1, 5}, until: gap.to}}, func(oldest int64) bool {
			gap.to = oldest
			return true
		})
		if err != nil {
			return fmt.Errorf("gap fill: %w", err)
		}
		r.gaps = r.gaps[1:]
	}
	return nil
}

// keepAlive は接続を確かめながら、新しい端のチェックポイントを進め続ける。
func (r *Relay) keepAlive(ctx context.Context, c *relayConn) error {
	c.mu.Lock()
	live := c.subs["live"]
	c.mu.Unlock()
	for {
		now := time.Now().Unix()
		if err := c.ws.Ping(ctx); err != nil {
			return err
		}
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
		if err := sleep(ctx, 30*time.Second); err != nil {
			return err
		}
	}
}

func (r *Relay) wantsPast() bool { return !r.pastDone && r.g.Notes.Load() < r.target }

// backfill は取得済み期間の古い端から遡る。
func (r *Relay) backfill(ctx context.Context, c *relayConn) error {
	if !r.wantsPast() {
		return nil
	}
	err := r.pageBack(ctx, c, 0, r.past, func(oldest int64) bool {
		if push(ctx, r.g.in, item{cp: &checkpoint{'l', r.url, oldest}}) != nil {
			return false
		}
		if free, err := freeBytes(r.g.dir); err == nil && free < minFreeBytes {
			log.Printf("%s: ディスクの空きが%dGBを切ったため、遡るのを止める", r.url, minFreeBytes>>30)
			return false
		}
		return r.wantsPast()
	})
	if err = errors.Join(err, ctx.Err()); err != nil {
		return err // 切れただけなら、つなぎ直して続ける
	}
	r.pastDone = true
	if lo := r.past[0].until; lo < 0 {
		log.Printf("%s: backfill reached the oldest note", r.url)
	} else {
		log.Printf("%s: backfill stopped at %s", r.url, rfc3339(lo))
	}
	return nil
}

// pageBack はsinceまで新しい順に遡ってイベントを流す。
// 先頭のcursorを基準に進み、残りは基準より新しい位置にあるときだけ取得する。
// 1ページ終えるごとにonPageへ基準の到達時刻を渡し、falseが返れば止める。
func (r *Relay) pageBack(ctx context.Context, c *relayConn, since int64, cursors []*cursor, onPage func(oldest int64) bool) error {
	retry := rejectedWait
	lead := cursors[0]
	for lead.until >= since {
		active := []*cursor{lead}
		for _, o := range cursors[1:] {
			if o.until >= lead.until {
				active = append(active, o)
			}
		}
		began := time.Now()
		more, err := c.page(ctx, since, active, r.g.in)
		switch {
		case errors.Is(err, errRejected):
			// 張り直すとかえって負荷になるため、つないだまま待ってからやり直す。
			wait := retry.next()
			log.Printf("%s: %v (retry in %v from %s)", r.url, err, wait, rfc3339(lead.until))
			if err := sleep(ctx, wait); err != nil {
				return err
			}
			continue
		case err != nil:
			return err
		}
		retry.reset()
		if !more || !onPage(lead.until) {
			return nil
		}
		if err := sleep(ctx, max(pagePause, time.Since(began))); err != nil {
			return err
		}
	}
	return nil
}
