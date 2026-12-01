# AGENTS.md — ルーチンボイスタイマー

## プロジェクト概要
Hal個人用のルーチン実行支援アプリ。「タイマー × 二重音声読み上げ × 派手な報酬演出（ADHD向けドーパミン設計）× 進捗ゲーミフィケーション」。
機能別のJavaScript・CSS・HTMLで開発し、依存なしのNodeビルドでGitHub Pagesへ配信。スマホ(iPhone Safari)とMacの両方で使用。

- **本番URL**: https://itwrk.github.io/routine-timer/
- **リポジトリ**: itwrk/routine-timer（public）
- **ローカルパス**: /Users/haruka/Downloads/ルーチンタイマー/

## 絶対に守ること
1. **`.nojekyll` を削除しない**（削除するとPagesが404になる。過去に発生済み）
2. **合言葉をファイルに埋め込まない**。`PRESET_SYNC` の `key` は必ず `''` のまま
   （publicリポジトリのため。合言葉は各端末が初回に `#sync=URL|合言葉` で受け取り、localStorageに保持する設計）
3. `PRESET_SYNC` の `url`（GASウェブアプリURL）は埋め込んでOK（秘密情報ではない）
4. `prompt()` / `confirm()` / `alert()` は使用禁止。アプリ内ビューアでブロックされる。
   確認は既存の `twoTap()`（2度押し確認）、入力はインラインフォームで行う
5. ソースは `src/` の機能別ファイルで管理する。`index.html` と `assets/app.js` / `app.css` は生成物なので直接編集しない。HTMLイベント属性・eval・外部CDNスクリプトは禁止

## 作業フロー
1. 作業開始時にまず `git pull`（ブラウザ経由やCodex.ai経由の更新と食い違うことがあるため）
2. `src/` 内の該当機能・HTML・CSSを編集し、`npm run build`
3. `npm run check`、`npm test`、変更対象のブラウザテストを実行する。構造・セキュリティ変更では `npm run test:browser` も実行する
4. 変更を検証したら、今回の作業に関係するファイルだけを commit → push まで毎回実行する。Hal の明示指示により、通常の push の都度確認は不要（main への push が GitHub Pages 公開につながることも含む）。変更がなければ空コミットは作らない。
5. GitHub上の検査完了後に公開。反映まで数分かかるため、Actionsと本番URLの結果まで確認する。https://itwrk.github.io/routine-timer/

## ファイル構成
- `src/index.html` — 画面HTML
- `src/core/` / `src/features/` — 機能別JavaScript（共有スコープ・初期化順は維持）
- `src/styles/` — CSS
- `src/manifest.json` — ビルド順
- `scripts/` — Node標準ライブラリのビルド・検査
- `index.html` / `assets/app.js` / `assets/app.css` — 公開用生成物（ソースと同時にコミット）
- `assets/bgm/` — 暗記用の同梱CC0音源（MP3）。出典・ライセンス・変換内容は `CREDITS.md` に記録する。ソースのJS/CSSはsrc内に置く
- `.nojekyll` — Pages用（空ファイル。削除禁止）
- `deploy.command` — 検査後、コミット済み変更をpushする補助コマンド（未コミット時は停止）
- `.DS_Store` — Macのゴミ。無視してよい（.gitignore追加も可）

## アーキテクチャ
- **データ**: localStorage キー `rvt_v1`。構造は `D = {routines, hitokoto, logs, xp, badges, combo, settings, updatedAt}`
  - routine: `{id, name, emoji, lastRun, steps:[{id, name, emoji, sec, memo, texts[], sharedId?}]}`
  - 新プロパティ追加時は `Object.assign` でデフォルト補完（既存データとの後方互換を維持）
- **食事サポート**: `mealSessions` / `mealTemplates` / `foodRules` / `mealPrefs` を `normalizeData()` で正規化。待機は `endsAt` 基準の独立タイマーで復元し、食事はXP・コンボ・ルーチンログへ接続しない
- **端末間同期**: GASウェブアプリ経由でGoogle Driveの `rvt_sync.json` に全データを保存
  - `syncPush()` / `syncPull()`。自動同期ON時はsave()の4秒後にpush、起動時にpull（updatedAt比較で新しい方優先）
  - `settings.apiKey` と同期設定自体は同期対象外（端末ローカル保持）
  - GAS側スクリプトの更新は「デプロイを管理→新バージョン」。新規デプロイ作成はURL変更事故になるので不可
- **音声**: Web Speech API（ja-JP）。ステップ名読み上げ→モチベテキスト読み上げの二段構成
- **タイマーの案内文・保存音声**: 開始はステップ名→丸めない分秒→メッセージ、半分はステップ名→実際の残り分秒。通常tickの揺れ・奇数秒に必要な半分案内を `timerHalfSeconds()` で準備し、大幅に遅れた半分通知は省く。最後の10秒は `TIMER_COUNTDOWN_JA` のひらがなをTTS・音声生成の両方に使う。保存IDは `timer-voice-v2-ja-`（旧英語読みキャッシュを再利用しない）。「音声を作り直す」は明示操作で対象ルーチンと共通案内を有料再生成し、各クリップは生成成功後に置換する
- **ルーチン実行中の操作**: 実行画面の「TTSで実行／保存音声で実行」は端末ローカルの `settings.youTubeAudio` と連動。TTSは発話参照を保持し、開始失敗を1回だけ再試行する。ステップ名の案内中は半分・秒数の案内で割り込まない。メッセージは実行開始時にステップ別・共通プールを複製し、実行中の追加・編集は `syncShared()` を通して次回用に保存する。ステップ追加はカウントダウン・実時間計測・チェックリストで利用でき、今回の末尾と次回用のルーチンに追加する
- **効果音**: Web Audio API（beep / hitNoise）。設定でON/OFF・経過音パターン（なし/1分/30秒/10秒）
- **報酬演出**: 紙吹雪canvas、スラム演出（slamIn）、コンボ、可変比率ジャックポット（8%で5倍、12%で2倍）、
  パーフェクトボーナス、バッジ、XP/レベル、ヒートマップ。演出は「速くてパンチがある」方向を維持
- **共有ステップ**: `sharedId` を持つステップは編集時に `syncShared(s)` で全ルーチンへ伝播。
  ステップ編集系の処理を追加・変更した場合は必ず `syncShared` 呼び出しを維持すること
- **AI生成**: 設定の共通OpenAIキー（`settings.apiKey`）で Responses API を使用。Halの指定により文章生成・接続テストは `gpt-6.1-sol` 固定とし、Lunaへの切替・フォールバックは行わない。古い保存・同期データの `settings.aiModel` もSolへ正規化する。トーン指示は `settings.aiTone`。暗記・アナウンスの音声生成は音声専用モデルで同じキーを使う
- **API利用額の概算**: `D.apiUsage` に日本時間の月・文章/音声別の累積金額（USDの10億分の1の整数）と件数を保持し、設定の月選択で表示する。キーは同一と仮定し、キーや本文・音声・キーの識別情報を記録しない。Responsesのusage（キャッシュ・推論出力含む）とRealtimeのresponse.doneのusageを優先し、旧TTSは文字数、usageなしは文字数・PCMの生成秒数から推定する。途中までの生成も把握できた使用分を記録し、保存音声の再利用・再生、端末TTS・BGMでは加算しない。ページごとに固有の書込IDを持つ月別累積値をmaxでマージし、同じ記録の同期・古いタブの保存で二重加算や消失を避ける。料金は生成時点で固定し、過去分を後の単価で再計算しない。追加前や他アプリの利用・請求残高は取得しない。集計失敗で有料生成を再試行させない
- **暗記**: 保存音声は行単位。`memoryClipId` は本文・モデル・声・対応トーンだけをキーにし、行番号・行順・マーカー・確認状態を含めない。長い行は既存の400文字区切り音声も流用して行音声へまとめる。自動暗記箇所マップはSolに語句を選ばせ、元の本文に実在する語句だけをローカルで赤マークする。本文・既存マーク・画像を保持し、作成中の編集・ノート切替による上書きを防ぐ
- **暗記のエコー**: `memoryPrefs.echo` / `echoAmount` でON/OFF・強さを保持。`memoryPlaybackWave()` が端末内で再生用PCMにエコーを加え、従来の `<audio>` で再生する。原音キャッシュ・`memoryClipId` はエコー設定に依存させず、再生成・API消費を増やさない。再生途中の変更は位置を保って再開し、停止・ノート切替後の遅れた再開を防ぐ。端末TTSはエコー非対応。音声書出は加工音、Drive保存は原音
- **暗記のリバーブ**: `memoryPrefs.reverb` / `reverbAmount` でエコーとは独立したON/OFF・強さを保持する。`memoryPlaybackWave()` が保存音声の再生用PCMに柔らかな部屋の残響を加え、エコーとの併用も可能。チャンク処理で停止・設定変更時に中断でき、再生位置の復元は既存の `memoryChangePlaybackSettings()` を使う。原音キャッシュ・生成ID・Drive保存には効果を含めず、音声書出には含める。端末TTSは非対応。通常画面の音声設定は常時表示する
- **暗記の無音時間**: 通常画面・暗記モードの独立した「無音 ○秒」ボタンから `memoryPrefs.gap` を変更できる。秒数プリセット（0・1・2・3・5・10秒）・±1秒・0〜60秒の直接入力を設定欄と同期する。0.5秒のプリセット・増減ボタンは設けない。保存音声は行ごとの時刻表を使って同じ語句の位置から再開し、原音は再生成しない。端末TTSも行単位で読み上げ、無音時間は次の読み上げ区切りから反映する
- **暗記の端末TTS**: 再生タップ内で同期的に `speechSynthesis.speak()` を呼び、キャッシュ確認のawaitを挟まない。保存音声の準備は編集後・画面表示時・TTS終了後に行う。発話参照を保持し、一時停止状態を解除する。長い行は短い発話へ分割し、同じ行内に行間の無音を追加しない。開始しない場合は1回だけ再試行し、失敗は暗記モードにも表示する。トークン・監視タイマーで停止後の遅れた再開を防ぎ、ルーチン読み上げによる暗記音声のキャンセルを避ける
- **暗記のBGM**: `memoryPrefs.bgmEnabled` / `bgmTrack` / `bgmVolume` に設定を保存する。同梱3曲を専用Web Audioコンテキストでループし、GainNodeで独立した音量調整・読み上げ中の音量低下を行う。タップ内でコンテキストをresumeしてから取得・デコードする。ページ起動時に自動再生・ダウンロードせず、停止後の遅い取得で再開しない。通常の停止は音声とBGMの両方を止め、設定変更時の `memoryStop(false)` はBGMを継続する。BGM設定は保存音声のキャッシュ判定・生成に影響させない。画面OFF中のBGM継続はiOSの制限がある
- **Notion記録**: `settings.webhook`（GAS中継）に完走ログをPOST（`sendNotion`）

## UI方針
- 明るいグレー背景と白いカード、濃い本文、インディゴの主操作を基本にする。システムフォントを使い、色は:rootのCSS変数で一元管理。報酬演出の勢いは維持する
- スマホ最優先。文字は小さめを維持し、コントラスト・余白・情報の並べ方で視認性を高める。ボタンは折返し禁止（過去に崩れ多発）
- トップの「今日のチェックリスト」は頻度・表示時間帯のタグを出さず、完了項目を小さくして未完了項目の後ろへ完了時刻順にまとめる。複数時間の項目は全枠完了で末尾へ移す。チェック解除で通常表示へ戻し、頻度設定・元の登録順は変更しない
- 複数時間の項目はトップで項目名・時刻チェック・完了数・メモを1行に並べ、多数の時刻は横スクロールする。左端のマークは `habitMultiIndicator()` で0回なら空欄、途中は完了数に応じた色、全完了は緑にする
- 実行画面のスマホ幅（960px未満）は小さいサークルを左、ステップ名・残り時間・終了予定を右、次のステップを直下に配置する。ステップ名は `setRunStepName()` でサークル内とスマホ用表示の両方へ反映する
- PC（960px以上）は右のメイン領域 `#app` だけ従来の小さい文字・詰めた余白を使う（`--text-scale:.8`）。左メニューのサイズとは独立させ、スマホにはこの縮小を適用しない
- 実行画面上部はアプリ内ビューアのバーに隠れることがあるため、重要ボタンは画面下部にも配置
- ルーチン一覧は `lastRun` 降順（最後にやったものが先頭）

## 変更後のセルフチェック
- [ ] `.nojekyll` が残っている
- [ ] `PRESET_SYNC.key` が `''` のまま
- [ ] prompt/confirm/alert を追加していない
- [ ] ステップ編集処理に `syncShared` が付いている
- [ ] スマホ幅(~380px)でボタン文字が折り返さない

## Mac / Codex Cloud 共通の開発ルール
- 正本は GitHub の itwrk/routine-timer。mainをGitHub Actionsで検査し、成功後にindex.html・assets・.nojekyllだけをPagesへ公開する。
- Cloud は Linux 環境。上記の Mac ローカルパスや deploy.command は使用しない。
- Node 24 LTSを使用。`npm ci --ignore-scripts` → `npm run build` → `npm run check` → `npm test`。プレビューは `npm run dev`。Pythonは不要。
- Mac と Cloud の未コミット変更は自動同期されない。作業完了時・引き継ぎ前に変更をコミットして push し、GitHub に保存する。通常の push は都度確認不要。
- Cloud の機能修正は作業ブランチで行い、Pull Request で差分を確認する。main へのマージは公開につながるため、Hal の承認を得る。
- Mac で再開時は未コミット変更を確認し、変更がない場合のみ git pull --ff-only。変更や分岐がある場合は停止して状況を報告し、強制リセットや上書きをしない。
- 同じ機能を Mac と Cloud で同時に編集しない。別作業は別ブランチにする。
- 合言葉・APIキー・端末の localStorage データをリポジトリやCloudのテストデータへ保存しない。
- 詳細はREADME.mdとSECURITY.md。ブラウザ向けnpm依存は追加しない。接続情報と実データをテストへ使わない。

## push の実行と検証
- 作業開始時は git status と現在の branch / upstream を確認し、未コミット変更がない場合のみ git pull --ff-only。
- 正常なチェック後、今回の作業に関係するファイルのみを明示してステージする。無関係な変更や秘密情報を含めない。
- 現在の作業ブランチへ通常の push を実行する。新規ブランチは origin に upstream を設定する。Cloud では main に勝手に切り替えず、作業ブランチを push する。
- push 後に remote の対象ブランチのコミットIDがローカルの HEAD と一致することを確認し、ブランチ名・コミットID・実行結果を報告する。
- push 拒否・認証エラー・競合時は未送信と明記して状況を報告する。force push、履歴の書き換え、ユーザーの変更の破棄は行わない。
- Cloud の Pull Request を main へマージする操作は、引き続き Hal の承認を得る。
