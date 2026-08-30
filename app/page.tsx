"use client";

import { useMemo, useRef, useState } from "react";
import Waveform from "@/components/Waveform";
import Uploader from "@/components/Uploader";
import TranscriptEditor from "@/components/TranscriptEditor";
import StyleEditor from "@/components/StyleEditor";
import CaptionPlayer, { type CaptionPlayerHandle } from "@/components/CaptionPlayer";
import {
  segmentsToSrt,
  segmentsToVtt,
  segmentsToTxt,
  wordsToBursts,
  type Segment,
  type Word
} from "@/lib/captions";
import { DEFAULT_STYLE, type CaptionStyle } from "@/lib/captionStyle";

type Status = "idle" | "processing" | "done" | "error";
type RenderStatus = "idle" | "rendering" | "error";

const VIDEO_EXT = /\.(mp4|mov|mkv|webm|avi|m4v)$/i;

function download(filename: string, contents: string | Blob, mime: string) {
  const blob = contents instanceof Blob ? contents : new Blob([contents], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [isVideo, setIsVideo] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [burstSize, setBurstSize] = useState(0); // 0 = full sentences
  const [currentTime, setCurrentTime] = useState(0);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>(DEFAULT_STYLE);
  const [renderStatus, setRenderStatus] = useState<RenderStatus>("idle");
  const [renderError, setRenderError] = useState<string | null>(null);
  const playerRef = useRef<CaptionPlayerHandle>(null);

  const baseName = useMemo(
    () => fileName.replace(/\.[^/.]+$/, "") || "captions",
    [fileName]
  );

  async function handleFile(uploaded: File) {
    setStatus("processing");
    setError(null);
    setSegments([]);
    setWords([]);
    setBurstSize(0);
    setFile(uploaded);
    setFileName(uploaded.name);
    setIsVideo(VIDEO_EXT.test(uploaded.name));
    setFileUrl(URL.createObjectURL(uploaded));

    try {
      const form = new FormData();
      form.append("file", uploaded);
      form.append("language", "auto");

      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Transcription failed.");
      }

      setSegments(data.segments ?? []);
      setWords(data.words ?? []);
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  function handleEdit(id: number, text: string) {
    setSegments((prev) => prev.map((s) => (s.id === id ? { ...s, text } : s)));
  }

  function handleBurstSizeChange(n: number) {
    setBurstSize(n);
    if (n === 0) return; // caller keeps existing (edited) sentence segments
    if (words.length > 0) {
      setSegments(wordsToBursts(words, n));
    }
  }

  async function handleRenderVideo() {
    if (!file) return;
    setRenderStatus("rendering");
    setRenderError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("segments", JSON.stringify(segments));
      form.append("style", JSON.stringify(captionStyle));

      const res = await fetch("/api/render", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Rendering failed.");
      }
      const blob = await res.blob();
      download(`${baseName}-captioned.mp4`, blob, "video/mp4");
      setRenderStatus("idle");
    } catch (err) {
      setRenderStatus("error");
      setRenderError(err instanceof Error ? err.message : "Rendering failed.");
    }
  }

  return (
    <main className="min-h-screen">
      {/* Hero */}
      <section className="border-b border-line px-6 pb-16 pt-20 md:px-12">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-tally animate-blink" />
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-tally">
              Listening
            </span>
          </div>
          <div className="grid gap-10 md:grid-cols-[1.3fr_1fr] md:items-end">
            <div>
              <h1 className="font-display text-5xl italic leading-[1.05] text-paper md:text-6xl">
                Every word,
                <br />
                <span className="not-italic text-mute">timestamped.</span>
              </h1>
              <p className="mt-6 max-w-md font-body text-base text-mute">
                Drop in a recording. CaptionLab transcribes it, times every line to the
                second, and gives you back a styled, edited, burned-in video — or clean
                SRT / VTT / text if you'd rather keep captions separate.
              </p>
            </div>
            <Waveform />
          </div>
        </div>
      </section>

      {/* Upload / results */}
      <section className="px-6 py-16 md:px-12">
        <div className="mx-auto max-w-5xl">
          {status !== "done" && (
            <>
              <Uploader onFile={handleFile} disabled={status === "processing"} />
              {status === "processing" && (
                <p className="mt-4 font-mono text-sm text-signal">
                  Transcribing {fileName || "your file"} — this can take a minute for longer files…
                </p>
              )}
              {status === "error" && (
                <p className="mt-4 font-mono text-sm text-red-400">
                  {error ?? "Something went wrong."} Try again, or use a shorter file.
                </p>
              )}
            </>
          )}

          {status === "done" && fileUrl && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-mute">
                    Transcript ready
                  </p>
                  <p className="font-display text-xl text-paper">{fileName}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => download(`${baseName}.srt`, segmentsToSrt(segments), "text/plain")}
                    className="rounded-md border border-line px-4 py-2 font-mono text-xs uppercase tracking-wide text-paper hover:border-tally hover:text-tally"
                  >
                    .srt
                  </button>
                  <button
                    onClick={() => download(`${baseName}.vtt`, segmentsToVtt(segments), "text/vtt")}
                    className="rounded-md border border-line px-4 py-2 font-mono text-xs uppercase tracking-wide text-paper hover:border-tally hover:text-tally"
                  >
                    .vtt
                  </button>
                  <button
                    onClick={() => download(`${baseName}.txt`, segmentsToTxt(segments), "text/plain")}
                    className="rounded-md border border-line px-4 py-2 font-mono text-xs uppercase tracking-wide text-paper hover:border-tally hover:text-tally"
                  >
                    .txt
                  </button>
                  <button
                    onClick={() => {
                      setStatus("idle");
                      setFile(null);
                      setFileUrl(null);
                      setSegments([]);
                      setWords([]);
                    }}
                    className="rounded-md bg-tally px-4 py-2 font-mono text-xs uppercase tracking-wide text-ink hover:bg-tally/90"
                  >
                    New file
                  </button>
                </div>
              </div>

              <div className="grid gap-8 md:grid-cols-[1.1fr_0.9fr]">
                <div className="flex flex-col gap-6">
                  <CaptionPlayer
                    ref={playerRef}
                    src={fileUrl}
                    isVideo={isVideo}
                    segments={segments}
                    style={captionStyle}
                    onTimeUpdate={setCurrentTime}
                  />

                  {isVideo && (
                    <div className="rounded-lg border border-line bg-panel p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-mono text-xs uppercase tracking-widest text-mute">
                            Burn captions into the video
                          </p>
                          <p className="mt-1 text-sm text-mute">
                            Renders a new .mp4 with the styled captions drawn onto every frame.
                          </p>
                        </div>
                        <button
                          onClick={handleRenderVideo}
                          disabled={renderStatus === "rendering"}
                          className="shrink-0 rounded-md bg-tally px-4 py-2 font-mono text-xs uppercase tracking-wide text-ink hover:bg-tally/90 disabled:opacity-50"
                        >
                          {renderStatus === "rendering" ? "Rendering…" : "Render video"}
                        </button>
                      </div>
                      {renderStatus === "rendering" && (
                        <p className="mt-3 font-mono text-xs text-signal">
                          Encoding — this can take a few minutes on longer clips. Don't close this tab.
                        </p>
                      )}
                      {renderStatus === "error" && (
                        <p className="mt-3 font-mono text-xs text-red-400">{renderError}</p>
                      )}
                    </div>
                  )}

                  <div className="rounded-lg border border-line bg-panel p-4">
                    <TranscriptEditor
                      segments={segments}
                      currentTime={currentTime}
                      onSeek={(t) => playerRef.current?.seek(t)}
                      onEdit={handleEdit}
                    />
                  </div>
                </div>

                <StyleEditor
                  style={captionStyle}
                  onChange={setCaptionStyle}
                  burstSize={burstSize}
                  onBurstSizeChange={handleBurstSizeChange}
                  hasWords={words.length > 0}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="border-t border-line px-6 py-8 md:px-12">
        <p className="mx-auto max-w-5xl font-mono text-xs text-mute">
          CaptionLab · transcription powered by Whisper
        </p>
      </footer>
    </main>
  );
}
