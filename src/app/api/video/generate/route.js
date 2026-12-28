import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import util from 'util';
import { alignNarrationWords, mapBeatsToTimeline } from '@/lib/storyboard/cueMapper';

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

    const isHandanimMode = scenes.some((rawScene) => {
      const c = rawScene?.content || rawScene || {};
      return c.renderMode === 'handanim' || (c.visualSpec && !c.actors && !c.beats);
    });

    if (isHandanimMode) {
      const audioScript = path.join(process.cwd(), 'scripts', 'generate_audio.py');
      const handanimScript = path.join(process.cwd(), 'scripts', 'render_handanim_scene.py');

      const sceneMp4Paths = await Promise.all(
        scenes.map(async (rawScene, idx) => {
          const content = rawScene?.content || rawScene || {};
          const narration = String(content.narration || content.imagePrompt || 'Explaining the concept.');
          const mp3Path = path.join(tempDir, `wb-${jobId}-${idx}.mp3`);
          const specPath = path.join(tempDir, `wb-${jobId}-${idx}.json`);
          const sceneMp4Path = path.join(tempDir, `wb-${jobId}-${idx}.mp4`);
          tempFiles.push(mp3Path, specPath, sceneMp4Path);

          await execFileAsync('python', [audioScript, narration, mp3Path], { maxBuffer: 10 * 1024 * 1024 });

          const { stdout: durOut } = await execFileAsync('ffprobe', [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            mp3Path,
          ]);
          const duration = (parseFloat(String(durOut).trim()) || 5.0) + 1.5;

          fs.writeFileSync(
            specPath,
            JSON.stringify({
              duration,
              audioPath: mp3Path,
              animation: content.animation || 'zoomIn',
              visualSpec: content.visualSpec || null,
              narration,
              imagePrompt: content.imagePrompt || '',
            }),
            'utf-8'
          );

          await execFileAsync('python', [handanimScript, specPath, sceneMp4Path], { maxBuffer: 20 * 1024 * 1024 });
          return sceneMp4Path;
        })
      );

      const concatPath = path.join(tempDir, `wb-concat-${jobId}.txt`);
      tempFiles.push(concatPath);
      fs.writeFileSync(
        concatPath,
        sceneMp4Paths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
        'utf-8'
      );

      const finalVideoPath = path.join(tempDir, `final-${jobId}.mp4`);
      await execFileAsync('ffmpeg', [
        '-y', '-f', 'concat', '-safe', '0', '-i', concatPath, '-c', 'copy', finalVideoPath,
      ], { maxBuffer: 20 * 1024 * 1024 });

      return NextResponse.json({ videoUrl: `/temp/final-${jobId}.mp4`, status: 'complete' });
    }

    const ttsScript = path.join(process.cwd(), 'scripts', 'generate_tts_with_timings.py');
    const renderScript = path.join(process.cwd(), 'scripts', 'render_remotion_video.mjs');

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
        const alignedWords = alignNarrationWords(narration, timings.words || [], durationSec);
        const mappedBeats = mapBeatsToTimeline(
          content.beats || [],
          alignedWords,
          durationSec,
          FPS,
          narration
        );

        return {
          id: content.id || rawScene?.id || `scene-${idx + 1}`,
          narration,
          meaning: content.meaning || '',
          continuity: content.continuity || { keepIds: [] },
          actors: content.actors || [],
          beats: mappedBeats,
          wordTimings: alignedWords,
          durationSec,
          audioFile: `temp/${mp3Name}`,
        };
      })
    );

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
