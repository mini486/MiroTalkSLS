/**
 * MiroTalk's presenter features: the state kept by the signaling server, and its screens.
 */
import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { RoomState } from "@/lib/signaling/webtorrent-mesh";
import { useLanguage } from "@/lib/language";
import { Icon } from "./icon";

export type Access = "ok" | "waiting" | "password" | "locked" | "banned" | "rejected" | "ejected";
export type PersonAction = "mute" | "hide" | "stopScreen" | "eject" | "ban" | "makePresenter" | "removePresenter";
export type EveryoneAction = "mute" | "hide" | "stopScreen" | "eject";

export const EMPTY_ROOM: RoomState = { presenters: [], granted: [], joinLock: false, lobby: false, password: false, rules: [] };

export function peerUuid(): string {
  let uuid = globalThis.sessionStorage?.getItem("mt_peer_uuid");
  if (!uuid) {
    uuid = crypto.randomUUID();
    globalThis.sessionStorage?.setItem("mt_peer_uuid", uuid);
  }
  return uuid;
}

const FEATURES: ReadonlyArray<readonly [string, string, string]> = [
  ["screen_cant_share", "Screen sharing", "Turning it off also stops the screens guests are sharing"],
  ["chat_cant_use", "Chat", "When off, only presenters write messages"],
  ["files_cant_share", "File sharing", "When off, guests can still receive files"],
  ["polls_cant_use", "Polls", "When off, guests can't answer"],
  ["whiteboard_cant_use", "Whiteboard", "When off, guests only see what presenters draw"],
  ["reactions_cant_send", "Reactions", ""],
  ["hand_cant_raise", "Raise hand", ""],
];
const RESTRICTIONS: ReadonlyArray<readonly [string, string]> = [
  ["audio_start_muted", "Join muted"],
  ["video_start_hidden", "Join with camera off"],
  ["audio_cant_unmute", "Block unmuting"],
  ["video_cant_unhide", "Block turning on the camera"],
  ["chat_cant_publicly", "Block public chat"],
  ["chat_cant_privately", "Block private chat"],
  ["polls_cant_create", "Block new polls"],
];
const PRESETS: Record<"open" | "webinar" | "private", readonly string[]> = {
  open: [],
  webinar: ["audio_cant_unmute", "video_cant_unhide", "screen_cant_share", "files_cant_share", "polls_cant_create", "whiteboard_cant_use"],
  private: ["files_cant_share"],
};
/** Rules about how people join are not restrictions, so presets leave them alone. */
const PRESET_RULES = [...FEATURES, ...RESTRICTIONS].map(([rule]) => rule).filter((rule) => !rule.includes("start"));

export function HostDialog({
  open,
  onOpenChange,
  room,
  send,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: RoomState;
  send: (message: Record<string, unknown>) => void;
}) {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const on = new Set(room.rules);
  const preset =
    (Object.keys(PRESETS) as Array<keyof typeof PRESETS>).find((name) =>
      PRESET_RULES.every((rule) => on.has(rule) === PRESETS[name].includes(rule)),
    ) ?? "custom";
  const setRule = (rule: string, value: boolean) => send({ type: "rules", rules: { [rule]: value } });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mt-host">
        <DialogHeader>
          <DialogTitle>{t("Room settings")}</DialogTitle>
          <DialogDescription>{t("Only presenters see this.")}</DialogDescription>
        </DialogHeader>

        <h4><Icon name="shield" /> {t("Access & invitations")}</h4>
        <div className="mt-host-buttons">
          <button type="button" className={room.joinLock ? "is-on" : ""} onClick={() => send({ type: "security", joinLock: !room.joinLock })}>
            <Icon name="lock" /> {t(room.joinLock ? "Unlock room" : "Lock room")}
          </button>
          <button type="button" className={room.lobby ? "is-on" : ""} onClick={() => send({ type: "security", lobby: !room.lobby })}>
            <Icon name="users" /> {t(room.lobby ? "Disable lobby" : "Enable lobby")}
          </button>
        </div>
        <form
          className="mt-host-password"
          onSubmit={(event) => {
            event.preventDefault();
            send({ type: "security", password: room.password ? "" : password });
            setPassword("");
          }}
        >
          {room.password ? null : (
            <input type="password" value={password} maxLength={64} autoComplete="new-password" placeholder={t("Room password")} aria-label={t("Room password")} onChange={(event) => setPassword(event.target.value)} />
          )}
          <button type="submit" className={room.password ? "is-on" : ""} disabled={!room.password && !password}>
            <Icon name="lock" /> {t(room.password ? "Remove room password" : "Set room password")}
          </button>
        </form>

        <h4><Icon name="users" /> {t("What guests can use")}</h4>
        <p>{t("Guests are all the participants who are not presenters.")}</p>
        <label className="mt-host-row">
          <span><strong>{t("Preset")}</strong></span>
          <select
            value={preset}
            onChange={(event) => {
              const chosen = PRESETS[event.target.value as keyof typeof PRESETS];
              if (chosen) send({ type: "rules", rules: Object.fromEntries(PRESET_RULES.map((rule) => [rule, chosen.includes(rule)])) });
            }}
          >
            <option value="open">{t("Open")}</option>
            <option value="webinar">{t("Webinar")}</option>
            <option value="private">{t("Private")}</option>
            <option value="custom" disabled>{t("Custom")}</option>
          </select>
        </label>
        {FEATURES.map(([rule, title, hint]) => (
          <label className="mt-host-row" key={rule}>
            <span><strong>{t(title)}</strong>{hint ? <small>{t(hint)}</small> : null}</span>
            <input type="checkbox" role="switch" checked={!on.has(rule)} onChange={(event) => setRule(rule, !event.target.checked)} />
          </label>
        ))}
        {RESTRICTIONS.map(([rule, title]) => (
          <label className="mt-host-row" key={rule}>
            <span><strong>{t(title)}</strong></span>
            <input type="checkbox" role="switch" checked={on.has(rule)} onChange={(event) => setRule(rule, event.target.checked)} />
          </label>
        ))}
      </DialogContent>
    </Dialog>
  );
}

export interface Confirm {
  title: string;
  text: string;
  button: string;
  danger?: boolean;
  reason?: boolean;
  run: (reason: string) => void;
}

export function ConfirmDialog({ confirm, onClose }: { confirm: Confirm | null; onClose: () => void }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <AlertDialog open={confirm !== null} onOpenChange={(open) => { if (!open) close(); }}>
      {confirm ? (
        <AlertDialogContent className="mt-host">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm.text}</AlertDialogDescription>
          </AlertDialogHeader>
          {confirm.reason ? (
            <input value={reason} maxLength={128} placeholder={t("Reason (optional)")} aria-label={t("Reason (optional)")} onChange={(event) => setReason(event.target.value)} />
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction className={confirm.danger ? "mt-host-danger" : ""} onClick={() => { confirm.run(reason.trim()); close(); }}>
              {confirm.button}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}

export function LobbyPanel({ peers, send }: { peers: Array<{ id: string; name: string }>; send: (message: Record<string, unknown>) => void }) {
  const { t } = useLanguage();
  if (peers.length === 0) return null;
  const decide = (decision: string, target?: string) => send({ type: "lobby", decision, target });
  return (
    <section className="mt-lobby" aria-label={t("Lobby")} aria-live="polite">
      <header><Icon name="users" /> <span>{t("Waiting in the lobby")}</span> <b>{peers.length}</b></header>
      <ul>
        {peers.map((peer) => (
          <li key={peer.id}>
            <span>{peer.name}</span>
            <button type="button" className="is-accept" onClick={() => decide("accept", peer.id)} aria-label={`${t("Accept")} ${peer.name}`} title={t("Accept")}><Icon name="check" /></button>
            <button type="button" className="is-reject" onClick={() => decide("reject", peer.id)} aria-label={`${t("Reject")} ${peer.name}`} title={t("Reject")}><Icon name="close" /></button>
          </li>
        ))}
      </ul>
      <footer>
        <button type="button" className="is-accept" onClick={() => decide("acceptAll")}>{t("Accept all")}</button>
        <button type="button" className="is-reject" onClick={() => decide("rejectAll")}>{t("Reject all")}</button>
      </footer>
    </section>
  );
}

const ACCESS_TEXT: Record<Exclude<Access, "ok">, readonly [string, string]> = {
  waiting: ["Waiting in the lobby", "A presenter will let you in shortly."],
  password: ["Room password", "This room is protected by a password."],
  locked: ["Room locked", "The presenter has locked this room."],
  banned: ["Banned", "You can't join this room again."],
  rejected: ["Not admitted", "A presenter did not let you in."],
  ejected: ["You were ejected", "A presenter removed you from the room."],
};

export function AccessScreen({
  access,
  detail,
  onPassword,
  onLeave,
}: {
  access: Access;
  detail: string;
  onPassword: (password: string) => void;
  onLeave: () => void;
}) {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  if (access === "ok") return null;
  const [title, text] = ACCESS_TEXT[access];
  return (
    <div className="mt-loading">
      <div className="mt-loading-card" role="alertdialog" aria-label={t(title)}>
        {access === "waiting" ? (
          <div className="mt-loading-spinner" aria-hidden="true"><div /><img src="/mirotalk-sls-mark.png" alt="" /></div>
        ) : null}
        <h1>{t(title)}</h1>
        <p>{t(text)}</p>
        {detail ? <p>{access === "password" ? t(detail) : detail}</p> : null}
        {access === "password" ? (
          <form className="mt-host-password" onSubmit={(event) => { event.preventDefault(); onPassword(password); }}>
            <input type="password" autoFocus value={password} maxLength={64} aria-label={t("Room password")} onChange={(event) => setPassword(event.target.value)} />
            <button type="submit" disabled={!password}>{t("Join")}</button>
          </form>
        ) : null}
        <button type="button" onClick={onLeave}>{t("Leave")}</button>
      </div>
    </div>
  );
}
