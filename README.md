# nomi

[English](README.en.md)

Umbrel Home 1台で動かす、Nostrのkind 1(通常投稿)専用の全文検索。[Quickwit](https://github.com/quickwit-oss/quickwit) 0.9.3を使い、[NIP-50](https://github.com/nostr-protocol/nips/blob/master/50.md)の検索リレーとして公開する。

**公開中のリレー:** [search.ocknamo.com](https://search.ocknamo.com/) で、入れる前に試せる。Nostrクライアントには、検索リレーとして `wss://search.ocknamo.com` を登録する。

```
Nostrリレー ─→ nomi(取り込み) ─┬→ 元データ zstd圧縮JSONL ─(reindex)─┐
                                ├→ Quickwit(BM25) ←─────────────────┘
                                └→ Pebble 既読ID、削除、チェックポイント
ブラウザ、Nostrクライアント ←NIP-50→ nomi(Adapter) ←── Quickwit、Pebble
```

元データは、受け取った投稿をそのままの形で保存したファイル。索引はここから作り直せる。

索引の項目が変わるバージョンに更新すると、今の索引で検索を続けながら、元データから新しい索引を作り、できたら入れ替える。リレーからは取り直さない。その間は、今の索引の約1.2倍と15GBの空きが要る。足りなければ始めずに、画面で知らせる。

取り込みとAdapterは1つのプロセスで動く。Pebbleは同時に1プロセスからしか開けないため。

## Umbrelで使う

このリポジトリは、Umbrelのコミュニティアプリストアを兼ねる。App Storeの「Community App Stores」に `https://github.com/ocknamo/nomi` を追加し、nomiを入れる。umbrelOSは2.1.0以上が要る(それ未満のapp-proxyは設定画面の保護を別表記ですり抜けられるため)。

- アプリを開くと検索画面が出る。画面はブラウザの言語に合わせて日本語か英語になり、下のリンクで切り替えられる。Nostrクライアントには、検索リレーとして `ws://umbrel.local:7777` を登録する。いま開いているアドレスでのURLは、画面からコピーできる。
- NostrクライアントはumbrelOSにログインできないため、認証をかけていない。**同じLANにいる人は誰でも検索できる。** 書き込みは受け付けない。
- 最初は過去の投稿を100万件まで集める(約1GB)。件数と取り込むリレーは、画面の「取り込みの状態」から変えられる。設定の変更だけは、umbrelOSのログインが要る。
- 自分だけがLANの外から使うなら、Tailscaleでつなぐ。誰でも使えるようにするなら、次の「外部に公開する」のとおりにする。

バックアップは、umbrelOSの「設定 > Backups」で外付けHDDを選ぶ。対象は受け取った投稿(元データ)だけで、索引とPebbleは除いてある。戻したあとの起動時に、元データから自動で作り直す。その間も画面は開けるが、見つからない投稿がある。

### 外部に公開する

自分のドメインとCloudflareのアカウントを使い、Cloudflare Tunnelで公開する。ルーターの設定は要らず、自宅のIPも見えない。

1. nomiの設定画面で、連絡先を書いて保存する。検索画面の下とリレーの情報(NIP-11)に出る。
2. UmbrelのApp Storeから「Cloudflare Tunnel」を入れ、[案内](https://github.com/Radiokot/umbrel-cloudflared/wiki/How-to-set-up-Cloudflare-Tunnel-on-your-Umbrel)に沿ってトンネルのトークンを登録する。
3. Cloudflareの管理画面で公開するホスト名(例: `search.example.com`)を足し、転送先を `http://umbrel.local:7777` にする。
4. `https://search.example.com` で検索画面が開くこと、`https://search.example.com/settings/` で設定が開かないことを確かめる。

Nostrクライアントには `wss://search.example.com` を登録する。`wss://` なので、Webのクライアントからも使える。

- **英語のプレビュー:** `https://search.example.com/?lang=en` のリンクを貼ると、見出しと画像が英語になる。
- **WAFなどで絞っている場合:** 開けるパスを絞っているなら、`/og.png`(リンクを貼られたときの画像)も許す。Zapのボタンを使うなら、`/zap/` から始まるパスも許す。メソッドを絞っているなら、`GET` のほかに `OPTIONS` も許す(ほかのサイトで動くクライアントが、リレーの情報を読む前に使う)。
- **設定は外から変えられない。** Umbrelのログインに加え、Cloudflareを通った要求はnomi自身も断る。取り込むリレーの名前、目標の件数、ディスクの空きも、外には出さない。
- **混雑への備え:** 同時に動かす検索は4つまでで、3秒待っても順番が来なければ断る。1つの接続で受け付ける検索は10個まで。1人の訪問者(IPv6は/64ごと)は、接続を10本まで、同時に動かす検索を2つまで、Quickwitへの問い合わせを毎秒5回までに抑える。
- **画像:** 既定では出さず、URLのリンクにする。`NOMI_IMAGE_OPTIMIZER` を設定すると、[nostr-image-optimizer](https://github.com/ocknamo/nostr-image-optimizer) で小さくしたものだけを検索結果に出す。元の画像を直接は読み込まない。中継に失敗した画像とGIFは、URLのリンクになる。画像を見る人のIPアドレスは、この中継サーバーには伝わる。画面の「画像を表示」を外せば、読み込まない。
- **Zap:** 連絡先にnpubを書くと、公開したサイトのトップに「Zapで応援する」のボタンが出る。送り先は、そのnpubのプロフィールにあるライトニングアドレス。画面には[anyzap](https://github.com/Lokuyow/anyzap)を使う。押すまでは何も読み込まず、押した人のブラウザはリレーと、送り先のウォレットのサーバーにつながる。
- **消してほしいと言われたら:** 設定画面の「検索結果に出さない投稿と投稿者」に、投稿のリンクか投稿者のnpubを書く。手元のデータからは消えない。
- 検索された言葉は、エラーのときを除いてログに残さない。Cloudflareは通信の中身を見られる立場にある。

## Dockerで動かす

```sh
docker compose up -d --build
```

`http://<ホスト>:7777` で検索画面が開く。Umbrelと違って設定の変更にもログインを求めないため、信頼できるLANの中で使う。設定は、手元から届くHost(IPアドレス、`localhost`、ドットを含まない名前、`.local`、`.lan`、`.home.arpa`、`.ts.net` など)からだけ開ける。公開ドメインを前に置いて設定も変えるなら、そのHostを `NOMI_ALLOWED_HOSTS` に挙げる。コマンドからも検索できる。

```sh
nak req -k 1 --search ビットコイン ws://localhost:7777 </dev/null
```

設定は `.env` に書く。

| 変数 | 既定 | 内容 |
| --- | --- | --- |
| `NOMI_RELAYS` | `wss://yabu.me,wss://x.kojira.io` | 取得元のリレー。画面で選ぶと、そちらを優先する |
| `NOMI_BACKFILL` | `0` | 索引がこの件数になるまで、検索を提供しながら過去へ遡って取り込む。画面で選ぶと、そちらを優先する |
| `NOMI_IMAGE_OPTIMIZER` | (空) | 画像を小さくして中継するサーバー。`https://` で始まり `/` で終わるURL。空なら画像を出さない |
| `NOMI_BIND` | `0.0.0.0` | 公開するアドレス。本体からだけ使うなら `127.0.0.1` |
| `NOMI_ALLOWED_HOSTS` | (空) | 設定を開けるHostの追加。公開ドメインから設定も変えるとき、そのHostをカンマ区切りで挙げる |
| `NOMI_TOKENIZER` | `bigram` | `unicode_segmenter` も選べる。変えたら `reindex` する |

過去分は `NOMI_BACKFILL=10000000` のように指定すれば、検索を止めずに取り込める。ディスクの空きが20GBを切ると、遡るのをやめる(新着は取り込み続ける)。2GBを切ると新着の取り込みも止め、検索だけを続ける。空きが3GBまで戻ると、止まっていた間の分から自動で再開する。取得元の候補は [eval/sources.md](eval/sources.md) にまとめた。

リレーの負担を抑えるため、次のようにつなぐ。

- 1つのリレーに張る接続は1本だけ。新着の購読、止まっていた間の穴埋め、過去への遡りをすべてその上で行う。
- 過去へ遡るときは、1ページ(最大1,000件)ごとに1秒以上休む。応答に長くかかったリレーでは、同じ長さだけ休む。リレー3つで毎秒700〜1,000件ほど集まる。
- 要求を断られたら、切らずに1分以上待つ。続けて断られる間は、待ち時間を30分まで倍にしていく。
- 切れたら、5秒から15分まで待ち時間を倍にしながらつなぎ直し、途中から続ける。
- 遡る途中に不自然な空白があれば、その期間だけを取り直して確かめる。リレーがまれに返すおかしなページで、期間を飛ばさないようにするため([経緯](eval/sources.md))。

検索の速度は `docker compose exec nomi /nomi bench` で測れる(`serve` 中でよい)。

次のコマンドは、`serve` を止めてから実行する。

```sh
docker compose stop nomi
docker compose run --rm nomi backfill -count 1000000   # リレーから遡り、kind 1をこの件数だけ追加する。中断しても続きから再開
docker compose run --rm -T nomi import < events.jsonl  # nosdumpなどのJSONL
docker compose run --rm nomi reindex                   # 元データから索引を作り直す(-kv でPebbleも復元)
docker compose run --rm nomi status                    # 件数と、リレーごとの取得済み期間
docker compose run --rm nomi purge                     # 削除済みの投稿をQuickwitから消す(serve中は週に1回、自動で行う)
docker compose start nomi
```

過去へ遡るときは、削除(kind 5)を集めない。リレーの負担が大きいわりに、手元の投稿にほとんど影響しなかった([理由](eval/sources.md))。新着と、止まっていた間の分は集める。

## 検索語の書き方

同じ書き方を、検索画面でもNostrクライアントからでも使える。検索画面の「検索のしかた」にも出る。

| 例 | 意味 |
| --- | --- |
| `ラーメン 東京` | 両方の語を含む |
| `zap` | 英数字の語は、語の先頭から一致する(`zaps` も見つかる) |
| `#nostr` | ハッシュタグは、そのまま書く |
| `voce` | アクセント記号は省ける(`você` も見つかる) |
| `猫 protocol:nostr` | ほかのSNSから転送された投稿を除く(`bridged:false` でも同じ) |
| `猫 protocol:activitypub` | Mastodonなどから転送された投稿だけ。ほかに `atproto`(Bluesky)、`rss`、`web` |

- OR、語の除外(`-`)、引用符での完全一致には対応していない。引用符は無視する。
- `language:ja` のような、ほかの `キー:値` は無視する。
- 長さは256バイト(日本語で約85文字)まで。
- 期間、投稿者、件数は、検索画面で選ぶか、フィルタの `since`、`until`、`authors`、`limit`(最大100)で指定する。

## 検索の動作

- 本文からURLと `nostr:` 参照を除き、NFKCと小文字化で揃える。検索語にも同じ処理をかける。
- ラテン文字とギリシャ文字のアクセント記号は区別しない。記号を付けて探すと、記号まで一致する投稿を先に出す(スペイン語の `año` とポルトガル語の `ano` のように、別の語になることがあるため)。日本語の濁点は区別する。
- 漢字だけの語は、打ったとおりの字体を先に探す。件数が足りなければ、簡体字と繁体字のもう一方でも探し、後ろに足す(`比特币` と `比特幣`)。
- 空白で区切った語はAND。日本語は部分一致、英数字の語は単語の先頭一致(`ai` は `said` に一致しない)。
- 2文字以上は関連度順、1文字は新しい順で返す。
- 削除済み(NIP-09)と期限切れ(NIP-40)の投稿を除く。同じ本文の投稿は、古いほうだけを返す。ほかのSNSから転送された投稿(NIP-48)は、検索画面では最初から除く(「転送を除く」を外すと出る)。Nostrクライアントからは、検索語に `protocol:nostr` を足すと除く。`protocol:` はDittoのリレーと同じ書き方。設定で、誰の検索でも除くようにできる。リンク先だけが違えば、別の投稿として扱う。同じ投稿者は1回の検索で10件まで(`authors` で絞り込めば無制限)。
- くり返しの投稿は、ほかの投稿で件数が足りないときだけ出す。3回目からの、同じ人が出した数字だけ違う本文(時報など)と、15文字以上の同じ本文が当てはまる。`authors` で絞り込めば区別しない。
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

Umbrel Homeの実機と、クラウドVM(4コア、Quickwitのメモリは8GBまで)の両方で、kind 1を約1,000万件入れて基準を満たした。Umbrel Homeでは1億件でも満たしている。詳細は [eval/phase2.md](eval/phase2.md)。

| 項目 | 基準 | Umbrel Home 1億件 | Umbrel Home 1,000万件 | クラウドVM 1,000万件 |
| --- | --- | --- | --- | --- |
| p95(1巡目) | 1秒以下 | 393 ms | 96 ms | 76 ms |
| p95(2巡目以降) | 1秒以下 | 25 ms | 26 ms | 23 ms |
| 索引の容量 | - | 629 B/件 | 515 B/件 | 498 B/件 |
| 1件あたりの容量の合計 | 7 KB以下 | 約0.9 KB(見積もり) | - | 約0.8 KB |

## まだないもの

これからやることは [TODO.md](TODO.md) にまとめた。

- NIP-77による穴埋め(今は `REQ` で遡って埋める)
- 異常の通知。取り込みの遅れとディスクの空きは、検索画面の「取り込みの状態」で見られる
- 目標の2億件での確認。測ったのは1億件まで

## 開発

```sh
go test ./...
quickwit run &   # 別途 0.9.3 を起動しておく
NOMI_RELAYS=wss://yabu.me go run . serve
```

pushのたびに、GitHub Actionsがテストとイメージの作成を行う([image.yml](.github/workflows/image.yml))。

新しいバージョンを出すときは、`ocknamo-nomi/umbrel-app.yml` と `ocknamo-nomi/docker-compose.yml` のバージョンを上げ、`releaseNotes` を書いたPRを `main` にマージする。`main` に入ると、タグとリリースノートを自動で作る。

`main` に入った時点でUmbrelに更新の通知が出る。そのときイメージがないと、更新したアプリが止まったままになる。そのため、バージョンを上げたブランチをpushした時点でイメージを公開している。`main` へは、GitHub Actionsの `build` が成功したPRだけを、スカッシュかリベースでマージできる。

画面に出す文は、`[[日本語||English]]` の形で両方を並べて書く([lang.go](lang.go))。スクリプトの中では `tr("日本語", "English")` と書く。

Umbrelの説明は1つの言語しか持てないため、`description` と `releaseNotes` は日本語の下に英語を並べる。READMEを変えたら、[README.en.md](README.en.md) も揃える。

## ライセンス

[MIT](LICENSE)。簡体字と繁体字の対応表(`third_party/opencc`)は、[OpenCC](https://github.com/BYVoid/OpenCC)(Apache License 2.0)の表をまとめ直したもの。Zapの画面(`web/zap`)は、[anyzap](https://github.com/Lokuyow/anyzap)(MIT)。
