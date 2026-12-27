import fs from 'fs';
import path from 'path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

async function main() {
  const [, , inputJsonPath, outputMp4Path] = process.argv;
  if (!inputJsonPath || !outputMp4Path) {
    console.error('Usage: node render_remotion_video.mjs <scenes.json> <output.mp4>');
    process.exit(1);
  }

  const scenes = JSON.parse(fs.readFileSync(inputJsonPath, 'utf-8'));

  const bundleLocation = await bundle({
    entryPoint: path.join(process.cwd(), 'src', 'remotion', 'Root.jsx'),
    publicDir: path.join(process.cwd(), 'public'),
  });

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'ExplainerVideo',
    inputProps: { scenes },
  });

  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'h264',
    outputLocation: outputMp4Path,
    inputProps: { scenes },
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
