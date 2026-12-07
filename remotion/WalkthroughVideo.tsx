import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { RecreatedBrowser } from "./RecreatedBrowser";
import { FPS, HEIGHT, TITLE_FRAMES, WIDTH, browserWindowWidth, type VideoProps, type VideoStep } from "../lib/video";

function Card({ title, color, host }: { title: string; color: string; host: string }) {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const progress = spring({ frame, fps: FPS, config: { damping: 18 } });
  return <AbsoluteFill style={{ background: "linear-gradient(155deg,#0c1424," + color + ")", color: "#fff", justifyContent: "center", alignItems: "center", fontFamily: "Arial", padding: width * .08 }}>
    <div style={{ textAlign: "center", opacity: progress, transform: "translateY(" + (1 - progress) * 48 + "px)" }}>
      <div style={{ fontSize: Math.round(width * .056), fontWeight: 800, lineHeight: 1.05, marginBottom: 32, overflowWrap: "anywhere" }}>{title}</div>
      <div style={{ opacity: .75, fontSize: Math.round(width * .024) }}>{host}</div>
    </div>
  </AbsoluteFill>;
}

function Scene({ step, index, color, host, title, closing }: { step: VideoStep; index: number; color: string; host: string; title: string; closing?: string }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tall = height > width;
  const time = frame * 1000 / FPS;
  const current = step.highlights?.findLast(item => time >= item.atMs && time < (item.untilMs ?? item.atMs + 400));
  const box = current?.box ?? (time < 150 ? step.boundingBox : null);
  const emphasis = box ? interpolate(time - (current?.atMs ?? 0), [0, 100], [.65, 1], { extrapolateRight: "clamp" }) : 0;
  const windowWidth = browserWindowWidth(width, height);
  const windowHeight = windowWidth * HEIGHT / WIDTH;
  const windowTop = tall ? height * .25 : height * .13;
  const sourceFrame = Math.round(frame * (step.sourceFrames - 1) / Math.max(1, step.frames - 1));
  const frameFile = String(sourceFrame + (step.sourceOffset ?? 0)).padStart(5, "0");
  const active = step.words.findIndex(word => time >= word.startMs && time < word.endMs);
  const recent = step.words.reduce((last, word, i) => time >= word.startMs ? i : last, 0);
  const first = Math.floor((active < 0 ? recent : active) / (tall ? 5 : 7)) * (tall ? 5 : 7);
  const showCaption = step.words.length > 0 && time <= step.words.at(-1)!.endMs + 500;
  return <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 28%, " + color + "66, #0c1424 68%)", overflow: "hidden", color: "#fff", fontFamily: "Arial" }}>
    <div style={{ position: "absolute", left: (width - windowWidth) / 2, top: tall ? height * .13 : height * .025, width: windowWidth }}>
      <div style={{ color: "#aebbd1", letterSpacing: 4, textTransform: "uppercase", fontSize: tall ? 26 : 20, marginBottom: 10, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{closing && frame > step.frames - FPS ? closing : title}</div>
      <div style={{ fontSize: tall ? 47 : 42, fontWeight: 800, lineHeight: 1.07, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{step.label || "Step " + (index + 1)}</div>
    </div>
    <div style={{ position: "absolute", left: (width - windowWidth) / 2, top: windowTop, width: windowWidth, borderRadius: 18, overflow: "hidden", background: "#e7edf5", boxShadow: "0 25px 70px #02061799" }}>
      <div style={{ height: 34, background: "#18243a", padding: "0 15px", display: "flex", gap: 8, alignItems: "center" }}>
        {["#ff897f", "#f7c36b", "#72d8b4"].map(dot => <span key={dot} style={{ width: 8, height: 8, borderRadius: "50%", background: dot }} />)}
        <span style={{ color: "#c2cee0", marginLeft: 10, fontSize: 16 }}>{host}</span>
      </div>
      <div style={{ position: "relative", width: windowWidth, height: windowHeight, overflow: "hidden" }}>
        {step.playback ? <RecreatedBrowser playback={step.playback} frames={step.frames} width={windowWidth} color={color} /> :
          <Img src={staticFile(step.frameDirectory + "/" + frameFile + ".jpg")} style={{ display: "block", width: "100%", height: "100%" }} />}
        {!step.playback && box && <div style={{ position: "absolute", opacity: emphasis, left: box.x / WIDTH * 100 + "%", top: box.y / HEIGHT * 100 + "%", width: box.width / WIDTH * 100 + "%", height: box.height / HEIGHT * 100 + "%", outline: "4px solid " + color, borderRadius: 7, boxShadow: "0 0 0 2px #fff, 0 0 25px " + color }} />}
      </div>
    </div>
    {showCaption && <div style={{ position: "absolute", top: windowTop + windowHeight + (tall ? 84 : 55), left: (width - windowWidth) / 2, width: windowWidth, boxSizing: "border-box", borderLeft: "6px solid " + color, background: "#1b2940", color: "#fff", padding: "15px 25px", borderRadius: 12, fontSize: tall ? 48 : 39, fontWeight: 700, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
      {step.words.slice(first, first + (tall ? 5 : 7)).map((word, i) => <span key={first + i} style={first + i === active ? { textDecoration: "underline", textDecorationColor: "#a8ccff", textUnderlineOffset: 6 } : undefined}>{word.text}</span>)}
    </div>}
    {step.audio && <Audio src={staticFile(step.audio)} />}
  </AbsoluteFill>;
}

export function WalkthroughVideo({ steps, color, logo, corner, intro, outro, host, cardFrames = TITLE_FRAMES }: VideoProps) {
  let offset = cardFrames;
  const title = intro || host;
  return <AbsoluteFill>
    {cardFrames > 0 && <Sequence durationInFrames={cardFrames}><Card title={title} color={color} host={host} /></Sequence>}
    {steps.map((step, index) => {
      const from = offset;
      offset += step.frames;
      return <Sequence key={from} from={from} durationInFrames={step.frames}><Scene step={step} index={index} color={color} host={host} title={title} closing={cardFrames === 0 && index === steps.length - 1 ? outro : undefined} /></Sequence>;
    })}
    {cardFrames > 0 && <Sequence from={offset} durationInFrames={cardFrames}><Card title={outro || "Thanks for watching"} color={color} host={host} /></Sequence>}
    {logo && <Img src={staticFile(logo)} style={{ position: "absolute", maxWidth: 150, maxHeight: 68, objectFit: "contain", [corner.startsWith("top") ? "top" : "bottom"]: 24, [corner.endsWith("left") ? "left" : "right"]: 26 }} />}
  </AbsoluteFill>;
}
