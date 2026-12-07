# Architecture and data

| Component | Responsibility |
| --- | --- |
| Next.js dashboard and route handlers | Create jobs, display progress, relay permitted browser input, stream MP4s, and manage regeneration |
| Prisma and SQLite | Store ownership, job state, settings metadata, and encrypted queued login credentials |
| Local worker | Claim queued jobs atomically and process up to two concurrently |
| Playwright | Isolate browser contexts and capture guided PNGs or AI-mode footage |
| Gemini, Edge TTS, faster-whisper | Write scene narration, synthesize audio, and estimate caption timing |
| Remotion and FFmpeg | Compose scenes and captions, fit the timeline, and encode MP4 |

## Job lifecycle

A regular job moves from **Queued** through **Recording Browser**, **Generating Voiceover**, and **Rendering Video** to **Completed**. Embedded sign-in and guided capture add waiting states for operator input. **Failed** and **Cancelled** are terminal outcomes. The worker checks cancellation and maintains a heartbeat. A later worker can mark an abandoned active job failed.

Regeneration starts with a new job ID. It copies the saved capture, audio, timeline, and applicable branding and bypasses browser capture. The new job can render directly or refit narration for a changed target duration. The export is placed under the new job ID.

## Persistence and trust boundaries

| Location | What it holds |
| --- | --- |
| `prisma/clipflow.db` | Job rows and owner hashes |
| `.clipflow/<jobId>/` | Snapshots or footage, job settings, timelines, synthesized audio, branding, optional storage state, and `video.mp4` |
| `.clipflow/secret.key` | AES-256-GCM key for queued automated credentials |
| `.clipflow/models/` | Downloaded Whisper models |

The dashboard uses an HTTP-only session cookie. The API scopes jobs and downloads to the cookie’s hash. Server URL and origin checks guard state-changing routes. Legacy jobs without an owner are available only in default localhost mode. Older public outputs may be migrated into private job directories at startup.

Guided rendering uses saved browser PNGs and action timestamps. The renderer does not reopen the target or repeat actions. Automated capture can send visible control labels, the brief, and action context to Gemini. Guided narration can send the brief and saved action labels and headings. Edge TTS receives the narration text. Screenshots and video files remain local to the host. Handle artifacts and Playwright storage state as sensitive data.
