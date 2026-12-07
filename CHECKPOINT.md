# Scatto checkpoint

Saved on 7 December 2026. This checkpoint preserves the source code and setup instructions for Scatto, a self-hosted browser walkthrough recorder and video editor.

## Working features

- **Record my steps** captures the user's actions in an embedded browser. Optional narration direction and recorded action labels guide Gemini. Scatto adds action highlights, Edge TTS voiceover, and Whisper word captions.
- **AI walkthrough** and **AI marketing promo** are available when Gemini is configured. Manual sign-in can take place inside Scatto before recording.
- Exports support landscape, vertical, and square formats. Captions sit below the framed app recording. Downloads use the video title.
- New videos use relaxed auto-pacing and a gentle voice by default. An optional target duration between 8 seconds and 10 minutes controls the final MP4, including the title cards.
- The right-side Library supports playback, download, and deletion. Active jobs can be cancelled. Refresh clears the editor and preview without deleting videos.
- A single server supports two concurrent jobs, with private libraries and browser sessions. Network sharing is opt-in.

## Restore on another machine

Follow [README.md](README.md) to install Node.js, Python, FFmpeg, and the project dependencies, then initialize Prisma and install the browser helper. Copy .env.example to .env if setup has not already done so. Configure your own credentials and keep them local. On Windows PowerShell, launch with npm.cmd run dev.

The backup contains code and documentation. It excludes .env, locally encrypted account information and browser sessions, the SQLite database, recordings, generated MP4s, virtual environments, and build caches. Those local files require a separate private backup to restore previous videos.

## Checks and known limits

TypeScript checks passed. Local fixture tests covered embedded sign-in and recording, cancellation, private concurrent exports, title-based download and deletion, the library sidebar, and exact 8- and 12-second outputs with audio. Some integration tests used simulated Gemini responses and cached sample audio. External staging access depends on the host network and its approved VPN, proxy, or firewall configuration.

If an existing Scatto process reports a jobs API error after an update, restart it from your normal PowerShell and reload the browser.

## Checkpoint 2

Guided walkthroughs now use real PNGs from the recording browser for each edited scene. Fonts, icons, and page details remain as shown in the browser. Scatto animates the cursor and times the cuts and narration to the requested duration. Rendering uses saved snapshots and does not replay a click against the target app.

This checkpoint also includes isolated browser sessions and two concurrent jobs, the right-side Library and title-based downloads, cancellation and in-page sign-in, improved recording button transitions, and a gentler voiceover with duration-aware script revision. Older jobs remain accessible through their existing export path.

Browser snapshots are private local job artifacts and are excluded from the GitHub backup.

## Checkpoint 3

Completed videos can be regenerated from the Library using the saved capture. The new export can use a different duration, format, opening or closing title, brand color, or watermark. Scatto keeps the original video and saves the result as a separate job. Snapshot-based videos can be lengthened or shortened. Older screen recordings are limited by the length of the saved footage.

Verified through the dashboard with a 9-second vertical MP4 at 1080 × 1920. The test confirmed the original file was unchanged, the new job skipped recording, and another browser session could not access the source.
