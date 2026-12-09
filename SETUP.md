# Setup

## Install and run

Install Node.js 22, Python 3.10–3.13, and FFmpeg with FFprobe on your PATH. Run these commands from the project folder in PowerShell:

```powershell
npm.cmd install
npm.cmd run setup
```

Setup creates `.env` when needed, initializes SQLite, installs the Playwright browser, and prepares the Python environment. Set `GEMINI_API_KEY` in `.env` for **Browser Agent Automation** and AI narration. Use a Gemini project with billing disabled if you want to stay within its free quota. **Record my steps** can use basic narration without a Gemini key. Edge TTS needs network access, and speech alignment may download a model on the first run.

```powershell
npm.cmd run dev
```

Open http://localhost:3000.

## Create a walkthrough

1. Enter the app URL. If it requires sign-in, choose embedded sign-in or supply credentials for a same-origin email and password form.
2. Choose **Record my steps** to demonstrate the workflow yourself, or **Browser Agent Automation** to let Gemini navigate from your brief. A starting point and desired result help the automated mode, for example “From the dashboard, open Appointments and show the upcoming bookings list.”
3. Finish the guided recording or let automation complete. Preview and download the narrated MP4 in the Library. Use **Regenerate** to try a different format, duration, or branding from a saved capture.

## Improve the browser agent

1. **Create repeatable fixtures.** Test sign-in, menus, inline controls, and multi-step forms on resettable demo apps with different layouts. Log each action, its result, and the final evidence.
2. **Separate orientation from execution.** Use screenshots, the rendered DOM, and accessibility data to connect the prompt to the right feature before clicking. After each action, observe the result and rerank the visible controls. Remember abandoned routes to avoid loops.
3. **Verify the goal before exporting.** Require visible evidence of the requested outcome and exclude failed detours from the narration. Start with read-only walkthroughs. Test record creation in isolated demo environments with explicit write permissions and duplicate protection.

The current automation works best with short, clearly labeled demo workflows. Guided recording gives you control over the exact steps shown.
