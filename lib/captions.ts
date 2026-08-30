export type Segment = {
  id: number;
  start: number; // seconds
  end: number; // seconds
  text: string;
};

function pad(n: number, len = 2): string {
  return n.toString().padStart(len, "0");
}

/** 00:00:01,240 (SRT uses a comma before milliseconds) */
export function toSrtTimestamp(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const msRem = ms % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(msRem, 3)}`;
}

/** 00:00:01.240 (VTT uses a period before milliseconds) */
export function toVttTimestamp(seconds: number): string {
  return toSrtTimestamp(seconds).replace(",", ".");
}

export function segmentsToSrt(segments: Segment[]): string {
  return segments
    .map((seg, i) => {
      const index = i + 1;
      return `${index}\n${toSrtTimestamp(seg.start)} --> ${toSrtTimestamp(seg.end)}\n${seg.text.trim()}\n`;
    })
    .join("\n");
}

export function segmentsToVtt(segments: Segment[]): string {
  const body = segments
    .map((seg) => `${toVttTimestamp(seg.start)} --> ${toVttTimestamp(seg.end)}\n${seg.text.trim()}\n`)
    .join("\n");
  return `WEBVTT\n\n${body}`;
}

export function segmentsToTxt(segments: Segment[]): string {
  return segments.map((seg) => seg.text.trim()).join(" ");
}

export type Word = {
  word: string;
  start: number;
  end: number;
};

/**
 * Regroups word-level timestamps into short, punchy captions (e.g. 2-5 words each)
 * instead of full-sentence segments — the common "social video" caption style.
 */
/**
 * Groups word-level timestamps back into sentence-like segments, breaking on
 * end-of-sentence punctuation, a noticeable pause between words, or a max word count —
 * whichever comes first. Used because the local Whisper engine returns word-level
 * timestamps directly rather than pre-grouped sentences.
 */
export function wordsToSentences(words: Word[]): Segment[] {
  const segments: Segment[] = [];
  let current: Word[] = [];
  const MAX_WORDS = 16;
  const PAUSE_GAP_SECONDS = 0.7;

  const flush = () => {
    if (current.length === 0) return;
    segments.push({
      id: segments.length,
      start: current[0].start,
      end: current[current.length - 1].end,
      text: current
        .map((w) => w.word.trim())
        .join(" ")
        .replace(/\s+([,.!?;:])/g, "$1")
        .trim()
    });
    current = [];
  };

  words.forEach((w, i) => {
    current.push(w);
    const next = words[i + 1];
    const endsSentence = /[.!?]["')\]]?$/.test(w.word.trim());
    const longPause = next ? next.start - w.end > PAUSE_GAP_SECONDS : false;
    if (endsSentence || longPause || current.length >= MAX_WORDS || !next) {
      flush();
    }
  });

  return segments;
}

export function wordsToBursts(words: Word[], wordsPerBurst: number): Segment[] {
  const bursts: Segment[] = [];
  for (let i = 0; i < words.length; i += wordsPerBurst) {
    const chunk = words.slice(i, i + wordsPerBurst);
    if (chunk.length === 0) continue;
    bursts.push({
      id: bursts.length,
      start: chunk[0].start,
      end: chunk[chunk.length - 1].end,
      text: chunk.map((w) => w.word.trim()).join(" ").trim()
    });
  }
  return bursts;
}

export function formatClock(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${pad(m)}:${pad(rem)}`;
}
