import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_VIDEO_SECONDS, MIN_VIDEO_SECONDS } from "./duration";

export async function readJobSettings(dir: string) {
  try {
    const { targetSeconds, reuseCapture, refitNarration } = JSON.parse(await readFile(join(dir, "settings.json"), "utf8"));
    return {
      targetSeconds: Number.isInteger(targetSeconds) && targetSeconds >= MIN_VIDEO_SECONDS && targetSeconds <= MAX_VIDEO_SECONDS ? targetSeconds as number : undefined,
      reuseCapture: reuseCapture === true,
      refitNarration: refitNarration === true,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { targetSeconds: undefined, reuseCapture: false, refitNarration: false };
  }
}

export async function readTargetSeconds(dir: string) {
  return (await readJobSettings(dir)).targetSeconds;
}
