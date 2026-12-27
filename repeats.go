package main

import (
	"encoding/binary"
	"regexp"
	"sync"
	"unicode/utf8"
)

// 索引に入れる印。検索で除いたり、後回しにしたりするために使う。
const (
	flagBridged = "bridged" // ほかのSNSから転送された投稿(NIP-48)
	flagRepeat  = "repeat"  // 時報など、くり返し投稿されたもの
)

// 転送元の名前は投稿者が自由に書けるため、索引に入れるのは名前らしいものだけにする。
var protocolRe = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{0,31}$`)

// protocolFlags は、転送元のプロトコルを表す印("protocol:rss" など)を返す。
func protocolFlags(protocols []string) (flags []string) {
	for _, p := range protocols {
		if protocolRe.MatchString(p) {
			flags = append(flags, "protocol:"+p)
		}
	}
	return flags
}

// entry は索引に入れる投稿。
type entry struct {
	*Event
	text  string // 正規化した本文
	flags []string
}

// entries は、索引に入れるものを選び、印を付ける。
// URLだけの投稿など、検索できる文字がないものは入れない。語で探しても出ないため。
func entries(evs []*Event, r *repeats) (out []entry) {
	for _, e := range evs {
		if e.Kind != 1 {
			continue
		}
		n := entry{Event: e, text: Normalize(e.Content)}
		if n.text == "" {
			continue
		}
		if e.Bridged() {
			n.flags = append(append(n.flags, flagBridged), protocolFlags([]string{e.Protocol()})...)
		}
		if r.seen(n) {
			n.flags = append(n.flags, flagRepeat)
		}
		out = append(out, n)
	}
	return out
}

const (
	repeatWindow = 10_000_000 // これだけの投稿を見たら、古い記憶から捨てる
	repeatChars  = 15         // 別の人どうしでも同じ投稿とみなす長さ。あいさつを巻き込まないようにする
)

// repeats は、くり返しの投稿を見分ける。3回目からをくり返しとする。
//
// 同じ人の投稿は、数字だけが違っても同じとみなす(時報や計測の結果)。
// 記憶はブルームフィルタなので、2億件でも数十MBで済む。まれに見落とすことはあっても、
// 1回目の投稿をくり返しと間違えるのは1万件に1件ほど。再起動すると忘れるが、
// 3回目からまた見分けられる。
type repeats struct {
	mu        sync.Mutex
	now, prev memory
	n         int
}

type memory struct{ once, twice *idFilter }

func newMemory() memory {
	return memory{newIDFilter(repeatWindow), newIDFilter(repeatWindow / 4)}
}

func newRepeats() *repeats { return &repeats{now: newMemory()} }

var digitRe = regexp.MustCompile(`\p{Nd}+`)

func (r *repeats) seen(e entry) bool {
	key := textKey(e.PubKey + " " + digitRe.ReplaceAllString(e.text, "0"))
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.n++; r.n > repeatWindow {
		r.now, r.prev, r.n = newMemory(), r.now, 0
	}
	again := r.count(key)
	if utf8.RuneCountInString(e.text) >= repeatChars {
		again = r.count(textKey(e.Content)) || again
	}
	return again
}

// count は、keyを見るのが3回目からならtrueを返す。
func (r *repeats) count(key [32]byte) bool {
	a, b := binary.BigEndian.Uint64(key[:8]), binary.BigEndian.Uint64(key[8:16])|1
	if !r.now.once.add(a, b) && !r.prev.once.has(a, b) {
		return false
	}
	return r.now.twice.add(a, b) || r.prev.twice.has(a, b)
}
