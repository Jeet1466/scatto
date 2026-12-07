import { bundle } from "@remotion/bundler";
import { makeCancelSignal, renderMedia, selectComposition } from "@remotion/renderer";
import type { Job } from "@prisma/client";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "playwright";
import { output } from "../lib/paths";
import { FPS, VIDEO_FORMATS, browserWindowWidth, isVideoFormat, type AlignedStep, type VideoProps, type VideoStep } from "../lib/video";

import type { BrowserScene, ScenePlayback } from "../lib/browser-scene";
import { planDuration } from "../lib/duration";
import { readTargetSeconds } from "../lib/job-settings";

import { execute } from "./process";


export async function renderVideo(job: Job, dir: string, signal?: AbortSignal) {
  const aligned: AlignedStep[] = JSON.parse(await readFile(join(dir, "aligned.json"), "utf8"));
  if (!aligned.length) throw new Error("No video scenes were recorded.");
  const targetSeconds = await readTargetSeconds(dir);

  const stateFile = await readFile(join(dir, "scene-states.json"), "utf8").catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const states: BrowserScene[] | null = stateFile ? JSON.parse(stateFile) : null;
  if (states && !states.length) throw new Error("No drawable page states were recorded.");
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
        steps: [], cardFrames: 0, color: job.color, logo: job.logo, corner: job.corner,
        intro: job.intro, outro: job.outro, host: new URL(job.url).hostname, style: job.style,
        format: isVideoFormat(job.format) ? job.format : "landscape",
      };
      const { width, height } = VIDEO_FORMATS[props.format];
      const frameWidth = browserWindowWidth(width, height);
      if (job.logo) await copyFile(join(dir, job.logo), join(assets, job.logo));
      const frameDirectory = "capture-frames";
      let scenes: { step: AlignedStep; offset: number; extracted: number; playback?: ScenePlayback }[];
      if (states) {
        for (const state of states) {
          if (!state.imageFile) continue;
          if (!/^scene-\d+\.png$/.test(state.imageFile)) throw new Error("Invalid browser snapshot filename.");
          await copyFile(join(dir, state.imageFile), join(assets, state.imageFile));
        }
        scenes = aligned.map((step, index) => {
          const sourceMs = Math.max(1, step.endMs - step.startMs);
          const start = states.findLast(state => state.atMs <= step.startMs) ?? states[0];
          const changes = states.filter(state => state.atMs > step.startMs &&
            (index === aligned.length - 1 ? state.atMs <= step.endMs : state.atMs < step.endMs));
          return {
            step, offset: 0, extracted: Math.max(2 * FPS, Math.ceil(step.audioDurationMs * FPS / 1000)),
            playback: {
              sourceMs,
              states: [{ ...start, atMs: 0 }, ...changes.map(state => ({ ...state, atMs: state.atMs - step.startMs }))],
              cues: (step.highlights ?? []).map(({ atMs, untilMs, box }) => ({ atMs: untilMs ?? atMs, x: box.x + box.width / 2, y: box.y + box.height / 2 })),
            },
          };
        });
      } else {
        const capture = join(dir, "capture.webm");
        const duration = Number(await execute(process.env.FFPROBE_BIN || "ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", capture], 15000, signal));
        if (!(duration > 0)) throw new Error("The browser produced an empty recording.");
        const footage = join(assets, frameDirectory);
        await mkdir(footage);
        await execute(process.env.FFMPEG_BIN || "ffmpeg", [
          "-hide_banner", "-loglevel", "error", "-y", "-i", capture,
          "-an", "-vf", "scale=" + frameWidth + ":-2", "-fps_mode", "passthrough",
          "-threads", "2", "-q:v", "2", "-start_number", "0", join(footage, "%05d.jpg"),
        ], Math.max(120_000, duration * 2000), signal);
        const sourceCount = (await readdir(footage)).filter(file => /^\d{5}\.jpg$/.test(file)).length;
        scenes = aligned.flatMap(step => {
          const offset = Math.max(0, Math.round(step.startMs * FPS / 1000));
          const end = Math.min(sourceCount, Math.round(step.endMs * FPS / 1000));
          return end > offset ? [{ step, offset, extracted: end - offset }] : [];
        });
      }
      if (!scenes.length) throw new Error("No browser frames were available for this recording.");
      const captured = scenes.reduce((sum, scene) => sum + scene.extracted, 0);
      const planned = states && targetSeconds ? planDuration(aligned, targetSeconds, true, scenes.map(scene => scene.extracted)).frames : undefined;
      const targetFrames = planned ? planned.reduce((sum, frames) => sum + frames, 0) :
        Math.min(captured, targetSeconds ? Math.round(targetSeconds * FPS) : captured);
      const removable = captured - scenes.length;
      const kept = targetFrames - scenes.length;
      let seen = 0;
      let allocated = 0;
      for (const [index, { step, offset, extracted, playback }] of scenes.entries()) {
        seen += extracted - 1;
        const next = removable ? Math.round(seen * kept / removable) : 0;
        const frames = planned?.[index] ?? (next - allocated + 1);
        allocated = next;
        const fitSeconds = frames / FPS;
        const speed = step.audio ? Math.max(.95, Math.min(1.08, step.audioDurationMs / 1000 / Math.max(.02, fitSeconds - .04))) : 1;
        const lastCompleteWord = step.words.findLast(word => word.endMs <= fitSeconds * speed * 1000);
        const speechCut = step.audioDurationMs / speed > fitSeconds * 1000 && lastCompleteWord
          ? Math.min(fitSeconds, lastCompleteWord.endMs / speed / 1000 + .04) : fitSeconds;
        if (step.audio) {
          const audioSource = join(dir, step.audio);
          const audioOutput = join(assets, step.audio);
          if (speed !== 1 || speechCut < fitSeconds) {

            await execute(process.env.FFMPEG_BIN || "ffmpeg", [
              "-v", "error", "-y", "-i", audioSource, "-af", "atempo=" + speed, "-t", String(speechCut), audioOutput,
            ], 120000, signal);
          } else await copyFile(audioSource, audioOutput);
        }
        const words = step.words.map(word => ({
          ...word, startMs: word.startMs / speed, endMs: word.endMs / speed,
        })).filter(word => word.endMs <= speechCut * 1000);
        const timingScale = frames / extracted;
        const highlights = step.highlights?.map(item => ({
          box: item.box,
          atMs: Math.max(0, item.still ? item.atMs - 500 : item.atMs) * timingScale,
          untilMs: (item.untilMs ?? (item.still ? item.atMs : item.atMs + 400)) * timingScale,
        }));
        props.steps.push({ boundingBox: step.boundingBox, audio: step.audio, words, label: step.label, highlights, frames, sourceFrames: extracted, sourceOffset: offset, frameDirectory, playback });
      }
      signal?.throwIfAborted();
      const serveUrl = await bundle({ entryPoint: join(process.cwd(), "remotion", "index.tsx"), publicDir: assets, outDir: join(work, "bundle") });
      signal?.throwIfAborted();
      const browserExecutable = process.env.CHROMIUM_EXECUTABLE || chromium.executablePath();
      const composition = await selectComposition({ serveUrl, id: "Walkthrough", inputProps: props, browserExecutable });
      signal?.throwIfAborted();
      await renderMedia({
        composition, serveUrl, inputProps: props, codec: "h264", pixelFormat: "yuv420p",
        outputLocation: join(work, "render.mp4"), browserExecutable, cancelSignal,
        concurrency: Math.max(1, Math.min(2, availableParallelism() - 1)), x264Preset: "veryfast",
      });
      {
        const length = String(targetFrames / FPS);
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
