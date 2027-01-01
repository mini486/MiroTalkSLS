import { useEffect, useState, type FormEvent } from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { cn } from "@/lib/utils";
import { getAvatarInitials, getAvatarStyle } from "@/lib/avatar";
import { useLanguage } from "@/lib/language";
import { AudioPanel } from "./audio-panel";
import { DeviceSelect } from "./device-select";
import { Icon } from "./icon";
import type { SettingsTab } from "./settings-dialog";

interface PreCallProps {
  roomCode: string;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  profileAvatar: string | null;
  onProfileAvatarChange: (value: string | null) => void;
  media: LocalMediaController;
  onJoin: () => void;
  onExit: () => void;
  onOpenSettings: (tab: SettingsTab) => void;
}

export function PreCall({
  roomCode,
  displayName,
  onDisplayNameChange,
  profileAvatar,
  onProfileAvatarChange,
  media,
  onJoin,
  onExit,
  onOpenSettings,
}: PreCallProps) {
  const { t } = useLanguage();
  const [mirror, setMirror] = useState(true);
  const [error, setError] = useState("");
  const [audioOpen, setAudioOpen] = useState(false);
  const { startPreview, stream } = media;
  const micOn = Boolean(stream) && media.audioEnabled;
  const camOn = Boolean(stream) && (media.videoEnabled || media.isScreenSharing);

  // Ask for the devices as soon as the join card opens, like MiroTalk.
  useEffect(() => {
    void startPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!displayName.trim()) {
      setError("Please enter your name");
      return;
    }
    onJoin();
  };

  const toggle = (action: () => void) => () => {
    if (stream) action();
    else void startPreview();
  };

  return (
    <div className="mt-prejoin">
      <form className="mt-prejoin-card" onSubmit={submit}>
        <h1><img src="/mirotalk-sls-mark.png" alt="" className="mt-prejoin-logo" />MiroTalk<span className="mt-sls">SLS</span></h1>
        <p className="mt-room-code">{roomCode}</p>
        <div className="mt-init">
          <div className="mt-init-video">
            <video
              ref={(element) => {
                if (element && element.srcObject !== stream) element.srcObject = stream;
              }}
              autoPlay
              playsInline
              muted
              aria-label={t("Camera preview")}
              className={cn(
                mirror && !media.isScreenSharing && "-scale-x-100",
                !camOn && "invisible",
              )}
            />
            {!camOn ? (
              <button type="button" className="mt-init-off" onClick={toggle(media.toggleVideo)}>
                <span className="mt-avatar">
                  <Icon name="video-off" />
                </span>
                <strong>{media.isStarting ? t("Requesting devices…") : t("Camera is off")}</strong>
                <small>{t("Click to turn on camera")}</small>
              </button>
            ) : null}
          </div>
          <div className="mt-init-controls">
            <div className="mt-init-buttons">
              <button
                type="button"
                className={cn(!micOn && "is-off")}
                onClick={toggle(media.toggleAudio)}
                aria-label={t("Toggle microphone")}
                title={t("Toggle microphone")}
                aria-pressed={micOn}
              >
                <Icon name={micOn ? "mic" : "mic-off"} />
              </button>
              <button
                type="button"
                className={cn(!camOn && "is-off")}
                onClick={toggle(media.toggleVideo)}
                aria-label={t("Toggle camera")}
                title={t("Toggle camera")}
                aria-pressed={camOn}
                disabled={media.isScreenSharing}
              >
                <Icon name={camOn ? "video" : "video-off"} />
              </button>
              <button
                type="button"
                onClick={() => setMirror((value) => !value)}
                aria-label={t("Toggle video mirror")}
                title={t("Toggle video mirror")}
              >
                <Icon name="mirror" />
              </button>
              <button
                type="button"
                onClick={() => void media.startScreenShare()}
                aria-label={t("Toggle screen sharing")}
                title={t("Toggle screen sharing")}
                aria-pressed={media.isScreenSharing}
              >
                <Icon name="screen" />
              </button>
              <button
                type="button"
                onClick={() => onOpenSettings("signaling")}
                aria-label={t("Settings")}
                title={t("Settings")}
              >
                <Icon name="settings" />
              </button>
              <button type="button" className="is-exit" onClick={onExit} aria-label={t("Leave meeting")}
                title={t("Leave meeting")}>
                <Icon name="logout" />
              </button>
            </div>
            <DeviceSelect media={media} kind="video" />
            <DeviceSelect media={media} kind="audio" />
            <button
              type="button"
              className="mt-audio-toggle"
              onClick={() => setAudioOpen((value) => !value)}
              aria-expanded={audioOpen}
            >
              <Icon name="sliders" />
              <span>{t("Audio settings")}</span>
              <Icon name={audioOpen ? "chevron-up" : "chevron-down"} />
            </button>
            {audioOpen ? <AudioPanel media={media} /> : null}
            {media.error ? (
              <p className="mt-notice" role="alert">
                <Icon name="warning" /> {t(media.error)}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-profile-picker">
          <span
            className="mt-profile-preview"
            style={!profileAvatar ? getAvatarStyle(displayName || "G") : undefined}
          >
            {profileAvatar ? <img src={profileAvatar} alt={t("Profile preview")} /> : getAvatarInitials(displayName || "G")}
          </span>
          <label className="mt-profile-upload">
            <Icon name="image" /> {t(profileAvatar ? "Change profile photo" : "Set profile photo")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!file) return;
                if (file.size > 8 * 1024 * 1024) {
                  setError("Choose an image smaller than 8 MB.");
                  return;
                }
                try {
                  const bitmap = await createImageBitmap(file);
                  const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
                  const canvas = document.createElement("canvas");
                  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
                  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
                  const context = canvas.getContext("2d");
                  if (!context) throw new Error("Image processing is unavailable.");
                  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                  bitmap.close();
                  onProfileAvatarChange(canvas.toDataURL("image/webp", 0.78));
                  setError("");
                } catch {
                  setError("Could not read this image. Try a PNG, JPG, or WebP file.");
                }
              }}
            />
          </label>
          {profileAvatar ? (
            <button type="button" className="mt-profile-remove" onClick={() => onProfileAvatarChange(null)}><Icon name="trash" /> {t("Remove")}</button>
          ) : null}
        </div>
        <label htmlFor="display-name">{t("Display name")}</label>
        <input
          id="display-name"
          value={displayName}
          onChange={(event) => {
            onDisplayNameChange(event.target.value);
            setError("");
          }}
          maxLength={32}
          placeholder={t("Enter your name")}
        />
        {error ? (
          <p className="mt-notice" role="alert">
            {t(error)}
          </p>
        ) : null}
        <button type="submit" className="mt-join">
          <Icon name="login" /> {t("Join meeting")}
        </button>
      </form>
    </div>
  );
}
