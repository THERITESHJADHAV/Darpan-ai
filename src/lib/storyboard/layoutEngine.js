/**
 * Deterministic 1280x720 whiteboard layout engine.
 * Converts semantic slots and relations into non-overlapping bounding boxes.
 */

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const SAFE_MARGIN = 40;
export const MIN_TEXT_SIZE = 32;

const SIZE_PRESETS = {
  sm: { width: 170, height: 125 },
  md: { width: 240, height: 170 },
  lg: { width: 340, height: 230 },
};

const SLOT_CENTERS = {
  center: { cx: 640, cy: 366 },
  left: { cx: 250, cy: 360 },
  right: { cx: 1030, cy: 360 },
  top: { cx: 640, cy: 72 },
  bottom: { cx: 640, cy: 505 },
  'top-left': { cx: 260, cy: 175 },
  'top-right': { cx: 1020, cy: 175 },
  'bottom-left': { cx: 260, cy: 480 },
  'bottom-right': { cx: 1020, cy: 480 },
};

function clampBox(box, hasTopTitle = false) {
  const minTop = hasTopTitle ? 132 : SAFE_MARGIN;
  const maxW = CANVAS_WIDTH - SAFE_MARGIN * 2;
  const maxH = CANVAS_HEIGHT - minTop - 96; // Reserve bottom strip for single-line kinetic captions
  const width = Math.min(box.width, maxW);
  const height = Math.min(box.height, maxH);
  const x = Math.max(SAFE_MARGIN, Math.min(box.x, CANVAS_WIDTH - SAFE_MARGIN - width));
  const y = Math.max(minTop, Math.min(box.y, CANVAS_HEIGHT - 96 - height));
  return { x, y, width, height };
}

function boxesOverlap(a, b, padding = 16) {
  return (
    a.x < b.x + b.width + padding &&
    a.x + a.width + padding > b.x &&
    a.y < b.y + b.height + padding &&
    a.y + a.height + padding > b.y
  );
}

/**
 * Compute layout boxes for all actors in a scene.
 * Returns a map: { [actorId]: { x, y, width, height, cx, cy, fontSize } }
 */
export function computeSceneLayout(actors = []) {
  const placed = {};
  const sequenceActors = actors.filter((a) => a.slot === 'sequence');
  const cycleActors = actors.filter((a) => a.slot === 'cycle');

  actors.forEach((actor) => {
    const sizeKey = actor.style?.size || 'md';
    let { width, height } = SIZE_PRESETS[sizeKey] || SIZE_PRESETS.md;
    let fontSize = MIN_TEXT_SIZE;

    if (actor.kind === 'text') {
      const charCount = (actor.label || '').length;
      width = Math.min(1060, Math.max(280, charCount * 24 + 60));
      height = charCount > 44 ? 105 : 64;
      fontSize = Math.max(MIN_TEXT_SIZE, sizeKey === 'lg' ? 42 : 34);
    } else if (actor.kind === 'equation') {
      width = Math.min(760, Math.max(280, (actor.data?.latex || actor.label || '').length * 24 + 60));
      height = 96;
      fontSize = 40;
    } else if (actor.kind === 'chart' || actor.kind === 'table') {
      width = 580;
      height = 310;
    } else if (actor.kind === 'neural-net') {
      width = 780;
      height = 390;
    } else if (actor.kind === 'schematic') {
      width = 860;
      height = 410;
    } else if (actor.kind === 'process-queue') {
      width = 390;
      height = 170;
    } else if (actor.kind === 'db-table') {
      width = 430;
      height = 240;
    } else if (actor.kind === 'custom-svg') {
      const isCenter = !actor.slot || actor.slot === 'center';
      width = isCenter ? 1040 : 540;
      height = isCenter ? 440 : 380;
    } else if (actor.kind === 'array') {
      const count = Array.isArray(actor.data?.items) ? actor.data.items.length : 5;
      width = Math.min(980, Math.max(460, count * 124));
      height = 160;
    }

    let x;
    let y;

    if (actor.relation && placed[actor.relation.targetId]) {
      const ref = placed[actor.relation.targetId];
      const gap = 28;
      switch (actor.relation.type) {
        case 'above':
          x = ref.cx - width / 2;
          y = ref.y - height - gap;
          break;
        case 'below':
          x = ref.cx - width / 2;
          y = ref.y + ref.height + gap;
          break;
        case 'left-of':
          x = ref.x - width - gap;
          y = ref.cy - height / 2;
          break;
        case 'right-of':
          x = ref.x + ref.width + gap;
          y = ref.cy - height / 2;
          break;
        default:
          x = ref.cx - width / 2;
          y = ref.cy - height / 2;
      }
    } else if (actor.slot === 'sequence' && sequenceActors.length > 0) {
      const idx = sequenceActors.findIndex((a) => a.id === actor.id);
      const count = sequenceActors.length;
      const usableW = CANVAS_WIDTH - SAFE_MARGIN * 2;
      const stepW = usableW / count;
      x = SAFE_MARGIN + idx * stepW + (stepW - width) / 2;
      y = 330 - height / 2;
    } else if (actor.slot === 'cycle' && cycleActors.length > 0) {
      const idx = cycleActors.findIndex((a) => a.id === actor.id);
      const angle = (idx / cycleActors.length) * Math.PI * 2 - Math.PI / 2;
      const rx = 310;
      const ry = 175;
      x = 640 + Math.cos(angle) * rx - width / 2;
      y = 330 + Math.sin(angle) * ry - height / 2;
    } else {
      const anchor = SLOT_CENTERS[actor.slot] || SLOT_CENTERS.center;
      x = anchor.cx - width / 2;
      y = anchor.cy - height / 2;
    }

    const isTopTitle = actor.slot === 'top' && actor.kind === 'text';
    const hasTopTitle = !isTopTitle && actors.some((a) => a.slot === 'top' && a.kind === 'text');
    let box = clampBox({ x, y, width, height }, hasTopTitle);

    // Resolve any overlap with already-placed actors by nudging vertically/horizontally
    let attempts = 0;
    while (
      attempts < 12 &&
      Object.values(placed).some((other) => boxesOverlap(box, other, 18))
    ) {
      const shiftY = attempts % 2 === 0 ? 52 : -52;
      box = clampBox({ ...box, y: box.y + shiftY * (Math.floor(attempts / 2) + 1) }, hasTopTitle);
      attempts++;
    }

    placed[actor.id] = {
      ...box,
      cx: box.x + box.width / 2,
      cy: box.y + box.height / 2,
      fontSize,
    };
  });

  return placed;
}
