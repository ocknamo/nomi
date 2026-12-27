package main

import (
	"bufio"
	"bytes"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"syscall"
	"time"

	"github.com/cockroachdb/pebble"
	"github.com/cockroachdb/pebble/bloom"
	"github.com/klauspost/compress/zstd"
)

// フィルタは1キーあたり10ビットなので、2億キー分にあたる。
const kvCacheBytes = 256 << 20

// KV は既読ID、削除の記録、リレーごとのチェックポイントを持つ。
//
//	s<id>          既読ID
//	d<id><pubkey>  kind 5による削除(対象IDと削除者の組)
//	q<id><pubkey>  索引に入った後で削除され、Quickwitから消すのを待つもの。値は受け取った時刻
//	h<url>, l<url> リレーごとに取得済みの期間の新しい端と古い端
//	r              作り直しの途中である印。値が1なら、このKVの復元も必要
//	m<id>, n<id>   索引の入れ替えで、元データを区切った時刻と、済んだ行数(migrate.go)
type KV struct {
	db       *pebble.DB
	readOnly bool
}

func OpenKV(dir string) (*KV, error) { return openKV(dir, false) }

// OpenKVReadOnly は、ディスクに空きがなくても開ける。検索に必要な、削除の記録だけは読めるようにする。
func OpenKVReadOnly(dir string) (*KV, error) { return openKV(dir, true) }

func openKV(dir string, readOnly bool) (kv *KV, err error) {
	defer func() { // Pebbleは、開く途中で書き込めないと、エラーを返さずにFatalfを呼ぶ
		if r := recover(); r != nil {
			fatal, ok := r.(*fatalError)
			if !ok {
				panic(r)
			}
			kv, err = nil, openError(fatal)
		}
	}()
	// 照合の大半は未読のIDなので、ブルームフィルタでディスクを読まずに済ませる。
	// 既定のキャッシュ(8MB)ではフィルタ自体が載りきらず、照合のたびに読み直してしまう。
	cache := pebble.NewCache(kvCacheBytes)
	defer cache.Unref()
	opts := &pebble.Options{Logger: quietLogger{}, Cache: cache, ReadOnly: readOnly, Levels: make([]pebble.LevelOptions, 7)}
	for i := range opts.Levels {
		opts.Levels[i].FilterPolicy = bloom.FilterPolicy(10)
	}
	db, err := pebble.Open(filepath.Join(dir, "kv"), opts)
	if err != nil {
		return nil, openError(err)
	}
	return &KV{db, readOnly}, nil
}

func openError(err error) error {
	switch {
	case errors.Is(err, syscall.ENOSPC):
		return fmt.Errorf("open kv (ディスクに空きがない): %w", err)
	case errors.Is(err, syscall.EAGAIN), strings.Contains(err.Error(), "lock held"):
		return fmt.Errorf("open kv (別のnomiが起動中でないか確認): %w", err)
	}
	return fmt.Errorf("open kv: %w", err)
}

func (k *KV) Close() error { return k.db.Close() }

func (k *KV) has(key []byte) (bool, error) {
	_, c, err := k.db.Get(key)
	if errors.Is(err, pebble.ErrNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return true, c.Close()
}

func (k *KV) Seen(id string) (bool, error)            { return k.has(seenKey(id)) }
func (k *KV) Deleted(id, pubkey string) (bool, error) { return k.has(delKey(id, pubkey)) }

func (k *KV) Checkpoint(edge byte, relay string) (int64, bool, error) {
	v, c, err := k.db.Get(append([]byte{edge}, relay...))
	if errors.Is(err, pebble.ErrNotFound) {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	defer c.Close()
	return int64(binary.BigEndian.Uint64(v)), true, nil
}

// Empty は既読IDが1件もないかを返す。
func (k *KV) Empty() (bool, error) {
	it, err := k.db.NewIter(&pebble.IterOptions{LowerBound: []byte{'s'}, UpperBound: []byte{'s' + 1}})
	if err != nil {
		return false, err
	}
	defer it.Close()
	return !it.First(), it.Error()
}

// SetRebuild は作り直しを始める印を付ける。途中で止まっても、次の起動でやり直せる。
func (k *KV) SetRebuild(restoreKV bool) error {
	at := int64(0)
	if restoreKV {
		at = 1
	}
	return k.db.Set([]byte{'r'}, timeValue(at), pebble.Sync)
}

func (k *KV) Forget(edge byte, name string) error {
	return k.db.Delete(append([]byte{edge}, name...), pebble.Sync)
}

func (k *KV) ClearRebuild() error { return k.db.Delete([]byte{'r'}, pebble.Sync) }

type coverage struct {
	relay    string
	from, to int64
}

// Ranges はリレーごとの取得済みの期間を返す。
func (k *KV) Ranges() (out []coverage, err error) {
	it, err := k.db.NewIter(&pebble.IterOptions{LowerBound: []byte{'l'}, UpperBound: []byte{'l' + 1}})
	if err != nil {
		return nil, err
	}
	defer it.Close()
	for it.First(); it.Valid(); it.Next() {
		c := coverage{relay: string(it.Key()[1:]), from: int64(binary.BigEndian.Uint64(it.Value()))}
		if c.to, _, err = k.Checkpoint('h', c.relay); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, it.Error()
}

// unifyRelays は、URLの書き方が揃っていなかったころの記録を、揃えた書き方に移す。
// 0.1.14までは、NOMI_RELAYSに書いたURLをそのまま使っていた。
func (k *KV) unifyRelays() error {
	if k.readOnly {
		return nil
	}
	ranges, err := k.Ranges()
	if err != nil {
		return err
	}
	for _, old := range ranges {
		urls, err := checkRelays([]string{old.relay})
		if err != nil || urls[0] == old.relay {
			continue
		}
		if err := k.moveRelay(old, urls[0]); err != nil {
			return err
		}
		log.Printf("%s: 取得済みの期間の記録を %s に移した", old.relay, urls[0])
	}
	return nil
}

// moveRelay は、oldの記録をurlのものにする。urlにも記録があれば、重なる期間は合わせ、
// 離れていれば長いほうを残す。間の抜けを、取得済みとみなさないようにするため。
func (k *KV) moveRelay(old coverage, url string) error {
	checked, hasCheck, err := k.Checkpoint('c', old.relay)
	if err != nil {
		return err
	}
	from, _, err := k.Checkpoint('l', url)
	if err != nil {
		return err
	}
	to, known, err := k.Checkpoint('h', url)
	if err != nil {
		return err
	}
	if known {
		at, ok, err := k.Checkpoint('c', url)
		if err != nil {
			return err
		}
		switch {
		case old.to == 0:
			old.from, old.to, checked, hasCheck = from, to, at, ok
		case max(old.from, from) <= min(old.to, to):
			old.from, old.to = min(old.from, from), max(old.to, to)
			checked, hasCheck = max(checked, at), hasCheck && ok
		case to-from > old.to-old.from:
			old.from, old.to, checked, hasCheck = from, to, at, ok
		}
	}
	b := k.db.NewBatch()
	defer b.Close()
	key := func(edge byte, url string) []byte { return append([]byte{edge}, url...) }
	for _, edge := range []byte("lhc") {
		_ = b.Delete(key(edge, old.relay), nil)
	}
	if old.to == 0 { // つないだばかりで、まだ何も取得し終えていない
		return b.Commit(pebble.Sync)
	}
	_ = b.Set(key('l', url), timeValue(old.from), nil)
	_ = b.Set(key('h', url), timeValue(old.to), nil)
	_ = b.Delete(key('c', url), nil)
	if hasCheck { // なければ、次につないだときに抜けを点検する
		_ = b.Set(key('c', url), timeValue(checked), nil)
	}
	return b.Commit(pebble.Sync)
}

// Commit はイベントの既読と削除、チェックポイントを1つのバッチで記録する。
func (k *KV) Commit(evs []*Event, cps []checkpoint) error {
	b := k.db.NewBatch()
	defer b.Close()
	for _, e := range evs {
		_ = b.Set(seenKey(e.ID), nil, nil)
		if e.Kind == 5 {
			for _, id := range e.DeletedIDs() {
				_ = b.Set(delKey(id, e.PubKey), nil, nil)
				seen, err := k.Seen(id)
				if err != nil {
					return err
				}
				if seen {
					key := delKey(id, e.PubKey)
					key[0] = 'q'
					_ = b.Set(key, timeValue(time.Now().Unix()), nil)
				}
			}
		}
	}
	for _, c := range cps {
		_ = b.Set(append([]byte{c.edge}, c.relay...), timeValue(c.at), nil)
	}
	return b.Commit(pebble.Sync)
}

func timeValue(at int64) []byte { return binary.BigEndian.AppendUint64(nil, uint64(at)) }

type deletion struct{ id, pubkey string }

// Queued はbeforeより前に積まれた削除待ちをlimit件まで返す。
func (k *KV) Queued(before int64, limit int) (out []deletion, err error) {
	it, err := k.db.NewIter(&pebble.IterOptions{LowerBound: []byte{'q'}, UpperBound: []byte{'q' + 1}})
	if err != nil {
		return nil, err
	}
	defer it.Close()
	for it.First(); it.Valid() && len(out) < limit; it.Next() {
		if int64(binary.BigEndian.Uint64(it.Value())) < before {
			out = append(out, deletion{hex.EncodeToString(it.Key()[1:33]), hex.EncodeToString(it.Key()[33:65])})
		}
	}
	return out, it.Error()
}

func (k *KV) Unqueue(ds []deletion) error {
	b := k.db.NewBatch()
	defer b.Close()
	for _, d := range ds {
		key := delKey(d.id, d.pubkey)
		key[0] = 'q'
		_ = b.Delete(key, nil)
	}
	return b.Commit(pebble.Sync)
}

func seenKey(id string) []byte {
	b, _ := hex.DecodeString(id)
	return append([]byte{'s'}, b...)
}

func delKey(id, pubkey string) []byte {
	a, _ := hex.DecodeString(id)
	p, _ := hex.DecodeString(pubkey)
	return append(append([]byte{'d'}, a...), p...)
}

type quietLogger struct{}

func (quietLogger) Infof(string, ...any)      {}
func (quietLogger) Errorf(f string, a ...any) { fmt.Fprintf(os.Stderr, "pebble: "+f+"\n", a...) }
func (quietLogger) Fatalf(f string, a ...any) {
	fatal := &fatalError{text: fmt.Sprintf("pebble: "+f, a...)}
	for _, x := range a {
		if err, ok := x.(error); ok {
			fatal.cause = err
		}
	}
	panic(fatal)
}

// fatalError は、Pebbleが続けられなくなったときの理由。
type fatalError struct {
	text  string
	cause error
}

func (e *fatalError) Error() string { return e.text }
func (e *fatalError) Unwrap() error { return e.cause }

const rawSegmentBytes = 256 << 20

// freeBytes はdirのあるディスクの空き容量を返す。
func freeBytes(dir string) (uint64, error) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(dir, &st); err != nil {
		return 0, err
	}
	return st.Bavail * uint64(st.Bsize), nil
}

// writeFileAtomic は、途中で止まっても元の内容が残るように置き換える。
func writeFileAtomic(name string, b []byte) error {
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		return err
	}
	f, err := os.Create(name + ".tmp")
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	// 名前を変える前に書き込みを確定させないと、停電で空のファイルになることがある。
	if err = errors.Join(err, f.Sync(), f.Close()); err != nil {
		return err
	}
	if err := os.Rename(name+".tmp", name); err != nil {
		return err
	}
	dir, err := os.Open(filepath.Dir(name))
	if err != nil {
		return err
	}
	return errors.Join(dir.Sync(), dir.Close())
}

// RawWriter は元データとなるzstd圧縮JSONLへの追記。バッチごとに独立したフレームを書くため、
// 書き込み途中で停止しても、失われるのは最後のフレームだけで済む。
type RawWriter struct {
	dir string
	f   *os.File
	n   int64
	enc *zstd.Encoder
}

func NewRawWriter(dataDir string) (*RawWriter, error) {
	dir := filepath.Join(dataDir, "raw")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	enc, err := zstd.NewWriter(nil)
	return &RawWriter{dir: dir, enc: enc}, err
}

func (w *RawWriter) Append(evs []*Event) error {
	if len(evs) == 0 {
		return nil
	}
	// 起動ごとに新しいファイルにする。壊れた末尾の後ろへは追記しない。
	if w.f == nil || w.n >= rawSegmentBytes {
		if err := w.Close(); err != nil {
			return err
		}
		f, err := os.OpenFile(filepath.Join(w.dir, rawName(time.Now().UnixNano())), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
		if err != nil {
			return err
		}
		w.f, w.n = f, 0
	}
	var buf bytes.Buffer
	for _, e := range evs {
		buf.Write(e.Raw)
		buf.WriteByte('\n')
	}
	frame := w.enc.EncodeAll(buf.Bytes(), nil)
	_, err := w.f.Write(frame)
	if err = errors.Join(err, w.f.Sync()); err != nil {
		w.abandon()
		return err
	}
	w.n += int64(len(frame))
	return nil
}

// abandon は、書きかけの分を消してファイルを閉じる。次は新しいファイルに書く。
func (w *RawWriter) abandon() {
	_ = w.f.Truncate(w.n)
	if w.n == 0 {
		_ = os.Remove(w.f.Name())
	}
	_ = w.Close()
}

func (w *RawWriter) Close() error {
	if w.f == nil {
		return nil
	}
	err := w.f.Close()
	w.f = nil
	return err
}

// rawName は、作った時刻(ナノ秒)から元データのファイル名を決める。名前の順が、書いた順になる。
func rawName(at int64) string { return fmt.Sprintf("%019d.jsonl.zst", at) }

// RawFiles は元データのファイルを古い順に返す。
func RawFiles(dataDir string) ([]string, error) {
	files, err := filepath.Glob(filepath.Join(dataDir, "raw", "*.jsonl.zst"))
	sort.Strings(files)
	return files, err
}

// ReadRaw は元データの全行を古いファイルから順に渡す。
func ReadRaw(files []string, fn func(line []byte) error) error {
	for _, name := range files {
		if err := readRawFile(name, fn); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
	}
	return nil
}

func readRawFile(name string, fn func([]byte) error) error {
	f, err := os.Open(name)
	if err != nil {
		return err
	}
	defer f.Close()
	dec, err := zstd.NewReader(f)
	if err != nil {
		return err
	}
	defer dec.Close()
	var ferr error
	err = eachLine(dec, func(line []byte) error {
		ferr = fn(line)
		return ferr
	})
	if err == nil || ferr != nil {
		return ferr
	}
	// 停電などで傷ついたファイルが1つあっても、ほかの無事な投稿は使えるようにする。
	// 書き込み中に止まると末尾のフレームが切れるため、それだけなら珍しくない。
	fmt.Fprintf(os.Stderr, "%s: 途中から読めないため、残りを飛ばす: %v\n", name, err)
	if !errors.Is(err, io.ErrUnexpectedEOF) {
		warn("raw", "[[保存した投稿のファイルに壊れた部分があり、読めない投稿がありました。詳しくはログにあります。||Part of the stored notes is damaged, and some notes could not be read. See the log for details.]]")
	}
	return nil
}

func eachLine(r io.Reader, fn func([]byte) error) error {
	br := bufio.NewReaderSize(r, 1<<20)
	for {
		line, err := br.ReadBytes('\n')
		if err != nil && err != io.EOF {
			return err
		}
		if line = bytes.TrimSpace(line); len(line) > 0 {
			if ferr := fn(line); ferr != nil {
				return ferr
			}
		}
		if err == io.EOF {
			return nil
		}
	}
}
