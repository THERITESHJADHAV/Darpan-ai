import { findCueTiming } from './cueMapper.js';

export const ALLOWED_ACTOR_KINDS = new Set([
  'icon',
  'layered-svg',
  'shape',
  'text',
  'chart',
  'table',
  'equation',
  'flow-node',
  'array',
  'group',
]);

export const ALLOWED_SLOTS = new Set([
  'center',
  'left',
  'right',
  'top',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'sequence',
  'cycle',
]);

export const ALLOWED_ACTIONS = new Set([
  'draw',
  'appear',
  'write',
  'move',
  'collide',
  'bounce',
  'grow',
  'shrink',
  'split',
  'merge',
  'shatter',
  'rotate',
  'orbit',
  'flow',
  'connect',
  'transform',
  'highlight',
  'cross-out',
  'count-up',
  'plot',
  'swap',
  'compare',
  'camera-focus',
  'exit',
]);

export const KNOWN_ICONS = new Set([
  'car',
  'vehicle',
  'tree',
  'sun',
  'leaf',
  'plant',
  'client',
  'person',
  'user',
  'server',
  'database',
  'cloud',
  'planet',
  'cell',
  'atom',
  'gear',
  'neuron',
  'lock',
  'book',
]);

/**
 * Resolve whether an icon key maps to a known bundled SVG asset.
 */
export function resolveAsset(actor) {
  if (!actor || typeof actor !== 'object') {
    return { resolved: false, assetType: 'unknown', fallback: true };
  }
  if (actor.kind === 'icon' || actor.kind === 'layered-svg') {
    const key = String(actor.icon || actor.label || '').toLowerCase();
    const matched = [...KNOWN_ICONS].find((k) => key.includes(k));
    if (matched) {
      return { resolved: true, assetType: matched, fallback: false };
    }
    return { resolved: false, assetType: 'labeled-shape-fallback', fallback: true };
  }
  return { resolved: true, assetType: actor.kind, fallback: false };
}

function tokenizeNarrationForValidation(narration) {
  return String(narration || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => ({ word, startSec: idx * 0.3, endSec: (idx + 1) * 0.3 }));
}

/**
 * Validate a complete storyboard against the structured schema.
 * Returns { valid: boolean, errors: string[] }.
 */
export function validateStoryboard(storyboard) {
  const errors = [];

  if (!storyboard || typeof storyboard !== 'object') {
    return { valid: false, errors: ['Storyboard must be a JSON object.'] };
  }
  if (!storyboard.title || typeof storyboard.title !== 'string') {
    errors.push('Missing or invalid top-level "title" string.');
  }
  if (!Array.isArray(storyboard.scenes) || storyboard.scenes.length === 0) {
    errors.push('Storyboard must contain a non-empty "scenes" array.');
    return { valid: false, errors };
  }

  const priorActorIds = new Set();

  storyboard.scenes.forEach((scene, sIdx) => {
    const prefix = `Scene[${sIdx}] (${scene?.id || 'unnamed'})`;
    if (!scene || typeof scene !== 'object') {
      errors.push(`${prefix}: must be an object.`);
      return;
    }
    if (!scene.narration || typeof scene.narration !== 'string' || scene.narration.trim().length < 5) {
      errors.push(`${prefix}: missing valid "narration".`);
    }
    if (!Array.isArray(scene.actors) || scene.actors.length === 0) {
      errors.push(`${prefix}: must define at least one actor.`);
    }
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) {
      errors.push(`${prefix}: must define at least one beat.`);
    }

    const sceneActorIds = new Set();
    const keepIds = Array.isArray(scene.continuity?.keepIds) ? scene.continuity.keepIds : [];
    for (const kid of keepIds) {
      if (!priorActorIds.has(kid)) {
        errors.push(`${prefix}: continuity.keepIds references "${kid}" which did not exist in prior scenes.`);
      } else {
        sceneActorIds.add(kid);
      }
    }

    for (const actor of scene.actors || []) {
      if (!actor.id) {
        errors.push(`${prefix}: actor missing "id".`);
        continue;
      }
      sceneActorIds.add(actor.id);
      if (!ALLOWED_ACTOR_KINDS.has(actor.kind)) {
        errors.push(`${prefix}: actor "${actor.id}" has unsupported kind "${actor.kind}".`);
      }
      if (actor.slot && !ALLOWED_SLOTS.has(actor.slot)) {
        errors.push(`${prefix}: actor "${actor.id}" has invalid slot "${actor.slot}".`);
      }
      if (actor.kind === 'chart') {
        const vals = actor.data?.values;
        if (!Array.isArray(vals) || vals.length === 0 || vals.some((v) => typeof v !== 'number' || Number.isNaN(v))) {
          errors.push(`${prefix}: chart actor "${actor.id}" must have non-empty numeric data.values.`);
        }
      }
      if (actor.kind === 'array') {
        if (!Array.isArray(actor.data?.items) || actor.data.items.length === 0) {
          errors.push(`${prefix}: array actor "${actor.id}" must have non-empty data.items.`);
        }
      }
    }

    const pseudoTimings = tokenizeNarrationForValidation(scene.narration);
    for (const beat of scene.beats || []) {
      if (!ALLOWED_ACTIONS.has(beat.action)) {
        errors.push(`${prefix}: beat "${beat.id || beat.cue}" uses unsupported action "${beat.action}".`);
      }
      if (!beat.cue || !findCueTiming(beat.cue, pseudoTimings, 0)) {
        errors.push(`${prefix}: beat cue "${beat.cue}" was not found as a contiguous phrase in narration.`);
      }
      if (!Array.isArray(beat.targets) || beat.targets.length === 0) {
        errors.push(`${prefix}: beat "${beat.id || beat.cue}" must have at least one target.`);
      } else {
        for (const tid of beat.targets) {
          if (!sceneActorIds.has(tid)) {
            errors.push(`${prefix}: beat "${beat.id || beat.cue}" targets unknown actor "${tid}".`);
          }
        }
      }
      if ((beat.action === 'flow' || beat.action === 'connect') && beat.params) {
        if (beat.params.fromId && !sceneActorIds.has(beat.params.fromId)) {
          errors.push(`${prefix}: beat "${beat.id || beat.cue}" params.fromId "${beat.params.fromId}" does not exist.`);
        }
        if (beat.params.toId && !sceneActorIds.has(beat.params.toId)) {
          errors.push(`${prefix}: beat "${beat.id || beat.cue}" params.toId "${beat.params.toId}" does not exist.`);
        }
      }
    }

    // Track actors available for next scene
    priorActorIds.clear();
    for (const id of sceneActorIds) {
      priorActorIds.add(id);
    }
  });

  return { valid: errors.length === 0, errors };
}
