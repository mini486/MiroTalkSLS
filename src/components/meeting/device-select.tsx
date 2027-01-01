import type { LocalMediaController } from "@/hooks/use-local-media";
import { useLanguage } from "@/lib/language";

export function deviceList(media: LocalMediaController, kind: "audio" | "video") {
  return media.devices.filter((device) => device.kind === `${kind}input` && device.deviceId);
}

export function currentDeviceId(media: LocalMediaController, kind: "audio" | "video") {
  return (
    media.stream
      ?.getTracks()
      .find((track) => track.kind === kind)
      ?.getSettings?.().deviceId ?? ""
  );
}

export function deviceLabels(kind: "audio" | "video") {
  return kind === "audio"
    ? { select: "Select microphone", none: "No microphone available", numbered: "Microphone {n}" }
    : { select: "Select camera", none: "No camera available", numbered: "Camera {n}" };
}

export function DeviceSelect({
  media,
  kind,
}: {
  media: LocalMediaController;
  kind: "audio" | "video";
}) {
  const { t } = useLanguage();
  const list = deviceList(media, kind);
  const labels = deviceLabels(kind);
  return (
    <select
      aria-label={t(labels.select)}
      value={currentDeviceId(media, kind)}
      disabled={list.length === 0 || media.isScreenSharing}
      onChange={(event) => void media.selectDevice(kind, event.target.value)}
    >
      {list.length === 0 ? <option value="">{t(labels.none)}</option> : null}
      {list.map((device, index) => (
        <option key={device.deviceId} value={device.deviceId}>
          {device.label || t(labels.numbered, { n: index + 1 })}
        </option>
      ))}
    </select>
  );
}
