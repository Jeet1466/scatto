# Testing and release

## Baseline checks

From the project root:

```powershell
npx.cmd tsc --noEmit
npm.cmd run build
& ".venv/Scripts/python.exe" -m pip check
```

Use a local fixture or a staging demo account. Use the production origin for proxy and browser isolation tests. Record the commit, environment, date, and actual result for each check.

| Test | Actions | Expected result |
| --- | --- | --- |
| Startup and build | Start the production build and open the configured URL | Dashboard and jobs API respond. The form is usable. |
| Guided capture | Open a demo app, click through a short workflow, finish | Export shows actual browser snapshots and the recorded sequence. A server-side mutation occurs only during capture. |
| Sign-in | Test all three login modes. For manual login, click and type in the embedded browser, then finish sign-in. | Browser session carries into capture. Buttons display pending state and advance once. |
| AI modes | Use a same-origin demo with clear accessible control labels | The video follows supported navigation and narration. A missing key gives a useful setup error. |
| Voice and captions | Render with the real Gemini and Edge services, then listen and review captions | Speech is clear, captions match spoken words, and transitions make sense. |
| Duration and formats | Export an 8-second or 60-second snapshot test in each format. Probe the result. | Target duration includes any opening and closing treatment. Dimensions match the selected format. |
| Regeneration | Open a finished job and change duration, format, title, and watermark | A new job produces its own MP4 without entering the recording stage. The original remains playable. |
| Session isolation | Use two browser profiles. Start jobs concurrently and try opening each other’s job endpoints. | Two jobs progress independently. The second session cannot read the first session’s library, browser panel, or MP4. |
| Playback and deletion | Seek in a completed video, download it, then delete a disposable job | Seeking works. Download filename uses the title. The deleted job and local files go away. |
| Cancellation | Cancel a queued job and a recording job, then try an active render | Jobs stay cancelled and the recording panel closes. No playable completed export appears for cancelled jobs. |
| Restore | Restore a stopped-server backup on an isolated host | SQLite opens, completed downloads work with the original browser session and origin, and a saved capture regenerates. |

Example media check:

```powershell
ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json "video.mp4"
```

## Evidence and release gate

Checkpoint testing covered embedded login and capture, cancellation, two isolated concurrent local exports, deletion, title-based downloads, and exact-duration fixture videos. Checkpoint 3 verified a 9-second vertical regeneration through the dashboard, source preservation, and ownership enforcement. Some cases used simulated Gemini outputs and cached audio. The repository does not ship a repeatable automated end-to-end suite.

Before production rollout, run the table against the deployment host. Pay particular attention to live voice quality, proxy behavior, two separate client machines, and restoring from backup. Mark each row passed, failed, or pending.
