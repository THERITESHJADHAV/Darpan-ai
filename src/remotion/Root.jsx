import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { WhiteboardScene } from './WhiteboardScene';
import { ExplainerVideo } from './ExplainerVideo';

const FPS = 30;

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="WhiteboardScene"
        component={WhiteboardScene}
        durationInFrames={180}
        fps={FPS}
        width={1280}
        height={720}
        defaultProps={{ scene: { id: 'demo', narration: '', actors: [], beats: [], wordTimings: [] } }}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(30, Math.round((Number(props?.scene?.durationSec) || 6) * FPS)),
          fps: FPS,
          width: 1280,
          height: 720,
        })}
      />
      <Composition
        id="ExplainerVideo"
        component={ExplainerVideo}
        durationInFrames={300}
        fps={FPS}
        width={1280}
        height={720}
        defaultProps={{ scenes: [] }}
        calculateMetadata={({ props }) => {
          const totalFrames = (props?.scenes || []).reduce(
            (sum, s) => sum + Math.max(30, Math.round((Number(s?.durationSec) || 5) * FPS)),
            0
          );
          return { durationInFrames: Math.max(30, totalFrames), fps: FPS, width: 1280, height: 720 };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
