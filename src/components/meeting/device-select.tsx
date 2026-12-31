import type { LocalMediaController } from "@/hooks/use-local-media";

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

export function DeviceSelect({
  media,
  kind,
}: {
  media: LocalMediaController;
  kind: "audio" | "video";
}) {
  const list = deviceList(media, kind);
  const name = kind === "audio" ? "microphone" : "camera";
  return (
    <select
      aria-label={`Select ${name}`}
      value={currentDeviceId(media, kind)}
      disabled={list.length === 0 || media.isScreenSharing}
      onChange={(event) => void media.selectDevice(kind, event.target.value)}
    >
      {list.length === 0 ? <option value="">{`No ${name} available`}</option> : null}
      {list.map((device, index) => (
        <option key={device.deviceId} value={device.deviceId}>
          {device.label || `${name} ${index + 1}`}
        </option>
      ))}
    </select>
  );
}
