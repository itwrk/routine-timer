# セキュリティ

## このアプリの境界

ブラウザで動く個人用の静的アプリです。GitHub Pages自体に認証サーバーはありません。APIキー・同期合言葉は利用端末のlocalStorageに平文で保持します。APIキーの端末保存は、再入力を避けるため利用者が継続を選択した仕様です。CodeQLの平文保存に関する指摘はこの仕様上の制約として残し、検出を抑止しません。ブラウザ拡張、端末を操作できる人、同一オリジンで実行される不正コードから秘密を完全に隠す設計ではありません。サーバーでキーを保持する方式へ移行する場合は、本人認証・利用上限・監査も含む別の設計が必要です。

## 実装している対策

- 実行時npm依存と外部CDNスクリプトを使わない。Pythonランタイムも不要。
- Content Security PolicyでインラインJavaScript、HTMLイベント属性、動的コード評価、外部スクリプト、iframe、プラグイン、フォーム送信、base URL変更を禁止。
- 通信先を同一オリジン、OpenAI、Google Apps Scriptに限定。同期等の認証付き通信はHTTPSのGASウェブアプリURLを検証。
- Referrerを送らない。URLフラグメントの接続情報を処理後に消去。
- 動的操作の引数はJSONのデータとしてHTMLエスケープ。登録済み関数以外を評価しない。
- 暗記用HTMLは不活性なtemplateで解析し、許可した要素と属性だけで再構築。
- 同期・バックアップからAPIキー、合言葉、端末の接続設定を除外。復元時にファイルから接続先を上書きしない。
- 壊れた保存データの読み込みで、元の内容を回復用に保持してから初期化。
- Playwrightのバージョンを固定、lockfileを保存、インストール時のライフサイクルスクリプトを無効化。
- GitHub Actionsの参照をコミットSHAに固定し、ジョブ権限を限定。DependabotとCodeQL、依存脆弱性検査、回帰テストを継続実行。
- リポジトリの秘密情報スキャンとpush保護、Dependabotの脆弱性通知・修正提案を有効化。

CSPはXSS対策の追加防御です。入力検証やエスケープの代わりにはなりません。Googleのドメイン許可だけで、そこにある任意のGASアプリが信頼できるわけではありません。自分の管理するデプロイURLのみ設定してください。

## 残る制約

- 既存の画面・動的な寸法調整を維持するため、インラインCSSは許可しています。JavaScriptの `unsafe-inline` と `unsafe-eval` は許可しません。
- GitHub Pagesでは任意のHTTPレスポンスヘッダーを設定できないため、CSPはmetaタグです。meta非対応の `frame-ancestors` による埋め込み防御やHSTS等をこのリポジトリだけでは設定できません。
- 既存GASの読み取りAPIは互換性のため合言葉をURLのクエリに渡します。HTTPSで送りますが、GASや中継側のログ運用にも注意が必要です。POST認証への変更にはGAS側の更新が必要です。
- ブラウザ内保存は暗号化金庫ではありません。同期先のDrive/GASの権限・認証・入力検証は別途維持してください。今回の変更で既存GASデプロイは更新していません。
- Safariの音声、画面OFF時の動作、外部API・GASの実接続は端末・サービス側にも依存します。自動テストだけで全てを保証しません。
- 脆弱性が今検出されないことは、安全の永続保証ではありません。Dependabot通知・CodeQL結果に対応し、サポート期間内のNode LTSとOS・ブラウザを更新してください。

## 問題を見つけた場合

公開IssueにAPIキー、合言葉、個人記録、端末のlocalStorageを貼らないでください。再現例は架空データで作成してください。秘密情報が漏れた場合は該当サービスで失効・再発行し、リポジトリから削除するだけで済ませないでください。

参考: [GitHub Actionsの安全な利用](https://docs.github.com/en/actions/reference/security/secure-use)、[MDN: CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)、[Node.jsのリリース・サポート状況](https://nodejs.org/en/about/previous-releases)。
