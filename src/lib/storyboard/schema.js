import { findCueTiming } from './cueMapper.js';
import {
  SAFE_SVG_ATTRS,
  SAFE_SVG_TAGS,
  SUPPORTED_ACTIONS,
  SUPPORTED_ACTOR_KINDS,
  SUPPORTED_COLORS,
  SUPPORTED_ICON_KEYS,
  SUPPORTED_SLOTS,
} from './registry.js';

export function resolveIconKey(iconName) {
  const key = String(iconName || '').toLowerCase().trim();
  if (!key) return null;
  if (SUPPORTED_ICON_KEYS.has(key)) return key;
  return null;
}

export function resolveAsset(actor) {
  if (!actor || typeof actor !== 'object') {
    return { resolved: false, assetType: 'unknown' };
  }
  if (actor.kind === 'icon' || actor.kind === 'layered-svg') {
    const matched = resolveIconKey(actor.icon);
    return { resolved: Boolean(matched), assetType: matched || actor.icon || 'missing' };
  }
  if (actor.kind === 'custom-svg') {
    return { resolved: Array.isArray(actor.data?.svgParts) && actor.data.svgParts.length > 0, assetType: 'custom-svg' };
  }
  return { resolved: SUPPORTED_ACTOR_KINDS.has(actor.kind), assetType: actor.kind };
}

function validateCustomSvgParts(parts, prefix, actorId, errors) {
  if (!Array.isArray(parts) || parts.length === 0) {
    errors.push(`${prefix}: custom-svg actor "${actorId}" must have non-empty data.svgParts.`);
    return;
  }
  for (const part of parts) {
    if (!part || typeof part !== 'object' || !part.id) {
      errors.push(`${prefix}: custom-svg actor "${actorId}" has a part missing "id".`);
      continue;
    }
    if (!SAFE_SVG_TAGS.has(part.tag)) {
      errors.push(`${prefix}: custom-svg actor "${actorId}" part "${part.id}" uses disallowed SVG tag "${part.tag}".`);
    }
    const attrs = part.attrs || {};
    for (const [k, v] of Object.entries(attrs)) {
      if (!SAFE_SVG_ATTRS.has(k)) {
        errors.push(`${prefix}: custom-svg actor "${actorId}" part "${part.id}" uses disallowed attr "${k}".`);
      }
      if (typeof v === 'string' && /javascript:|<script|on\w+=/i.test(v)) {
        errors.push(`${prefix}: custom-svg actor "${actorId}" part "${part.id}" has unsafe attribute value.`);
      }
    }
  }
}

function tokenizeNarration(narration) {
  return String(narration || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => ({ word, startSec: idx * 0.3, endSec: (idx + 1) * 0.3 }));
}

export function validateStoryboard(storyboard, lessonAnalysis = null) {
  const errors = [];
  if (!storyboard || typeof storyboard !== 'object') {
    return { valid: false, errors: ['Storyboard must be a JSON object.'] };
  }
  if (!storyboard.title || typeof storyboard.title !== 'string') {
    errors.push('Missing top-level "title" string.');
  }
  if (!Array.isArray(storyboard.scenes) || storyboard.scenes.length === 0) {
    errors.push('Storyboard must contain a non-empty "scenes" array.');
    return { valid: false, errors };
  }

  const priorActorIds = new Set();
  const domain = String(lessonAnalysis?.domain || '').toLowerCase();
  const topicText = `${lessonAnalysis?.overallTopic || ''} ${storyboard.title || ''}`.toLowerCase();
  const isEntropyOrInfo = /entropy|shannon|information|probability|compression|encoding/i.test(topicText);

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

      if (!SUPPORTED_ACTOR_KINDS.has(actor.kind)) {
        errors.push(`${prefix}: actor "${actor.id}" has unsupported kind "${actor.kind}".`);
      }
      if (actor.slot && !SUPPORTED_SLOTS.has(actor.slot)) {
        errors.push(`${prefix}: actor "${actor.id}" has invalid slot "${actor.slot}".`);
      }
      if (actor.style?.color && !SUPPORTED_COLORS.has(actor.style.color)) {
        errors.push(`${prefix}: actor "${actor.id}" uses unsupported color "${actor.style.color}".`);
      }
      if (actor.kind === 'icon' || actor.kind === 'layered-svg') {
        if (!resolveIconKey(actor.icon)) {
          errors.push(`${prefix}: actor "${actor.id}" requests unsupported icon "${actor.icon}".`);
        } else {
          const iconKey = String(actor.icon || '').toLowerCase();
          const narLower = String(scene.narration || '').toLowerCase();
          if (isEntropyOrInfo && ['atom', 'cell', 'plant-cell', 'animal-cell', 'leaf', 'tree'].includes(iconKey)) {
            errors.push(`${prefix}: actor "${actor.id}" uses unrelated icon "${iconKey}" for an entropy/information lesson.`);
          }
          if (iconKey === 'cpu' && !/cpu|processor|alu|register|hardware|instruction/i.test(narLower)) {
            errors.push(`${prefix}: actor "${actor.id}" uses "cpu" icon even though narration is not about CPU hardware.`);
          }
          if (domain === 'math_cs' && ['atom', 'leaf', 'tree', 'plant-cell'].includes(iconKey) && !/atom|leaf|tree|cell/i.test(narLower)) {
            errors.push(`${prefix}: actor "${actor.id}" uses unrelated science icon "${iconKey}" in a math/CS lesson.`);
          }
        }
      }
      if (actor.kind === 'custom-svg') {
        validateCustomSvgParts(actor.data?.svgParts, prefix, actor.id, errors);
        const nonTextParts = (actor.data?.svgParts || []).filter((p) => p.tag !== 'text');
        const pathParts = nonTextParts.filter((p) => p.tag === 'path');
        if (nonTextParts.length < 6 || pathParts.length < 2) {
          errors.push(
            `${prefix}: custom-svg actor "${actor.id}" is too geometric/simple (${nonTextParts.length} non-text parts, ${pathParts.length} <path> curves). Use at least 6 structural parts including at least 2 organic <path> curves for realistic anatomy/structure instead of plain boxes and circles.`
          );
        }
      }
      if (actor.kind === 'chart') {
        const vals = actor.data?.values;
        if (!Array.isArray(vals) || vals.length === 0 || vals.some((v) => typeof v !== 'number' || Number.isNaN(v))) {
          errors.push(`${prefix}: chart actor "${actor.id}" must have non-empty numeric data.values.`);
        }
      }
      if (actor.kind === 'neural-net') {
        if (!Array.isArray(actor.data?.layers) || actor.data.layers.length < 2) {
          errors.push(`${prefix}: neural-net actor "${actor.id}" must have data.layers (at least 2 layers).`);
        }
      }
      if (actor.kind === 'process-queue') {
        if (!Array.isArray(actor.data?.items) || actor.data.items.length === 0) {
          errors.push(`${prefix}: process-queue actor "${actor.id}" must have non-empty data.items.`);
        }
      }
      if (actor.kind === 'db-table') {
        if (!Array.isArray(actor.data?.columns) || actor.data.columns.length === 0) {
          errors.push(`${prefix}: db-table actor "${actor.id}" must have non-empty data.columns.`);
        }
      }
    }

    // Visual quality gate: prevent icon-only slides and under-animated scenes
    const richKinds = new Set(['custom-svg', 'schematic', 'neural-net', 'process-queue', 'db-table', 'chart', 'array', 'table', 'equation', 'shape']);
    const hasRichVisual = (scene.actors || []).some((a) => richKinds.has(a.kind));
    if (!hasRichVisual && keepIds.length === 0) {
      errors.push(`${prefix}: relies only on generic icons/text. Include a detailed "custom-svg", "schematic", or domain visualizer ("neural-net", "process-queue", "db-table", "chart", "equation").`);
    }

    const wordCount = String(scene.narration || '').split(/\s+/).filter(Boolean).length;
    if (wordCount >= 18 && (scene.beats || []).length < 3) {
      errors.push(`${prefix}: narration has ${wordCount} words but only ${(scene.beats || []).length} beats. Break it into at least 3 progressive visual beats.`);
    }

    const pseudoTimings = tokenizeNarration(scene.narration);
    let lastCueIdx = -1;
    for (const beat of scene.beats || []) {
      const cueWords = String(beat.cue || '').split(/\s+/).filter(Boolean).length;
      if (cueWords > 8) {
        errors.push(`${prefix}: beat "${beat.id || beat.cue}" cue is too long (${cueWords} words). Use a short 2-6 word spoken phrase from narration.`);
      }
      if (!SUPPORTED_ACTIONS.has(beat.action)) {
        errors.push(`${prefix}: beat "${beat.id || beat.cue}" uses unsupported action "${beat.action}".`);
      }
      const cueMatch = beat.cue ? findCueTiming(beat.cue, pseudoTimings, 0) : null;
      if (!cueMatch) {
        errors.push(`${prefix}: beat cue "${beat.cue}" was not found as a contiguous phrase in narration.`);
      } else {
        if (cueMatch.startIndex < lastCueIdx) {
          errors.push(`${prefix}: beat "${beat.id || beat.cue}" cue "${beat.cue}" occurs out of chronological order in narration. Order beats to match spoken sequence.`);
        }
        lastCueIdx = Math.max(lastCueIdx, cueMatch.startIndex);
      }
      if (!Array.isArray(beat.targets) || beat.targets.length === 0) {
        errors.push(`${prefix}: beat "${beat.id || beat.cue}" must have at least one target.`);
      } else {
        for (const tid of beat.targets) {
          const baseId = String(tid).split('.')[0];
          if (!sceneActorIds.has(baseId)) {
            errors.push(`${prefix}: beat "${beat.id || beat.cue}" targets unknown actor "${tid}".`);
          }
        }
      }
      if ((beat.action === 'flow' || beat.action === 'connect' || beat.action === 'trace-path') && beat.params) {
        if (beat.params.fromId && !sceneActorIds.has(String(beat.params.fromId).split('.')[0])) {
          errors.push(`${prefix}: beat "${beat.id || beat.cue}" params.fromId "${beat.params.fromId}" does not exist.`);
        }
        if (beat.params.toId && !sceneActorIds.has(String(beat.params.toId).split('.')[0])) {
          errors.push(`${prefix}: beat "${beat.id || beat.cue}" params.toId "${beat.params.toId}" does not exist.`);
        }
      }
    }

    priorActorIds.clear();
    for (const id of sceneActorIds) {
      priorActorIds.add(id);
    }
  });

  return { valid: errors.length === 0, errors };
}
