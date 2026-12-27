import React from 'react';
import { Series, useVideoConfig } from 'remotion';
import { WhiteboardScene } from './WhiteboardScene';

function hydrateContinuityActors(scenes) {
  const actorMemory = new Map();
  return scenes.map((scene) => {
    const keepIds = scene?.continuity?.keepIds || [];
    const currentActors = scene?.actors || [];
    const currentIds = new Set(currentActors.map((a) => a.id));
    const hasNewTopTitle = currentActors.some((a) => a.slot === 'top' && a.kind === 'text');

    const hasNewCenterCustomSvg = currentActors.some((a) => a.kind === 'custom-svg' && (!a.slot || a.slot === 'center'));
    const carriedActors = [];
    for (const kid of keepIds) {
      if (!currentIds.has(kid) && actorMemory.has(kid)) {
        const mem = actorMemory.get(kid);
        // Never carry a prior top title if the new scene defines its own top title
        if (hasNewTopTitle && mem.slot === 'top' && mem.kind === 'text') continue;
        // Avoid duplicate bottom captions when a carried center custom-svg sits behind a new center custom-svg
        if (hasNewCenterCustomSvg && mem.kind === 'custom-svg' && (!mem.slot || mem.slot === 'center')) {
          carriedActors.push({ ...mem, label: '' });
        } else {
          carriedActors.push(mem);
        }
      }
    }

    const mergedActors = [...carriedActors, ...currentActors];
    for (const actor of mergedActors) {
      if (actor?.id) actorMemory.set(actor.id, actor);
    }
    return { ...scene, actors: mergedActors };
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
