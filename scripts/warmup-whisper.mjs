import path from "node:path";
import { fileURLToPath } from "node:url";
import { nodewhisper } from "nodejs-whisper";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (process.env.SKIP_WHISPER_WARMUP) {
  console.log("[warmup] SKIP_WHISPER_WARMUP set — skipping.");
  process.exit(0);
}

const modelName = process.env.WHISPER_MODEL || "base";
const modelRootPath = process.env.WHISPER_MODEL_ROOT || undefined;
const samplePath = path.join(__dirname, "warmup.wav");

console.log(
  `[warmup] Compiling whisper.cpp and downloading the "${modelName}" model (this only happens on install/build, not per request)...`
);

try {
  await nodewhisper(samplePath, {
    modelName,
    autoDownloadModelName: modelName,
    modelRootPath,
    removeWavFileAfterTranscription: false,
    whisperOptions: { noGpu: true }
  });
  console.log("[warmup] Whisper is compiled and ready.");
} catch (err) {
  // Don't fail the whole install/build over this — if it can't warm up now (e.g. no
  // network at build time), nodejs-whisper will just compile + download on first use instead.
  console.error(
    "[warmup] Whisper warmup did not complete. It will compile/download on the first real request instead."
  );
  console.error(err instanceof Error ? err.message : err);
}
