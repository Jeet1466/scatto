# Production setup

Deploy Scatto as one persistent Node.js process on a dedicated machine or VM. The worker runs Chromium, Python, FFmpeg, and Remotion on the same host. The instructions below use Windows PowerShell, the environment used for local verification.

## Prepare the host

- Install Node.js 22, Python 3.10–3.13, Git, and FFmpeg with FFprobe. Confirm that the account running Scatto can execute them and write to the workspace.
- Provide persistent storage for the checkout, `prisma/clipflow.db`, and `.clipflow/`. Keep room for temporary image sequences and concurrent renders.
- Allow the host to reach the approved target apps, Playwright browser download endpoints during setup, the package registries, Edge TTS, and the Whisper model host. Allow Gemini if enabled. Private staging apps may require the host’s approved VPN or proxy.
- Restrict access to trusted operators through a private network, VPN, or an authenticated HTTPS reverse proxy. A Scatto session cookie groups one browser’s jobs and does not establish a user identity. Since target URLs are opened from the server, limit the server’s network reach as well as who can reach the dashboard.

## Install and start

Clone the private repository using your authorized GitHub account. From the project root run:

```powershell
npm.cmd ci
npm.cmd run setup
npx.cmd tsc --noEmit
npm.cmd run build
npm.cmd run start
```

Set `.env` before setup if using an installed browser. Setup creates `.env` when missing, pushes the SQLite schema, installs Playwright Chromium or its recording helper, and installs Python requirements in `.venv`. Start defaults to `http://127.0.0.1:3000`. In production, supervise the start command with a service manager, set its working directory to the project root, and keep terminal logs available to operators.

### Environment settings

| Setting | Purpose |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI capture and script generation. Use a billing-disabled project for free-tier use. Guided capture can use local fallback narration text. |
| `SCATTO_ORIGIN`, `SCATTO_PORT` | Exact public origin and optional backend listening port. Leave origin unset for local-only mode. |
| `CHROMIUM_EXECUTABLE`, `PYTHON_BIN`, `FFMPEG_BIN`, `FFPROBE_BIN` | Override executable paths where needed. |
| `WHISPER_MODEL`, `EDGE_VOICE`, `EDGE_RATE` | Defaults are `base.en`, `en-US-JennyNeural`, and `-8%`. |

### Shared HTTPS access

For a proxy on the same host, set values like:

```dotenv
SCATTO_ORIGIN=https://scatto.example.internal
SCATTO_PORT=3000
```

Terminate TLS at the proxy and forward to `http://127.0.0.1:3000`. Preserve the original `Host` and browser `Origin` headers. Allow uploads up to 3 MB and byte-range playback responses. Serve Scatto at the origin root. Keep the backend port private. Run the [release smoke tests](testing.md) against the exact HTTPS address operators will use.

For a trusted LAN demo, an HTTP origin such as `http://192.168.1.25:3000` binds Scatto to all interfaces. Restrict the firewall to the intended subnet and use test accounts. Real credentials should go through HTTPS.

## Deployment boundary

Use one server process per workspace. Scatto ships with a local queue and SQLite, browser-cookie ownership, and no built-in account administration. Treat a public or untrusted multi-tenant launch as a separate deployment design. Confirm free Gemini quota and [Remotion license eligibility](https://www.remotion.dev/docs/license/faq) before operating under a zero-cost assumption.
