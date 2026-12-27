/**
 * Development-only pipeline diagnostics (never logs API keys or secrets).
 */

export function logVisualDiagnostics(stage, payload) {
  if (process.env.NODE_ENV === 'production') return;
  console.log(`\n[Darpan-VisualDiag:${stage}]`, JSON.stringify(payload, null, 2));
}

export function summarizeSceneVisuals(scene, layout = {}) {
  const actors = scene?.actors || [];
  let structuralParts = 0;
  let organicPaths = 0;

  for (const a of actors) {
    if (a.kind === 'custom-svg') {
      const parts = a.data?.svgParts || [];
      structuralParts += parts.filter((p) => p.tag !== 'text').length;
      organicPaths += parts.filter((p) => p.tag === 'path').length;
    } else if (a.kind === 'schematic') {
      structuralParts += (a.data?.nodes?.length || 0) + (a.data?.links?.length || 0);
    } else if (a.kind !== 'text') {
      structuralParts += 1;
    }
  }

  const bounds = Object.entries(layout).map(([id, b]) => ({
    id,
    x: Math.round(b.x),
    y: Math.round(b.y),
    w: Math.round(b.width),
    h: Math.round(b.height),
    canvasPct: Number((((b.width * b.height) / (1280 * 720)) * 100).toFixed(1)),
  }));

  return {
    sceneId: scene?.id,
    actorCount: actors.length,
    beatCount: (scene?.beats || []).length,
    structuralParts,
    organicPaths,
    bounds,
  };
}
