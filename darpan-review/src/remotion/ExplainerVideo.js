import React from 'react';
import { Series, useVideoConfig } from 'remotion';
import { WhiteboardScene } from './WhiteboardScene';

function hydrateContinuityActors(scenes) {
  const actorMemory = new Map();
  return scenes.map((scene) => {
    const keepIds = scene?.continuity?.keepIds || [];
    const currentActors = scene?.actors || [];
    const currentIds = new Set(currentActors.map((a) => a.id));

    const carriedActors = [];
    for (const kid of keepIds) {
      if (!currentIds.has(kid) && actorMemory.has(kid)) {
        carriedActors.push(actorMemory.get(kid));
      }
    }

    const mergedActors = [...carriedActors, ...currentActors];
    for (const actor of mergedActors) {
      if (actor?.id) {
        actorMemory.set(actor.id, actor);
      }
    }

    return {
      ...scene,
      actors: mergedActors,
    };
  });
}

export const ExplainerVideo = ({ scenes = [] }) => {
  const { fps } = useVideoConfig();
  const hydratedScenes = hydrateContinuityActors(scenes);

  return (
    <Series>
      {hydratedScenes.map((scene, index) => {
        const durSec = Number(scene?.durationSec) || 5;
        const durationInFrames = Math.max(30, Math.round(durSec * fps));
        return (
          <Series.Sequence key={scene?.id || index} durationInFrames={durationInFrames}>
            <WhiteboardScene scene={scene} />
          </Series.Sequence>
        );
      })}
    </Series>
  );
};
