import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import util from 'util';

const execFileAsync = util.promisify(execFile);

const C4_SEGMENT =
  'To bypass photorespiration, C4 plants such as maize and sugarcane spatially separate carbon fixation across two distinct cell types, using PEP carboxylase in outer mesophyll cells to capture carbon dioxide as a four-carbon acid before pumping it deep into specialized bundle-sheath cells where RuBisCO operates in a carbon-rich environment.';

async function main() {
  const scratchDir = 'C:/Users/RITESH JADHAV/.gemini/antigravity/brain/fab2b627-8a4b-4257-b7a3-c3b7277d30a0/scratch/after';
  fs.mkdirSync(scratchDir, { recursive: true });

  console.log('1. Calling /api/ai/transform for 25s C4 photosynthesis segment...');
  const tRes = await fetch('http://localhost:3000/api/ai/transform', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: C4_SEGMENT, type: 'video' }),
  });
  const exp = await tRes.json();
  if (!tRes.ok) {
    console.error('Transform failed:', tRes.status, exp);
    process.exit(1);
  }
  fs.writeFileSync(path.join(scratchDir, 'c4_single_scene.json'), JSON.stringify(exp, null, 2));
  console.log(`Transform OK: ${exp.id} | ${exp.title} | ${exp.blocks.length} scenes`);
  for (const b of exp.blocks) {
    const parts = (b.content.actors || []).map((a) => `${a.kind}(${a.data?.svgParts?.length || 0})`);
    console.log(`  ${b.id}: actors=[${parts.join(', ')}] beats=${(b.content.beats || []).length}`);
  }

  console.log('2. Calling /api/video/generate to render MP4...');
  const vRes = await fetch('http://localhost:3000/api/video/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenes: exp.blocks }),
  });
  const vJson = await vRes.json();
  if (!vRes.ok) {
    console.error('Video generate failed:', vRes.status, vJson);
    process.exit(1);
  }
  const mp4Path = path.join(process.cwd(), 'public', vJson.videoUrl.replace(/^\//, ''));
  console.log('Rendered MP4:', mp4Path);

  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mp4Path,
  ]);
  const dur = parseFloat(stdout.trim()) || 20;
  console.log(`MP4 Duration: ${dur.toFixed(2)}s`);

  const times = [1.0, dur * 0.25, dur * 0.5, dur * 0.75, Math.max(1.5, dur - 0.8)];
  for (let i = 0; i < times.length; i++) {
    await execFileAsync('ffmpeg', [
      '-ss', times[i].toFixed(2), '-i', mp4Path, '-frames:v', '1', '-y', path.join(scratchDir, `after_${i + 1}.png`),
    ]);
  }
  console.log('Extracted 5 frames to', scratchDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
