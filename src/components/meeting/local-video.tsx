import { useEffect, useRef } from "react";
import { VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface LocalVideoProps {
  stream: MediaStream | null;
  label: string;
  subtitle?: string;
  mirror?: boolean;\n  muted?: boolean;
  className?: string;
}

export function LocalVideo({ stream, label, subtitle, mirror = false, muted = true, className }: LocalVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-xl border bg-secondary", className)}>
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          aria-label={`${label} video`}
          className={cn("h-full w-full object-cover", mirror && "-scale-x-100")}
        />
      ) : (
        <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 text-muted-foreground">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <VideoOff className="h-6 w-6" />
          </span>
          <p className="text-sm">Camera is off</p>
        </div>
      )}
      <div className="absolute left-3 top-3 rounded-md border bg-background/85 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur">
        {label}
      </div>
      {subtitle ? (
        <div className="absolute bottom-3 left-3 rounded-md bg-background/85 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur">
          {subtitle}
        </div>
      ) : null}
    </div>
  );
}