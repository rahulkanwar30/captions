"use client";

import { FONTS, PRESETS, type CaptionStyle, type FontId, type CaptionPosition } from "@/lib/captionStyle";

const POSITIONS: { id: CaptionPosition; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "middle", label: "Middle" },
  { id: "bottom", label: "Bottom" }
];

const BURST_OPTIONS = [
  { id: 0, label: "Full sentences" },
  { id: 5, label: "Medium bursts" },
  { id: 3, label: "Short bursts" }
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="font-mono text-xs uppercase tracking-wide text-mute">{label}</span>
      {children}
    </div>
  );
}

export default function StyleEditor({
  style,
  onChange,
  burstSize,
  onBurstSizeChange,
  hasWords
}: {
  style: CaptionStyle;
  onChange: (next: CaptionStyle) => void;
  burstSize: number;
  onBurstSizeChange: (n: number) => void;
  hasWords: boolean;
}) {
  const set = <K extends keyof CaptionStyle>(key: K, value: CaptionStyle[K]) =>
    onChange({ ...style, [key]: value });

  return (
    <div className="rounded-lg border border-line bg-panel p-5">
      <p className="mb-3 font-mono text-xs uppercase tracking-widest text-signal">Caption style</p>

      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => onChange({ ...style, ...p.style })}
            className="rounded-full border border-line px-3 py-1 font-mono text-[11px] uppercase tracking-wide text-mute hover:border-tally hover:text-tally"
          >
            {p.label}
          </button>
        ))}
      </div>

      <Row label="Font">
        <select
          value={style.fontId}
          onChange={(e) => set("fontId", e.target.value as FontId)}
          className="rounded-md border border-line bg-panel2 px-2 py-1 text-sm text-paper"
        >
          {Object.entries(FONTS).map(([id, f]) => (
            <option key={id} value={id}>
              {f.label}
            </option>
          ))}
        </select>
      </Row>

      <Row label="Size">
        <input
          type="range"
          min={3}
          max={10}
          step={0.25}
          value={style.fontSizePct}
          onChange={(e) => set("fontSizePct", parseFloat(e.target.value))}
          className="w-32 accent-tally"
        />
      </Row>

      <Row label="Text color">
        <input
          type="color"
          value={style.textColor}
          onChange={(e) => set("textColor", e.target.value)}
          className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
        />
      </Row>

      <Row label="Bold">
        <input
          type="checkbox"
          checked={style.bold}
          onChange={(e) => set("bold", e.target.checked)}
          className="h-4 w-4 accent-tally"
        />
      </Row>

      <Row label="Uppercase">
        <input
          type="checkbox"
          checked={style.uppercase}
          onChange={(e) => set("uppercase", e.target.checked)}
          className="h-4 w-4 accent-tally"
        />
      </Row>

      <div className="my-3 border-t border-line" />

      <Row label="Outline">
        <input
          type="range"
          min={0}
          max={6}
          step={0.5}
          value={style.outlineWidth}
          onChange={(e) => set("outlineWidth", parseFloat(e.target.value))}
          className="w-32 accent-tally"
          disabled={style.boxEnabled}
        />
      </Row>
      {style.outlineWidth > 0 && !style.boxEnabled && (
        <Row label="Outline color">
          <input
            type="color"
            value={style.outlineColor}
            onChange={(e) => set("outlineColor", e.target.value)}
            className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
          />
        </Row>
      )}

      <div className="my-3 border-t border-line" />

      <Row label="Background box">
        <input
          type="checkbox"
          checked={style.boxEnabled}
          onChange={(e) => set("boxEnabled", e.target.checked)}
          className="h-4 w-4 accent-tally"
        />
      </Row>
      {style.boxEnabled && (
        <>
          <Row label="Box color">
            <input
              type="color"
              value={style.boxColor}
              onChange={(e) => set("boxColor", e.target.value)}
              className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
            />
          </Row>
          <Row label="Box opacity">
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={style.boxOpacity}
              onChange={(e) => set("boxOpacity", parseFloat(e.target.value))}
              className="w-32 accent-tally"
            />
          </Row>
        </>
      )}

      <div className="my-3 border-t border-line" />

      <Row label="Position">
        <div className="flex gap-1">
          {POSITIONS.map((p) => (
            <button
              key={p.id}
              onClick={() => set("position", p.id)}
              className={`rounded-md border px-3 py-1 font-mono text-xs uppercase tracking-wide ${
                style.position === p.id
                  ? "border-tally text-tally"
                  : "border-line text-mute hover:text-paper"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </Row>

      {hasWords && (
        <>
          <div className="my-3 border-t border-line" />
          <Row label="Caption length">
            <div className="flex gap-1">
              {BURST_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onBurstSizeChange(b.id)}
                  className={`rounded-md border px-3 py-1 font-mono text-xs uppercase tracking-wide ${
                    burstSize === b.id
                      ? "border-tally text-tally"
                      : "border-line text-mute hover:text-paper"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </Row>
          <p className="mt-1 font-mono text-[11px] text-mute">
            Switching caption length replaces the transcript below with newly grouped lines.
          </p>
        </>
      )}
    </div>
  );
}
