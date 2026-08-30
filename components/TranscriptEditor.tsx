"use client";

import { useEffect, useRef } from "react";
import type { Segment } from "@/lib/captions";
import { formatClock } from "@/lib/captions";

export default function TranscriptEditor({
  segments,
  currentTime,
  onSeek,
  onEdit
}: {
  segments: Segment[];
  currentTime: number;
  onSeek: (seconds: number) => void;
  onEdit: (id: number, text: string) => void;
}) {
  const activeRef = useRef<HTMLDivElement>(null);
  const activeId = segments.find((s) => currentTime >= s.start && currentTime < s.end)?.id;

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeId]);

  if (segments.length === 0) {
    return (
      <p className="font-mono text-sm text-mute">No transcript yet — waiting on audio.</p>
    );
  }

  return (
    <div className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto pr-2">
      {segments.map((seg) => {
        const isActive = seg.id === activeId;
        return (
          <div
            key={seg.id}
            ref={isActive ? activeRef : undefined}
            className={`group flex gap-4 rounded-md px-3 py-2 transition-colors ${
              isActive ? "bg-tally/10" : "hover:bg-panel2"
            }`}
          >
            <button
              onClick={() => onSeek(seg.start)}
              className={`shrink-0 font-mono text-xs tabular-nums pt-1 ${
                isActive ? "text-tally" : "text-mute group-hover:text-signal"
              }`}
              aria-label={`Jump to ${formatClock(seg.start)}`}
            >
              {formatClock(seg.start)}
            </button>
            <div
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) => onEdit(seg.id, e.currentTarget.textContent ?? "")}
              className="flex-1 text-sm leading-relaxed text-paper outline-none focus:bg-panel2 rounded px-1 -mx-1"
            >
              {seg.text.trim()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
