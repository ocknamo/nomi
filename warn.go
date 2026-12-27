package main

import (
	"maps"
	"slices"
	"sync"
)

// warnings は、運営者に画面で知らせること。公開用のアドレスには出さない。
var warnings = struct {
	sync.Mutex
	text map[string]string
}{text: map[string]string{}}

func warn(key, text string) {
	warnings.Lock()
	defer warnings.Unlock()
	warnings.text[key] = text
}

func unwarn(key string) {
	warnings.Lock()
	defer warnings.Unlock()
	delete(warnings.text, key)
}

func currentWarnings() []string {
	warnings.Lock()
	defer warnings.Unlock()
	return slices.Sorted(maps.Values(warnings.text))
}
