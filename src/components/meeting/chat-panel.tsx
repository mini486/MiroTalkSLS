import { useState, type FormEvent } from "react";
import { MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface ChatMessage {
  id: string;
  author: string;
  body: string;
  sentAt: string;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (body: string) => void;
}

export function ChatPanel({ messages, onSend }: ChatPanelProps) {
  const [draft, setDraft] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    onSend(body);
    setDraft("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold">Room chat</h2>
          <span className="rounded-full bg-warning/15 px-2 py-1 text-[11px] font-medium text-warning">Local only</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Messages stay in this tab and are not delivered to remote peers.</p>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-48 flex-col items-center justify-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MessageCircle className="h-5 w-5" />
            </span>
            <p className="mt-4 text-sm font-medium text-foreground">No local messages yet</p>
            <p className="mt-2 max-w-56 text-xs leading-5 text-muted-foreground">Type below to test the chat interface. Nothing is persisted or sent.</p>
          </div>
        ) : (
          messages.map((message) => (
            <article key={message.id} className="rounded-xl bg-secondary p-3">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-foreground">{message.author}</span>
                <time className="text-muted-foreground">{message.sentAt}</time>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{message.body}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">Local demo message</p>
            </article>
          ))
        )}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t p-3">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a local message"
          aria-label="Local chat message"
          maxLength={1000}
          className="bg-background"
        />
        <Button type="submit" size="icon" aria-label="Send local message" disabled={!draft.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}