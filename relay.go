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

// pageBack はuntilからsinceまで新しい順に遡ってイベントを流す。
// 1ページ終えるごとにonPageへ到達時刻を渡し、falseが返れば止める。
func pageBack(ctx context.Context, url string, until, since int64, out chan<- item, onPage func(oldest int64) bool) error {
	c, err := dialRelay(ctx, url)
	if err != nil {
		return err
	}
	defer c.close()
	for n := 0; until >= since; n++ {
		sub := fmt.Sprintf("p%d", n)
		pctx, cancel := context.WithTimeout(ctx, 60*time.Second)
		oldest, count, err := readPage(pctx, c, sub, until, since, out)
		cancel()
		if err != nil {
			return err
		}
		if count == 0 {
			return nil
		}
		// 同じ秒のイベントがページをまたぐため、境界の秒は次のページでも取得する。
		if oldest < until {
			until = oldest
		} else {
			until--
		}
		if !onPage(until) {
			return nil
		}
		if err := sleep(ctx, pagePause); err != nil {
			return err
		}
	}
	return nil
}

func readPage(ctx context.Context, c *relayConn, sub string, until, since int64, out chan<- item) (oldest int64, count int, err error) {
	filter := map[string]any{"kinds": []int{1, 5}, "until": until, "limit": pageLimit}
	if since > 0 {
		filter["since"] = since
	}
	if err := c.send(ctx, "REQ", sub, filter); err != nil {
		return 0, 0, err
	}
	oldest = until
	for {
		raw, err := c.next(ctx, sub)
		if err != nil {
			return 0, 0, err
		}
		if raw == nil {
			return oldest, count, c.send(ctx, "CLOSE", sub)
		}
		count++
		var t struct {
			CreatedAt int64 `json:"created_at"`
		}
		if json.Unmarshal(raw, &t) == nil {
			oldest = min(oldest, t.CreatedAt)
		}
		if err := push(ctx, out, item{raw: raw}); err != nil {
			return 0, 0, err
		}
	}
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
		if err := pageBack(ctx, url, start, hi-overlapSec, out, func(int64) bool { return true }); err != nil {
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

// Backfill は取得済み期間の古い端から、合計count件を保存するまで遡る。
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
	for retry := 0; ; {
		err := pageBack(ctx, url, lo, 0, g.in, func(oldest int64) bool {
			lo, retry = oldest, 0
			if push(ctx, g.in, item{cp: &checkpoint{'l', url, lo}}) != nil {
				return false
			}
			return g.Stored.Load() < count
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
