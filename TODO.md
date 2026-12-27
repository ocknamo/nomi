# これからやること

2026年12月27日時点(v0.1.14)。済んだものは消す。不具合の詳細は [issue](https://github.com/ocknamo/nomi/issues) にある。

## 先にやること

### 画像の表示をオンにする

機能は入っているが、オフにしてある。中継サーバーが、閲覧者のIPアドレスを元の画像サーバーに渡しているため。

1. [nostr-image-optimizer #1](https://github.com/ocknamo/nostr-image-optimizer/pull/1) をマージし、`npm run deploy` で反映する。
2. IPアドレスが渡らないことを確かめる。応答に `Cf-Connecting-Ip` があっても、アクセスした側のIPアドレスでなければよい。結果は14日間キャッシュされるため、末尾の数字を毎回変える。

   ```sh
   curl -s "https://nostr-image-optimizer.ocknamo.com/image/width=600/https://httpbin.org/headers?1"
   ```

3. `ocknamo-nomi/docker-compose.yml` と `docker-compose.yml` の `NOMI_IMAGE_OPTIMIZER` を `https://nostr-image-optimizer.ocknamo.com/image/` にし、2つのREADMEの既定値を直して、新しいバージョンを出す。ほかの人のnomiも、最初からこのサーバーを使う。更新の説明に、中継サーバーを通ることを書く。

### mainを守る

GitHubのRulesetsで `main` だけを対象にする。

- PRを必須にし、承認の数は0にする(1以上だと、自分のPRをマージできない)。
- ステータスチェックは `build` を必須にする。イメージができる前のマージを防ぐ。
- force pushを禁止する。linear historyは必須にしない(マージコミットを使っているため)。
- タグの作成は制限しない(自動リリースが失敗する)。

## 広めるために

### アプリアイコンを新しくする

今のアイコン(`web/icon.svg`)は、緑の地に虫めがねだけの仮のもの。

- 小さく表示しても、ほかの検索アプリと見分けられるものにする。
- 同じ `web/icon.svg` を差し替えれば、検索画面、ブラウザのタブ、Umbrelのコミュニティストアのすべてに反映される。URLは増えない。
- Cloudflareを通すと、古いアイコンがブラウザに数時間残る。HTMLの `icon.svg` にも `?v={{v}}` を付ける。
- 色や形を大きく変えるなら、リンクのプレビュー画像(`assets/og.html`)も揃える。

### ライセンスを決める

リポジトリに `LICENSE` がない。このままでは、ほかの人が改変や再配布をしてよいかがわからない。公式アプリの審査でも、明確なライセンスが見られる。

### Umbrelの公式アプリとして申請する

[umbrel-apps](https://github.com/getumbrel/umbrel-apps) の条件(2026年12月26日時点)による。**開発者自身なら、PRを直接出せる。** ただし、作者以外にも使っている人がいるアプリが対象で、始めたばかりのものにはコミュニティストアが勧められている。まずは使う人を増やす。

申請までにすること:

- [ ] 使っている人がいるとわかるものを集める(issue、紹介の投稿など)。人数の下限は決められていない。
- [ ] ライセンスを決める。
- [ ] ロゴを用意する。公式ストアのアイコンと紹介画像は、ロゴと画面の写真をもとにUmbrel側が作る。
- [ ] arm64の実機(Raspberry Piなど)で動かす。イメージはあるが、動作は確かめていない。Quickwitのメモリの上限を8GBにしているので、メモリの少ない機種で動くかも見る。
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

## 測ること

- **Umbrel Homeでの速さ。** 最後に測ったのは5,000万件(v0.1.5)で、索引を入れ替えてからは測っていない。1億件に届いたら測り、[eval/phase2.md](eval/phase2.md)、README、「nomiのしくみ」の数字を直す。

  ```sh
  sudo docker exec ocknamo-nomi_server_1 /nomi bench
  sudo docker stats --no-stream | grep nomi
  ```

- **目標の2億件。** 索引、入れ替え、メモリのどれも、この件数では試していない。

## 優先度の低い不具合

| issue | 内容 | 補足 |
| --- | --- | --- |
| [#11](https://github.com/ocknamo/nomi/issues/11) | `NOMI_RELAYS` のURLの書き方が揃わず、設定を保存すると遡り直す | |
| [#12](https://github.com/ocknamo/nomi/issues/12) | ポートが使用中でも、エラーを出さずに終了コード0で終わる | |
| [#14](https://github.com/ocknamo/nomi/issues/14) | NIP-11のCORSのヘッダーが足りない。連絡先がURLだと壊れたURIになる | WAFなどでGET以外を断っていると、`OPTIONS` が届かない。公開の手順にも書く |
| [#15](https://github.com/ocknamo/nomi/issues/15) | 設定の上限が表示どおりに効かない | |
| [#17](https://github.com/ocknamo/nomi/issues/17) | CIの権限 | 残りは、Actionをコミットのハッシュで固定すること。`packages: write` をブランチにも付けているのは、マージの前にイメージを公開するため |

## できるとよいこと

- NIP-77による穴埋め、異常の通知(READMEの「まだないもの」)。
- つながらないリレーの詳しい理由を、英語の画面では英語で出す。今は日本語が混じる。
- 1回きりの広告を見分ける。今の「くり返し」の印では見分けられない。
- 使う人が増えたときの、リレーの負担を減らす方法を考える。
- v0.1.1からv0.1.6までのリリースノートを書く。ほぼ空のままになっている。
