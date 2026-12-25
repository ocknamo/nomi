# nomi

Umbrel Home 1台で動かす、Nostrのkind 1(通常投稿)専用の全文検索。[Quickwit](https://github.com/quickwit-oss/quickwit) 0.9.3を使い、[NIP-50](https://github.com/nostr-protocol/nips/blob/master/50.md)の検索リレーとして公開する。現在はPoC。

```
Nostrリレー ─→ nomi(取り込み) ─┬→ 元データ zstd圧縮JSONL ─(reindex)─┐
                                ├→ Quickwit(BM25) ←─────────────────┘
                                └→ Pebble 既読ID、削除、チェックポイント
Nostrクライアント ←NIP-50→ nomi(Adapter) ←── Quickwit、Pebble
```

元データは、受け取った投稿をそのままの形で保存したファイル。索引はここから作り直せる。

取り込みとAdapterは1つのプロセスで動く。Pebbleは同時に1プロセスからしか開けないため。

## 動かす

```sh
docker compose up -d --build
nak req -k 1 --search ビットコイン ws://localhost:7777 </dev/null
```

設定は `.env` に書く。

| 変数 | 既定 | 内容 |
| --- | --- | --- |
| `NOMI_RELAYS` | `wss://yabu.me,wss://x.kojira.io` | 取得元のリレー |
| `NOMI_BACKFILL` | `0` | 索引がこの件数になるまで、検索を提供しながら過去へ遡って取り込む |
| `NOMI_BIND` | `127.0.0.1` | 公開するアドレス。LANに出すなら `0.0.0.0` |
| `NOMI_TOKENIZER` | `bigram` | `unicode_segmenter` も選べる。変えたら `reindex` する |

7777番はTLSなしで待ち受ける。インターネットに出す場合は、TLSを終端するリバースプロキシを前に置く。

過去分は `NOMI_BACKFILL=10000000` のように指定すれば、検索を止めずに取り込める。取得元の候補は [eval/sources.md](eval/sources.md) にまとめた。

検索の速度は `docker compose exec nomi /nomi bench` で測れる(`serve` 中でよい)。

次のコマンドは、`serve` を止めてから実行する。

```sh
docker compose stop nomi
docker compose run --rm nomi backfill -count 1000000   # リレーから遡り、kind 1をこの件数だけ追加する。中断しても続きから再開
docker compose run --rm -T nomi import < events.jsonl  # nosdumpなどのJSONL
docker compose run --rm nomi reindex                   # 元データから索引を作り直す(-kv でPebbleも復元)
docker compose run --rm nomi status                    # 件数と、リレーごとの取得済み期間
docker compose run --rm nomi purge                     # 削除済みの投稿をQuickwitから消す(serve中は1日1回、自動で行う)
docker compose start nomi
```

過去へ遡るときは、削除(kind 5)のうちkind 1の削除だと明示されたものだけを集める。ほかは手元の投稿にほとんど影響しなかった([理由](eval/sources.md))。

## 検索の動作

- 本文からURLと `nostr:` 参照を除き、NFKCと小文字化で揃える。検索語にも同じ処理をかける。
- 空白で区切った語はAND。日本語は部分一致、英数字の語は単語の先頭一致(`ai` は `said` に一致しない)。
- 2文字以上は関連度順、1文字は新しい順で返す。
- 削除済み(NIP-09)、期限切れ(NIP-40)、同じ本文の投稿を除く。同じ投稿者は1回の検索で5件まで(`authors` 指定時は無制限)。
- `search` のないREQ、タグとの併用、書き込みは断る。

## トークナイザの選定(Phase 1)

実データ97万件と検索語50件で比べ、2文字n-gram(`bigram`)を採用した。詳細は [eval/phase1.md](eval/phase1.md)。

| 方式 | 再現率 | 適合率(索引のみ) | 索引容量 | p95 |
| --- | --- | --- | --- | --- |
| `unicode_segmenter` | 89.0% | 99.5% | 384 B/件 | 63 ms |
| `bigram` | 100.0% | 94.2% | 399 B/件 | 73 ms |

- `unicode_segmenter` はカタカナの複合語を取りこぼす(「コイン」の再現率は6%、「ライトニング」は36%)。
- `bigram` の誤ヒットは、Adapterが本文を確かめて除く。
- `bigram` でも1文字で検索できる。索引時に本文の末尾へ空白を足し、前方一致で引く。

## 1,000万件での測定(Phase 2)

クラウドVM(4コア、Quickwitのメモリは8GBまで)でkind 1を1,003万件入れ、基準を満たした。Umbrel Homeの実機では未測定。詳細は [eval/phase2.md](eval/phase2.md)。

| 項目 | 基準 | 結果 |
| --- | --- | --- |
| p95(キャッシュが空の状態から) | 1秒以下 | 97 ms |
| p95(2巡目以降) | 1秒以下 | 61 ms |
| 1件あたりの容量 | 7 KB以下 | 約0.8 KB |

## まだないもの

- NIP-77による穴埋め(今は `REQ` で遡って埋める)
- 監視、バックアップ、Umbrelアプリとしての梱包
- 2億件に向けた対応。`reindex` は全IDをメモリに持つため、2,000万件前後で上限1GBを超える見込み

## 開発

```sh
go test ./...
quickwit run &   # 別途 0.9.3 を起動しておく
NOMI_RELAYS=wss://yabu.me go run . serve
```
