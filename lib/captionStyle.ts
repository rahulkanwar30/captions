import type { Segment } from "@/lib/captions";

export type FontId = "poppins" | "anton" | "bebas" | "archivo" | "mono";

export const FONTS: Record<
  FontId,
  { label: string; family: string; file: string; cssFallback: string }
> = {
  poppins: { label: "Poppins", family: "Poppins", file: "Poppins-Bold.ttf", cssFallback: "sans-serif" },
  anton: { label: "Anton", family: "Anton", file: "Anton-Regular.ttf", cssFallback: "sans-serif" },
  bebas: { label: "Bebas Neue", family: "Bebas Neue", file: "BebasNeue-Regular.ttf", cssFallback: "sans-serif" },
  archivo: { label: "Archivo Black", family: "Archivo Black", file: "ArchivoBlack-Regular.ttf", cssFallback: "sans-serif" },
  mono: { label: "IBM Plex Mono", family: "IBM Plex Mono", file: "IBMPlexMono-Medium.ttf", cssFallback: "monospace" }
};

export type CaptionPosition = "top" | "middle" | "bottom";

export type CaptionStyle = {
  fontId: FontId;
  fontSizePct: number; // font size as % of video/frame height
  textColor: string; // hex
  bold: boolean;
  uppercase: boolean;
  outlineWidth: number; // 0 disables the outline
  outlineColor: string; // hex
  boxEnabled: boolean;
  boxColor: string; // hex
  boxOpacity: number; // 0-1
  position: CaptionPosition;
};

export const DEFAULT_STYLE: CaptionStyle = {
  fontId: "poppins",
  fontSizePct: 5.5,
  textColor: "#FFFFFF",
  bold: true,
  uppercase: false,
  outlineWidth: 2.2,
  outlineColor: "#000000",
  boxEnabled: false,
  boxColor: "#000000",
  boxOpacity: 0.6,
  position: "bottom"
};

export const PRESETS: { id: string; label: string; style: Partial<CaptionStyle> }[] = [
  {
    id: "clean",
    label: "Clean",
    style: { fontId: "poppins", textColor: "#FFFFFF", outlineWidth: 2.2, boxEnabled: false, position: "bottom", uppercase: false }
  },
  {
    id: "social",
    label: "Social burst",
    style: { fontId: "anton", textColor: "#FFFFFF", outlineWidth: 3, boxEnabled: false, position: "middle", uppercase: true, fontSizePct: 7 }
  },
  {
    id: "boxed",
    label: "Boxed",
    style: { fontId: "poppins", textColor: "#FFFFFF", boxEnabled: true, boxColor: "#000000", boxOpacity: 0.65, outlineWidth: 0, position: "bottom" }
  },
  {
    id: "broadcast",
    label: "Broadcast",
    style: { fontId: "mono", textColor: "#F4A93A", boxEnabled: true, boxColor: "#11151A", boxOpacity: 0.75, outlineWidth: 0, position: "bottom", uppercase: false }
  }
];

function hexToAssColor(hex: string, opacity = 1): string {
  const clean = hex.replace("#", "").padEnd(6, "0");
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  const alpha = Math.round((1 - opacity) * 255)
    .toString(16)
    .padStart(2, "0");
  // ASS colour order is &HAABBGGRR
  return `&H${alpha}${b}${g}${r}`.toUpperCase();
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

function toAssTime(seconds: number): string {
  const totalCentis = Math.max(0, Math.round(seconds * 100));
  const h = Math.floor(totalCentis / 360000);
  const m = Math.floor((totalCentis % 360000) / 6000);
  const s = Math.floor((totalCentis % 6000) / 100);
  const c = totalCentis % 100;
  return `${h}:${pad2(m)}:${pad2(s)}.${pad2(c)}`;
}

function escapeAssText(text: string): string {
  return text.trim().replace(/\{/g, "(").replace(/\}/g, ")").replace(/\r?\n/g, "\\N");
}

/** Builds a .ass subtitle file that fully encodes the chosen style (font, color, box, position). */
export function buildAssSubtitle(
  segments: Segment[],
  style: CaptionStyle,
  videoWidth: number,
  videoHeight: number
): string {
  const font = FONTS[style.fontId];
  const fontSize = Math.max(8, Math.round((style.fontSizePct / 100) * videoHeight));
  const alignment = style.position === "top" ? 8 : style.position === "middle" ? 5 : 2;
  const marginV = style.position === "middle" ? 0 : Math.round(videoHeight * 0.06);
  const borderStyle = style.boxEnabled ? 3 : 1;
  const primary = hexToAssColor(style.textColor);
  const outline = style.boxEnabled
    ? hexToAssColor(style.boxColor, style.boxOpacity)
    : hexToAssColor(style.outlineColor);
  const outlineWidth = style.boxEnabled ? 6 : style.outlineWidth;

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${videoWidth}
PlayResY: ${videoHeight}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,${font.family},${fontSize},${primary},${primary},${outline},${outline},${style.bold ? -1 : 0},0,0,0,100,100,0,0,${borderStyle},${outlineWidth},0,${alignment},60,60,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = segments
    .filter((s) => s.text.trim().length > 0)
    .map((s) => {
      const text = style.uppercase ? s.text.toUpperCase() : s.text;
      return `Dialogue: 0,${toAssTime(s.start)},${toAssTime(s.end)},Caption,,0,0,0,,${escapeAssText(text)}`;
    })
    .join("\n");

  return header + events + "\n";
}
