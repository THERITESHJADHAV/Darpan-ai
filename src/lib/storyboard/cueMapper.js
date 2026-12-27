/**
 * Maps storyboard beat cues to word-level TTS timestamps and aligns
 * authoritative narration text for clean subtitles.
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
 * Falls back to a 3-word prefix/anchor match if Whisper mis-transcribed a single word.
 */
export function findCueTiming(cue, wordTimings, minSearchIdx = 0) {
  const cueTokens = tokenizeWords(cue);
  if (cueTokens.length === 0 || !Array.isArray(wordTimings) || wordTimings.length === 0) {
    return null;
  }

  const timedTokens = wordTimings.map((w) => normalizeToken(w.word));

  // 1. Exact contiguous match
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
        return {
          startIndex: i,
          endIndex: i + cueTokens.length - 1,
          startSec: wordTimings[i].startSec,
          endSec: wordTimings[i + cueTokens.length - 1].endSec,
          matched: true,
        };
      }
    }
  }

  // 2. Partial anchor match (at least 2 contiguous tokens) for resilience against Whisper typos
  const anchorLen = Math.min(3, cueTokens.length);
  if (anchorLen >= 2) {
    for (let start = 0; start <= cueTokens.length - anchorLen; start++) {
      const sub = cueTokens.slice(start, start + anchorLen);
      for (let i = minSearchIdx; i <= timedTokens.length - anchorLen; i++) {
        let ok = true;
        for (let j = 0; j < anchorLen; j++) {
          if (timedTokens[i + j] !== sub[j]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          return {
            startIndex: i,
            endIndex: Math.min(wordTimings.length - 1, i + cueTokens.length - 1),
            startSec: wordTimings[i].startSec,
            endSec: wordTimings[Math.min(wordTimings.length - 1, i + anchorLen - 1)].endSec,
            matched: true,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Align original narration words to Whisper timestamps so subtitles always show
 * accurate spelling (never Whisper mis-transcriptions like "paws" for "pores").
 */
export function alignNarrationWords(narration, wordTimings, totalDurationSec) {
  const origWords = String(narration || '').split(/\s+/).filter(Boolean);
  if (origWords.length === 0) return [];
  if (!Array.isArray(wordTimings) || wordTimings.length === 0) {
    const step = totalDurationSec / origWords.length;
    return origWords.map((word, i) => ({
      word,
      startSec: Number((i * step).toFixed(3)),
      endSec: Number(((i + 1) * step).toFixed(3)),
    }));
  }

  const timedNorm = wordTimings.map((w) => normalizeToken(w.word));
  const result = [];
  let cursor = 0;

  for (let i = 0; i < origWords.length; i++) {
    const target = normalizeToken(origWords[i]);
    let foundIdx = -1;
    for (let j = cursor; j < Math.min(timedNorm.length, cursor + 4); j++) {
      if (timedNorm[j] === target) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx !== -1) {
      result.push({
        word: origWords[i],
        startSec: wordTimings[foundIdx].startSec,
        endSec: wordTimings[foundIdx].endSec,
      });
      cursor = foundIdx + 1;
    } else {
      const approxIdx = Math.min(wordTimings.length - 1, Math.round((i / origWords.length) * wordTimings.length));
      result.push({
        word: origWords[i],
        startSec: wordTimings[approxIdx].startSec,
        endSec: wordTimings[approxIdx].endSec,
      });
      cursor = Math.min(wordTimings.length, cursor + 1);
    }
  }
  return result;
}

export function mapBeatsToTimeline(beats, wordTimings, totalDurationSec, fps = 30, narration = '') {
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  let searchIdx = 0;

  // Precompute sentence spans for sentence-level fallback alignment
  const sentences = String(narration || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (beats || []).map((beat, idx) => {
    const found = findCueTiming(beat.cue, wordTimings, searchIdx);
    let startSec;
    let endSec;
    let fallbackReason = null;

    if (found) {
      startSec = found.startSec;
      endSec = found.endSec;
      searchIdx = found.startIndex + 1;
    } else {
      // Sentence-level alignment fallback before proportional fallback
      const sentIdx = sentences.findIndex((s) => s.toLowerCase().includes(String(beat.cue || '').toLowerCase()));
      if (sentIdx !== -1 && sentences.length > 0 && wordTimings.length > 0) {
        const sentStartFrac = sentIdx / sentences.length;
        const sentEndFrac = (sentIdx + 1) / sentences.length;
        startSec = sentStartFrac * Math.max(0.5, totalDurationSec - 0.8);
        endSec = sentEndFrac * Math.max(0.8, totalDurationSec - 0.5);
        fallbackReason = `sentence-level-alignment (sentence ${sentIdx + 1}/${sentences.length})`;
      } else {
        const frac = idx / Math.max(1, beats.length);
        startSec = frac * Math.max(0.5, totalDurationSec - 1.2);
        endSec = startSec + 1.0;
        fallbackReason = 'proportional-fallback (cue not matched in wordTimings or sentences)';
      }
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[cueMapper] Beat "${beat.id || beat.cue}" fallback: ${fallbackReason}`);
      }
    }

    const durSec = Number(beat.durationSec) > 0 ? Number(beat.durationSec) : Math.max(1.1, endSec - startSec + 0.6);
    const startFrame = Math.max(0, Math.min(totalFrames - 2, Math.round(startSec * fps)));
    const endFrame = Math.max(startFrame + 8, Math.min(totalFrames, Math.round((startSec + durSec) * fps)));

    return {
      ...beat,
      id: beat.id || `beat-${idx + 1}`,
      startSec: Number(startSec.toFixed(3)),
      endSec: Number((endFrame / fps).toFixed(3)),
      startFrame,
      endFrame,
      matchedCue: Boolean(found),
      fallbackReason,
    };
  });
}
