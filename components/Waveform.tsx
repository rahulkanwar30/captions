"use client";

const BAR_COUNT = 28;

export default function Waveform({ active = true }: { active?: boolean }) {
  return (
    <div className="flex items-end gap-[3px] h-16" aria-hidden="true">
      {Array.from({ length: BAR_COUNT }).map((_, i) => {
        const heightPct = 20 + ((i * 37) % 80);
        const delay = (i % 9) * 0.09;
        return (
          <span
            key={i}
            className={`w-[3px] rounded-full bg-signal/80 origin-bottom ${
              active ? "animate-wave" : ""
            }`}
            style={{
              height: `${heightPct}%`,
              animationDelay: `${delay}s`,
              opacity: active ? undefined : 0.35
            }}
          />
        );
      })}
    </div>
  );
}
