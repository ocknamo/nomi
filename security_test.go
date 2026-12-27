package main

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/nbd-wtf/go-nostr"
)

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
	a := NewAdapter(&fakeSearch{hits: []*Event{bad, good}}, fakeDel{}, nil)
	evs, _, err := a.search(context.Background(), &filter{Query: Query{Terms: []string{"猫"}}, limit: 20}, time.Now())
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
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), nil, c))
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
	srv := httptest.NewServer(NewWeb(NewAdapter(&fakeSearch{}, fakeDel{}, nil), nil, c))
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
	for _, host := range []string{"umbrel.local", "umbrel.local:7777", "127.0.0.1:7777", "100.64.0.1:7777", "[fd00::1]:7777", "nomi", "box.ts.net", "umbrel.lan:7777", "umbrel.home.arpa"} {
		if code := put(host); code != 200 {
			t.Errorf("Host %q = %d, want 200(手元からのアクセス)", host, code)
		}
	}
	for _, host := range []string{"evil.example", "evil.example:7777", "attacker.co.jp", "umbrel.lan.evil.example", "192.168.0.2.evil.example"} {
		if code := put(host); code != 403 {
			t.Errorf("Host %q = %d, want 403(公開FQDNからの書き込みは拒否)", host, code)
		}
	}
	// 検索結果から外したものの一覧は、読むことも許さない。
	for host, want := range map[string]int{"umbrel.local:7777": 200, "evil.example": 403} {
		req, _ := http.NewRequest("GET", srv.URL+"/settings/config", nil)
		req.Host = host
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != want {
			t.Errorf("GET from %q = %d, want %d", host, res.StatusCode, want)
		}
	}
}
