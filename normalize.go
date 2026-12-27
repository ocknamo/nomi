package main

import (
	"crypto/sha256"
	"regexp"
	"strings"

	"golang.org/x/text/unicode/norm"
)

var (
	// 日本語はURLの直後に空白なしで続くことがあるため、ASCIIの範囲だけをURLとみなす。
	urlRe   = regexp.MustCompile(`(?i)https?://[!-~]+`)
	nostrRe = regexp.MustCompile(`(?i)nostr:[a-z0-9]+`)
	// NIP-50の拡張(include:spam、language:ja など)。
	extRe = regexp.MustCompile(`^[a-z_]+:\S+$`)
)

// Normalize は索引時と検索時で共通の正規化。アクセント記号は、索引のバージョンに合わせてFoldで外す。
// ここを変えたら、indexVersionを上げて索引を入れ替えること。
func Normalize(s string) string {
	s = urlRe.ReplaceAllString(s, " ")
	s = nostrRe.ReplaceAllString(s, " ")
	s = strings.ToLower(norm.NFKC.String(s))
	return strings.Join(strings.Fields(s), " ")
}

// QueryTerms は検索文字列を、AND条件で使う正規化済みの語に分ける。
func QueryTerms(search string) []string {
	var kept []string
	for _, f := range strings.Fields(search) {
		if !extRe.MatchString(f) {
			kept = append(kept, f)
		}
	}
	seen := map[string]bool{}
	var terms []string
	for _, t := range strings.Fields(Normalize(strings.Join(kept, " "))) {
		t = strings.Trim(t, `"`)
		if t != "" && !seen[t] {
			seen[t] = true
			terms = append(terms, t)
		}
	}
	return terms
}

// ContainsAll は正規化済みの本文がすべての語を含むかを返す。
func ContainsAll(text string, terms []string) bool {
	for _, t := range terms {
		if !containsTerm(text, t) {
			return false
		}
	}
	return true
}

// containsTerm は部分一致で調べる。ただし英数字で始まる語は単語の先頭からの一致に限り、
// 「ai」が「said」に一致するのを防ぐ(「zap」は「zaps」に一致する)。
func containsTerm(text, term string) bool {
	for from := 0; ; {
		i := strings.Index(text[from:], term)
		if i < 0 {
			return false
		}
		at := from + i
		if at == 0 || !isAlnum(term[0]) || !isAlnum(text[at-1]) {
			return true
		}
		from = at + 1
	}
}

func isAlnum(b byte) bool { return b >= 'a' && b <= 'z' || b >= '0' && b <= '9' }

// textKey は、本文が同じ投稿を見分けるための値。大文字と小文字、空白の違いだけを無視する。
// リンク先や引用だけが違う投稿は、別のものとして扱う。
func textKey(content string) [32]byte {
	return sha256.Sum256([]byte(strings.Join(strings.Fields(strings.ToLower(content)), " ")))
}
