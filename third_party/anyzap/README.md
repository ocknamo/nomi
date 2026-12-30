# anyzap 1.3.0

公開サイトのZapの画面。[anyzap](https://github.com/Lokuyow/anyzap)(MIT)のnpmの配布物を、そのまま `web/zap/1.3.0/` に置いている。

- `anyzap.js` は `dist/anyzap.esm.js`、`login.js` は `dist/login.js`。
- 取ってきた配布物(`npm pack anyzap@1.3.0`)のハッシュ: `sha512-Uvt/SagftTR6ZElPh79avPaImJpdVuNE74rFqWgCkuhAlhWkBM9fgWcifEk12sL41Z/LJ1hNqWoQ+iyVCSQalA==`

新しいバージョンにするときは、ディレクトリの名前も変える(ブラウザが古いファイルを覚えているため)。`web/app.js` の読み込み先を直し、`zapCSP`(`web.go`)のままで送る画面とログインの画面が動くかを、ブラウザで確かめる。
