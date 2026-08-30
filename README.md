# CaptionLab

Upload audio or video, get a timed transcript back — editable in the browser, downloadable as
`.srt`, `.vtt`, or plain text. Transcription runs **entirely locally** via a self-hosted
`whisper.cpp` engine — no API key, no per-minute billing, no third-party service in the loop.

## How it works

1. You drop a file in the browser.
2. It's uploaded to `/api/transcribe`, where `ffmpeg` converts it to a 16kHz mono WAV.
3. That WAV is transcribed **on your own server** by `whisper.cpp` (via the `nodejs-whisper`
   package) — an open-source, self-hosted build of OpenAI's Whisper model. It returns
   word-by-word timestamps directly.
4. Those words are grouped into readable sentence-length captions (breaking on punctuation,
   natural pauses, or a max word count) for the default view.
5. From there, in the browser, you can:
   - Play the file back with a live, styled caption preview
   - Edit any line's text inline
   - Switch between full-sentence captions and short "social-style" bursts (regrouped from
     the same word-level timestamps)
   - Customize the caption style — font, size, color, bold/uppercase, outline, background
     box, and vertical position — with a few one-click presets
   - Export the transcript as `.srt`, `.vtt`, or `.txt`
   - **Burn the styled captions directly into the video**, producing a new `.mp4` with the
     captions drawn onto every frame

### How the burn-in works

The style you choose in the UI is turned into an `.ass` (Advanced SubStation Alpha) subtitle
file — a format that fully encodes font, color, outline, background box, and position, not
just plain text. `/api/render` writes that file, then runs `ffmpeg`'s `subtitles` filter to
re-encode the video with it hard-baked onto every frame, using a curated set of open-source
fonts bundled in `public/fonts` (also used for the in-browser preview via `@font-face`, so the
preview and the final render use the same typefaces). The rendered `.mp4` is streamed straight
back as a download — nothing is stored server-side.

## Local setup

Requires Node.js 18.18+, and a C++ compiler + `make` (whisper.cpp compiles itself on first
install).

```bash
# macOS
xcode-select --install   # if you don't already have a C++ compiler

# Ubuntu/Debian
sudo apt update && sudo apt install build-essential
```

Then:

```bash
npm install   # this also compiles whisper.cpp and downloads the Whisper model — can take a few minutes the first time
npm run dev
```

Open http://localhost:3000. No `.env` setup is required to get started — see `.env.example`
for optional tuning (which model size to use, where to cache it).

### Choosing a model

Set `WHISPER_MODEL` in `.env.local` (see `.env.example`). Bigger models are more accurate but
slower on CPU:

| Model | Size | Notes |
|---|---|---|
| `tiny` / `tiny.en` | ~75MB | Fastest, least accurate |
| `base` (default) | ~148MB | Good balance for most use |
| `small` / `small.en` | ~488MB | Noticeably better accuracy, slower |
| `medium` / `large-v3-turbo` | 1.5GB+ | Best accuracy, needs real CPU/RAM headroom |

Use a `.en` variant only if you exclusively transcribe English — it's a bit faster and more
accurate for English than the multilingual equivalent.

## Deploying to Render.com

Render runs this as a persistent Node server rather than short-lived serverless functions,
which suits both video rendering and local CPU transcription much better than a platform with
hard per-request time limits.

1. Push this project to a GitHub repository.
2. On [render.com](https://render.com), click **New > Web Service** and connect that repo.
3. Set:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** at least the Starter plan — the free tier's limited RAM/CPU will make
     both transcription and video rendering slow or unreliable. If you plan to use `small` or
     larger models, consider a plan with more RAM.
4. No environment variables are required. Optionally set `WHISPER_MODEL` if you want a
   different model size than the default `base`.
5. Deploy. **The first build will take longer than usual** — `npm install` compiles
   whisper.cpp and downloads the model (a `postinstall` step handles this automatically). Watch
   the build logs; you'll see `[warmup] Compiling whisper.cpp...` followed by a download
   progress log.
6. Render gives you a `.onrender.com` URL — test the full flow there first.
7. To use your own domain: in the service's **Settings > Custom Domains**, add your domain.
   Render shows you the DNS record(s) to add; create them at your domain registrar. SSL is
   issued automatically once DNS resolves.

`ffmpeg-static` downloads a prebuilt Linux binary during `npm install`, so no extra system
packages need to be installed for audio/video conversion. Compiling whisper.cpp itself needs
a C compiler and `make`, which are present in Render's standard Node build environment.

Notes for production:

- **Redeploys re-download the model** by default, since a fresh `npm install` also wipes and
  recompiles whisper.cpp. To avoid re-downloading a couple hundred MB on every deploy, attach a
  [Render Disk](https://render.com/docs/disks) and set `WHISPER_MODEL_ROOT` to its mount path
  (e.g. `/data/whisper-models`) — the model will persist there across deploys.
- **CPU cost, not API cost:** transcription now uses your server's own CPU instead of a paid
  API. Expect roughly 1–3x realtime on typical hosting CPU with the `base` model (a 5-minute
  clip might take 5–15 minutes) — budget instance size accordingly, or drop to `tiny`/`tiny.en`
  for speed over accuracy.
- Large uploads: the API route currently accepts up to 500MB and holds the file in a temp
  directory during processing.
- Rendering video (`/api/render`) also re-encodes the whole file with `libx264`, which is
  CPU-bound. Transcription and rendering both competing for the same CPU means a bigger
  instance pays for itself quickly under real usage.
- Fonts used for caption styling live in `public/fonts` (open-source, OFL-licensed — see
  `public/fonts/OFL.txt`) and are read directly by `ffmpeg` via `fontsdir` at render time, so
  no system font installation is required on the host.

## Project structure

```
app/
  page.tsx                    UI: upload flow, style editor, player, transcript editor, exports
  api/transcribe/route.ts     Converts upload to WAV, runs local whisper.cpp transcription
  api/render/route.ts         Burns styled captions into the video with ffmpeg + a generated .ass file
components/
  Uploader.tsx                 Drag-and-drop file input
  CaptionPlayer.tsx             Video/audio player with a styled live caption preview
  StyleEditor.tsx               Font, color, outline, box, position, and caption-length controls
  TranscriptEditor.tsx          Clickable, editable, timestamped transcript
  Waveform.tsx                  Decorative hero waveform
lib/
  captions.ts                   SRT / VTT / TXT formatting, word-to-sentence and word-to-burst grouping
  captionStyle.ts                Caption style types, font registry, and .ass subtitle generation
  localWhisper.server.ts         Runs whisper.cpp locally and parses its JSON output into words
scripts/
  warmup-whisper.mjs             Compiles whisper.cpp + downloads the model at install time
  warmup.wav                     Tiny silent clip used only to trigger the warmup compile
public/fonts/                   Bundled open-source fonts used for both preview and burn-in
```

## Swapping the transcription engine

All transcription logic lives in `lib/localWhisper.server.ts` and is called from
`app/api/transcribe/route.ts`. To use a hosted API instead (e.g. if you'd rather trade server
CPU for a per-minute fee), replace the call to `transcribeLocally()` with a `fetch` to that
provider, and map its response into the same `{ words: {word, start, end}[] }` shape —
everything downstream (player, editor, exports, burn-in) is engine-agnostic.
