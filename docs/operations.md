# Scatto operations runbook

## Diagnose common failures

| Symptom | Check first | Recovery |
| --- | --- | --- |
| Dashboard opens but jobs fail with 403 | Compare the URL, configured origin, and proxy `Host` | Use the exact origin and preserve the request headers at the proxy. |
| Start fails or the jobs API returns 500 after an update | Read the server logs and check Prisma client/schema alignment | Stop the old process, run setup, rebuild, and restart. On Windows, stopping the process also releases Prisma binary locks. |
| `ERR_NETWORK_ACCESS_DENIED` while opening an app | Try the target from the worker host on its normal approved network | Connect to the approved VPN or ask the network administrator to check proxy/firewall rules for Chromium. Retry after the page loads. |
| Job pauses at sign-in | Check the embedded browser for MFA or a redirect | Complete sign-in, then click **Done signing in**. Cancel and retry if the session expires. |
| Voiceover fails or takes a long time | Check Edge TTS connectivity, Gemini quota, and whether Whisper is downloading | Verify the configured dependencies and retry. A warmed model cache avoids the initial download. |
| Render fails | Check free disk space, browser path, FFmpeg/FFprobe, and server logs | Free space or fix the binary path. If a prior completed capture remains, use **Regenerate** from that video. |
| Library appears empty | Check browser profile, session cookie, and current origin | Return to the same profile and origin. Cookie ownership controls the library. |
| Regenerate reports missing files | Check for the saved timeline, audio, and snapshots or footage | Restore the matching job directory from backup, or capture the workflow again. |

## Backup and restore

1. Wait for active jobs to finish or cancel them. Stop the server and confirm the worker has stopped.
2. Back up `prisma/clipflow.db` and any SQLite sidecar files, the `.clipflow/` directory, and `.env`. Store them in an encrypted, access-controlled backup. Back up legacy `public/outputs/` if it still contains older exports. The GitHub repository contains the source and documentation.
3. Restore the same source version and its data on an isolated host, install missing dependencies, and start using the original origin where possible. Browser cookies are held by the clients. Restoring server files by itself does not recover a missing browser cookie.
4. Verify a completed download and a regeneration. Keep a record of the restored commit and backup date.

## Upgrade and rollback

Capture a consistent backup first. Stop Scatto, update the checkout, reinstall from the lockfile, run setup, and build before restarting. Run the startup, privacy, playback, and regeneration smoke tests. For rollback, stop the server and restore the known-good code and its matching pre-upgrade data snapshot. Review the data impact before replacing a live database.

Use the Library to delete disposable jobs and reclaim space. Server logs and job artifacts can contain sensitive data, so share only the relevant sanitized excerpts when reporting problems.
