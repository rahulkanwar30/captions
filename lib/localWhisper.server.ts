import fs from "node:fs/promises";
import { nodewhisper } from "nodejs-whisper";
import type { Word } from "@/lib/captions";

const MODEL_NAME = process.env.WHISPER_MODEL || "base";
// Optional: point this at a persistent disk (e.g. a Render Disk) so the model
// survives redeploys instead of re-downloading every time. See README.
const MODEL_ROOT_PATH = process.env.WHISPER_MODEL_ROOT || undefined;

type WhisperCliSegment = {
  offsets: { from: number; to: number };
  text: string;
};

type WhisperCliJson = {
  result?: { language?: string };
  transcription?: WhisperCliSegment[];
};

/**
 * Transcribes a 16kHz mono WAV file entirely locally using whisper.cpp (via nodejs-whisper) —
 * no external API call, no per-minute cost. Requires the input to already be a valid
 * 16kHz mono WAV so nodejs-whisper doesn't need to shell out to a system `ffmpeg`.
 *
 * `-ml 1 -sow true` (wordTimestamps + splitOnWord) makes whisper.cpp emit one "segment" per
 * word, which is what lets us return real word-level timestamps here.
 */
export async function transcribeLocally(
  wavPath: string
): Promise<{ words: Word[]; language: string | null }> {
  await nodewhisper(wavPath, {
    modelName: MODEL_NAME,
    autoDownloadModelName: MODEL_NAME,
    modelRootPath: MODEL_ROOT_PATH,
    removeWavFileAfterTranscription: false,
    whisperOptions: {
      outputInJson: true,
      wordTimestamps: true,
      splitOnWord: true,
      noGpu: true
    }
  });

  const jsonPath = `${wavPath}.json`;
  const raw = await fs.readFile(jsonPath, "utf-8");
  const parsed = JSON.parse(raw) as WhisperCliJson;

  const words: Word[] = (parsed.transcription ?? [])
    .map((seg) => ({
      word: seg.text.trim(),
      start: seg.offsets.from / 1000,
      end: seg.offsets.to / 1000
    }))
    .filter((w) => w.word.length > 0);

  await fs.rm(jsonPath, { force: true }).catch(() => {});

  return { words, language: parsed.result?.language ?? null };
}
