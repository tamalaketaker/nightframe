# CLAUDE.md

**NightFrame** — iPad / iPhone 向けの軽量な写真ギャラリー Web アプリ（PWA）。
名前は短い場所（ホーム画面・ヘッダー）では `NightFrame`、余裕のある場所（タブ・README）では `NightFrame — Photo Gallery`。リポジトリ名と URL は `nightframe`（`gallery` から改名した）。内部の名前（IndexedDB `gallery`、`manifest.json` の `app: 'Gallery'`、拡張子 `.gallerybackup`、`sw.js` の `gallery-vNN`）は互換のため変えない。
写真の保存先はサイト（オリジン）単位。サイトが変わると別の保存場所になり、ホーム画面に追加したアプリは開く URL ごとに別の保存場所になる。URL を変えるときはバックアップで移すよう案内する。
公開: **Cloudflare Pages** https://nightframe-gallery.pages.dev/ （`main` にマージすると自動で再公開。`dev` に push すると確認用のプレビュー URL もできる）。
旧: GitHub Pages https://tamalaketaker.github.io/nightframe/ は 2026-12 に停止済み（写真は新しい URL へ移行済み）。

このファイルは、このリポジトリで作業するときに必ず守る方針をまとめたもの。
迷ったら「軽さ」と「写真を外に出さない」を最優先にする。

## 絶対に守ること

### 1. フレームワーク・ライブラリは使わない
- HTML / CSS / JavaScript（素の ES2020 程度）だけで書く。React / Vue / jQuery / Tailwind などは入れない。
- npm パッケージ、ビルド、バンドル、トランスパイルは使わない。リポジトリのファイルがそのまま公開物。
- 外部 CDN やWebフォントも読み込まない（オフライン動作と速度のため）。書体は端末内蔵のシステムフォントのみ。
- アイコン・ロゴは `index.html` 内の SVG `<symbol>` で描く。画像ファイルを増やさない。

### 2. iPad の Safari で軽快に動くこと
- 実際の利用環境は **iPad / iPhone の Safari と、ホーム画面に追加した PWA**。Chromium での動作確認だけで完了としない。
- 描画が重い CSS は使わない: `backdrop-filter`（ぼかし）、大きな `filter: blur()` / `drop-shadow()`、常時動くアニメーション。
  - 実例: 全画面表示のぼかし背景は写真切替でカクついたので削除した。
- 一覧のサムネイルは IntersectionObserver で遅延読み込みし、画面から遠いものは objectURL を解放する。
- 一覧は年 → 月の 2 段で折り畳める（`render()` / `foldOpen`）。初めは先頭の年とその先頭の月だけ開き、並び順・タグの絞り込みを変えたら `resetFold()` で初めの状態に戻す。折り畳んだ月のセルは作らず、作ってあったものは `removeCell` で片付ける（大量の写真でも DOM とメモリを増やさない）。全画面から閉じたら `reveal()` で見ていた写真の月を開く。年が 2 つ以上なら上に年の目次（`#years`、`renderYearIndex`）。押すとその年（月が全部閉じていれば先頭の月も）を開き、ヘッダーの下まで `body` を送る。
- 絞り込みは `cond`（`tags`・`any`・`untagged`・`memo`）と `newOnly` を重ねた条件（`matches()`）。タグは複数選べて「すべて含む / どれか含む」を切り替える。「タグ無し」を選ぶとタグの選択は外す。「すべて」で解除（`clearCond`）
- 展示室（`activeRoom`）の中は年・月にまとめず、部屋の順にそのまま並べる（`renderRoom`。セルは全部作るので、部屋は大きくしすぎない前提）。タグクラウドと並び順ボタンは隠し、代わりに `#roombar`。並べ替えは押した順に先頭へ（`reorder`）
- 全画面表示で保持する元画像は前後3枚分だけ。不要な objectURL は必ず `URL.revokeObjectURL` する。
- 写真の取り込みは1枚ずつ順番に処理する（大きな画像を同時にデコードしない）。
- 動きは操作に応じたものだけにする。`prefers-reduced-motion` を尊重する。

### 3. 写真は外部に送らない
- 写真・サムネイル・Exif（位置情報を含む）・タグを、ネットワークに送る処理を書かない。`fetch` / `XMLHttpRequest` / `sendBeacon` / 外部画像の読み込みなどで写真データを扱わない。
- 解析・広告・エラー収集などの外部サービスは入れない。
- 位置情報は数値で表示するだけ。地図サービスや逆ジオコーディングは使わない。
- 保存先は端末内だけ（下記「データ」）。Service Worker がキャッシュするのはアプリ本体のファイルのみ。
- アプリ内の削除は、アプリ内のコピーを消すだけ。iPad の「写真」ライブラリには触れない（触れられない）。
- バックアップ（ZIP）の保存先は利用者が共有シート／ダウンロードで選ぶ。アプリが自動でどこかへ送ったり、クラウドに直接書き込んだりはしない。

## データ（互換性に注意）

| 保存先 | 内容 |
| --- | --- |
| IndexedDB `gallery`（version 1） `meta` | `{ id, sig, added, date, tags, memo }` 一覧表示用。`memo` は写真ごとのメモ（無ければ空扱い）。`date` は撮影日時（Exif → ファイル日付 → 取り込み日時） |
| IndexedDB `thumbs` | `{ id, blob }` サムネイル（短辺 400px の JPEG） |
| IndexedDB `photos` | `{ id, blob, name }` 元画像 |
| localStorage | `order`（並び順 `asc` / `desc` / `added`。`added` は取り込み順で、年・月も取り込んだ日でまとめる）、`cellSize`（表示サイズ）、`tagList`（タグの一覧。初めて使うときは空）、`lang`（表示言語 `en` / `ja`）、`blobCheck`（壊れた写真の確認・修復が済んだら `1`）、`repairTry`（修復を試した回数）、`baseline`（バックアップの基準 `{ at, sigs, photos: { sig: [撮影日時, ファイル名, バックアップの id…] }, backups: [{ id, file, at, dev, n, kind }] }`。保存・読み込みしたバックアップに入っている写真と、バックアップの履歴（最大 200 件））、`rooms`（展示室 `[{ id, name, sigs, at }]`。写真は `sig` で持ち、`sigs` の順が部屋の並び順）、`lastBackup`（以前の版の `{ id, at }`。`baseline` が無いとき、id 以下の写真で基準を作るのにだけ使う） |

- **IndexedDB のバージョンやストア構成を変えない。** 利用者の端末にはすでに写真が保存されている。version を上げると、キャッシュに残った古い版のアプリがデータベースを開けなくなる。新しい項目は既存レコードへのフィールド追加か localStorage で対応する。
- 既存データが無い・古い場合でも動くようにする（例: `date` が無い写真は起動時に補完、`tags` が無ければ空扱い）。
- 削除系の処理（`deletePhotos`、タグ削除など）を変更するときは特に慎重に。ユーザーの写真が消える。
- **バックアップ ZIP の形式（`manifest.json` の `format: 1`）も互換性を保つ。** `manifest.json` の `app` は改名後も `'Gallery'` のまま（読み込み時の判定に使う）。 古いバックアップを読めなくしない。項目を足すときは任意項目として追加し、変えるなら `format` を上げて古い形式も読めるようにする。
  - ZIP は自前の実装（無圧縮で書く。読むときは無圧縮と deflate に対応、4GB 超は ZIP64）。写真は 1 枚ずつ読み込んで処理する。
  - 拡張子は `.gallerybackup`（`.zip` だと iOS の「ファイル」アプリでタップしただけで展開される）。読み込みの `<input>` に `accept` を付けない（未知の拡張子が選べなくなる）。中身の `manifest.json` で判定する。
  - 差分バックアップ（「新しい写真だけ書き出す」）: 基準（localStorage `baseline`）に `sig` が無い写真だけを入れ、ほかの写真はタグ・メモだけの記録（`file` 無し）を入れる。`manifest.partial: true`（任意項目、`format` は 1 のまま）。読む側は `file` の無い記録を、登録済みならタグ・メモの統合、無ければ飛ばす。
  - 基準は端末をまたいで受け渡す: 書き出すとき `manifest.ledger`（任意項目 `{ self, backups, photos }`。self はこのファイルの記録の id）と `manifest.baseline`（以前の版向けの sig の一覧）を入れ、共有シートで保存できたら入れた写真を基準に足す。読み込んだら `manifest.baseline` と、入っていた写真の `sig` を基準に足す（iPad と iPhone で写真が違っても、互いの差分を読み込めば漏れも二重書き出しも無い）。⋯ メニューの「バックアップの基準」で数を見られ、「表示」で基準に無い写真だけに絞り込む（`newOnly`。タグを選ぶか札を押すと解除）。同じ画面で「この端末に無い写真」の一覧（入っているファイル付き）と、バックアップの履歴を出す。履歴の「残す」は、どれかの写真が入っている一番新しいファイル、それ以外は「消してよい」。履歴の無い以前のバックアップは、読み込んだときファイル名と `exported` で記録を作る
  - 展示室は `manifest.rooms`（任意項目）に入れる。読み込むときは同じ id の部屋に無い写真を後ろに足し、無い部屋は加える（`mergeRooms`）。
  - 展開→「圧縮」し直した ZIP（1 段深いフォルダ・`__MACOSX` 付き）も読めるようにしている。

## 実装上の注意（過去に起きた問題）

- **Service Worker の `CACHE` 名を、アプリのファイルを変えるたびに上げる**（`sw.js` の `gallery-vNN`）。
- Service Worker はネットワーク優先（オンライン時は `cache: 'no-cache'` で最新を取得、キャッシュはオフライン時のみ）。
  - 実例: 以前の stale-while-revalidate では新しい `index.html` と古い `app.js` が混ざり、全画面表示が真っ黒になった。
- **タッチ操作は Touch Events で処理する**（`touchstart` / `touchmove` / `touchend`）。マウス・ペンは Pointer Events。
  - 実例: iOS Safari では2本指の Pointer Events が標準ピンチに取られ、ピンチ拡大が動かなかった。
  - 全画面表示では `touchmove` を `preventDefault` してページ全体の拡大を止める。ボタンや情報パネル（スクロールさせたい要素）は除外する。
- 幅 440px 以下（iPhone の縦）ではヘッダーのタイトルの文字を消し、カラスのロゴだけにする（`NightFrame` だとボタンと重なるため）。
- iPhone 縦（幅 600px 以下）でヘッダーが崩れないこと。ボタンの文字は改行させない（`white-space: nowrap`）。幅 320px（iPhone SE）でも確認する。
- 文字列を `innerHTML` に入れるときは必ずエスケープする（Exif やタグ名はユーザー由来の文字列）。
- **選んだファイルの一部（`file.slice()`）をそのまま IndexedDB に保存しない。** Safari はファイル全体を保存してしまい（`blob.size` は一部の大きさのまま）、画像として読めなくなる。
  - 実例: バックアップから読み込んだ写真が、リロード後に真っ黒になった。`new Blob([await part.arrayBuffer()], { type })` でコピーしてから保存する。
  - 壊れた写真（中身が ZIP 全体）は起動時に検出し、中に丸ごと入っているバックアップから自動で修復する（`repairBrokenPhotos`、済んだら localStorage `blobCheck`）。
    バックアップ全体を一度にメモリへ読むと Safari の保存領域のプロセスが落ちるので、ストリームで 1 枚ずつ取り出す。修復は 1 回だけ試し（`repairTry`）、失敗したら繰り返さず「削除して読み込み直す」よう案内する。
- **IndexedDB の接続は Safari に切られることがある**（以後 `transaction()` が `InvalidStateError`）。トランザクションは必ず `tx()` で始める（切れていたら開き直して 1 回やり直す）。
  - 実例: 接続が切れたまま、写真を削除できなくなった。
- **スクロールするのはページ全体ではなく `body`**（`html { overflow: hidden }`、`body { overflow-y: auto }`）。ページ全体をスクロールすると Safari がツールバーを縮めて画面の高さが変わり続け、画面に固定した額縁（`body::before/::after`）の下の辺がかくつく。高さを `resize` で追いかけても、上端基準で黒い隙間を残しても、ユーザーの満足する結果にならなかった。先頭に戻すのは `document.body.scrollTo`。代わりに、ステータスバーのタップで先頭に戻る機能は効かない。
- 大きな Blob を `arrayBuffer()` で丸ごと読まない。写真 1 枚分ずつ扱う。
- **画面の初期設定は英語**（端末の言語に関係なく。切り替えた言語は localStorage `lang` に記憶）。**画面の文言は英語・日本語の両方を用意する。** `app.js` 冒頭の `STR.ja` / `STR.en` に追加し、`T('key')` で使う。HTML の固定文言は `data-i18n` / `data-i18n-aria` を付ける。タグ名とメモ（ユーザーが書いたもの）は翻訳しない。
  - 英語は日本語より長くなりやすい。幅 320px でヘッダーのタイトルとボタンが重ならないか確認する。
- ヘッダー: バックアップ・復元は画面の幅に関係なく ⋯ メニューに入れる（ユーザーの希望）。言語は幅 720px 以上（iPad）でヘッダーに直接置き、それ未満と横向きの iPhone（高さ 500px 以下）は ⋯ メニューに入れる。720px は以前バックアップ・復元もヘッダーにあった頃、日本語表示で重ならない最小幅（実測 704px）に余裕を足した値。ヘッダーにボタンを足したら測り直す。

## デザイン

方針は「白い額縁が並ぶ夜の展示室」。装飾は額縁だけ、色は写真だけが持つ。
大きく見た目を変えるときは frontend-design スキル（claude.ai のアカウントに入れたプラグイン）を使う。ごちゃごちゃさせず、シンプルに。

- 配色: 背景 `#000000` / 文字・額縁 `#ECEAE4` / 補足 `#8C8A84` / パネル `#1D1D1B` / 削除 `#E5534B`（`style.css` の `:root`）。
- 書体: システムのゴシック系（`-apple-system`, Hiragino Sans）で統一。明朝やWebフォントは使わない。
- グラデーション、影、ぼかし、色付きのアクセントは使わない。
- 一覧の写真は白い線の額縁に入れる。チェックボックスなども四角で揃える。額縁は二重線（`border` と、余白の中ほどに内側の `outline`）で、四隅に L 字の金具と小さな葉（`--of-cell-*`、`.cell::before`）。チェック（選択モードとタグのメニューで共通）も二重線の四角で、四隅から小さな葉が外へ伸びる。チェックマークは筆の払いのように太く降りて細く伸び上がり、先と途中から葉が出る（`--chk-off` / `--chk-on` / `--chk-some`、`.claude/scripts/checkbox.py` で作る）。何十枚も並ぶので全画面より軽く。`.cell` は `content-visibility: auto` で外にはみ出せないので、飾りは枠の内側に描く。
- 一覧の画面全体も大きな額縁に入れる（`body::before` で帯の下を黒く塞ぎ、`body::after` に全画面と同じ `--of-frame` と四隅の唐草を細め（`--wf`、iPad 30px / iPhone 18px）に描く。辺の中央の飾りは省く）。帯の分だけ `--pad` とヘッダーの上の余白を広げている。装飾の重さは「中間」がユーザーの希望。
- 全画面表示の写真は、唐草（アカンサス風の渦巻きと炎形の葉）の装飾フレーム（白黒）に入れる。内側に太線と細線の二重線（**角は開かずに閉じる**のがユーザーの希望）、四隅と各辺の中央に唐草。そのあいだは、ゆるく波打つ細いツタから小さな葉を交互に出す。参考画像の丸写しにしない。これまでに石積み → ツタと草 → 現在の唐草と変えてきた。絵は `.claude/scripts/ornate_frame.py` が出す CSS 変数（SVG の data URI）を `style.css` の `ornate-frame:start` 〜 `end` の間に貼る（画像ファイルは増やさない）。二重線の縁は `.slide::before` の `border-image`、唐草は `.slide::after` の背景で、帯の中だけに描き写真には重ねない（飾りには黒い縁取りを付けて、後ろの線を隠す）。辺が短いときは辺の中央の飾りを省く（`fr-nw` / `fr-nh`）。全画面の下のタグ（「タグ追加」とタグのメニュー）も額縁に合わせ、二重線の札（`border` の太線＋内側に `outline-offset` の細線。角は閉じる）にして、左右に小さな唐草（`--of-flourish`）を添える。Exif の窓も同じ二重線。飾りは同じ語彙で場所ごとに少しずつ変える（札: 上下の冠 `--of-crest`、タグのメニュー（選択モード・全画面で共通、タグは 2 列）: 内側の四隅の渦 `--of-curl-*`、Exif: 内側の四隅の葉 `--of-spray-*` と、外側の線をまたぐ飾り（上の中央 `--of-info-top`・下の中央 `--of-info-bottom`・四隅の花形 `--of-rosette`。パネルの色の縁取りで線を切る）、メニューの上辺に垂れる葉 `--of-drop`）。Exif の窓は外枠 `#info` に飾りを載せ（`::before` で外へはみ出す）、中身は `#infoBody` がスクロールする（スクロールする要素ではみ出す飾りは切れるため）。写真との間に少し黒い余白をあけ、拡大中は消す。位置と大きさは写真の実際の表示範囲から `frameSlide()` で計算する。回転したとき iOS は `resize` がレイアウトの確定より先に届き、途中の大きさで額縁が崩れた。写真の `ResizeObserver` と、`resize` の少し後にも描き直す（`onViewport`）。疑似要素には `* { box-sizing }` が効かないので `box-sizing: border-box` を書く。
- ロゴ: 額縁にとまり、光るもの（自分のお宝）を飾っているカラス（`index.html` の `#crow`）。
- 文言は短く、操作した結果がわかる言葉にする（例: ボタン「追加」→ 通知「追加しました」）。

## 作業の流れ

- 作業ブランチは `dev`。ここで変更してコミット・push する。`main` には直接 push しない。
- **コミットメッセージは英語で書く**（GitHub のファイル一覧に表示され、見に来る人は主に英語圏）。過去の日本語のメッセージは履歴を書き換えずにそのままにする。
- ブランチ名にバージョン番号は付けない。バージョンは公開した時点の `main` に Git のタグ（`v1.0` など）や GitHub の Releases で付ける。
- 公開は `main` へのプルリクエストをユーザーがマージして行う。マージ後、Cloudflare Pages が自動で再公開する。
  - マージ用ページ: `https://github.com/tamalaketaker/nightframe/compare/main...dev`
- README のスクリーンショットは `docs/`（JPEG、幅 1600px 程度。Safari の画面の枠やタブは切り落とす）。アプリ本体ではないので Service Worker のキャッシュには入れない。
- 機能を変えたら `README.md`（英語・GitHub で最初に表示される）と `README.ja.md`（日本語）の両方を更新する。

## 動作確認

**変更したら、PR（マージ用リンクを渡す）前に必ず iPad Pro 13インチ（M4）と iPhone 16 Pro の画面サイズを WebKit で確認する。** 結果（OK/NG とスクリーンショット）をユーザーに報告してから PR にする。

- 確認スクリプト（Playwright の Python 版を使用。`with_server.py` は Anthropic の webapp-testing スキルから移したもの、Apache 2.0、ライセンスは `with_server.LICENSE.txt`）:
  ```sh
  python3 .claude/scripts/with_server.py \
      --server "python3 -m http.server 8000 --bind 127.0.0.1" --port 8000 \
      -- python3 .claude/scripts/check.py <スクリーンショットの出力先>
  ```
  - 端末: iPad Pro 13インチ（M4、1032×1376、横・縦）、`iPhone 16 Pro`（縦・横）、幅の最小確認用に `iPhone SE`（320px）。ブラウザは WebKit（Safari と同じエンジン）。
    ユーザーの iPad は **iPad Pro 13インチ（M4）**。Playwright に定義が無いので `check.py` 内で定義している。
  - 内容: 写真の追加 → 一覧 → タップで全画面 → 左右スワイプ → 情報パネル → タグ追加 → 閉じる。全画面で縦横に回転して額縁が写真に合っているか（Playwright はすぐレイアウトが確定するので、実機の崩れは再現しない）。
    初期表示が英語か確認したあと日本語に切り替えて上の流れを確認し、最後に英語に戻してタグ名以外に日本語が残っていないか確認する（確認用ブラウザの言語は日本語）。
    コンソールエラー、横のはみ出し（`scrollWidth > innerWidth`）、ヘッダーのボタン崩れ・タイトルとの重なりを検出する。
  - 変更した機能がスクリプトで確かめられないときは、スクリプトに確認を足すか、個別に WebKit で確かめる。
- 準備（新しい環境で WebKit が無いとき）: `pip install playwright==<Node 版と同じバージョン>` と
  `node /opt/node-tools/node_modules/playwright/cli.js install --with-deps webkit`（`cdn.playwright.dev` への通信が必要）。
- WebKit での注意:
  - 通常のコンテキストはプライベートブラウズ扱いで IndexedDB に Blob を保存できない。`launch_persistent_context` を使う。
  - CDP が無いので2本指操作（ピンチ）は送れない。`new Touch()` も使えないため、スワイプは座標を持たせた Event を合成して送る。
  - ピンチなど Chromium でしか試せない操作は、Chromium の CDP `Input.dispatchTouchEvent` で補う。
- Service Worker の影響を避けるときは `serviceWorkers: 'block'`。更新時の挙動を見るときは有効にして確認する。
- ローカルで手で開くとき: `python3 -m http.server 8000` → `http://localhost:8000/`
- ただしエミュレーションは実機の Safari と挙動が違うことがある。**タッチ操作・キャッシュ・PWA に関わる変更は、ユーザーに実機での確認を依頼する。**
