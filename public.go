package main

import (
	"errors"
	"fmt"
	"net/http"
	"net/netip"
	"net/url"
	"path"
	"strings"
	"sync"
	"unicode"
	"unicode/utf8"

	"github.com/nbd-wtf/go-nostr"
	"github.com/nbd-wtf/go-nostr/nip19"
	"golang.org/x/time/rate"
)

/* 訪問者ごとの制限 */

// visitor は、Cloudflare Tunnel経由の訪問者を見分ける値を返す。LAN内からなら空。
// Cloudflareは、訪問者が自分で付けた同名のヘッダーを上書きする。
func visitor(r *http.Request) string {
	v := r.Header.Get("CF-Connecting-IP")
	if v == "" {
		return ""
	}
	ip, err := netip.ParseAddr(v)
	if err != nil {
		return "?"
	}
	// IPv6は1人で多数のアドレスを使えるため、/64でまとめる。
	if ip = ip.Unmap(); ip.Is6() {
		p, _ := ip.WithZone("").Prefix(64)
		return p.String()
	}
	return ip.String()
}

type clients struct {
	mu   sync.Mutex
	seen map[string]*client
}

type client struct {
	conns   int
	limiter *rate.Limiter // Quickwitへの問い合わせ
	slots   chan struct{} // 同時に動かす検索
}

func newClient() *client {
	return &client{limiter: rate.NewLimiter(reqPerSec, reqBurst), slots: make(chan struct{}, slotsPerClient)}
}

// join は接続を数え、同じ訪問者の接続すべてで分け合うclientを返す。張りすぎならnil。
// LAN内からの接続は訪問者を見分けられないため、接続ごとに制限する。
func (c *clients) join(who string) (*client, func()) {
	if who == "" {
		return newClient(), func() {}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.seen == nil {
		c.seen = map[string]*client{}
	}
	cl := c.seen[who]
	if cl == nil {
		// 切ってすぐつなぎ直しても制限が戻らないよう、しばらくは覚えておく。
		if len(c.seen) >= 2*maxConns {
			for k, v := range c.seen {
				if v.conns == 0 && v.limiter.Tokens() >= reqBurst {
					delete(c.seen, k)
				}
			}
		}
		cl = newClient()
		c.seen[who] = cl
	}
	if cl.conns >= maxPerClient {
		return nil, nil
	}
	cl.conns++
	return cl, func() {
		c.mu.Lock()
		cl.conns--
		c.mu.Unlock()
	}
}

/* 連絡先と、検索結果に出さないもの */

const maxHidden = 1000

// site は公開に関わる設定を、検索のたびに使いやすい形にしたもの。
type site struct {
	contact       string
	hidden        map[string]bool // 投稿は "e"+ID、投稿者は "p"+公開鍵
	hiddenAuthors []string
	hideBridged   bool
}

func newSite(s settings) *site {
	out := &site{contact: s.Contact, hidden: map[string]bool{}, hideBridged: s.HideBridged}
	for _, h := range s.Hidden {
		_, id, author, err := parseHidden(h)
		if err != nil {
			continue
		}
		if id != "" {
			out.hidden["e"+id] = true
		}
		if author != "" {
			out.hidden["p"+author] = true
			out.hiddenAuthors = append(out.hiddenAuthors, author)
		}
	}
	return out
}

func (s *site) hides(id, pubkey string) bool { return s.hidden["e"+id] || s.hidden["p"+pubkey] }

// describe はNIP-11の情報に連絡先を足す。contactはURIで書くことになっている。
func (s *site) describe(info map[string]any) {
	if s.contact == "" {
		return
	}
	info["contact"] = s.contact
	link := strings.HasPrefix(s.contact, "https://") || strings.HasPrefix(s.contact, "http://")
	canonical, _, author, err := parseHidden(s.contact)
	switch {
	case link: // リンクは、すでにURIになっている。中の16進は、何を指すかわからない
		if err == nil && strings.HasPrefix(canonical, "npub1") {
			info["pubkey"] = author
		}
	case err == nil && author != "":
		if npub, err := nip19.EncodePublicKey(author); err == nil {
			info["contact"], info["pubkey"] = "nostr:"+npub, author
		}
	case strings.Contains(s.contact, "@") && !strings.Contains(s.contact, ":"):
		info["contact"] = "mailto:" + s.contact
	}
}

func checkContact(s string) (string, error) {
	s = strings.TrimPrefix(strings.TrimSpace(s), "nostr:")
	if utf8.RuneCountInString(s) > 200 || strings.ContainsFunc(s, unicode.IsControl) {
		return "", errors.New("[[連絡先は200文字までの1行で書いてください||The contact must be a single line of up to 200 characters]]")
	}
	return s, nil
}

// checkHidden は書き方を揃え、空行と重複を除く。
func checkHidden(list []string) ([]string, error) {
	out, seen := []string{}, map[string]bool{}
	for _, s := range list {
		if s = strings.TrimSpace(s); s == "" {
			continue
		}
		s, _, _, err := parseHidden(s)
		if err != nil {
			return nil, err
		}
		if !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	if len(out) > maxHidden {
		return nil, fmt.Errorf("[[検索結果に出さないものは%[1]d件までです||You can hide up to %[1]d notes and authors]]", maxHidden)
	}
	return out, nil
}

// parseHidden は、投稿や投稿者を表す文字列かリンクを読み、揃えた書き方とIDか公開鍵を返す。
// 16進の64文字はどちらか区別できないため、両方として扱う。
func parseHidden(s string) (canonical, id, author string, err error) {
	text := s
	if u, uerr := url.Parse(s); uerr == nil && (u.Scheme == "https" || u.Scheme == "http") {
		text = path.Base(u.Path)
	}
	text = strings.ToLower(strings.TrimPrefix(text, "nostr:"))
	if nostr.IsValid32ByteHex(text) {
		return text, text, text, nil
	}
	_, v, derr := nip19.Decode(text)
	if derr == nil {
		switch v := v.(type) {
		case nostr.EventPointer:
			id = v.ID
		case nostr.ProfilePointer:
			author = v.PublicKey
		case string:
			if strings.HasPrefix(text, "note1") {
				id = v
			} else if strings.HasPrefix(text, "npub1") {
				author = v
			}
		}
	}
	switch {
	case nostr.IsValid32ByteHex(id):
		canonical, err = nip19.EncodeNote(id)
	case nostr.IsValid32ByteHex(author):
		canonical, err = nip19.EncodePublicKey(author)
	default:
		err = fmt.Errorf("[[投稿か投稿者として読めません||Not a note or an author]]: %.100s", s)
	}
	return canonical, id, author, err
}
