import { useEffect, useState, type FormEvent } from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { cn } from "@/lib/utils";
import { getAvatarInitials, getAvatarStyle } from "@/lib/avatar";
import { useLanguage } from "@/lib/language";
import { DeviceSelect } from "./device-select";
import { Fa } from "./fa";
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
  const [micLevel, setMicLevel] = useState(0);
  const { startPreview, stream } = media;
  const micOn = Boolean(stream) && media.audioEnabled;
  const camOn = Boolean(stream) && (media.videoEnabled || media.isScreenSharing);

  // Ask for the devices as soon as the join card opens, like MiroTalk.
  useEffect(() => {
    void startPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const track = stream?.getAudioTracks().find((item) => item.readyState === "live");
    if (!track || !micOn || typeof window.AudioContext === "undefined") {
      setMicLevel(0);
      return;
    }
    let context: AudioContext;
    try {
      context = new window.AudioContext();
    } catch {
      return;
    }
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    const source = context.createMediaStreamSource(new MediaStream([track]));
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    let lastUpdate = 0;
    const measure = () => {
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) {
        const value = (sample - 128) / 128;
        sum += value * value;
      }
      const level = Math.min(100, Math.round(Math.sqrt(sum / samples.length) * 300));
      const now = performance.now();
      if (now - lastUpdate > 100) {
        setMicLevel(level);
        lastUpdate = now;
      }
      frame = window.requestAnimationFrame(measure);
    };
    void context.resume().catch(() => undefined);
    frame = window.requestAnimationFrame(measure);
    return () => {
      window.cancelAnimationFrame(frame);
      source.disconnect();
      analyser.disconnect();
      void context.close().catch(() => undefined);
    };
  }, [stream, micOn]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!displayName.trim()) {
      setError(t("Please enter your name"));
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
        <h1>MiroTalkSLS</h1>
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
                  <Fa icon="video-slash" />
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
                aria-pressed={micOn}
              >
                <Fa icon={micOn ? "microphone" : "microphone-slash"} />
              </button>
              <button
                type="button"
                className={cn(!camOn && "is-off")}
                onClick={toggle(media.toggleVideo)}
                aria-label={t("Toggle camera")}
                aria-pressed={camOn}
                disabled={media.isScreenSharing}
              >
                <Fa icon={camOn ? "video" : "video-slash"} />
              </button>
              <button
                type="button"
                onClick={() => setMirror((value) => !value)}
                aria-label={t("Toggle video mirror")}
              >
                <Fa icon="arrow-right-arrow-left" />
              </button>
              <button
                type="button"
                onClick={() => void media.startScreenShare()}
                aria-label={t("Toggle screen sharing")}
                aria-pressed={media.isScreenSharing}
              >
                <Fa icon="desktop" />
              </button>
              <button
                type="button"
                onClick={() => onOpenSettings("signaling")}
                aria-label={t("Settings")}
              >
                <Fa icon="gears" />
              </button>
              <button type="button" className="is-exit" onClick={onExit} aria-label={t("Leave meeting")}>
                <Fa icon="right-from-bracket" />
              </button>
            </div>
            <DeviceSelect media={media} kind="video" />
            <DeviceSelect media={media} kind="audio" />
            <div className="mt-mic-meter" aria-label={t("Microphone input level")}>
              <span>マイク入力</span>
              <div className="mt-mic-meter-track"><span style={{ width: `${micLevel}%` }} /></div>
              <small>{micOn ? (micLevel > 5 ? "音声を検出" : "入力待機") : "オフ"}</small>
            </div>
            <div className="mt-audio-processing">
              <label><input type="checkbox" checked={media.noiseSuppressionEnabled} onChange={media.toggleNoiseSuppression} /> ノイズ抑制</label>
              <label><input type="checkbox" checked={media.echoCancellationEnabled} onChange={media.toggleEchoCancellation} /> エコー除去</label>
              <label><input type="checkbox" checked={media.autoGainControlEnabled} onChange={media.toggleAutoGainControl} /> 音量自動調整</label>
            </div>
            <small className="mt-audio-processing-note">ブラウザが対応している場合に適用されます。</small>
            {media.error ? (
              <p className="mt-notice" role="alert">
                <Fa icon="triangle-exclamation" /> {media.error}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-profile-picker">
          <span
            className="mt-profile-preview"
            style={!profileAvatar ? getAvatarStyle(displayName || "G") : undefined}
          >
            {profileAvatar ? <img src={profileAvatar} alt="Profile preview" /> : getAvatarInitials(displayName || "G")}
          </span>
          <label className="mt-profile-upload">
            <Fa icon="image" /> {profileAvatar ? t("Change profile photo") : t("Set profile photo")}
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
            <button type="button" className="mt-profile-remove" onClick={() => onProfileAvatarChange(null)}>{t("Remove")}</button>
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
            {error}
          </p>
        ) : null}
        <button type="submit" className="mt-join">
          {t("Join meeting")}
        </button>
      </form>
    </div>
  );
}
