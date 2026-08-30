import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import ffmpegPath from "ffmpeg-static";
import ffmpeg from "fluent-ffmpeg";
import { transcribeLocally } from "@/lib/localWhisper.server";
import { wordsToSentences } from "@/lib/captions";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath as unknown as string);
}

/** Converts any input to a 16kHz mono WAV — the exact format whisper.cpp expects. */
function toWav16kMono(inputPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioChannels(1)
      .audioFrequency(16000)
      .audioCodec("pcm_s16le")
      .format("wav")
      .on("error", reject)
      .on("end", () => resolve())
      .save(outputPath);
  });
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file was uploaded." }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File is larger than the 500MB limit." }, { status: 413 });
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "captionlab-"));
  const ext = path.extname(file.name).toLowerCase() || ".bin";
  const inputPath = path.join(workDir, `input${ext}`);
  const wavPath = path.join(workDir, "audio.wav");

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(inputPath, buffer);

    await toWav16kMono(inputPath, wavPath);

    const { words, language } = await transcribeLocally(wavPath);
    const segments = wordsToSentences(words);
    const fullText = words.map((w) => w.word).join(" ").trim();

    return NextResponse.json({
      id: randomUUID(),
      language,
      fullText,
      segments,
      words
    });
  } catch (err) {
    console.error(err);
    const message =
      err instanceof Error ? err.message : "Something went wrong while transcribing.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}
