import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Language = "en" | "ja";

const translations: Record<string, string> = {
  "About": "概要",
  "Features": "機能",
  "FAQ": "よくある質問",
  "Start a meeting": "ミーティングを開始",
  "Free browser based Real-time video calls.": "無料のブラウザ型リアルタイムビデオ通話。",
  "Simple, Secure, Fast.": "シンプル、安全、高速。",
  "Start your next video call with a single click. No download, plug-in, or login is required. Just get straight to talking, messaging, and sharing your screen.": "ワンクリックでビデオ通話を開始。ダウンロード、プラグイン、ログインは不要です。会話、メッセージ、画面共有をすぐに始められます。",
  "Pick a room name.": "ルーム名を決めましょう。",
  "How about this one?": "こちらはいかがですか？",
  "Room name": "ルーム名",
  "Generate a new room name": "新しいルーム名を生成",
  "Join Room": "ルームに参加",
  "Use 4–64 letters, numbers or hyphens.": "4〜64文字の英数字またはハイフンを使用してください。",
  "Your recent room:": "最近のルーム：",
  "No account": "アカウント不要",
  "Pick a room name and join. No download, plug-in or login is required.": "ルーム名を決めて参加。ダウンロード、プラグイン、ログインは不要です。",
  "Video and audio": "ビデオと音声",
  "Camera and microphone go directly between browsers over WebRTC.": "カメラとマイクはWebRTCでブラウザ間を直接接続します。",
  "Screen sharing": "画面共有",
  "Share a screen or window with everyone in the room.": "ルーム内の全員と画面やウィンドウを共有できます。",
  "Chat": "チャット",
  "Messages travel over WebRTC data channels and are not stored.": "メッセージはWebRTCデータチャネルで送信され、保存されません。",
  "Share a link": "リンクを共有",
  "Every room has its own URL. Copy it and send it to your guests.": "各ルームには専用URLがあります。コピーして参加者に送れます。",
  "Any device": "あらゆるデバイス",
  "Works in modern desktop and mobile browsers.": "最新のデスクトップ・モバイルブラウザで動作します。",
  "Each browser connects to at most 5 others, so this is meant for small rooms.": "各ブラウザは最大5台と接続するため、少人数のルーム向けです。",
  "Is a server involved?": "サーバーは使いますか？",
  "Public WebTorrent trackers help browsers find each other. Media and chat then go directly between browsers.": "公開WebTorrentトラッカーがブラウザ同士の発見を補助し、その後の映像・音声・チャットはブラウザ間で直接通信します。",
  "Why can't I see the other person?": "相手が表示されないのはなぜですか？",
  "Some networks block direct connections. A TURN server can be added in the meeting settings.": "ネットワークによっては直接接続がブロックされます。ミーティング設定でTURNサーバーを追加できます。",
  "How many people can join?": "何人まで参加できますか？",
  "MiroTalkSLS is a serverless-signaling take on the MiroTalk experience: browsers meet through public WebTorrent trackers and then talk peer to peer. It is an independent project and not an official MiroTalk service.": "MiroTalkSLSは、公開WebTorrentトラッカーでブラウザ同士を発見し、その後P2Pで通信する、サーバーレスシグナリング版のMiroTalk体験です。独立したプロジェクトであり、公式MiroTalkサービスではありません。",
  "MiroTalkSLS · UI inspired by MiroTalk P2P · Unofficial project": "MiroTalkSLS · MiroTalk P2Pに着想を得たUI · 非公式プロジェクト",
  "Please enter your name": "名前を入力してください",
  "Camera preview": "カメラプレビュー",
  "Requesting devices…": "デバイスを確認中…",
  "Camera is off": "カメラはオフです",
  "Click to turn on camera": "クリックしてカメラをオン",
  "Display name": "表示名",
  "Enter your name": "名前を入力",
  "Join meeting": "ミーティングに参加",
  "Language": "言語",
  "Display language": "表示言語",
  "The language is saved on this device and stays selected when you enter or reopen a room.": "言語設定はこの端末に保存され、ルーム参加後や再訪問時も維持されます。",
  "Chat and participants": "チャットと参加者",
  "Participants": "参加者",
  "Back to chat": "チャットに戻る",
  "Close panel": "パネルを閉じる",
  "Resize side panel": "サイドパネルの幅を変更",
  "Resize participants list": "参加者一覧の幅を変更",
  "Room chat": "ルームチャット",
  "Message everyone": "全員にメッセージ",
  "Filter participants": "参加者を検索",
  "connected": "接続中",
  "Share the invite link to add people.": "招待リンクを共有して参加者を追加できます。",
  "Everyone": "全員",
  "Show participants": "参加者を表示",
  "Unpin chat": "チャットの固定を解除",
  "Pin chat to the side": "チャットをサイドに固定",
  "Restore chat size": "チャットのサイズを戻す",
  "Maximize chat": "チャットを最大化",
  "Chat options": "チャットのオプション",
  "Close chat": "チャットを閉じる",
  "Save all messages": "すべてのメッセージを保存",
  "Clear all messages": "すべてのメッセージを消去",
  "Start Conversation": "会話を始めましょう",
  "There are no messages here yet. Start a conversation by sending a message.": "まだメッセージはありません。メッセージを送って会話を始めましょう。",
  "Write a message...": "メッセージを入力...",
  "Chat message": "チャットメッセージ",
  "Emoji": "絵文字",
  "Send message": "メッセージを送信",
  "GIF": "GIF",
  "Share file": "ファイルを共有",
  "Search GIFs...": "GIFを検索...",
  "Searching...": "検索中...",
  "Search": "検索",
  "GIF search is not configured yet.": "GIF検索はまだ設定されていません。",
  "No GIFs found.": "GIFが見つかりませんでした。",
  "GIF search failed.": "GIF検索に失敗しました。",
  "Meeting controls": "ミーティング操作",
  "Toggle microphone": "マイクを切り替え",
  "Toggle camera": "カメラを切り替え",
  "Toggle screen sharing": "画面共有を切り替え",
  "Toggle chat": "チャットを切り替え",
  "Settings": "設定",
  "Leave meeting": "ミーティングを退出",
  "Invite link copied": "招待リンクをコピーしました",
  "Copy invite link": "招待リンクをコピー",
  "Copied": "コピー済み",
  "Invite": "招待",
  "participants": "人が参加中",
  "Private Gemini assistant": "自分専用のGeminiアシスタント",
  "Gemini Assistant": "Geminiアシスタント",
  "Private": "プライベート",
  "Close assistant": "アシスタントを閉じる",
  "How can I help?": "どのようなお手伝いができますか？",
  "Ask a question or request a summary. Your AI conversation is visible only to you.": "質問や要約を依頼できます。AIとの会話は自分だけに表示されます。",
  "You": "あなた",
  "Gemini is thinking…": "Geminiが考えています…",
  "Something went wrong.": "問題が発生しました。",
  "Ask Gemini…": "Geminiに質問…",
  "Message Gemini": "Geminiへのメッセージ",
  "Send to Gemini": "Geminiに送信",
  "Meeting settings": "ミーティング設定",
  "Configuration stays in memory for this session. No SDP, ICE candidates, chat, media, or private keys are persisted.": "設定はこのセッション中のみ保持されます。SDP、ICE候補、チャット、メディア、秘密鍵は保存されません。",
  "Signaling": "シグナリング",
  "WebRTC": "WebRTC",
  "Diagnostics": "診断",
  "Add at least one endpoint for the selected adapter.": "選択したアダプターのエンドポイントを1つ以上追加してください。",
  "Every selected adapter endpoint must use ws:// or wss://.": "エンドポイントには ws:// または wss:// を指定してください。",
  "Settings could not be saved.": "設定を保存できませんでした。",
  "Add at least one endpoint before running a probe.": "接続テストの前にエンドポイントを1つ以上追加してください。",
  "The endpoint probe failed.": "エンドポイントの接続テストに失敗しました。",
  "WebTorrent signaling is implemented": "WebTorrentシグナリングは実装済みです",
  "WebTorrent tracker announce/offer/answer and WebRTC data channels are enabled. Nostr and MQTT adapters are not implemented yet. The endpoint probe checks only whether a WebSocket can open; it does not verify tracker protocol support.": "WebTorrentトラッカーのannounce／offer／answerとWebRTCデータチャネルが有効です。NostrとMQTTアダプターは未実装です。接続テストではWebSocketが開けるかだけを確認し、トラッカープロトコルへの対応までは検証しません。",
  "Rendezvous adapter": "接続仲介アダプター",
  "WebTorrent trackers": "WebTorrentトラッカー",
  "Nostr relays · planned": "Nostrリレー・今後対応予定",
  "MQTT over WebSocket · planned": "WebSocket経由のMQTT・今後対応予定",
  "endpoints": "エンドポイント",
  "One WebSocket URL per line. Endpoints are not saved to Supabase.": "1行につきWebSocket URLを1つ入力してください。エンドポイントはSupabaseに保存されません。",
  "Probing endpoints…": "エンドポイントをテスト中…",
  "Test WebSocket endpoints": "WebSocket接続をテスト",
  "Reset defaults": "初期設定に戻す",
  "WebRTC ICE configuration": "WebRTC ICE設定",
  "STUN can help with direct connectivity. Some NATs and firewalls require TURN; configured ICE servers are applied to new WebRTC peer connections in this meeting.": "STUNは直接接続を補助します。一部のNATやファイアウォールではTURNが必要です。設定したICEサーバーは、このミーティングで新しく作成されるWebRTC接続に適用されます。",
  "ICE servers (JSON)": "ICEサーバー（JSON）",
  "Credentials entered here remain in memory and are never written to room metadata.": "ここに入力した認証情報はメモリ内にのみ保持され、ルーム情報には書き込まれません。",
  "ICE transport policy": "ICE通信ポリシー",
  "All candidates (STUN and TURN)": "すべての候補（STUNとTURN）",
  "Relay only (requires TURN)": "リレーのみ（TURNが必要）",
  "Available": "利用可能",
  "Unavailable": "利用不可",
  "WebRTC API": "WebRTC API",
  "Media devices": "メディアデバイス",
  "WebSocket": "WebSocket",
  "Supabase metadata": "Supabaseメタデータ",
  "Environment configured": "環境設定済み",
  "Not configured (optional)": "未設定（任意）",
  "Current session": "現在のセッション",
  "Room": "ルーム",
  "Remote signaling": "リモートシグナリング",
  "WebTorrent tracker mesh": "WebTorrentトラッカーメッシュ",
  "Local media": "ローカルメディア",
  "Preview active": "プレビュー中",
  "No active stream": "ストリームなし",
  "Screen share": "画面共有",
  "Local preview active": "ローカルプレビュー中",
  "Off": "オフ",
  "Configured ICE servers": "設定済みICEサーバー数",
  "TURN configured": "TURN設定済み",
  "Yes": "はい",
  "No": "いいえ",
  "Connectivity limitation": "接続に関する制限",
  "Direct WebRTC connectivity can fail behind some NATs or firewalls. A working TURN server may be required. This browser build does not guarantee that a peer can be reached on every network. Public trackers may be unavailable, and symmetric NATs/firewalls can prevent direct ICE connectivity.": "一部のNATやファイアウォール環境では、WebRTCの直接接続に失敗することがあります。利用可能なTURNサーバーが必要になる場合があります。このブラウザー版は、すべてのネットワークで相手に接続できることを保証しません。公開トラッカーが利用できない場合や、対称型NAT／ファイアウォールによってICEの直接接続が妨げられる場合があります。",
  "Cancel": "キャンセル",
  "Save settings": "設定を保存",
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = globalThis.localStorage?.getItem("mt_language");
    return saved === "ja" ? "ja" : "en";
  });

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    globalThis.localStorage?.setItem("mt_language", next);
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(
    () => ({ language, setLanguage, t: (text: string) => language === "ja" ? translations[text] ?? text : text }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
