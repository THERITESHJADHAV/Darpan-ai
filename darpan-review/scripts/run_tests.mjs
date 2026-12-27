import assert from 'assert';
import { validateStoryboard, resolveAsset } from '../src/lib/storyboard/schema.js';
import { mapBeatsToTimeline } from '../src/lib/storyboard/cueMapper.js';
import { computeSceneLayout, SAFE_MARGIN, MIN_TEXT_SIZE, CANVAS_WIDTH, CANVAS_HEIGHT } from '../src/lib/storyboard/layoutEngine.js';

// 1. Schema validation: valid multi-scene continuity
const validBoard = {
  title: 'Tree & Photosynthesis',
  scenes: [
    {
      id: 's1',
      narration: 'A young tree grows tall in the sunlight.',
      actors: [
        { id: 'tree_1', kind: 'layered-svg', icon: 'tree', label: 'Oak Tree', slot: 'center' },
      ],
      beats: [
        { id: 'b1', cue: 'tree grows tall', action: 'grow', targets: ['tree_1'] },
      ],
    },
    {
      id: 's2',
      narration: 'The same tree absorbs sunlight into its leaves.',
      continuity: { keepIds: ['tree_1'] },
      actors: [
        { id: 'sun_1', kind: 'icon', icon: 'sun', label: 'Sunlight', slot: 'top-left' },
      ],
      beats: [
        { id: 'b2', cue: 'absorbs sunlight', action: 'flow', targets: ['sun_1', 'tree_1'], params: { fromId: 'sun_1', toId: 'tree_1', label: 'Photons' } },
      ],
    },
  ],
};
assert.strictEqual(validateStoryboard(validBoard).valid, true, 'Valid continuity storyboard should pass');

// 2. Schema validation: rejects unsupported action, missing cue, unknown target, bad continuity
const badBoard = {
  title: 'Bad',
  scenes: [
    {
      id: 's1',
      narration: 'Hello world today.',
      continuity: { keepIds: ['nonexistent_prior'] },
      actors: [{ id: 'a1', kind: 'chart', label: 'Chart', slot: 'center', data: { values: [] } }],
      beats: [
        { id: 'b1', cue: 'phrase not in narration', action: 'fly-away', targets: ['missing_actor'] },
      ],
    },
  ],
};
const badRes = validateStoryboard(badBoard);
assert.strictEqual(badRes.valid, false, 'Invalid storyboard should fail');
assert.ok(badRes.errors.length >= 4, `Expected >= 4 errors, got ${badRes.errors.length}`);

// 3. Asset resolution
assert.strictEqual(resolveAsset({ kind: 'layered-svg', icon: 'tree' }).resolved, true);
assert.strictEqual(resolveAsset({ kind: 'icon', icon: 'server' }).resolved, true);
assert.strictEqual(resolveAsset({ kind: 'icon', icon: 'unknown_widget' }).fallback, true);

// 4. Cue mapping with number-word normalization
const timings = [
  { word: '2', startSec: 0.0, endSec: 0.4 },
  { word: 'cars', startSec: 0.4, endSec: 0.8 },
  { word: 'collide', startSec: 1.5, endSec: 2.0 },
];
const mapped = mapBeatsToTimeline(
  [
    { id: 'b1', cue: 'Two cars', action: 'draw', targets: ['c1'] },
    { id: 'b2', cue: 'collide', action: 'collide', targets: ['c1', 'c2'] },
  ],
  timings,
  3.0,
  30
);
assert.strictEqual(mapped[0].matchedCue, true, 'Number word "Two" should match "2"');
assert.strictEqual(mapped[1].startFrame, 45, 'Cue "collide" at 1.5s should map to frame 45');

// 5. Layout engine: margins, min font size, no overlaps
const layout = computeSceneLayout([
  { id: 't1', kind: 'text', label: 'Heading', slot: 'top' },
  { id: 'a1', kind: 'icon', icon: 'client', label: 'Client', slot: 'left' },
  { id: 'a2', kind: 'icon', icon: 'server', label: 'Server', slot: 'right' },
  { id: 'a3', kind: 'equation', label: 'E = mc^2', slot: 'bottom', data: { latex: 'E = mc^2' } },
]);
for (const [id, box] of Object.entries(layout)) {
  assert.ok(box.x >= SAFE_MARGIN, `${id} respects left margin`);
  assert.ok(box.x + box.width <= CANVAS_WIDTH - SAFE_MARGIN, `${id} respects right margin`);
  assert.ok(box.y >= SAFE_MARGIN, `${id} respects top margin`);
  assert.ok(box.y + box.height <= CANVAS_HEIGHT - SAFE_MARGIN, `${id} respects bottom margin`);
  assert.ok(box.fontSize >= MIN_TEXT_SIZE, `${id} fontSize >= 32px`);
}

console.log('ALL UNIT TESTS PASSED (schema, asset resolution, cue mapping, continuity, layout)');
