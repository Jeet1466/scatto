import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_VIDEO_SECONDS, MIN_VIDEO_SECONDS } from "./duration";

export async function readTargetSeconds(dir: string): Promise<number | undefined> {
  try {
    const { targetSeconds } = JSON.parse(await readFile(join(dir, "settings.json"), "utf8"));
    if (Number.isInteger(targetSeconds) && targetSeconds >= MIN_VIDEO_SECONDS && targetSeconds <= MAX_VIDEO_SECONDS) return targetSeconds;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
