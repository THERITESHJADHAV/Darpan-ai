import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import util from 'util';
import { mapBeatsToTimeline } from '@/lib/storyboard/cueMapper';

const execFileAsync = util.promisify(execFile);
const FPS = 30;

export async function POST(request) {
  const tempFiles = [];
  try {
    const { scenes } = await request.json();

    if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
      return NextResponse.json({ error: 'Array of scenes is required' }, { status: 400 });
    }

    const jobId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const tempDir = path.join(process.cwd(), 'public', 'temp');
    fs.mkdirSync(tempDir, { recursive: true });

    const ttsScript = path.join(process.cwd(), 'scripts', 'generate_tts_with_timings.py');
    const renderScript = path.join(process.cwd(), 'scripts', 'render_remotion_video.mjs');

    // 1. Synthesize narration + word-level timestamps concurrently via execFile
    const preparedScenes = await Promise.all(
      scenes.map(async (rawScene, idx) => {
        const content = rawScene?.content || rawScene || {};
        const narration = String(content.narration || 'Explaining the concept.');
        const mp3Name = `tts-${jobId}-${idx}.mp3`;
        const mp3Path = path.join(tempDir, mp3Name);
        const timingsPath = path.join(tempDir, `tts-${jobId}-${idx}.json`);
        tempFiles.push(mp3Path, timingsPath);

        await execFileAsync('python', [ttsScript, narration, mp3Path, timingsPath], {
          maxBuffer: 10 * 1024 * 1024,
        });

        const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf-8'));
        const durationSec = (Number(timings.durationSec) || 5.0) + 0.6;
        const mappedBeats = mapBeatsToTimeline(
          content.beats || [],
          timings.words || [],
          durationSec,
          FPS
        );

        return {
          id: content.id || rawScene?.id || `scene-${idx + 1}`,
          narration,
          meaning: content.meaning || '',
          continuity: content.continuity || { keepIds: [] },
          actors: content.actors || [],
          beats: mappedBeats,
          wordTimings: timings.words || [],
          durationSec,
          audioFile: `temp/${mp3Name}`,
        };
      })
    );

    // 2. Render multi-scene Remotion composition in isolated Node worker (keeps Turbopack clean)
    const scenesJsonPath = path.join(tempDir, `scenes-${jobId}.json`);
    tempFiles.push(scenesJsonPath);
    fs.writeFileSync(scenesJsonPath, JSON.stringify(preparedScenes), 'utf-8');

    const finalVideoPath = path.join(tempDir, `final-${jobId}.mp4`);
    const finalVideoUrl = `/temp/final-${jobId}.mp4`;

    await execFileAsync('node', [renderScript, scenesJsonPath, finalVideoPath], {
      maxBuffer: 20 * 1024 * 1024,
    });

    return NextResponse.json({ videoUrl: finalVideoUrl, status: 'complete' });
  } catch (error) {
    console.error('Video generation error:', error);
    return NextResponse.json({ error: 'Internal server error: ' + error.message }, { status: 500 });
  } finally {
    for (const file of tempFiles) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
