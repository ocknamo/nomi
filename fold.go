package main

import (
	"regexp"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

// foldTable は、記号つきの文字と、記号を外した文字の対応。
// 日本語の濁点やタイ語の母音も「記号」だが、外すと別の語になるため、ラテン文字とギリシャ文字に限る。
var foldTable = func() map[rune]string {
	t := map[rune]string{
		// 分解しても記号が外れない文字。
		'ø': "o", 'đ': "d", 'ł': "l", 'ı': "i", 'ß': "ss", 'æ': "ae", 'œ': "oe",
		// ロシア語では、点を省いて書くことが多い。
		'ё': "е",
	}
	for _, block := range [][2]rune{{0xC0, 0x24F}, {0x370, 0x3FF}, {0x1E00, 0x1FFF}} {
		for r := block[0]; r <= block[1]; r++ {
			d := []rune(norm.NFD.String(string(r)))
			if len(d) < 2 || !takesMark(d[0]) || strings.ContainsFunc(string(d[1:]), func(m rune) bool { return !isMark(m) }) {
				continue
			}
			t[r] = string(d[0])
			if s, ok := t[d[0]]; ok { // ǿ → ø → o
				t[r] = s
			}
		}
	}
	return t
}()

func takesMark(r rune) bool { return unicode.In(r, unicode.Latin, unicode.Greek) }

func isMark(r rune) bool { return r >= 0x300 && r <= 0x36F }

// Fold は、正規化した文字列からアクセント記号を外す。「você」は「voce」になる。
// 画面での強調も同じ規則で行う(web/app.js)。
func Fold(s string) string {
	if !strings.ContainsFunc(s, func(r rune) bool { return r >= 0xC0 }) {
		return s
	}
	var b strings.Builder
	b.Grow(len(s))
	letter := false // 直前が、記号を外してよい文字か
	for _, r := range s {
		if letter && isMark(r) { // 1文字にまとめられない組み合わせ
			continue
		}
		f, ok := foldTable[r]
		if ok {
			b.WriteString(f)
		} else {
			b.WriteRune(r)
		}
		letter = 'a' <= r && r <= 'z' || r >= 0x80 && takesMark(r)
	}
	return b.String()
}

func foldAll(terms []string) []string {
	out := make([]string, len(terms))
	for i, t := range terms {
		out[i] = Fold(t)
	}
	return out
}

// markedRe は、記号が付きうる文字の続き。
var markedRe = regexp.MustCompile(`[\p{Latin}\p{Greek}\x{300}-\x{36F}]+`)

// foldText は、索引に入れる本文を作る。記号を外した本文に、記号つきの語を元の形でも足す。
// 記号を付けて探した人に、記号まで一致する投稿を先に出すため(スペイン語のañoと、ポルトガル語のanoなど)。
func foldText(text string) string {
	folded := Fold(text)
	if folded == text {
		return text
	}
	var b strings.Builder
	b.WriteString(folded)
	for _, w := range markedRe.FindAllString(text, -1) {
		if Fold(w) != w {
			b.WriteByte(' ')
			b.WriteString(w)
		}
	}
	return b.String()
}
