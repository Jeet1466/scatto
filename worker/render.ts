import { bundle } from "@remotion/bundler";
import { makeCancelSignal, renderMedia, selectComposition } from "@remotion/renderer";
import type { Job } from "@prisma/client";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "playwright";
import { output } from "../lib/paths";
import { FPS, GUIDED_STYLE, VIDEO_FORMATS, browserWindowWidth, isVideoFormat, type AlignedStep, type VideoProps } from "../lib/video";
import { planDuration } from "../lib/duration";
import { readTargetSeconds } from "../lib/job-settings";
import { remapHighlights } from "../lib/pace";
import { execute } from "./process";


export async function renderVideo(job: Job, dir: string, signal?: AbortSignal) {
  const aligned: AlignedStep[] = JSON.parse(await readFile(join(dir, "aligned.json"), "utf8"));
  if (!aligned.length) throw new Error("No video scenes were recorded.");
  const targetSeconds = await readTargetSeconds(dir);
  const timing = targetSeconds ? planDuration(aligned, targetSeconds) : undefined;
  const capture = join(dir, "capture.webm");
  const duration = Number(await execute(process.env.FFPROBE_BIN || "ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", capture], 15000, signal));
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("The browser produced an empty recording.");
  const destination = output(job.id);
  const temporary = join(dir, "result.mp4");
  {
    const work = await mkdtemp(join(dir, "render-"));
    const assets = join(work, "assets");
    const { cancel, cancelSignal } = makeCancelSignal();
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      await mkdir(assets);
      const props: VideoProps = {
        steps: [], cardFrames: timing?.cardFrames, color: job.color, logo: job.logo, corner: job.corner,
        intro: job.intro, outro: job.outro, host: new URL(job.url).hostname, style: job.style,
        format: isVideoFormat(job.format) ? job.format : "landscape",
      };
      const { width, height } = VIDEO_FORMATS[props.format];
      const frameWidth = browserWindowWidth(width, height);
      if (job.logo) await copyFile(join(dir, job.logo), join(assets, job.logo));
      for (const [index, step] of aligned.entries()) {
        const frameDirectory = "step-" + index;
        await mkdir(join(assets, frameDirectory));
        const filters = ["fps=" + FPS];
        if (step.keptRanges) {
          const windows = step.keptRanges.map(({ startMs, endMs }) => "gte(t," + startMs / 1000 + ")*lt(t," + endMs / 1000 + ")");
          filters.push("select='" + windows.join("+") + "'", "setpts=N/(" + FPS + "*TB)");
        }
        filters.push("scale=" + frameWidth + ":-2");
        const seek = Math.max(0, Math.min(step.startMs / 1000, duration - .12));
        await execute(process.env.FFMPEG_BIN || "ffmpeg", [
          "-hide_banner", "-loglevel", "error", "-y", "-ss", String(seek), "-t", String((step.endMs - step.startMs) / 1000), "-i", capture,
          "-an", "-vf", filters.join(","),
          "-threads", "2", "-q:v", "2", "-start_number", "0", join(assets, frameDirectory, "%05d.jpg"),
        ], Math.max(120_000, 2 * (step.endMs - step.startMs)), signal);

        const extracted = (await readdir(join(assets, frameDirectory))).filter(file => /^\d{5}\.jpg$/.test(file)).length;
        if (!extracted) throw new Error("No browser frames found for step " + (index + 1) + ".");
        const readingHold = job.style === GUIDED_STYLE && index === aligned.length - 1 ? 2 * FPS : 0;
        const allotted = timing?.frames[index];
        const frames = allotted ?? (Math.max(extracted, Math.ceil(step.audioDurationMs * FPS / 1000)) + readingHold);
        const visualFrames = allotted ? Math.min(allotted, Math.max(1, Math.round(extracted * 1.4))) : undefined;
        const fitSeconds = frames / FPS;
        const speed = allotted && step.audio ? Math.max(1, step.audioDurationMs / 1000 / Math.max(.02, fitSeconds - .05)) : 1;
        if (step.audio) {
          const audioSource = join(dir, step.audio);
          const audioOutput = join(assets, step.audio);
          if (speed > 1) {
            const tempo: string[] = [];
            let remaining = speed;
            while (remaining > 2) { tempo.push("atempo=2"); remaining /= 2; }
            tempo.push("atempo=" + remaining);
            await execute(process.env.FFMPEG_BIN || "ffmpeg", [
              "-v", "error", "-y", "-i", audioSource, "-af", tempo.join(","), "-t", String(fitSeconds), audioOutput,
            ], 120000, signal);
          } else await copyFile(audioSource, audioOutput);
        }
        const words = speed === 1 ? step.words : step.words.map(word => ({
          ...word, startMs: word.startMs / speed, endMs: Math.min(word.endMs / speed, fitSeconds * 1000),
        })).filter(word => word.endMs > word.startMs);
        const highlights = remapHighlights(step.highlights, step.keptRanges)?.map(highlight => ({
          ...highlight, atMs: visualFrames ? highlight.atMs * visualFrames / extracted : highlight.atMs,
        }));
        props.steps.push({ boundingBox: step.boundingBox, audio: step.audio, words, label: step.label, highlights, frames, sourceFrames: extracted, visualFrames, frameDirectory });
      }
      signal?.throwIfAborted();
      const serveUrl = await bundle({ entryPoint: join(process.cwd(), "remotion", "index.tsx"), publicDir: assets, outDir: join(work, "bundle") });
      signal?.throwIfAborted();
      const browserExecutable = process.env.CHROMIUM_EXECUTABLE || chromium.executablePath();
      const composition = await selectComposition({ serveUrl, id: "Walkthrough", inputProps: props, browserExecutable });
      signal?.throwIfAborted();
      await renderMedia({
        composition, serveUrl, inputProps: props, codec: "h264", pixelFormat: "yuv420p",
        outputLocation: timing ? join(work, "render.mp4") : temporary, browserExecutable, cancelSignal,
        concurrency: Math.max(1, Math.min(2, availableParallelism() - 1)), x264Preset: "veryfast",
      });
      if (timing) {
        const length = String(timing.totalFrames / FPS);
        await execute(process.env.FFMPEG_BIN || "ffmpeg", [
          "-v", "error", "-y", "-i", join(work, "render.mp4"), "-map", "0:v:0", "-map", "0:a?", "-c:v", "copy",
          "-af", "atrim=duration=" + length, "-c:a", "aac", "-b:a", "192k", "-t", length, "-movflags", "+faststart", temporary,
        ], 120000, signal);
      }
    } finally {
      signal?.removeEventListener("abort", cancel);
      await rm(work, { recursive: true, force: true });
    }
  }
  signal?.throwIfAborted();
  await mkdir(dirname(destination), { recursive: true });
  await rename(temporary, destination);
}
