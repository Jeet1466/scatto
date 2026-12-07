import { FPS, TITLE_FRAMES, type Step } from "./video";

export const MIN_VIDEO_SECONDS = 8;
export const MAX_VIDEO_SECONDS = 600;

export function parseVideoDuration(value: string): number | undefined {
  value = value.trim();
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const mixed = /^(\d+)\s*(?:minutes?|mins?|m)\s+(?:and\s+)?(\d+)\s*(?:seconds?|secs?|s)$/i.exec(value);
  if (mixed) return Number(mixed[1]) * 60 + Number(mixed[2]);
  const unit = /^(\d+(?:\.\d+)?)\s*(minutes?|mins?|m|seconds?|secs?|s)?$/i.exec(value);
  return unit ? Math.round(Number(unit[1]) * (/^m/i.test(unit[2] ?? "") ? 60 : 1)) : undefined;
}

export function briefDuration(brief: string): number | undefined {
  const quantity = "(\\d{1,2}:[0-5]\\d|\\d+(?:\\.\\d+)?\\s*-?\\s*(?:minutes?|mins?|seconds?|secs?)(?:\\s+(?:and\\s+)?\\d+\\s*(?:seconds?|secs?))?)";
  const prefix = new RegExp("(?:target (?:duration|length)|(?:video|total) (?:duration|length)|duration|make (?:it|this(?: video)?|the video)|(?:video|walkthrough) (?:of|lasting|(?:should|must) (?:be|last))|keep (?:it|the video) at)\\s*(?::|=|of|to|about|around|exactly)?\\s*" + quantity, "i");
  const adjective = new RegExp(quantity + "\\s+(?:long\\s+)?(?:video|walkthrough|reel)\\b", "i");
  const match = prefix.exec(brief) ?? adjective.exec(brief);
  return match ? parseVideoDuration(match[1].replace(/-/g, " ")) : undefined;
}

export function footageMs(step: Step) {
  return step.keptRanges?.reduce((total, range) => total + range.endMs - range.startMs, 0) ?? step.endMs - step.startMs;
}

export function planDuration(steps: Step[], seconds: number, narrated = false, weightsOverride?: number[]) {
  const totalFrames = Math.round(seconds * FPS);
  const cardFrames = narrated ? 0 : Math.min(TITLE_FRAMES, Math.round(totalFrames * .1));
  const content = totalFrames - 2 * cardFrames;
  const weights = weightsOverride ?? steps.map(step => Math.sqrt(Math.max(800, footageMs(step))));
  const sum = weights.reduce((a, b) => a + b, 0);
  const minimum = Math.min(FPS, Math.floor(content / steps.length));
  const available = content - minimum * steps.length;
  let assigned = 0;
  let previous = 0;
  const frames = weights.map((weight, i) => {
    assigned += weight;
    const next = i === weights.length - 1 ? available : Math.round(assigned / sum * available);
    const length = next - previous + minimum;
    previous = next;
    return length;
  });
  return { cardFrames, frames, totalFrames };
}
