# MiroTalkSLS

MiroTalkSLS は、ブラウザ同士が WebRTC で直接接続することを目指す、ブラウザ中心の P2P ミーティングプロジェクトです。

WebTorrent WebSocket トラッカー、Nostr リレー、MQTT over WebSocket ブローカーを「待ち合わせ場所」として利用し、シグナリング後にブラウザ間の直接接続を確立する構成を目指しています。これらのサービスは音声・映像を中継するメディアサーバーではありません。

> **現在の開発状況:** WebTorrent WebSocket トラッカーを使った announce と SDP offer / answer の交換、複数トラッカーへの接続、WebRTC DataChannel チャット、リモートメディア表示まで実装しています。Nostr リレーと MQTT over WebSocket のシグナリングはまだ未実装です。ICE candidate は SDP に含めるため gathering 完了を待つ方式です。TURN を含む全ネットワークでの到達性、複数ブラウザ・複数 OS の相互接続は実機検証が必要です。現段階では機密性の高い用途に使用しないでください。

## 技術構成

- React / TypeScript / Vite
- TanStack Router
- ブラウザ標準の WebRTC API（WebTorrent tracker rendezvous、P2P media / DataChannel）
- Supabase（機密情報を含まないルームメタデータ用・任意）
- Render Static Site
- PWA マニフェストとアプリアイコン

## ローカル開発

Bun を使用します。リポジトリには `bun.lock` が含まれています。

```bash
bun install --frozen-lockfile
bun run dev
```

検証コマンド:

```bash
bun run typecheck
bun run test
bun run build
```

## デプロイ・構成ドキュメント

- [Render / Supabase 公開手順](docs/RENDER_SUPABASE_DEPLOYMENT.md)
- [アーキテクチャと実装状況](docs/ARCHITECTURE_STATUS.md)

## Supabase の設定

1. Supabase でプロジェクトを作成します。
2. SQL Editor で `supabase/migrations/20261231000000_initial_schema.sql` を実行します。
3. Render の環境変数に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定します。
4. `service_role` キーはブラウザ側のコードや `VITE_*` 環境変数に絶対に設定しないでください。

Supabase が設定されている場合、新しいルームの作成時にルームコードと短いタイトルだけを `create_room_metadata` RPC 経由で保存します。Supabase が未設定でもアプリは動作します。ブラウザからテーブルへの直接読み書きは許可していません。

SDP、ICE candidate、音声・映像、秘密鍵、チャット本文は Supabase に保存しないでください。匿名 RPC を一般公開する前に、サーバー側の不正利用対策やレート制限を追加してください。

## Render へのデプロイ

GitHub リポジトリを Render の **Static Site** として接続するか、リポジトリ内の `render.yaml` を使って Blueprint を作成してください。

- Build Command: `bun install --frozen-lockfile && bun run build`
- Publish Directory: `dist`

SPA のルート書き換え、セキュリティヘッダー、静的アセットのキャッシュ設定は `render.yaml` に含まれています。

Supabase を使う場合のみ、Render の Environment に次の値を設定してください。

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

これらはブラウザに公開される設定値です。秘密鍵や service-role キーを設定しないでください。

## 現在のシグナリング実装

- WebTorrent tracker へ WebSocket 接続し、ルームコードの SHA-1 を info_hash として announce します。
- 20 バイトのランダム peer_id / offer_id を使用し、SDP offer / answer を tracker 経由で交換します。
- ICE gathering 完了後の SDP を送るため、トリクル ICE は現時点で使用しません。
- 複数の tracker URL を設定すると各 tracker に独立して announce し、失敗した接続は再接続を試みます。
- 接続確立後の音声・映像とチャットは WebRTC peer connection / DataChannel を通じてブラウザ間で直接送ります。
- Nostr と MQTT は設定画面に表示されますが、通信処理は未実装です。

## ネットワークとプライバシー

- 公開トラッカーは待ち合わせ・シグナリング用途であり、メディア中継サーバーではありません。ただし、トラッカーは接続元 IP アドレス、ルーム識別子のハッシュ、SDP / ICE などのシグナリング情報を観測できる場合があります。
- NAT やファイアウォールの状況によっては、ブラウザ同士の直接接続に失敗することがあります。
- TURN サーバーが必要になるネットワークもあります。TURN は音声・映像を中継するため、通信経路とプライバシーモデルが変わります。
- 接続確認で WebSocket が開いたことは、プロトコル互換性やピア発見が成功したことを意味しません。
- WebTorrent は実装済みですが、Nostr / MQTT は未実装です。

## UI の参考

UI の情報設計を検討する際、以下のプロジェクトを参考にしています。

- https://github.com/miroslavpejic85/mirotalk
- https://github.com/miroslavpejic85/mirotalksfu

本プロジェクトは独立した実装です。上流プロジェクトのコードやアセットを取り込む場合は、それぞれのライセンスと帰属表示を確認してください。

## UI

画面構成は [MiroTalk P2P](https://github.com/miroslavpejic85/mirotalk) を参考にした独自実装です（本家のコードは含みません）。非公式プロジェクトです。
