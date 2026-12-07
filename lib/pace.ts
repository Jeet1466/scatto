import type { Highlight } from "./video";
export type SceneRange = { startMs: number; endMs: number };

export function tightenScene(duration: number, highlights: Highlight[]): SceneRange[] {
  const actions = [0, ...highlights.map(({ atMs }) => atMs).filter(time => time > 0 && time < duration), duration].sort((a, b) => a - b);
  const ranges: SceneRange[] = [];
  let startMs = 0;
  for (let i = 1; i < actions.length; i++) {
    const gap = actions[i] - actions[i - 1];
    if (gap < 14000) continue;
    const cut = Math.min(gap * .12, 3500);
    const cutStart = actions[i - 1] + Math.max(2700, (gap - cut) / 2);
    ranges.push({ startMs, endMs: cutStart });
    startMs = cutStart + cut;
  }
  ranges.push({ startMs, endMs: duration });
  return ranges;
}

export function remapHighlights(highlights: Highlight[] | undefined, ranges: SceneRange[] | undefined) {
  if (!ranges) return highlights;
  return highlights?.flatMap(highlight => {
    let offset = 0;
    for (const range of ranges) {
      if (highlight.atMs >= range.startMs && highlight.atMs < range.endMs) {
        return [{ ...highlight, atMs: offset + highlight.atMs - range.startMs }];
      }
      offset += range.endMs - range.startMs;
    }
    return [];
  });
}
