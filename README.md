# ルーチンボイスタイマー

タイマー、読み上げ、暗記、食事サポート、ライフログをまとめた個人用Webアプリです。
[アプリを開く](https://itwrk.github.io/routine-timer/)

## 開発

Node.js 24 LTSを使います。ブラウザで動くアプリに実行時のnpm依存はありません。Python、サーバー、CDNから読み込むJavaScriptも不要です。

```sh
npm ci --ignore-scripts
npm run build
npm run check
npm test
npm run dev
```

ブラウザテストにはPlaywrightを使います。macOSではインストール済みGoogle Chromeを利用します。Linuxでは `npx playwright install --with-deps chromium` の後、`npm run test:browser` を実行します。音声APIや実際の同期先への接続はテストで遮断・模擬し、実データや有料APIを使いません。

## ファイル構成

| 場所 | 役割 |
| --- | --- |
| `src/index.html` | 画面のHTML。JavaScriptを直接書かない |
| `src/core/` | データ、保存、画面共通処理、操作の登録、起動処理 |
| `src/features/` | タイマー、暗記、同期、食事などの機能 |
| `src/styles/` | 共通画面と暗記画面のCSS |
| `src/manifest.json` | ソースの順序。従来の初期化順を明示する |
| `scripts/` | Node標準ライブラリによるビルド・検査・開発サーバー |
| `index.html`, `assets/app.js`, `assets/app.css` | 生成済みの公開ファイル。直接編集しない |
| `assets/bgm/` | 同梱音源とライセンス |
| `tests/` | データ・機能・ブラウザ・セキュリティの回帰テスト |
| `.github/` | 自動検査、CodeQL、Dependabot |

配信時はJavaScriptとCSSをそれぞれ1ファイルにまとめ、HTMLとは別に配信します。開発時のソースは機能別です。ビルドツールのnpm依存もありません。ファイル内容のハッシュをURLに付けて更新時のキャッシュを区別します。

既存機能の互換性のため、機能間の共有スコープと初期化順は維持しています。各ファイルは独立したESモジュールではありません。`src/manifest.json` の順序を無断で変更せず、追加機能は担当ファイルへ置きます。ビルドで従来の関数の巻き上げを維持するため、各ソースを個別のscriptタグで読み込まないでください。

## 操作を追加する

HTMLの `onclick` などは使いません。既存の `addEventListener` または `src/core/actions.js` の登録済み操作を使います。後者は `data-action-click` などに操作IDを指定し、引数を `actionArgs(...)` でJSONとしてエスケープして渡します。引数の値をJavaScriptとして評価しません。ユーザー入力を表示するときは引き続き `esc()` または `textContent` が必要です。

## 公開

公開はGitHub Actionsから行います。変更後はビルド、検査、テストを実行し、ソースと生成物を同じコミットへ含めます。`.nojekyll` は残します。`main` へのpush後、自動検査・単体テスト・Chromiumの全ブラウザテスト・WebKitの主要画面テストが成功したコミットだけをGitHub Pagesへ公開します。`deploy.command` はローカル検査後、コミット済みの変更をpushする補助コマンドです。

公開するのは `index.html`、`assets/`、`.nojekyll` のみです。ソース・テスト・開発設定は公開成果物に含めません。GitHubリポジトリ自体はpublicです。Pagesの設定は **Settings → Pages → Source: GitHub Actions** とします。Pull Requestと週次検査は公開を行いません。CodeQLとDependabotでも継続監視しますが、警告ゼロは安全性の保証ではありません。

## 保存データ

同じURL・同じブラウザで利用すれば、既存の `rvt_v1`、暗記ノート、IndexedDBの保存音声を引き継ぎます。キー・合言葉・外部接続設定は同期やバックアップから除外し、復元先の端末設定を維持します。別の端末には接続設定を個別に設定してください。以前のバックアップに認証情報が含まれている場合は、そのファイルを公開しないでください。

詳しくは [SECURITY.md](SECURITY.md) を参照してください。
