import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import ffmpegPath from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import ffmpeg from "fluent-ffmpeg";
import { buildAssSubtitle, type CaptionStyle } from "@/lib/captionStyle";
import type { Segment } from "@/lib/captions";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
const FONTS_DIR = path.join(process.cwd(), "public", "fonts");

if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath as unknown as string);
}
if (ffprobeStatic?.path) {
  ffmpeg.setFfprobePath(ffprobeStatic.path);
}

function probeDimensions(filePath: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, data) => {
      if (err) return reject(err);
      const videoStream = data.streams.find((s) => s.codec_type === "video");
      if (!videoStream?.width || !videoStream?.height) {
        return reject(new Error("Could not read video dimensions."));
      }
      resolve({ width: videoStream.width, height: videoStream.height });
    });
  });
}

/** Escapes a path for safe use inside an ffmpeg filtergraph string, single-quoted. */
function escapeForFilter(p: string): string {
  return p.replace(/\\/g, "\\\\").replace(/'/g, "'\\''");
}

function burnCaptions(inputPath: string, assPath: string, outputPath: string): Promise<void> {
  const filter = `subtitles='${escapeForFilter(assPath)}':fontsdir='${escapeForFilter(FONTS_DIR)}'`;
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .videoFilters(filter)
      .outputOptions(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart"])
      .on("error", reject)
      .on("end", () => resolve())
      .save(outputPath);
  });
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  const segmentsRaw = formData.get("segments");
  const styleRaw = formData.get("style");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No video file was uploaded." }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File is larger than the 500MB limit." }, { status: 413 });
  }
  if (typeof segmentsRaw !== "string" || typeof styleRaw !== "string") {
    return NextResponse.json({ error: "Missing caption data or style." }, { status: 400 });
  }

  let segments: Segment[];
  let style: CaptionStyle;
  try {
    segments = JSON.parse(segmentsRaw);
    style = JSON.parse(styleRaw);
  } catch {
    return NextResponse.json({ error: "Could not parse caption data or style." }, { status: 400 });
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "captionlab-render-"));
  const ext = path.extname(file.name).toLowerCase() || ".mp4";
  const inputPath = path.join(workDir, `input${ext}`);
  const assPath = path.join(workDir, "captions.ass");
  const outputPath = path.join(workDir, "output.mp4");

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(inputPath, buffer);

    const { width, height } = await probeDimensions(inputPath);
    const ass = buildAssSubtitle(segments, style, width, height);
    await fs.writeFile(assPath, ass, "utf-8");

    await burnCaptions(inputPath, assPath, outputPath);

    const rendered = await fs.readFile(outputPath);
    const outName = `${(file.name.replace(/\.[^/.]+$/, "") || "captioned")}-captioned.mp4`;

    return new NextResponse(new Uint8Array(rendered), {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="${outName}"`
      }
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Rendering failed. Try a shorter clip or simpler style." }, { status: 500 });
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}
