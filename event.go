package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/nbd-wtf/go-nostr"
)

const (
	// 1回の検索で最大200件を読むため、大きな投稿ばかりが当たるとメモリを使い切る。
	maxEventBytes = 64 << 10
	// Quickwitのunix_timestampが秒として解釈できる下限(1972-04-13)。
	minCreatedAt = 72_057_595
)

// Event は元のJSONと、それを解釈した結果の組。Rawは署名を含む1行のJSON。
type Event struct {
	nostr.Event
	Raw []byte
}

func ParseEvent(raw []byte) (*Event, error) {
	if len(raw) > maxEventBytes {
		return nil, errors.New("event too large")
	}
	return parseStored(raw)
}

// parseStored は、保存済みのイベントを解釈する。大きさの上限は後から下げたため、確かめない。
func parseStored(raw []byte) (*Event, error) {
	var buf bytes.Buffer
	if err := json.Compact(&buf, raw); err != nil {
		return nil, err
	}
	e := &Event{Raw: buf.Bytes()}
	if err := json.Unmarshal(e.Raw, &e.Event); err != nil {
		return nil, err
	}
	if !nostr.IsValid32ByteHex(e.ID) || !nostr.IsValid32ByteHex(e.PubKey) {
		return nil, errors.New("bad id or pubkey")
	}
	return e, nil
}

// IDKey は全件のIDをメモリに持つときのための短い表現で、IDの先頭8バイト。
// IDはハッシュ値なので、1,000万件でも衝突の確率は100万分の3ほどにとどまる。
func IDKey(id string) uint64 {
	k, _ := strconv.ParseUint(id[:16], 16, 64)
	return k
}

// Valid はIDと署名、時刻の範囲を検証する。
func (e *Event) Valid() bool {
	// 不正なUTF-8を含む生イベントは、Quickwitへ投入する際のJSONマーシャルで
	// U+FFFD(1バイト→3バイト)に展開され、取得時にmaxEventBytesを超えて壊れる。
	// NostrのイベントはUTF-8のJSONなので、ここで弾いて索引と元データを汚さない。
	if !utf8.Valid(e.Raw) {
		return false
	}
	if e.CreatedAt < minCreatedAt || e.CreatedAt.Time().After(time.Now().Add(24*time.Hour)) {
		return false
	}
	if !e.CheckID() {
		return false
	}
	ok, err := e.CheckSignature()
	return ok && err == nil
}

// Expired はNIP-40の期限を過ぎているかを返す。
func (e *Event) Expired(now time.Time) bool {
	for _, t := range e.Tags {
		if len(t) >= 2 && t[0] == "expiration" {
			if exp, err := strconv.ParseInt(t[1], 10, 64); err == nil && exp <= now.Unix() {
				return true
			}
		}
	}
	return false
}

// MayDeleteNotes は、kタグでkind 1以外の削除だと明示しているkind 5ならfalseを返す。
func (e *Event) MayDeleteNotes() bool {
	other := false
	for _, t := range e.Tags {
		if len(t) >= 2 && t[0] == "k" {
			if t[1] == "1" {
				return true
			}
			other = true
		}
	}
	return !other
}

// DeletedIDs はkind 5が対象とするイベントID(eタグ)を返す。
func (e *Event) DeletedIDs() []string {
	var ids []string
	for _, t := range e.Tags {
		if len(t) >= 2 && t[0] == "e" && nostr.IsValid32ByteHex(t[1]) {
			ids = append(ids, t[1])
		}
	}
	return ids
}

// protocolNostr は、転送ではなく、Nostrに直接投稿されたことを表す。
const protocolNostr = "nostr"

// Protocol は、転送された投稿なら元のプロトコル(NIP-48。"activitypub" など)を返す。
func (e *Event) Protocol() string {
	for _, t := range e.Tags {
		if len(t) > 0 && t[0] == "proxy" {
			if len(t) > 2 {
				return strings.ToLower(t[2])
			}
			return ""
		}
	}
	return protocolNostr
}

// Bridged は、ほかのSNSやサイトから転送された投稿かを返す。
func (e *Event) Bridged() bool { return e.Protocol() != protocolNostr }
