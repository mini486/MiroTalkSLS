# Render / Supabase 公開手順

このリポジトリは Render の **Static Site** として公開します。Node サーバーや常時稼働のメディアサーバーは必要ありません。WebRTC のシグナリングは現在 WebTorrent WebSocket tracker を使用します。

## 1. Render に GitHub リポジトリを接続

1. Render にログインし、New → Blueprint を選択します。
2. GitHub の `mini486/MiroTalkSLS` を接続します。
3. リポジトリの `render.yaml` を読み込ませて Blueprint を作成します。
4. Static Site `mirotalksls` のビルドが完了するまで待ちます。

Blueprint を使わない場合は Static Site を作成し、次の値を設定します。

| 項目 | 値 |
|---|---|
| Repository | `https://github.com/mini486/MiroTalkSLS` |
| Branch | `main` |
| Build Command | `bun install --frozen-lockfile && bun run build` |
| Publish Directory | `dist` |

`render.yaml` には SPA の全パス rewrite と基本的なセキュリティヘッダーが含まれています。

## 2. Supabase（任意）

Supabase を使う場合:

1. Supabase で新規プロジェクトを作成します。
2. SQL Editor を開き、`supabase/migrations/20261231000000_initial_schema.sql` の内容を実行します。
3. Project Settings → API から Project URL と anon / publishable key を取得します。
4. Render の Static Site → Environment に以下を追加します。

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon / publishable key |

5. Render で Manual Deploy → Deploy latest commit を実行します。

**絶対に設定しない値:** Supabase の `service_role` key、DB password、秘密鍵。Vite の `VITE_*` 変数はブラウザに配信されるため、秘密情報を入れてはいけません。

Supabase はルームの公開メタデータ用です。音声・映像・チャット・SDP・ICE は保存しません。Supabase を設定しなくても WebTorrent P2P 会議機能は利用できます。

## 3. 公開後の確認

- トップページが表示される。
- `/room/TEST-ROOM` のようなルーム URL を直接開いても 404 にならない（SPA rewrite）。
- ブラウザのカメラ・マイク許可が HTTPS 上で動作する。
- Meeting settings → Signaling で WebSocket endpoint probe を実行できる。
- probe が成功しても、WebTorrent announce / peer discovery / WebRTC 接続の成功を意味しない点に注意する。
- 別の端末・別ネットワークから同じルームに入り、実際の接続を検証する。
- Render の deploy log とブラウザ console に build/runtime error がない。

## 4. 現在の制限

- WebTorrent tracker signaling が実装済み。Nostr と MQTT はまだ未実装。
- WebRTC は NAT / firewall によって直接接続できないことがある。TURN が必要な場合は別途信頼できる TURN サービスを用意し、ICE 設定に入力する。
- 公開 tracker は IP アドレスやシグナリング情報を観測できる場合がある。
- 複数端末・ブラウザでの相互接続テストが完了するまでは、機密性の高い会議に使用しない。
- Render Static Site は静的ファイルを配信するだけで、WebSocket tracker や TURN の代わりにはならない。

## 5. トラブルシューティング

### Render build が失敗する
Build log の最初のエラーを確認します。lockfile と package.json を変更した場合は、Bun lockfile も同じコミットに含まれている必要があります。

### ルーム URL を直接開くと 404
`render.yaml` の rewrite route が有効か確認し、再デプロイします。

### WebSocket probe は成功するが peer が見つからない
WebSocket の疎通だけが確認された状態です。tracker が WebTorrent announce protocol に対応しているか、tracker 側のログ・ブラウザ console・別の tracker で確認します。

### Peer が見つかるが WebRTC が接続しない
NAT / firewall / ICE candidate の問題が考えられます。異なるネットワークで再試験し、必要に応じて TURN を設定します。
