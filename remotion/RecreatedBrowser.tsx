import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { SceneLayer, ScenePlayback } from "../lib/browser-scene";
import { FPS, HEIGHT, WIDTH } from "../lib/video";

function BrowserLayer({ layer }: { layer: SceneLayer }) {
  const style = {
    position: "absolute" as const, left: layer.x, top: layer.y, width: layer.width, height: layer.height,
    boxSizing: "border-box" as const, border: layer.border, borderRadius: layer.radius, backgroundColor: layer.fill,
    opacity: layer.opacity, color: layer.color, fontSize: layer.fontSize, fontWeight: layer.fontWeight,
    fontFamily: layer.fontFamily, lineHeight: layer.lineHeight, textAlign: layer.align,
  };
  if (layer.image?.startsWith("data:image/png;base64,")) return <Img src={layer.image} style={style} />;
  return <div style={{ ...style, whiteSpace: layer.text ? "pre-wrap" : undefined }}>{layer.text}</div>;
}

export function RecreatedBrowser({ playback, frames, width, color }: { playback: ScenePlayback; frames: number; width: number; color: string }) {
  const frame = useCurrentFrame();
  const elapsed = frame * 1000 / FPS;
  const scale = width / WIDTH;
  const lastMs = Math.max(0, (frames - 1) * 1000 / FPS);
  const timelineTime = (source: number) => Math.min(lastMs, source / playback.sourceMs * lastMs * .9);
  const stateIndex = Math.max(0, playback.states.findLastIndex(state => timelineTime(state.atMs) <= elapsed));
  const state = playback.states[stateIndex];
  const entered = elapsed - timelineTime(state.atMs);
  const opacity = stateIndex === 0 || state.imageFile ? 1 : interpolate(entered, [0, 110], [.78, 1], { extrapolateRight: "clamp" });
  const cueIndex = playback.cues.findIndex(cue => timelineTime(cue.atMs) > elapsed);
  const next = cueIndex < 0 ? undefined : playback.cues[cueIndex];
  const previous = playback.cues[cueIndex < 0 ? playback.cues.length - 1 : cueIndex - 1];
  const from = previous ?? (next ? { x: next.x + 65, y: next.y + 75 } : undefined);
  const progress = next ? interpolate(elapsed, [timelineTime(next.atMs) - 350, timelineTime(next.atMs)], [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const ease = progress * progress * (3 - 2 * progress);
  const x = from ? from.x + (next ? (next.x - from.x) * ease : 0) : 0;
  const y = from ? from.y + (next ? (next.y - from.y) * ease : 0) : 0;
  const clickAge = previous ? elapsed - timelineTime(previous.atMs) : Infinity;
  const press = clickAge >= 0 && clickAge < 220;
  return <AbsoluteFill style={{ overflow: "hidden", background: "#fff" }}>
    <div style={{ position: "absolute", width: WIDTH, height: HEIGHT, transform: "scale(" + scale + ")", transformOrigin: "top left" }}>
      <AbsoluteFill key={stateIndex} style={{ opacity }}>
        {state.imageFile ? <Img src={staticFile(state.imageFile)} style={{ width: WIDTH, height: HEIGHT, display: "block" }} /> :
          state.layers?.map((layer, i) => <BrowserLayer key={i} layer={layer} />)}
      </AbsoluteFill>
      {from && <div style={{ position: "absolute", left: x, top: y, pointerEvents: "none", transform: press ? "scale(.86)" : undefined, transformOrigin: "top left" }}>
        {press && <div style={{ position: "absolute", border: "4px solid " + color, borderRadius: "50%", width: 33 + clickAge / 6, height: 33 + clickAge / 6, transform: "translate(-50%, -50%)", opacity: 1 - clickAge / 220 }} />}
        <svg width="38" height="45" viewBox="0 0 35 40" style={{ position: "relative", filter: "drop-shadow(0 3px 4px #17203388)" }}>
          <path d="M4 3 L30 24 L18 25 L13 36 Z" fill="white" stroke="#111c32" strokeWidth="2.7" />
        </svg>
      </div>}
    </div>
  </AbsoluteFill>;
}
