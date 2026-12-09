# Hyper Frame submission report

## Project overview

Hyper Frame is a self-hosted studio that turns a web application demonstration into a narrated MP4. The submitted application uses the Scatto name in its interface and repository. The video pipeline uses Remotion.

The primary workflow is **Record my steps**. The operator opens a target application in the embedded browser, signs in if needed, and demonstrates the feature. Hyper Frame captures real page states and interaction timing, adds narration and synchronized captions, and exports the edited walkthrough. This mode gives the operator control over the exact screens and actions shown.

The submitted checkpoint also includes **AI walkthrough** and **AI marketing promo**. These use Gemini to select among visible controls and draft narration. Use these modes for short demonstrations in authorized demo environments. Reliable end-to-end execution of unfamiliar booking or other record-creation workflows remains future work.

## Delivered features

- Embedded browser sign-in and guided recording, with optional narration direction.
- Narration, word-level caption timing, cursor animation, action highlights, and a framed application view.
- Landscape, vertical, and square MP4 exports with optional title cards, brand color, and watermark.
- Automatic pacing and optional target duration from 8 seconds to 10 minutes.
- A private, session-scoped Library for playback, download, deletion, and regeneration. Downloads use the video title.
- Regeneration from saved capture assets with updated presentation settings. The original export stays in the Library.
- Job progress, cancellation, light and dark themes, and up to two concurrent jobs on one host.

## Architecture

| Layer | Stack and responsibility |
| --- | --- |
| Studio UI | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, and Lucide. Collects the brief and presentation settings, shows the embedded browser, and polls job status. |
| API and queue | Next.js route handlers validate requests and scope access by session. A local Node.js worker claims queued jobs atomically, tracks cancellation and heartbeats, and processes up to two jobs. |
| Metadata and authentication | Prisma and SQLite store job metadata, status, and ownership. An HTTP-only session cookie identifies the browser's library. AES-256-GCM protects queued automated login credentials. Playwright session state is stored with the local job files. |
| Browser and capture | Playwright and Chromium run isolated sessions. Guided mode records action cues and real PNG page states. The restored Gemini mode chooses from visible controls, uses Faker.js for supported sample inputs, and saves browser footage. |
| Narration and captions | Gemini can draft or refit narration. Python runs Edge TTS for speech and faster-whisper for word timing. Guided capture can use generic narration when Gemini is unavailable. |
| Composition and export | Remotion composes the browser view, cursor, highlights, captions, and branding. FFmpeg prepares media for encoding and FFprobe reads media metadata. |
| Artifact storage | Private job folders under `.clipflow/<jobId>/` hold capture assets, timelines, audio, and the final `video.mp4`. The dashboard serves the video through job-scoped routes. |

### Processing flow

1. The UI submits the URL, capture mode, and optional brief, authentication, and video settings. The API creates a queued job.
2. The worker opens a browser and handles optional sign-in before capture. Guided mode waits for the operator to finish. Automated mode uses the brief and visible controls to decide actions.
3. The worker builds a timeline from the capture, action coordinates, and narration.
4. The audio stage synthesizes speech and aligns words to the timeline. Duration settings can trigger narration refitting.
5. The renderer combines the capture with timed visual cues, captions, and branding. It saves the MP4 and the job becomes available in the Library.
6. Regeneration creates a separate job from saved assets and skips browser capture.

### Submission baseline

The code is based on checkpoint 4, commit `9c15bbe`. The experimental post-checkpoint browser-agent changes were rolled back, including the per-site environment settings and the optional OpenAI decision provider. The earlier Gemini-based capture mode remains available. The browser worker should run on a trusted local host with authorized demo accounts. Before offering public self-service automation, isolate browser traffic from the host's private network and design an explicit write authorization policy.

Checkpoint verification covered embedded login, capture, cancellation, private concurrent jobs, title-based downloads and deletion, exact-duration sample exports, and vertical regeneration. Some checkpoint tests used simulated model decisions or cached audio. Current submission verification is recorded separately in the handoff.

## Setup and demonstration

Install Node.js, Python, and FFmpeg with FFprobe, then follow the [setup instructions](../README.md). Configure `GEMINI_API_KEY` for AI capture and narration. Edge TTS requires network access, and faster-whisper downloads its model on first use.

For a submission demo, select **Record my steps**, open an authorized demo application, and record one complete feature. Verify that the exported MP4 plays, the narration and captions align with the on-screen actions, and the download appears in the Library. To demonstrate reuse, regenerate it in a second format.

## Browser agent improvement plan

### Phase 1 · Establish a repeatable baseline

- Build resettable fixtures for sign-in, menu navigation, inline actions, multi-step forms, and disabled submit buttons. Start with short read-only workflows and a wrong-route regression.
- Record the initial prompt, a sanitized action trace, the observed outcome of each action, and the final result. Measure task success, wrong turns, repeated actions, elapsed time, and model cost.
- Add a holdout fixture with a different layout and wording. Run the same goals from a clean state so repeated runs are comparable.

### Phase 2 · Separate orientation from execution

- Build an observation from the rendered screenshot, accessibility tree, DOM landmarks, and validated controls. Associate generic labels such as **Add new** with the containing panel and nearby text.
- Ask the model to identify the likely feature entry and the evidence that would prove completion. Treat the initial route as a hypothesis and update it after each interaction.
- Rank eligible controls by goal relevance, section, and actionability. Execute one validated action, observe the result, and stop revisiting abandoned routes. Keep diagnostic traces available when the run fails.

### Phase 3 · Verify outcomes and connect to recording

- For read-only tasks, require observable evidence that the correct feature or record was reached. For authorized creation tests, verify the new record in the app and check for duplicate submissions.
- Put all writes behind isolated, resettable test environments. Keep authorization and duplicate prevention in the execution layer. Handle sign-in challenges as explicit blockers.
- Pass verified captures to the existing editing pipeline and exclude failed interactions and exploratory pauses from the tutorial. Demonstrate short fixture workflows before expanding to 30–35 steps and real staging applications.

**Initial milestone:** demonstrate repeatable completion on at least two different demo layouts, including the inline-action fixture. Require a complete action trace and zero duplicate writes before making longer automation a submission claim.
