import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import util from 'util';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mapBeatsToTimeline } from '../src/lib/storyboard/cueMapper.js';

const execFileAsync = util.promisify(execFile);
const FPS = 30;

async function main() {
  const workDir = path.join(process.cwd(), 'public', 'temp', 'collision-demo');
  const publicAudioDir = path.join(process.cwd(), 'public', 'temp');
  fs.mkdirSync(workDir, { recursive: true });

  const narration =
    'Two cars roll toward each other on a track. When they collide, momentum transfers instantly between them, and both cars bounce apart.';

  const mp3Filename = 'collision-demo-audio.mp3';
  const mp3Path = path.join(publicAudioDir, mp3Filename);
  const timingsPath = path.join(workDir, 'timings.json');

  console.log('1. Generating edge-tts audio + WordBoundary timestamps...');
  await execFileAsync('python', [
    path.join(process.cwd(), 'scripts', 'generate_tts_with_timings.py'),
    narration,
    mp3Path,
    timingsPath,
    'en-US-AriaNeural',
  ]);

  const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf-8'));
  const totalDurationSec = timings.durationSec + 0.6;

  const rawScene = {
    id: 'collision-1',
    narration,
    durationSec: totalDurationSec,
    audioFile: `temp/${mp3Filename}`,
    wordTimings: timings.words,
    actors: [
      {
        id: 'title',
        kind: 'text',
        label: 'Elastic Collision & Momentum',
        slot: 'top',
        style: { color: 'navy', size: 'lg' },
      },
      {
        id: 'car_a',
        kind: 'icon',
        icon: 'car',
        label: 'Car A (m₁)',
        slot: 'left',
        style: { color: 'blue', size: 'md' },
      },
      {
        id: 'car_b',
        kind: 'icon',
        icon: 'car',
        label: 'Car B (m₂)',
        slot: 'right',
        style: { color: 'red', size: 'md' },
      },
      {
        id: 'eq_p',
        kind: 'equation',
        label: 'p = m₁v₁ + m₂v₂',
        slot: 'bottom',
        style: { color: 'purple', size: 'md' },
        data: { latex: 'Momentum Conserved:  p = m₁v₁ + m₂v₂' },
      },
    ],
    beats: [
      { id: 'b1', cue: 'Two cars roll', action: 'draw', targets: ['title', 'car_a', 'car_b'], durationSec: 1.0 },
      { id: 'b2', cue: 'toward each other', action: 'move', targets: ['car_a', 'car_b'], durationSec: 1.2 },
      { id: 'b3', cue: 'they collide', action: 'collide', targets: ['car_a', 'car_b'], durationSec: 1.3 },
      { id: 'b4', cue: 'momentum transfers', action: 'write', targets: ['eq_p'], durationSec: 1.2 },
      { id: 'b5', cue: 'bounce apart', action: 'bounce', targets: ['car_a', 'car_b'], durationSec: 1.2 },
    ],
  };

  const mappedBeats = mapBeatsToTimeline(rawScene.beats, timings.words, totalDurationSec, FPS);
  const scene = { ...rawScene, beats: mappedBeats };

  console.log('Mapped beats:');
  for (const b of mappedBeats) {
    console.log(`  ${b.id} (${b.action}) cue="${b.cue}" -> ${b.startSec}s..${b.endSec}s (frames ${b.startFrame}..${b.endFrame}, matched=${b.matchedCue})`);
  }

  console.log('2. Bundling Remotion entry...');
  const bundleLocation = await bundle({
    entryPoint: path.join(process.cwd(), 'src', 'remotion', 'Root.jsx'),
    publicDir: path.join(process.cwd(), 'public'),
  });

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'WhiteboardScene',
    inputProps: { scene },
  });

  const outMp4 = path.join(workDir, 'collision_demo.mp4');
  console.log(`3. Rendering MP4 (${composition.durationInFrames} frames @ ${composition.fps}fps)...`);
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'h264',
    outputLocation: outMp4,
    inputProps: { scene },
  });

  console.log('4. Extracting beat frames for visual inspection...');
  for (const b of mappedBeats) {
    const sampleSec = b.action === 'collide'
      ? ((b.startSec + b.endSec) / 2 + 0.12).toFixed(2)
      : Math.min(totalDurationSec - 0.1, b.startSec + 0.45).toFixed(2);
    const frameOut = path.join(workDir, `frame_${b.id}_${b.action}.png`);
    await execFileAsync('ffmpeg', [
      '-ss',
      String(sampleSec),
      '-i',
      outMp4,
      '-frames:v',
      '1',
      '-y',
      frameOut,
    ]);
  }

  console.log('DONE! Output MP4:', outMp4);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
