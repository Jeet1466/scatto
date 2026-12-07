import type { ScenePlayback } from "./browser-scene";
export type Box = { x: number; y: number; width: number; height: number };
export type Highlight = { atMs: number; box: Box; untilMs?: number; still?: string };
export type RecordedAction = { atMs: number; box: Box; label: string; kind: string; nextHeading?: string };
export type Step = {
  narration: string;
  label?: string;
  startMs: number;
  endMs: number;
  boundingBox: Box | null;
  highlights?: Highlight[];
  keptRanges?: { startMs: number; endMs: number }[];
};
export type AlignedStep = Step & {
  freezeHoldMs: number;
  audioDurationMs: number;
  audio: string;
  words: { text: string; startMs: number; endMs: number }[];
};
export const GUIDED_LIMIT_MS = 5 * 60_000;
export const GUIDED_STYLE = "Guided Walkthrough";
export const GUIDED_RECORDING_STATUS = "Recording Walkthrough";
export const DELETABLE_JOB_STATUSES = ["Completed", "Failed", "Cancelled"];
export const ACTIVE_JOB_STATUSES = ["Recording Browser", "Waiting for Login", GUIDED_RECORDING_STATUS, "Generating Voiceover", "Rendering Video"];
export const FPS = 25;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const TITLE_FRAMES = FPS * 3;
export const VIDEO_FORMATS = {
  landscape: { label: "Landscape · 16:9", width: 1920, height: 1080 },
  vertical: { label: "Phone, Reels & Shorts · 9:16", width: 1080, height: 1920 },
  square: { label: "Square · 1:1", width: 1080, height: 1080 },
} as const;
export type VideoFormat = keyof typeof VIDEO_FORMATS;
export function browserWindowWidth(width: number, height: number) {
  return Math.floor(Math.min(width * (height > width ? .91 : .88), height * .685 * WIDTH / HEIGHT) / 2) * 2;
}
export function isVideoFormat(value: string): value is VideoFormat {
  return Object.hasOwn(VIDEO_FORMATS, value);
}
export type VideoStep = Pick<AlignedStep, "boundingBox" | "audio" | "words" | "label" | "highlights"> & { frames: number; sourceFrames: number; sourceOffset?: number; frameDirectory: string; playback?: ScenePlayback };
export type VideoProps = {
  steps: VideoStep[];
  cardFrames?: number;
  color: string;
  logo: string | null;
  corner: string;
  intro: string;
  outro: string;
  host: string;
  style: string;
  format: VideoFormat;
};
