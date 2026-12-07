# Scatto

Scatto is a single-machine studio that turns an HTTP(S) web app and a short production brief into a narrated 1080p MP4. The dashboard runs on Next.js 15. Prisma stores job state in SQLite, and a local Node worker records, narrates, and renders each job in order.

See the [documentation index](docs/README.md) for the product guide, production setup, architecture, testing, and operations.

## Start locally

Install Node.js 22, Python 3.10–3.13, and FFmpeg with FFprobe. Put both FFmpeg executables on PATH. Run these two commands from the project directory:

```sh
npm install && npm run setup
npm run dev
```

In Windows PowerShell 5, run the first line as `cmd /c "npm install && npm run setup"` and the second as `npm.cmd run dev`. Setup creates `.env`, pushes the SQLite schema, installs Chromium, and prepares a local Python environment. Add `GEMINI_API_KEY` to `.env` before starting the app. Open [Scatto on localhost](http://127.0.0.1:3000).

Use a [Gemini project with billing disabled](https://ai.google.dev/gemini-api/docs/pricing). Scatto defaults to Gemini 3.5 Flash-Lite. Google retired Gemini 2.5 Flash on December 1, 2026 and routes the old endpoint to its replacement. Set GEMINI_MODEL=gemini-2.5-flash to explicitly use that endpoint. See the [Gemini deprecation notice](https://aistudio.google.com/docs/deprecations#gemini-2.5-flash-models). Free-quota exhaustion appears as a job failure. Edge TTS needs internet access and the first use of faster-whisper downloads its model. Review [Remotion’s license](https://www.remotion.dev/docs/license/faq) for your use case. The local workflow costs $0 when you qualify for its free license and use Gemini’s free tier.

## Create a video

1. Enter the URL and describe the screens and features to show. Select a style and optionally add a brand color, logo, watermark corner, and title-card text.
2. For **Automated Login**, enter a same-origin sign-in URL with an email and password form. Credentials are encrypted using AES-256-GCM and cleared from the job after sign-in or failure. For **Sign in inside Scatto**, click the embedded browser to focus fields, sign in, then click **Done signing in**. The worker records after sign-in with the saved Playwright storage state.
3. Generate the video and follow its progress. Play or download the MP4 from the dashboard. Completed files are stored privately at `.clipflow/<jobId>/video.mp4`.

The recording agent works best on a demo account with clear accessible labels and same-origin navigation. It fills common text fields and selects with Faker.js and does not autonomously submit forms. Put real side-effecting workflows behind demo-only controls and use accounts and apps you are authorized to record. Visible labels and the video brief go to Gemini. Narration text goes to Edge TTS. Job inputs, recordings, and storage states are private local working files under `.clipflow` and `prisma`. Scatto binds to localhost by default. If you want to remove a saved session, delete the job’s `storageState.json` after completion.

Select **Record my steps** to capture interactions and the visible state of the page in the embedded browser. Scatto uses real browser snapshots with edited timing and animates the cursor and transitions without repeating actions on the live app. The recording can run for up to five minutes. A target duration controls the edited MP4. Older jobs and AI capture still use a saved browser recording. Snapshots preserve the visible app, including loaded fonts and images. Continuous motion between snapshots is represented by the edited transitions. Use demo data for private records and transactions.

To reuse a finished capture, open the video from **Library** and choose **Regenerate**. Change the format, target duration, title, closing title, color, or watermark, then start the new export. The original stays in the library. Snapshot-based videos can be lengthened or shortened. Older screen recordings can be shortened within the saved footage. Scatto reuses the saved voiceover and can refit it when a new duration is set and Gemini is configured.

## Verification

Run `npx tsc --noEmit` and `npm run build`. FFmpeg prepares footage and audio for the export. Guided walkthroughs use real browser snapshots with edited timing. Faster-whisper estimates word boundaries from the generated audio, and Remotion renders word highlighting against the same audio timeline. Word timing accuracy depends on the local model.

To use an installed Chrome or Chromium, set CHROMIUM_EXECUTABLE to its absolute executable path before setup. Setup will install only the Playwright recording helper.

Optional environment settings include `PYTHON_BIN`, `FFMPEG_BIN`, `FFPROBE_BIN`, `WHISPER_MODEL` (defaults to `base.en`), and `EDGE_VOICE` (defaults to `en-US-JennyNeural`). Set `EDGE_RATE` to change the voiceover speed (defaults to `-8%`).

## Share Scatto on your network

Set SCATTO_ORIGIN in .env to your Scatto server computer's LAN URL, for example http://192.168.1.25:3000, and restart with npm run dev or npm run start. Both people should open that same URL from their own browsers. Keep one Scatto server process for this workspace. Allow its listening port on the trusted private network if your firewall requires it. Use an HTTPS origin and an HTTPS reverse proxy that preserves the configured Host header when sending real authentication credentials. Set SCATTO_PORT to the local listening port behind that proxy.

Your browser session owns its jobs, embedded browser and downloads. Refreshing clears the editor and preview while the Library remains available. Sessions persist in browser cookies and clearing the cookie removes access to that session's videos. Videos created before session isolation remain available in localhost-only mode with SCATTO_ORIGIN unset. The local queue runs two jobs at a time and queues further requests.
