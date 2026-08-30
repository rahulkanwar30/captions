"use client";

import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState
} from "react";
import type { Segment } from "@/lib/captions";
import { FONTS, type CaptionStyle } from "@/lib/captionStyle";

export type CaptionPlayerHandle = {
  seek: (seconds: number) => void;
};

function overlayStyle(style: CaptionStyle): React.CSSProperties {
  const justify =
    style.position === "top" ? "flex-start" : style.position === "middle" ? "center" : "flex-end";

  return {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: justify,
    justifyContent: "center",
    paddingTop: "6%",
    paddingBottom: "6%",
    pointerEvents: "none"
  };
}

function textStyle(style: CaptionStyle): React.CSSProperties {
  const font = FONTS[style.fontId];
  return {
    fontFamily: `"${font.family}", ${font.cssFallback}`,
    fontSize: `${style.fontSizePct}cqh`,
    color: style.textColor,
    fontWeight: style.bold ? 700 : 400,
    textTransform: style.uppercase ? "uppercase" : "none",
    textAlign: "center",
    lineHeight: 1.25,
    maxWidth: "88%",
    padding: style.boxEnabled ? "0.3em 0.6em" : 0,
    borderRadius: style.boxEnabled ? "4px" : 0,
    backgroundColor: style.boxEnabled
      ? hexToRgba(style.boxColor, style.boxOpacity)
      : "transparent",
    textShadow:
      style.outlineWidth > 0 && !style.boxEnabled
        ? [-1, 1]
            .flatMap((x) => [-1, 1].map((y) => `${x * style.outlineWidth}px ${y * style.outlineWidth}px 0 ${style.outlineColor}`))
            .join(", ")
        : "none"
  };
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

const CaptionPlayer = forwardRef<
  CaptionPlayerHandle,
  {
    src: string;
    isVideo: boolean;
    segments: Segment[];
    style: CaptionStyle;
    onTimeUpdate: (seconds: number) => void;
  }
>(function CaptionPlayer({ src, isVideo, segments, style, onTimeUpdate }, ref) {
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const [activeText, setActiveText] = useState("");

  useImperativeHandle(ref, () => ({
    seek(seconds: number) {
      if (mediaRef.current) {
        mediaRef.current.currentTime = seconds;
        mediaRef.current.play().catch(() => {});
      }
    }
  }));

  const handleTimeUpdate = () => {
    const t = mediaRef.current?.currentTime ?? 0;
    onTimeUpdate(t);
    const current = segments.find((s) => t >= s.start && t < s.end);
    setActiveText(current?.text.trim() ?? "");
  };

  if (isVideo) {
    return (
      <div className="caption-frame relative overflow-hidden rounded-lg bg-black">
        <video
          ref={mediaRef}
          src={src}
          controls
          onTimeUpdate={handleTimeUpdate}
          className="w-full max-h-[26rem]"
        />
        {activeText && (
          <div style={overlayStyle(style)}>
            <span style={textStyle(style)}>{activeText}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-panel p-6">
      <audio ref={mediaRef} src={src} controls onTimeUpdate={handleTimeUpdate} className="w-full" />
      {activeText && <p className="mt-4 text-center text-sm text-paper">{activeText}</p>}
    </div>
  );
});

export default CaptionPlayer;
