package main

import (
	"net/http"
	"regexp"
	"time"

	"golang.org/x/text/language"
)

// 画面に出す文は、[[日本語||English]] の形で両方を並べて書き、返すときに片方を選ぶ。
var pairRe = regexp.MustCompile(`(?s)\[\[(.*?)\|\|(.*?)\]\]`)

func inLang(s, lang string) string {
	if lang == "en" {
		return pairRe.ReplaceAllString(s, "$2")
	}
	return pairRe.ReplaceAllString(s, "$1")
}

// langOf は、見ている人に合わせた言語("ja" か "en")を返す。
// 画面で選んだもの、ブラウザの設定の順に見る。何もわからなければ日本語にする。
func langOf(r *http.Request) string {
	if v := chosenLang(r); v != "" {
		return v
	}
	if c, err := r.Cookie("lang"); err == nil && (c.Value == "ja" || c.Value == "en") {
		return c.Value
	}
	tags, _, _ := language.ParseAcceptLanguage(r.Header.Get("Accept-Language"))
	other := false
	for _, t := range tags { // 望む順に並んでいる
		switch base, sure := t.Base(); {
		case sure == language.No || base.String() == "mul": // 「*」は何でもよいという意味
		case base.String() == "ja" || base.String() == "en":
			return base.String()
		default:
			other = true
		}
	}
	if other {
		return "en"
	}
	return "ja"
}

// chosenLang は、URLの ?lang= で選んだ言語を返す。
func chosenLang(r *http.Request) string {
	if v := r.URL.Query().Get("lang"); v == "ja" || v == "en" {
		return v
	}
	return ""
}

// rememberLang は、URLで選んだ言語を次からも使うようにする。
func rememberLang(w http.ResponseWriter, r *http.Request) {
	if v := chosenLang(r); v != "" {
		http.SetCookie(w, &http.Cookie{Name: "lang", Value: v, Path: "/", MaxAge: int(365 * 24 * time.Hour / time.Second), HttpOnly: true, SameSite: http.SameSiteLaxMode})
	}
}
