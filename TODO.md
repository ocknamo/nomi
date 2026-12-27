# これからやること

2026年12月27日時点(v0.1.16)。済んだものは消す。不具合の詳細は [issue](https://github.com/ocknamo/nomi/issues) にある。

## 先にやること

### 画像の表示をオンにする

機能は入っているが、オフにしてある。中継サーバーが、閲覧者のIPアドレスを元の画像サーバーに渡しているため。

1. [nostr-image-optimizer #1](https://github.com/ocknamo/nostr-image-optimizer/pull/1) をマージし、`npm run deploy` で反映する。
2. IPアドレスが渡らないことを確かめる。応答に `Cf-Connecting-Ip` があっても、アクセスした側のIPアドレスでなければよい。結果は14日間キャッシュされるため、末尾の数字を毎回変える。

   ```sh
   curl -s "https://nostr-image-optimizer.ocknamo.com/image/width=600/https://httpbin.org/headers?1"
   ```

3. `ocknamo-nomi/docker-compose.yml` と `docker-compose.yml` の `NOMI_IMAGE_OPTIMIZER` を `https://nostr-image-optimizer.ocknamo.com/image/` にし、2つのREADMEの既定値を直して、新しいバージョンを出す。ほかの人のnomiも、最初からこのサーバーを使う。更新の説明に、中継サーバーを通ることを書く。

## 広めるために

### Umbrelの公式アプリとして申請する

[umbrel-apps](https://github.com/getumbrel/umbrel-apps) の条件(2026年12月26日時点)による。**開発者自身なら、PRを直接出せる。** ただし、作者以外にも使っている人がいるアプリが対象で、始めたばかりのものにはコミュニティストアが勧められている。まずは使う人を増やす。

申請までにすること:

- [ ] 使っている人がいるとわかるものを集める(issue、紹介の投稿など)。人数の下限は決められていない。
- [ ] 画面の写真を用意する。公式ストアのアイコンと紹介画像は、ロゴ(`assets/icon.svg`)と画面の写真をもとにUmbrel側が作る。
- [ ] arm64の実機(Raspberry Piなど)で動かす。エミュレーションと、少ないメモリでの動作は確かめた([eval/phase2.md](eval/phase2.md#ほかの環境での確認2026-12-27))。実機での速さはまだわからない。
- [ ] リレーの運営者に伝える。入れた人の数だけ、最初に選ばれている3つのリレーから100万件ずつ集めるため。

公式向けの構成で、今と変えるところ:

- IDを `ocknamo-nomi` から `nomi` にする(2026年12月27日時点で、IDもポート7777も空いている)。別のアプリとして扱われるため、今使っている人のデータの移し方を決める。
- イメージを、nomiもQuickwitも `バージョン@sha256:…` の形で固定する。
- `icon` を書かず、`gallery` と `releaseNotes` は空にする。
- 説明は英語を主にする。
- 認証なしで開いているパス(`PROXY_AUTH_WHITELIST: "*"`)を、必要なものだけに絞れないか見直す。絞れないなら、理由をPRに書く。
- `npm run lint:apps -- nomi --check-images` を通す。

## 次に索引の項目を変えるとき

索引の入れ替えには時間がかかるため、まとめて行う。`quickwit.go` の `indexVersion` を上げると、更新時に自動で入れ替わる(`migrate.go`)。

- **転送元のプロトコルを印に入れる。** 今の印は「転送かどうか」だけなので、`protocol:rss` や `protocol:atproto` は、多数のActivityPubに埋もれて少なく出る。公開中の6,700万件では、`news protocol:rss` が1件だった。

## やらないと決めたこと

- **外部のスパムのリストで検索結果から除く。** ミュートリスト(NIP-51)では、日常の検索語の結果が65%消え、見つけた広告は1つも除けなかった。信頼度(NIP-85)は、付いている人が少なすぎた。測り方と、測り直す条件は [eval/spam.md](eval/spam.md)。

## 測ること

- **Umbrel Homeでの速さ。** 最後に測ったのは5,000万件(v0.1.5)で、索引を入れ替えてからは測っていない。1億件に届いたら測り、[eval/phase2.md](eval/phase2.md)、README、「nomiのしくみ」の数字を直す。

  ```sh
  sudo docker exec ocknamo-nomi_server_1 /nomi bench
  sudo docker stats --no-stream | grep nomi
  ```

- **目標の2億件。** 索引、入れ替え、メモリのどれも、この件数では試していない。

## できるとよいこと

- 異常の通知。取り込みが止まったときなどに知らせる。どこへ送るか(Nostrのメッセージ、メールなど)を先に決める。
- NIP-77による穴埋め。最初に選ばれている3つのリレーは、どれも対応している。ただし、遡るときに重複して受け取るのは2.8%だけなので([eval/sources.md](eval/sources.md))、転送量はほとんど減らない。役に立つのは、抜けを見つける用途。
- 使う人が増えたときの、リレーの負担を減らす方法を考える。
- v0.1.1からv0.1.6までのリリースノートを書く。ほぼ空のままになっている。
