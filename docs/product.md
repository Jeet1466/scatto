# Scatto product guide

Scatto turns a web app workflow into a narrated MP4 for customer onboarding, feature demos, and internal training. An operator supplies an app URL and chooses how to capture it.

| Mode | When to use it | What it captures |
| --- | --- | --- |
| Record my steps | You need the exact sequence and outcome | Your actions and real browser snapshots |
| AI walkthrough | You want a guided tour of visible, navigable features | Playwright footage from AI-selected actions |
| AI marketing promo | You want a shorter, benefits-led tour | Playwright footage with a promotional brief |

## Create a walkthrough

1. Enter the app URL and choose **Record my steps** for workflows such as booking an appointment or opening an invoice. If the app requires login, use **Sign in inside Scatto** or provide credentials for a same-origin email/password form.
2. Set the format and title. Pick landscape (1920 × 1080), phone or Reels (1080 × 1920), or square (1080 × 1080). The title becomes the download name, with characters sanitized for filenames.
3. Optionally set a target duration and describe the audience, what matters, and how the voiceover should explain it. A useful brief is “Teach a new receptionist how to find the invoice button and verify the result. Use a gentle tone and explain what to check before continuing.”
4. Start the walkthrough. If signing in inside Scatto, finish signing in before selecting **Done signing in**. Perform the workflow in a demo account and show the final result before selecting **Finish recording**.
5. Preview or download the MP4. Open **Library** in the right-hand sidebar to return to a saved video. Use **Cancel video** to stop an active job and the trash button to remove a finished, failed, or cancelled job.

Guided capture runs for up to five minutes. It animates the cursor and cuts between actual snapshots. Continuous motion between snapshots is approximated by the edit. Gemini writes narration from the brief and recorded cues when configured. A fallback uses generic action descriptions. Edge TTS speaks the script and Whisper estimates word timestamps for captions.

## Regenerate an existing video

Open a completed video from **Library** and select **Regenerate**. Change format, duration, opening or closing title, color, or watermark. Scatto creates a separate job and keeps the original. The saved capture and narration are reused, and Scatto can revise narration for a new target when Gemini and the saved timeline are available.

Target durations span 8 seconds to 10 minutes. Snapshot-based exports can be lengthened or shortened. Footage-based exports are limited by saved footage. The explicit duration field takes precedence over a duration stated in the brief. Regeneration requires the original job’s saved assets.

## Shared use

A single host can process two jobs at once. Each browser session owns its library and downloads. Refresh clears the editor and preview. Clearing the session cookie or changing the origin can make the existing library inaccessible from that browser. Scatto has no account sign-in or library recovery UI.
