import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import util from 'util';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mapBeatsToTimeline } from '../src/lib/storyboard/cueMapper.js';
import { validateStoryboard } from '../src/lib/storyboard/schema.js';

const execFileAsync = util.promisify(execFile);
const FPS = 30;

const TEST_CASES = [
  {
    name: '1_tree_photosynthesis',
    storyboard: {
      title: 'Tree Growth & Photosynthesis',
      scenes: [
        {
          id: 'tree-grow',
          meaning: 'A tree grows roots, trunk, branches, and canopy.',
          narration: 'A young tree grows tall, extending its trunk and leafy canopy.',
          continuity: { keepIds: [] },
          actors: [
            { id: 'title_1', kind: 'text', label: 'How a Tree Grows', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'tree_1', kind: 'layered-svg', icon: 'tree', label: 'Oak Tree', slot: 'center', style: { color: 'green', size: 'lg' } },
          ],
          beats: [
            { id: 'b1', cue: 'young tree', action: 'draw', targets: ['title_1'] },
            { id: 'b2', cue: 'grows tall', action: 'grow', targets: ['tree_1'], durationSec: 2.8 },
          ],
        },
        {
          id: 'tree-photo',
          meaning: 'The same tree uses sunlight and water for photosynthesis.',
          narration: 'Then sunlight hits the leaves while water flows up the trunk to produce glucose.',
          continuity: { keepIds: ['tree_1'] },
          actors: [
            { id: 'sun_1', kind: 'icon', icon: 'sun', label: 'Sunlight', slot: 'top-left', style: { color: 'orange', size: 'sm' } },
            { id: 'water_1', kind: 'text', label: 'H₂O (Water)', slot: 'bottom-left', style: { color: 'blue', size: 'sm' } },
            { id: 'eq_photo', kind: 'equation', label: 'Glucose + O₂', slot: 'right', style: { color: 'green', size: 'md' }, data: { latex: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂' } },
          ],
          beats: [
            { id: 'b3', cue: 'sunlight hits', action: 'flow', targets: ['sun_1', 'tree_1'], params: { fromId: 'sun_1', toId: 'tree_1', label: 'Photons', color: '#d97706' } },
            { id: 'b4', cue: 'water flows', action: 'flow', targets: ['water_1', 'tree_1'], params: { fromId: 'water_1', toId: 'tree_1', label: 'H₂O', color: '#2563eb' } },
            { id: 'b5', cue: 'produce glucose', action: 'write', targets: ['eq_photo'] },
          ],
        },
      ],
    },
  },
  {
    name: '2_client_server',
    storyboard: {
      title: 'Client-Server Request Flow',
      scenes: [
        {
          id: 'cs-1',
          meaning: 'Client sends a request to server and receives a response.',
          narration: 'The client sends a request across the network, the server processes it, and returns a response.',
          continuity: { keepIds: [] },
          actors: [
            { id: 'title_cs', kind: 'text', label: 'Client-Server Architecture', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'client_1', kind: 'icon', icon: 'client', label: 'Client', slot: 'left', style: { color: 'blue', size: 'md' } },
            { id: 'server_1', kind: 'icon', icon: 'server', label: 'Server', slot: 'right', style: { color: 'green', size: 'md' } },
          ],
          beats: [
            { id: 'b1', cue: 'The client', action: 'draw', targets: ['title_cs', 'client_1', 'server_1'] },
            { id: 'b2', cue: 'sends a request', action: 'flow', targets: ['client_1', 'server_1'], params: { fromId: 'client_1', toId: 'server_1', label: 'REQ', color: '#2563eb' } },
            { id: 'b3', cue: 'server processes', action: 'highlight', targets: ['server_1'] },
            { id: 'b4', cue: 'returns a response', action: 'flow', targets: ['server_1', 'client_1'], params: { fromId: 'server_1', toId: 'client_1', label: '200 OK', color: '#16a34a' } },
          ],
        },
      ],
    },
  },
  {
    name: '3_bubble_sort',
    storyboard: {
      title: 'Bubble Sort Step-by-Step',
      scenes: [
        {
          id: 'bs-1',
          meaning: 'Compare adjacent numbers and swap when out of order.',
          narration: 'Bubble sort compares five and three, swaps them into order, then compares five and one and swaps again.',
          continuity: { keepIds: [] },
          actors: [
            { id: 'title_bs', kind: 'text', label: 'Bubble Sort Pass', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'arr_1', kind: 'array', label: 'Array', slot: 'center', data: { items: [5, 3, 1, 8] } },
          ],
          beats: [
            { id: 'b1', cue: 'Bubble sort', action: 'draw', targets: ['title_bs', 'arr_1'] },
            { id: 'b2', cue: 'compares five and three', action: 'compare', targets: ['arr_1'], params: { indexA: 0, indexB: 1 } },
            { id: 'b3', cue: 'swaps them', action: 'swap', targets: ['arr_1'], params: { indexA: 0, indexB: 1 } },
            { id: 'b4', cue: 'compares five and one', action: 'compare', targets: ['arr_1'], params: { indexA: 1, indexB: 2 } },
            { id: 'b5', cue: 'swaps again', action: 'swap', targets: ['arr_1'], params: { indexA: 1, indexB: 2 } },
          ],
        },
      ],
    },
  },
  {
    name: '4_line_chart',
    storyboard: {
      title: 'Growth Line Chart',
      scenes: [
        {
          id: 'lc-1',
          meaning: 'Plot exact numerical values over quarters.',
          narration: 'Quarterly users climbed from twelve in Q1 to ninety four in Q5.',
          continuity: { keepIds: [] },
          actors: [
            { id: 'title_lc', kind: 'text', label: 'User Growth', slot: 'top', style: { color: 'navy', size: 'lg' } },
            {
              id: 'chart_1',
              kind: 'chart',
              label: 'Active Users (k)',
              slot: 'center',
              data: { chartType: 'line', labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'], values: [12, 28, 45, 78, 94] },
            },
          ],
          beats: [
            { id: 'b1', cue: 'Quarterly users', action: 'draw', targets: ['title_lc'] },
            { id: 'b2', cue: 'climbed from twelve', action: 'plot', targets: ['chart_1'], durationSec: 2.8 },
          ],
        },
      ],
    },
  },
];

async function main() {
  const outRoot = path.join(process.cwd(), 'public', 'temp', 'e2e-tests');
  const publicTemp = path.join(process.cwd(), 'public', 'temp');
  fs.mkdirSync(outRoot, { recursive: true });

  const ttsScript = path.join(process.cwd(), 'scripts', 'generate_tts_with_timings.py');
  const preparedCases = [];

  for (const tc of TEST_CASES) {
    const check = validateStoryboard(tc.storyboard);
    if (!check.valid) {
      throw new Error(`Test case ${tc.name} failed schema validation: ${check.errors.join('; ')}`);
    }

    const tcDir = path.join(outRoot, tc.name);
    fs.mkdirSync(tcDir, { recursive: true });

    const preparedScenes = [];
    for (let i = 0; i < tc.storyboard.scenes.length; i++) {
      const s = tc.storyboard.scenes[i];
      const mp3Name = `e2e-${tc.name}-${i}.mp3`;
      const mp3Path = path.join(publicTemp, mp3Name);
      const timingsPath = path.join(tcDir, `timings-${i}.json`);

      await execFileAsync('python', [ttsScript, s.narration, mp3Path, timingsPath]);
      const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf-8'));
      const durationSec = (Number(timings.durationSec) || 5.0) + 0.6;
      const mappedBeats = mapBeatsToTimeline(s.beats, timings.words, durationSec, FPS);

      preparedScenes.push({
        ...s,
        beats: mappedBeats,
        wordTimings: timings.words,
        durationSec,
        audioFile: `temp/${mp3Name}`,
      });
    }
    preparedCases.push({ tc, tcDir, preparedScenes });
  }

  console.log('Bundling Remotion project...');
  const bundleLocation = await bundle({
    entryPoint: path.join(process.cwd(), 'src', 'remotion', 'Root.jsx'),
    publicDir: path.join(process.cwd(), 'public'),
  });

  for (const { tc, tcDir, preparedScenes } of preparedCases) {

    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: 'ExplainerVideo',
      inputProps: { scenes: preparedScenes },
    });

    const outMp4 = path.join(tcDir, `${tc.name}.mp4`);
    console.log(`Rendering ${tc.name} (${composition.durationInFrames} frames)...`);
    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
      outputLocation: outMp4,
      inputProps: { scenes: preparedScenes },
    });

    const totalSec = composition.durationInFrames / FPS;
    const sampleTimes = [0.6, totalSec * 0.5, Math.max(0.8, totalSec - 0.5)];
    const labels = ['begin', 'middle', 'end'];
    for (let k = 0; k < sampleTimes.length; k++) {
      await execFileAsync('ffmpeg', [
        '-ss',
        sampleTimes[k].toFixed(2),
        '-i',
        outMp4,
        '-frames:v',
        '1',
        '-y',
        path.join(tcDir, `frame_${labels[k]}.png`),
      ]);
    }
    console.log(`Completed ${tc.name} -> ${outMp4}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
