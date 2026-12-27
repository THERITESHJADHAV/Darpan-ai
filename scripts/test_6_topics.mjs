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

const TOPICS = [
  {
    name: '1_neural_network',
    storyboard: {
      title: 'How Neural Networks Work',
      scenes: [
        {
          id: 'nn-1',
          narration: 'Input data enters the neural network, flows through hidden layers, and produces a final prediction.',
          actors: [
            { id: 't_nn', kind: 'text', label: 'Neural Network Architecture', slot: 'top', style: { color: 'navy', size: 'lg' } },
            {
              id: 'nn_1',
              kind: 'neural-net',
              label: 'Feedforward Network',
              slot: 'center',
              data: {
                layers: [
                  { name: 'Input', nodes: ['x₁', 'x₂', 'x₃'] },
                  { name: 'Hidden', nodes: ['h₁', 'h₂', 'h₃', 'h₄'] },
                  { name: 'Output', nodes: ['ŷ₁', 'ŷ₂'] },
                ],
              },
            },
          ],
          beats: [
            { id: 'b1', cue: 'Input data enters', action: 'draw', targets: ['t_nn', 'nn_1'] },
            { id: 'b2', cue: 'flows through hidden layers', action: 'flow', targets: ['nn_1'], durationSec: 2.8 },
          ],
        },
      ],
    },
  },
  {
    name: '2_cpu_scheduling',
    storyboard: {
      title: 'OS CPU Scheduling',
      scenes: [
        {
          id: 'os-1',
          narration: 'Processes wait in the ready queue until the scheduler dispatches process one into the CPU.',
          actors: [
            { id: 't_os', kind: 'text', label: 'CPU Process Scheduling', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'q_1', kind: 'process-queue', label: 'Ready Queue', slot: 'left', data: { items: ['P1', 'P2', 'P3'] } },
            { id: 'cpu_1', kind: 'icon', icon: 'cpu', label: 'CPU', slot: 'right', style: { color: 'blue', size: 'md' } },
          ],
          beats: [
            { id: 'b1', cue: 'Processes wait', action: 'draw', targets: ['t_os', 'q_1', 'cpu_1'] },
            { id: 'b2', cue: 'dispatches process', action: 'move', targets: ['q_1'], durationSec: 2.0 },
            { id: 'b3', cue: 'into the CPU', action: 'highlight', targets: ['cpu_1'], durationSec: 1.5 },
          ],
        },
      ],
    },
  },
  {
    name: '3_db_keys',
    storyboard: {
      title: 'Primary & Foreign Keys',
      scenes: [
        {
          id: 'db-1',
          narration: 'The Users table uses a primary key that links directly to the foreign key in the Orders table.',
          actors: [
            { id: 't_db', kind: 'text', label: 'Relational Database Keys', slot: 'top', style: { color: 'navy', size: 'lg' } },
            {
              id: 'users_tbl',
              kind: 'db-table',
              label: 'Users',
              slot: 'left',
              data: { tableName: 'Users', columns: [{ name: 'id', key: 'PK' }, { name: 'name' }], rows: [['1', 'Alice'], ['2', 'Bob']] },
            },
            {
              id: 'orders_tbl',
              kind: 'db-table',
              label: 'Orders',
              slot: 'right',
              data: { tableName: 'Orders', columns: [{ name: 'ord_id', key: 'PK' }, { name: 'user_id', key: 'FK' }], rows: [['101', '1'], ['102', '2']] },
            },
          ],
          beats: [
            { id: 'b1', cue: 'Users table', action: 'draw', targets: ['t_db', 'users_tbl', 'orders_tbl'] },
            { id: 'b2', cue: 'primary key', action: 'highlight', targets: ['users_tbl', 'orders_tbl'], durationSec: 1.8 },
            { id: 'b3', cue: 'links directly', action: 'connect', targets: ['users_tbl', 'orders_tbl'], params: { fromId: 'users_tbl', toId: 'orders_tbl', label: 'PK → FK' }, durationSec: 2.0 },
          ],
        },
      ],
    },
  },
  {
    name: '4_client_server',
    storyboard: {
      title: 'Client-Server Networking',
      scenes: [
        {
          id: 'net-1',
          narration: 'A client sends a request through the router to the server, which returns a response.',
          actors: [
            { id: 't_net', kind: 'text', label: 'Client-Server Communication', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'c_1', kind: 'icon', icon: 'client', label: 'Client', slot: 'left', style: { color: 'blue', size: 'md' } },
            { id: 'r_1', kind: 'icon', icon: 'router', label: 'Router', slot: 'center', style: { color: 'orange', size: 'sm' } },
            { id: 's_1', kind: 'icon', icon: 'server', label: 'Server', slot: 'right', style: { color: 'green', size: 'md' } },
          ],
          beats: [
            { id: 'b1', cue: 'A client', action: 'draw', targets: ['t_net', 'c_1', 'r_1', 's_1'] },
            { id: 'b2', cue: 'sends a request', action: 'flow', targets: ['c_1', 's_1'], params: { fromId: 'c_1', toId: 's_1', label: 'REQ', color: '#2563eb' }, durationSec: 2.0 },
            { id: 'b3', cue: 'returns a response', action: 'flow', targets: ['s_1', 'c_1'], params: { fromId: 's_1', toId: 'c_1', label: '200 OK', color: '#16a34a' }, durationSec: 2.0 },
          ],
        },
      ],
    },
  },
  {
    name: '5_pythagoras',
    storyboard: {
      title: 'Pythagorean Theorem',
      scenes: [
        {
          id: 'math-1',
          narration: 'In a right triangle, the square of side a plus side b equals the hypotenuse squared.',
          actors: [
            { id: 't_m', kind: 'text', label: 'Pythagorean Theorem', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'tri_1', kind: 'shape', label: 'Right Triangle', slot: 'left', style: { color: 'blue', size: 'lg' }, data: { shapeType: 'right-triangle' } },
            { id: 'eq_1', kind: 'equation', label: 'a² + b² = c²', slot: 'right', style: { color: 'purple', size: 'md' }, data: { latex: 'a² + b² = c²' } },
          ],
          beats: [
            { id: 'b1', cue: 'right triangle', action: 'draw', targets: ['t_m', 'tri_1'] },
            { id: 'b2', cue: 'square of side', action: 'write', targets: ['eq_1'] },
            { id: 'b3', cue: 'hypotenuse squared', action: 'underline', targets: ['eq_1'] },
          ],
        },
      ],
    },
  },
  {
    name: '6_biology_cell',
    storyboard: {
      title: 'Structure of a Cell',
      scenes: [
        {
          id: 'bio-1',
          narration: 'Inside a cell, the nucleus stores DNA while mitochondria generate cellular energy.',
          actors: [
            { id: 't_bio', kind: 'text', label: 'Animal Cell Structure', slot: 'top', style: { color: 'navy', size: 'lg' } },
            { id: 'cell_1', kind: 'icon', icon: 'cell', label: 'Eukaryotic Cell', slot: 'center', style: { color: 'teal', size: 'lg' } },
            { id: 'nuc_lbl', kind: 'text', label: 'Nucleus (DNA)', slot: 'left', style: { color: 'purple', size: 'sm' } },
            { id: 'mito_lbl', kind: 'text', label: 'Mitochondria (ATP)', slot: 'right', style: { color: 'orange', size: 'sm' } },
          ],
          beats: [
            { id: 'b1', cue: 'Inside a cell', action: 'draw', targets: ['t_bio', 'cell_1'] },
            { id: 'b2', cue: 'nucleus stores DNA', action: 'appear', targets: ['nuc_lbl'] },
            { id: 'b3', cue: 'mitochondria generate', action: 'appear', targets: ['mito_lbl'] },
          ],
        },
      ],
    },
  },
];

async function main() {
  const outRoot = path.join(process.cwd(), 'public', 'temp', 'topics-6');
  const publicTemp = path.join(process.cwd(), 'public', 'temp');
  fs.mkdirSync(outRoot, { recursive: true });
  const ttsScript = path.join(process.cwd(), 'scripts', 'generate_tts_with_timings.py');

  const prepared = [];
  for (const t of TOPICS) {
    const check = validateStoryboard(t.storyboard);
    if (!check.valid) throw new Error(`${t.name} failed validation: ${check.errors.join('; ')}`);

    const dir = path.join(outRoot, t.name);
    fs.mkdirSync(dir, { recursive: true });
    const s = t.storyboard.scenes[0];
    const mp3Name = `t6-${t.name}.mp3`;
    const mp3Path = path.join(publicTemp, mp3Name);
    const timingsPath = path.join(dir, 'timings.json');

    await execFileAsync('python', [ttsScript, s.narration, mp3Path, timingsPath]);
    const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf-8'));
    const durationSec = (Number(timings.durationSec) || 5.0) + 0.6;
    const mappedBeats = mapBeatsToTimeline(s.beats, timings.words, durationSec, FPS);
    prepared.push({ name: t.name, dir, scenes: [{ ...s, beats: mappedBeats, wordTimings: timings.words, durationSec, audioFile: `temp/${mp3Name}` }] });
  }

  const bundleLocation = await bundle({
    entryPoint: path.join(process.cwd(), 'src', 'remotion', 'Root.jsx'),
    publicDir: path.join(process.cwd(), 'public'),
  });

  for (const item of prepared) {
    const composition = await selectComposition({ serveUrl: bundleLocation, id: 'ExplainerVideo', inputProps: { scenes: item.scenes } });
    const outMp4 = path.join(item.dir, `${item.name}.mp4`);
    await renderMedia({ composition, serveUrl: bundleLocation, codec: 'h264', outputLocation: outMp4, inputProps: { scenes: item.scenes } });

    const midSec = ((composition.durationInFrames / FPS) * 0.55).toFixed(2);
    await execFileAsync('ffmpeg', ['-ss', midSec, '-i', outMp4, '-frames:v', '1', '-y', path.join(item.dir, 'frame_mid.png')]);
    console.log(`Rendered ${item.name} (${composition.durationInFrames} frames) -> ${outMp4}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
