# Hyper Frame

Hyper Frame is a self-hosted tool for turning a web app walkthrough into a narrated MP4. The dashboard displays the name Scatto.

| Mode | How it works |
| --- | --- |
| **Record my steps** | You control the embedded browser. The worker captures your actions and real page snapshots, then uses the recorded cues and optional brief to write narration. |
| **Browser Agent Automation** | You provide a URL and a brief. Gemini chooses actions from visible controls, and the worker captures and narrates the guided workflow. Use an authorized demo account and a short, clearly labeled workflow. |

Both modes use the same browser worker and production pipeline. Playwright and Chromium capture the walkthrough. Gemini drafts narration when configured, Edge TTS synthesizes speech, and faster-whisper estimates caption timing. Remotion and FFmpeg compose the browser view, action highlights, captions, and final MP4.

The dashboard uses Next.js, React, TypeScript, and Tailwind CSS. Prisma and SQLite store job status and session ownership. The Library supports playback, downloads, and regeneration from saved captures. Exports support landscape, vertical, and square layouts.

[Setup and browser-agent improvement plan](SETUP.md)
