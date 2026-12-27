/**
 * Maps storyboard beat cues (exact phrases in narration) to word-level TTS timestamps.
 */

const NUM_MAP = {
  zero: '0', one: '1', two: '2', three: '3', four: '4',
  five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
};

function normalizeToken(str) {
  const clean = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return NUM_MAP[clean] || clean;
}

function tokenizeWords(text) {
  return String(text || '')
    .split(/\s+/)
    .map(normalizeToken)
    .filter(Boolean);
}

/**
 * Find the start/end word index of `cue` inside `wordTimings`.
 * Returns { startSec, endSec, matched } or null if not found.
 */
export function findCueTiming(cue, wordTimings, minSearchIdx = 0) {
  const cueTokens = tokenizeWords(cue);
  if (cueTokens.length === 0 || !Array.isArray(wordTimings) || wordTimings.length === 0) {
    return null;
  }

  const timedTokens = wordTimings.map((w) => normalizeToken(w.word));

  // First try searching from minSearchIdx so repeated phrases match in chronological order
  for (const startOffset of [minSearchIdx, 0]) {
    for (let i = startOffset; i <= timedTokens.length - cueTokens.length; i++) {
      let match = true;
      for (let j = 0; j < cueTokens.length; j++) {
        if (timedTokens[i + j] !== cueTokens[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        const first = wordTimings[i];
        const last = wordTimings[i + cueTokens.length - 1];
        return {
          startIndex: i,
          endIndex: i + cueTokens.length - 1,
          startSec: first.startSec,
          endSec: last.endSec,
          matched: true,
        };
      }
    }
  }

  return null;
}

/**
 * Map all beats in a scene to exact startFrame / endFrame using wordTimings.
 */
export function mapBeatsToTimeline(beats, wordTimings, totalDurationSec, fps = 30) {
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  let searchIdx = 0;

  return (beats || []).map((beat, idx) => {
    const found = findCueTiming(beat.cue, wordTimings, searchIdx);
    let startSec;
    let endSec;

    if (found) {
      startSec = found.startSec;
      endSec = found.endSec;
      searchIdx = found.startIndex + 1;
    } else {
      // Proportional fallback only if word-boundary missed a token
      const frac = idx / Math.max(1, beats.length);
      startSec = frac * Math.max(0.5, totalDurationSec - 1.0);
      endSec = startSec + 0.8;
    }

    const durSec = Number(beat.durationSec) > 0 ? Number(beat.durationSec) : Math.max(0.9, endSec - startSec + 0.45);
    const startFrame = Math.max(0, Math.min(totalFrames - 2, Math.round(startSec * fps)));
    const endFrame = Math.max(startFrame + 6, Math.min(totalFrames, Math.round((startSec + durSec) * fps)));

    return {
      ...beat,
      id: beat.id || `beat-${idx + 1}`,
      startSec: Number(startSec.toFixed(3)),
      endSec: Number((endFrame / fps).toFixed(3)),
      startFrame,
      endFrame,
      matchedCue: Boolean(found),
    };
  });
}
