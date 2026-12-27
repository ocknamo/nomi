package main

import (
	_ "embed"
	"slices"
	"strings"
	"unicode"
)

// 簡体字と繁体字の対応。1行に、簡体字、よく使う繁体字、ほかの繁体字の順に並べる。
// OpenCC(https://github.com/BYVoid/OpenCC、Apache License 2.0)の表をまとめ直したもの。
//
//go:embed third_party/opencc/han.txt
var hanTable string

var toSimplified, toTraditional = func() (s, t map[rune]rune) {
	s, t = map[rune]rune{}, map[rune]rune{}
	for line := range strings.Lines(hanTable) {
		row := []rune(strings.TrimSpace(line))
		for _, r := range row[1:] {
			s[r] = row[0]
		}
		t[row[0]] = row[1]
	}
	return s, t
}()

// hanVariants は、中国語かもしれない検索語を、簡体字と繁体字のもう一方に書き換えたものを返す。
// 1文字ずつ置き換えるだけなので、「頭髮」のように文脈で決まる字には合わないことがある。
// 索引は字体を区別したままにする。そろえると、日本語の「機」と「机」なども同じになってしまうため。
func hanVariants(terms []string) (out [][]string) {
	text := strings.Join(terms, " ")
	if strings.ContainsFunc(text, func(r rune) bool { return unicode.In(r, unicode.Hiragana, unicode.Katakana) }) {
		return nil
	}
	for _, table := range []map[rune]rune{toSimplified, toTraditional} {
		v := strings.Map(func(r rune) rune {
			if to, ok := table[r]; ok {
				return to
			}
			return r
		}, text)
		if words := strings.Split(v, " "); v != text && !slices.ContainsFunc(out, func(o []string) bool { return slices.Equal(o, words) }) {
			out = append(out, words)
		}
	}
	return out
}
