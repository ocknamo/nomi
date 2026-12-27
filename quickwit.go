package main

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"text/template"
	"time"
	"unicode/utf8"
)

const (
	Bigram    = "bigram"
	Segmenter = "unicode_segmenter"
)

var tokenizers = []string{Segmenter, Bigram}

//go:embed index.yaml
var indexYAML string
var indexTmpl = template.Must(template.New("index").Parse(indexYAML))

// Index はトークナイザごとに1つ持つQuickwitのインデックス。
type Index struct {
	base      string
	tokenizer string
	http      *http.Client
}

func NewIndex(base, tokenizer string) (*Index, error) {
	if tokenizer != Bigram && tokenizer != Segmenter {
		return nil, fmt.Errorf("unknown tokenizer %q (%s or %s)", tokenizer, Bigram, Segmenter)
	}
	return &Index{base: base, tokenizer: tokenizer, http: &http.Client{Timeout: 60 * time.Second}}, nil
}

func (x *Index) ID() string { return "kind1-" + x.tokenizer }

type apiError struct {
	Status int
	Body   string
}

func (e *apiError) Error() string {
	return fmt.Sprintf("quickwit: status %d: %.500s", e.Status, e.Body)
}

func (x *Index) do(ctx context.Context, method, path, contentType string, body []byte) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, method, x.base+"/api/v1"+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", contentType)
	res, err := x.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, maxResponseBytes+1))
	if err == nil && len(b) > maxResponseBytes {
		err = errors.New("quickwit: response is too large")
	}
	if err != nil {
		return nil, err
	}
	if res.StatusCode/100 != 2 {
		return nil, &apiError{res.StatusCode, string(b)}
	}
	return b, nil
}

func isStatus(err error, status int) bool {
	e, ok := err.(*apiError)
	return ok && e.Status == status
}

// Ensure はQuickwitの起動を待ち、インデックスがなければ作る。
func (x *Index) Ensure(ctx context.Context) (created bool, err error) {
	for i := 0; i < 60; i++ {
		_, err = x.do(ctx, "GET", "/indexes/"+x.ID(), "", nil)
		if err == nil {
			return false, nil
		}
		if isStatus(err, 404) {
			return true, x.create(ctx)
		}
		if serr := sleep(ctx, time.Second); serr != nil {
			return false, serr
		}
	}
	return false, err
}

func (x *Index) create(ctx context.Context) error {
	record := "freq"
	if x.tokenizer == Segmenter {
		record = "position"
	}
	var buf bytes.Buffer
	if err := indexTmpl.Execute(&buf, map[string]string{"ID": x.ID(), "Tokenizer": x.tokenizer, "Record": record}); err != nil {
		return err
	}
	_, err := x.do(ctx, "POST", "/indexes", "application/yaml", buf.Bytes())
	return err
}

// Recreate はインデックスを消して空の状態で作り直す。
func (x *Index) Recreate(ctx context.Context) error {
	if _, err := x.Ensure(ctx); err != nil {
		return err
	}
	if _, err := x.do(ctx, "DELETE", "/indexes/"+x.ID(), "", nil); err != nil {
		return err
	}
	return x.create(ctx)
}

type doc struct {
	ID         string `json:"id"`
	PubKey     string `json:"pubkey"`
	CreatedAt  int64  `json:"created_at"`
	SearchText string `json:"search_text"`
	RawEvent   string `json:"raw_event"`
}

// Quickwitの既定の上限(10MB)に収める。
const maxIngestBytes = 8 << 20

const (
	maxResponseBytes = 64 << 20
	maxIndexText     = 128 << 10
)

// Ingest はkind 1を投入する。受理されるまで再試行し、ctxの終了時だけ諦める。
func (x *Index) Ingest(ctx context.Context, evs []*Event) error {
	var buf bytes.Buffer
	for _, e := range evs {
		if e.Kind != 1 {
			continue
		}
		b, err := json.Marshal(doc{e.ID, e.PubKey, int64(e.CreatedAt), indexText(e.Content), string(e.Raw)})
		if err != nil {
			return err
		}
		if buf.Len()+len(b) > maxIngestBytes {
			if err := x.post(ctx, buf.Bytes()); err != nil {
				return err
			}
			buf.Reset()
		}
		buf.Write(b)
		buf.WriteByte('\n')
	}
	return x.post(ctx, buf.Bytes())
}

// indexText は末尾に空白を足す。最後の文字から始まる2-gramも作られ、
// 1文字の検索を前方一致で引けるようになる。
func indexText(content string) string {
	text := Normalize(content)
	// 正規化で10倍以上に延びる文字がある。索引に入れるのは先頭だけにする。
	if len(text) > maxIndexText {
		text = strings.ToValidUTF8(text[:maxIndexText], "")
	}
	return text + " "
}

func (x *Index) post(ctx context.Context, body []byte) error {
	if len(body) == 0 {
		return nil
	}
	for wait := 100 * time.Millisecond; ; wait = min(wait*2, 10*time.Second) {
		b, err := x.do(ctx, "POST", "/"+x.ID()+"/ingest", "application/json", body)
		if err == nil {
			var r struct {
				Rejected int `json:"num_rejected_docs"`
			}
			if json.Unmarshal(b, &r) == nil && r.Rejected > 0 {
				log.Printf("quickwit rejected %d docs: %.300s", r.Rejected, b)
			}
			return nil
		}
		// 429以外の4xxは、再試行しても直らない。
		if e, ok := err.(*apiError); ok && e.Status/100 == 4 && e.Status != 429 && e.Status != 408 {
			return err
		}
		if wait > time.Second {
			log.Printf("ingest retry in %v: %v", wait, err)
		}
		if serr := sleep(ctx, wait); serr != nil {
			return serr
		}
	}
}

type Query struct {
	Terms   []string
	IDs     []string
	Authors []string
	Since   *int64
	Until   *int64

	NotAuthors []string
}

type Hit struct {
	ID        string `json:"id"`
	PubKey    string `json:"pubkey"`
	CreatedAt int64  `json:"created_at"`
	RawEvent  string `json:"raw_event"`
}

// Search は関連度順(同点なら新しい順)で返す。
func (x *Index) Search(ctx context.Context, q Query, from, size int) ([]Hit, error) {
	hits, _, err := x.search(ctx, q, from, size, "id,created_at,raw_event", "_score", "created_at")
	return hits, err
}

// Newest は一致した全件数と、新しい順にsize件のIDを返す。
func (x *Index) Newest(ctx context.Context, q Query, size int) (hits []Hit, total int, err error) {
	return x.search(ctx, q, 0, size, "id,created_at", "created_at")
}

// Indexed は、索引に実際に入っているものだけを返す。
func (x *Index) Indexed(ctx context.Context, ds []deletion) (ids []string, err error) {
	want := map[deletion]bool{}
	var q Query
	for _, d := range ds {
		want[d] = true
		q.IDs = append(q.IDs, d.id)
	}
	hits, _, err := x.search(ctx, q, 0, 10*len(ds), "id,pubkey", "created_at")
	for _, h := range hits {
		if d := (deletion{h.ID, h.PubKey}); want[d] {
			delete(want, d) // 同じIDが二重に入っていても1回だけ
			ids = append(ids, h.ID)
		}
	}
	return ids, err
}

// Delete は削除タスクを1つ積む。Quickwitが後で索引を書き直すまで、データは残る。
func (x *Index) Delete(ctx context.Context, ids []string) error {
	body, err := json.Marshal(map[string]string{"query": "id:IN [" + strings.Join(ids, " ") + "]"})
	if err != nil {
		return err
	}
	_, err = x.do(ctx, "POST", "/"+x.ID()+"/delete-tasks", "application/json", body)
	return err
}

func (x *Index) search(ctx context.Context, q Query, from, size int, include string, sortBy ...string) (hits []Hit, total int, err error) {
	must := []any{}
	for _, t := range q.Terms {
		must = append(must, x.termQuery(t))
	}
	filter := []any{}
	if len(q.IDs) > 0 {
		filter = append(filter, map[string]any{"terms": map[string]any{"id": q.IDs}})
	}
	if len(q.Authors) > 0 {
		filter = append(filter, map[string]any{"terms": map[string]any{"pubkey": q.Authors}})
	}
	if q.Since != nil || q.Until != nil {
		r := map[string]any{}
		if q.Since != nil {
			r["gte"] = rfc3339(*q.Since)
		}
		if q.Until != nil {
			r["lte"] = rfc3339(*q.Until)
		}
		filter = append(filter, map[string]any{"range": map[string]any{"created_at": r}})
	}
	match := map[string]any{"must": must, "filter": filter}
	if len(q.NotAuthors) > 0 {
		match["must_not"] = []any{map[string]any{"terms": map[string]any{"pubkey": q.NotAuthors}}}
	}
	sort := []any{}
	for _, f := range sortBy {
		sort = append(sort, map[string]any{f: map[string]any{"order": "desc"}})
	}
	body, err := json.Marshal(map[string]any{
		"from": from, "size": size, "track_total_hits": true,
		"query": map[string]any{"bool": match},
		"sort":  sort,
	})
	if err != nil {
		return nil, 0, err
	}
	b, err := x.do(ctx, "POST", "/_elastic/"+x.ID()+"/_search?_source_includes="+url.QueryEscape(include), "application/json", body)
	if err != nil {
		return nil, 0, err
	}
	var r struct {
		Hits struct {
			Total struct{ Value int }
			Hits  []struct {
				Source Hit `json:"_source"`
			}
		}
	}
	if err := json.Unmarshal(b, &r); err != nil {
		return nil, 0, err
	}
	for _, h := range r.Hits.Hits {
		hits = append(hits, h.Source)
	}
	return hits, r.Hits.Total.Value, nil
}

func (x *Index) termQuery(t string) any {
	if x.tokenizer == Segmenter {
		return map[string]any{"match_phrase": map[string]any{"search_text": map[string]any{"query": t}}}
	}
	if utf8.RuneCountInString(t) == 1 {
		return map[string]any{"prefix": map[string]any{"search_text": map[string]any{"value": t}}}
	}
	return map[string]any{"match": map[string]any{"search_text": map[string]any{"query": t, "operator": "AND"}}}
}

type Stats struct {
	Docs  int64 `json:"num_published_docs"`
	Bytes int64 `json:"size_published_splits"`
}

func (x *Index) Stats(ctx context.Context) (s Stats, err error) {
	b, err := x.do(ctx, "GET", "/indexes/"+x.ID()+"/describe", "", nil)
	if err == nil {
		err = json.Unmarshal(b, &s)
	}
	return s, err
}

func rfc3339(sec int64) string { return time.Unix(sec, 0).UTC().Format(time.RFC3339) }

func sleep(ctx context.Context, d time.Duration) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(d):
		return nil
	}
}
