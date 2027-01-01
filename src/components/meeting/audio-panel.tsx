import { useEffect, useState } from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { useLanguage } from "@/lib/language";
import { DeviceSelect } from "./device-select";
import { Icon } from "./icon";

function useMicLevel(stream: MediaStream | null, active: boolean) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const track = stream?.getAudioTracks().find((item) => item.readyState === "live");
    if (!track || !active || typeof window.AudioContext === "undefined") {
      setLevel(0);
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
      const now = performance.now();
      if (now - lastUpdate > 100) {
        setLevel(Math.min(100, Math.round(Math.sqrt(sum / samples.length) * 300)));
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
  }, [stream, active]);
  return level;
}

/** Microphone device, input level and all audio processing switches in one place. */
export function AudioPanel({ media }: { media: LocalMediaController }) {
  const { t } = useLanguage();
  const micOn = Boolean(media.stream) && media.audioEnabled;
  const level = useMicLevel(media.stream, micOn);
  const options = [
    ["Noise suppression", "Reduce background noise.", media.noiseSuppressionEnabled, media.toggleNoiseSuppression],
    ["Echo cancellation", "Reduce audio feedback from speakers.", media.echoCancellationEnabled, media.toggleEchoCancellation],
    ["Automatic gain control", "Automatically adjust microphone input level.", media.autoGainControlEnabled, media.toggleAutoGainControl],
  ] as const;
  const allOn = options.every(([, , checked]) => checked);
  const toggleAll = () => {
    for (const [, , checked, toggle] of options) if (checked === allOn) toggle();
  };

  return (
    <div className="mt-audio-panel">
      <div className="mt-audio-field">
        <Icon name="mic" />
        <DeviceSelect media={media} kind="audio" />
      </div>
      <div className="mt-mic-meter" aria-label={t("Microphone input level")}>
        <span>{t("Mic input")}</span>
        <div className="mt-mic-meter-track"><span style={{ width: `${level}%` }} /></div>
        <small>{micOn ? t(level > 5 ? "Sound detected" : "Waiting for sound") : t("Off")}</small>
      </div>
      <label className="mt-audio-option is-master">
        <Icon name="audio" />
        <span><strong>{t("Noise cancellation (all)")}</strong><small>{t("Turn all audio processing on or off.")}</small></span>
        <input type="checkbox" checked={allOn} onChange={toggleAll} />
      </label>
      {options.map(([title, description, checked, toggle]) => (
        <label key={title} className="mt-audio-option">
          <span><strong>{t(title)}</strong><small>{t(description)}</small></span>
          <input type="checkbox" checked={checked} onChange={toggle} />
        </label>
      ))}
      <p className="mt-audio-note">{t("Applied when your browser supports it.")}</p>
    </div>
  );
}
