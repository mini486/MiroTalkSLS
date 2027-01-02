import { useCallback, useEffect, useRef, useState } from "react";

function stopTracks(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => {
    track.onended = null;
    track.stop();
  });
}

function mediaErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Permission was denied. Allow camera or microphone access in your browser, or join without media.";
    }
    if (error.name === "NotFoundError") {
      return "No camera or microphone was found. You can still join the local demo room.";
    }
    if (error.name === "NotReadableError") {
      return "The device is already in use by another application.";
    }
  }
  return error instanceof Error ? error.message : "The media device could not be started.";
}

export function useLocalMedia(initial?: { audio: boolean; video: boolean }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(initial?.audio ?? true);
  const [videoEnabled, setVideoEnabled] = useState(initial?.video ?? true);
  const [noiseSuppressionEnabled, setNoiseSuppressionEnabled] = useState(true);
  const [echoCancellationEnabled, setEchoCancellationEnabled] = useState(true);
  const [autoGainControlEnabled, setAutoGainControlEnabled] = useState(true);
  const [lowBandwidthEnabled, setLowBandwidthEnabled] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const stopScreenShareRef = useRef<() => void>(() => undefined);
  const deviceIds = useRef<{ audio?: string; video?: string }>({});
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  const setActiveStream = useCallback((next: MediaStream | null) => {
    streamRef.current = next;
    setStream(next);
  }, []);

  const stopScreenShare = useCallback(() => {
    const screenStream = screenStreamRef.current;
    if (screenStream) {
      screenStream.getVideoTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
    }
    screenStreamRef.current = null;

    const cameraStream = cameraStreamRef.current;
    cameraStreamRef.current = null;
    setActiveStream(cameraStream);
    setIsScreenSharing(false);
    setVideoEnabled(cameraStream?.getVideoTracks().some((track) => track.enabled) ?? false);
  }, [setActiveStream]);

  useEffect(() => {
    stopScreenShareRef.current = stopScreenShare;
  }, [stopScreenShare]);

  useEffect(() => {
    return () => {
      stopTracks(streamRef.current);
      stopTracks(cameraStreamRef.current);
      stopTracks(screenStreamRef.current);
    };
  }, []);

  const startPreview = useCallback(async () => {
    setIsStarting(true);
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera and microphone access requires a browser with media device support.",
        );
      }
      stopTracks(streamRef.current);
      const { audio, video } = deviceIds.current;
      const next = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(audio ? { deviceId: { exact: audio } } : {}),
          noiseSuppression: noiseSuppressionEnabled,
          echoCancellation: echoCancellationEnabled,
          autoGainControl: autoGainControlEnabled,
        },
        video: video || lowBandwidthEnabled ? {
          ...(video ? { deviceId: { exact: video } } : {}),
          ...(lowBandwidthEnabled ? { width: { ideal: 640, max: 640 }, height: { ideal: 360, max: 360 }, frameRate: { ideal: 15, max: 15 } } : {}),
        } : true,
      });
      next.getAudioTracks().forEach((track) => {
        track.enabled = audioEnabled;
      });
      next.getVideoTracks().forEach((track) => {
        track.enabled = videoEnabled;
      });
      cameraStreamRef.current = next;
      setActiveStream(next);
      setDevices((await navigator.mediaDevices.enumerateDevices?.()) ?? []);
    } catch (caught) {
      setError(mediaErrorMessage(caught));
      // The old tracks are already stopped; keeping them would send a black picture.
      if (streamRef.current?.getTracks().every((track) => track.readyState === "ended")) {
        cameraStreamRef.current = null;
        setActiveStream(null);
      }
    } finally {
      setIsStarting(false);
    }
  }, [audioEnabled, autoGainControlEnabled, echoCancellationEnabled, lowBandwidthEnabled, noiseSuppressionEnabled, setActiveStream, videoEnabled]);

  // Phones can end the camera or mic while the app is in the background.
  useEffect(() => {
    const recover = () => {
      if (document.visibilityState !== "visible" || screenStreamRef.current) return;
      if (streamRef.current?.getTracks().some((track) => track.readyState === "ended")) void startPreview();
    };
    document.addEventListener("visibilitychange", recover);
    return () => document.removeEventListener("visibilitychange", recover);
  }, [startPreview]);

  const stopPreview = useCallback(() => {
    stopTracks(streamRef.current);
    stopTracks(cameraStreamRef.current);
    stopTracks(screenStreamRef.current);
    streamRef.current = null;
    cameraStreamRef.current = null;
    screenStreamRef.current = null;
    setActiveStream(null);
    setIsScreenSharing(false);
  }, [setActiveStream]);

  const toggleAudio = useCallback(() => {
    setAudioEnabled((current) => {
      const next = !current;
      streamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
      return next;
    });
  }, []);

  useEffect(() => {
    const constraints: MediaTrackConstraints = {
      noiseSuppression: noiseSuppressionEnabled,
      echoCancellation: echoCancellationEnabled,
      autoGainControl: autoGainControlEnabled,
    };
    streamRef.current?.getAudioTracks().forEach((track) => {
      void track.applyConstraints(constraints).catch(() => undefined);
    });
  }, [autoGainControlEnabled, echoCancellationEnabled, noiseSuppressionEnabled]);

  const toggleNoiseSuppression = useCallback(() => setNoiseSuppressionEnabled((current) => !current), []);
  const toggleEchoCancellation = useCallback(() => setEchoCancellationEnabled((current) => !current), []);
  const toggleAutoGainControl = useCallback(() => setAutoGainControlEnabled((current) => !current), []);

  useEffect(() => {
    const constraints: MediaTrackConstraints = lowBandwidthEnabled
      ? { width: { ideal: 640, max: 640 }, height: { ideal: 360, max: 360 }, frameRate: { ideal: 15, max: 15 } }
      : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    streamRef.current?.getVideoTracks().forEach((track) => {
      void track.applyConstraints(constraints).catch(() => undefined);
    });
  }, [lowBandwidthEnabled]);
  const toggleLowBandwidth = useCallback(() => setLowBandwidthEnabled((current) => !current), []);


  const toggleVideo = useCallback(() => {
    if (screenStreamRef.current) return;
    setVideoEnabled((current) => {
      const next = !current;
      streamRef.current?.getVideoTracks().forEach((track) => {
        track.enabled = next;
      });
      return next;
    });
  }, []);

  const startScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      stopScreenShareRef.current();
      return;
    }

    setIsStarting(true);
    setError(null);
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error("Screen sharing is not supported in this browser.");
      }
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) throw new Error("The selected screen did not provide a video track.");

      const current = streamRef.current;
      cameraStreamRef.current = current;
      const next = new MediaStream([screenTrack, ...(current?.getAudioTracks() ?? [])]);
      screenStreamRef.current = displayStream;
      screenTrack.onended = () => stopScreenShareRef.current();
      setActiveStream(next);
      setIsScreenSharing(true);
      setVideoEnabled(true);
    } catch (caught) {
      setError(mediaErrorMessage(caught));
    } finally {
      setIsStarting(false);
    }
  }, [setActiveStream]);

  const selectDevice = useCallback(
    async (kind: "audio" | "video", deviceId: string) => {
      // Changing devices while sharing would replace the shared screen.
      if (screenStreamRef.current) return;
      deviceIds.current = { ...deviceIds.current, [kind]: deviceId };
      await startPreview();
    },
    [startPreview],
  );

  return {
    devices,
    selectDevice,
    stream,
    audioEnabled,
    videoEnabled,
    noiseSuppressionEnabled,
    echoCancellationEnabled,
    autoGainControlEnabled,
    lowBandwidthEnabled,
    isScreenSharing,
    isStarting,
    error,
    startPreview,
    stopPreview,
    toggleAudio,
    toggleVideo,
    toggleNoiseSuppression,
    toggleEchoCancellation,
    toggleAutoGainControl,
    toggleLowBandwidth,
    startScreenShare,
    stopScreenShare,
  };
}

export type LocalMediaController = ReturnType<typeof useLocalMedia>;
