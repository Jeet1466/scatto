import { Composition, registerRoot } from "remotion";
import { FPS, HEIGHT, TITLE_FRAMES, VIDEO_FORMATS, WIDTH, type VideoProps } from "../lib/video";
import { WalkthroughVideo } from "./WalkthroughVideo";

const defaults: VideoProps = { steps: [], color: "#7458ef", logo: null, corner: "top-right", intro: "Product tour", outro: "Thanks for watching", host: "your product", style: "Feature Walkthrough", format: "landscape" };

function Root() {
  return <Composition id="Walkthrough" component={WalkthroughVideo} width={WIDTH} height={HEIGHT} fps={FPS}
    defaultProps={defaults} durationInFrames={TITLE_FRAMES * 2}
    calculateMetadata={({ props }) => {
      const { width, height } = VIDEO_FORMATS[props.format] ?? VIDEO_FORMATS.landscape;
      return { width, height, durationInFrames: (props.cardFrames ?? TITLE_FRAMES) * 2 + props.steps.reduce((sum, step) => sum + step.frames, 0) };
    }} />;
}
registerRoot(Root);
