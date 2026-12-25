package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"github.com/coder/websocket"
)

const (
	// リレー側の上限が小さければ、その件数で返ってくる。
	pageLimit = 1000
	// 過去分を遡るとき、リレーに負荷をかけ続けないようページごとに休む時間。
	pagePause = 100 * time.Millisecond
	// 再接続時に、遅れて届いたイベントを拾うために重ねて取得する秒数。
	overlapSec = 600
)

// 空きがこれを下回ったら遡るのをやめる。索引をまとめ直す余地と、同じSSDを使う
// ほかのアプリの分を残す。新着の購読は量が少ないため続ける。
var minFreeBytes uint64 = 20 << 30

type relayConn struct {
	url string
	ws  *websocket.Conn
}

func dialRelay(ctx context.Context, url string) (*relayConn, error) {
	dctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	ws, _, err := websocket.Dial(dctx, url, nil)
	if err != nil {
		return nil, err
	}
	ws.SetReadLimit(4 << 20)
	return &relayConn{url, ws}, nil
}

func (c *relayConn) close() { _ = c.ws.CloseNow() }

func (c *relayConn) send(ctx context.Context, v ...any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return c.ws.Write(ctx, websocket.MessageText, b)
}

// next はsubのEVENTならイベントを、EOSEならnilを返す。
func (c *relayConn) next(ctx context.Context, sub string) (json.RawMessage, error) {
	for {
		_, b, err := c.ws.Read(ctx)
		if err != nil {
			return nil, err
		}
		var m []json.RawMessage
		if json.Unmarshal(b, &m) != nil || len(m) < 2 {
			continue
		}
		var typ, id string
		_ = json.Unmarshal(m[0], &typ)
		_ = json.Unmarshal(m[1], &id)
		switch {
		case typ == "EVENT" && id == sub && len(m) >= 3:
			return m[2], nil
		case typ == "EOSE" && id == sub:
			return nil, nil
		case typ == "CLOSED" && id == sub:
			return nil, fmt.Errorf("closed by relay: %s", b)
		case typ == "NOTICE":
			log.Printf("%s: %.200s", c.url, b)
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

// pageBack はsinceまで新しい順に遡ってイベントを流す。
// 先頭のcursorを基準に進み、残りは基準より新しい位置にあるときだけ取得する。
// 1ページ終えるごとにonPageへ基準の到達時刻を渡し、falseが返れば止める。
func pageBack(ctx context.Context, url string, since int64, cursors []*cursor, out chan<- item, onPage func(oldest int64) bool) error {
	c, err := dialRelay(ctx, url)
	if err != nil {
		return err
	}
	defer c.close()
	lead := cursors[0]
	for n := 0; lead.until >= since; n++ {
		active := []*cursor{lead}
		for _, o := range cursors[1:] {
			if o.until >= lead.until {
				active = append(active, o)
			}
		}
		pctx, cancel := context.WithTimeout(ctx, 60*time.Second)
		more, err := readPage(pctx, c, fmt.Sprintf("p%d", n), since, active, out)
		cancel()
		if err != nil {
			return err
		}
		if !more || !onPage(lead.until) {
			return nil
		}
		if err := sleep(ctx, pagePause); err != nil {
			return err
		}
	}
	return nil
}

// readPage は1ページ読んで各cursorを進め、先頭のcursorにまだ続きがありうるかを返す。
func readPage(ctx context.Context, c *relayConn, sub string, since int64, cursors []*cursor, out chan<- item) (more bool, err error) {
	req := []any{"REQ", sub}
	for _, cur := range cursors {
		req = append(req, cur.filter(since))
	}
	if err := c.send(ctx, req...); err != nil {
		return false, err
	}
	oldest := make([]int64, len(cursors))
	count := make([]int, len(cursors))
	for i, cur := range cursors {
		oldest[i] = cur.until
	}
	for {
		raw, err := c.next(ctx, sub)
		if err != nil {
			return false, err
		}
		if raw == nil {
			break
		}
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
		if err := push(ctx, out, item{raw: raw}); err != nil {
			return false, err
		}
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
	return count[0] > 0, c.send(ctx, "CLOSE", sub)
}

func push(ctx context.Context, out chan<- item, it item) error {
	select {
	case out <- it:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Follow はリレーを購読し続ける。切断や停止の間に届いた分は、再接続時に遡って埋める。
func Follow(ctx context.Context, kv *KV, url string, out chan<- item) {
	for wait := time.Second; ctx.Err() == nil; wait = min(wait*2, 5*time.Minute) {
		started := time.Now()
		err := follow(ctx, kv, url, out)
		if ctx.Err() != nil {
			return
		}
		if time.Since(started) > time.Minute {
			wait = time.Second
		}
		log.Printf("%s: %v (reconnect in %v)", url, err, wait)
		_ = sleep(ctx, wait)
	}
}

func follow(ctx context.Context, kv *KV, url string, out chan<- item) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	c, err := dialRelay(ctx, url)
	if err != nil {
		return err
	}
	defer c.close()
	start := time.Now().Unix()
	if err := c.send(ctx, "REQ", "live", map[string]any{"kinds": []int{1, 5}, "since": start - 60}); err != nil {
		return err
	}
	log.Printf("%s: subscribed", url)

	errc := make(chan error, 2)
	go func() {
		for {
			raw, err := c.next(ctx, "live")
			if err != nil {
				errc <- err
				return
			}
			if raw != nil {
				if err := push(ctx, out, item{raw: raw}); err != nil {
					return
				}
			}
		}
	}()
	go func() { errc <- keepUp(ctx, c, kv, url, start, out) }()
	return <-errc
}

// keepUp は停止中の抜けを埋め、終わったら新しい端のチェックポイントを進め続ける。
func keepUp(ctx context.Context, c *relayConn, kv *KV, url string, start int64, out chan<- item) error {
	hi, ok, err := kv.Checkpoint('h', url)
	if err != nil {
		return err
	}
	if ok {
		if err := pageBack(ctx, url, hi-overlapSec, []*cursor{{kinds: []int{1, 5}, until: start}}, out, func(int64) bool { return true }); err != nil {
			return fmt.Errorf("gap fill: %w", err)
		}
	} else if err := push(ctx, out, item{cp: &checkpoint{'l', url, start}}); err != nil {
		return err
	}
	for {
		now := time.Now().Unix()
		if err := c.ws.Ping(ctx); err != nil {
			return err
		}
		if err := push(ctx, out, item{cp: &checkpoint{'h', url, now}}); err != nil {
			return err
		}
		if err := sleep(ctx, 30*time.Second); err != nil {
			return err
		}
	}
}

// Backfill は取得済み期間の古い端から、kind 1を合計count件保存するまで遡る。
// リレーは削除済みの投稿をすでに除いているため、過去のkind 5の大半は役に立たない。
// 別のリレーに残った投稿の分として、kind 1の削除だと明示されたものだけを取得する。
func Backfill(ctx context.Context, g *Ingestor, url string, count int64) error {
	lo, ok, err := g.kv.Checkpoint('l', url)
	if err != nil {
		return err
	}
	if !ok {
		lo = time.Now().Unix()
		if err := push(ctx, g.in, item{cp: &checkpoint{'h', url, lo}}); err != nil {
			return err
		}
	}
	notes, deletions := &cursor{kinds: []int{1}, until: lo}, &cursor{kinds: []int{5}, tagK: "1", until: lo}
	for retry := 0; ; {
		err := pageBack(ctx, url, 0, []*cursor{notes, deletions}, g.in, func(oldest int64) bool {
			lo, retry = oldest, 0
			if push(ctx, g.in, item{cp: &checkpoint{'l', url, lo}}) != nil {
				return false
			}
			if free, err := freeBytes(g.dir); err == nil && free < minFreeBytes {
				log.Printf("%s: ディスクの空きが%dGBを切ったため、遡るのを止める", url, minFreeBytes>>30)
				return false
			}
			return g.Notes.Load() < count
		})
		if err == nil || ctx.Err() != nil {
			log.Printf("%s: backfill stopped at %s", url, rfc3339(lo))
			return ctx.Err()
		}
		if retry++; retry > 5 {
			return fmt.Errorf("%s: %w", url, err)
		}
		log.Printf("%s: %v (retry %d from %s)", url, err, retry, rfc3339(lo))
		if err := sleep(ctx, time.Duration(retry)*5*time.Second); err != nil {
			return err
		}
	}
}
