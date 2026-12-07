import type { Box } from "./video";

export type SceneLayer = Box & {
  fill?: string;
  border?: string;
  radius?: string;
  opacity?: number;
  text?: string;
  color?: string;
  fontSize?: string;
  fontFamily?: string;
  fontWeight?: string;
  lineHeight?: string;
  align?: "left" | "center" | "right";
  image?: string;
};

export type BrowserScene = {
  atMs: number;
  layers?: SceneLayer[];
  imageFile?: string;
};

export type ScenePlayback = {
  states: BrowserScene[];
  sourceMs: number;
  cues: { atMs: number; x: number; y: number }[];
};
