import { useState, type FormEvent } from "react";
import { useLanguage } from "@/lib/language";
import { Bot, LoaderCircle, Send, Sparkles, X } from "lucide-react";

type Message = { role: "user" | "model"; text: string };

export function GeminiAssistant({ onClose, inline = false }: { onClose: () => void; inline?: boolean }) {
  const { t } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, text }].slice(-12);
    setMessages(next);
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const endpoint = import.meta.env["VITE_GEMINI_API_URL"];
      if (!endpoint) throw new Error("The assistant API has not been configured yet.");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data: { answer?: string; error?: string } = await response.json();
      if (!response.ok || !data.answer) throw new Error(data.error || "Gemini request failed.");
      setMessages((current) => [...current, { role: "model" as const, text: data.answer as string }].slice(-12));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "t("Something went wrong.")");
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={`mt-ai-panel${inline ? " is-inline" : ""}`} aria-label={t("Private Gemini assistant")}>
      <header className="mt-ai-header">
        <span><Sparkles size={18} /> {t("Gemini Assistant")} <small>{t("Private")}</small></span>
        <button type="button" onClick={onClose} aria-label={t("Close assistant")}><X size={18} /></button>
      </header>
      <div className="mt-ai-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="mt-ai-empty">
            <Bot size={30} />
            <strong>{t("How can I help?")}</strong>
            <p>{t("Ask a question or request a summary. Your AI conversation is visible only to you.")}</p>
          </div>
        ) : messages.map((message, index) => (
          <article key={index} className={message.role === "user" ? "mt-ai-message is-user" : "mt-ai-message"}>
            <span>{message.role === "user" ? t("You") : "Gemini"}</span>
            <p>{message.text}</p>
          </article>
        ))}
        {busy ? <p className="mt-ai-loading"><LoaderCircle size={16} /> {t("Gemini is thinking…")}</p> : null}
        {error ? <p className="mt-ai-error" role="alert">{error}</p> : null}
      </div>
      <form className="mt-ai-composer" onSubmit={(event) => void submit(event)}>
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={3000} rows={2} placeholder={t("Ask Gemini…")} aria-label={t("Message Gemini")} />
        <button type="submit" disabled={!draft.trim() || busy} aria-label={t("Send to Gemini")}><Send size={17} /></button>
      </form>
    </aside>
  );
}
