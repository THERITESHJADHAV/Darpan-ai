import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

export async function POST(request) {
  const tempFiles = [];
  try {
    const { scenes } = await request.json();

    if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
      return NextResponse.json({ error: 'Array of scenes is required' }, { status: 400 });
    }

    const jobId = Date.now().toString() + Math.random().toString(36).substring(2, 7);
    const tempDir = path.join(process.cwd(), 'public', 'temp');

    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const audioScript = path.join(process.cwd(), 'scripts', 'generate_audio.py');
    const renderScript = path.join(process.cwd(), 'scripts', 'render_handanim_scene.py');

    // Generate Audio -> Probe Duration -> Render handanim Vector Scene (with synced narration + pen SFX)
    const scenePromises = scenes.map(async (scene, i) => {
      const content = scene?.content || scene || {};
      const text = content.narration || ' ';
      const imagePrompt = content.imagePrompt || '';
      const animation = content.animation || 'zoomIn';
      const visualSpec = content.visualSpec || null;

      const audioPath = path.join(tempDir, `scene-${jobId}-${i}.mp3`);
      const specPath = path.join(tempDir, `scene-${jobId}-${i}.json`);
      const sceneVideoPath = path.join(tempDir, `scene-${jobId}-${i}_merged.mp4`);
      tempFiles.push(audioPath, specPath, sceneVideoPath);

      // 1. Generate voiceover audio
      const safeText = text.replace(/"/g, '\\"');
      await execPromise(`python "${audioScript}" "${safeText}" "${audioPath}"`);

      // 2. Probe exact audio duration
      let audioDuration = 5.0;
      try {
        const { stdout } = await execPromise(
          `ffprobe -i "${audioPath}" -show_entries format=duration -v quiet -of csv="p=0"`
        );
        const parsed = parseFloat(stdout.trim());
        if (!isNaN(parsed) && parsed > 0) audioDuration = parsed;
      } catch {
        console.warn(`Could not probe audio for scene ${i}, defaulting to 5s`);
      }

      // 3. Write handanim scene spec & render MP4 (padded by 1.5s so final drawing lingers)
      const paddedDuration = audioDuration + 1.5;
      fs.writeFileSync(
        specPath,
        JSON.stringify({
          duration: paddedDuration,
          narration: text,
          imagePrompt,
          animation,
          audioPath,
          visualSpec,
        }),
        'utf-8'
      );

      await execPromise(`python "${renderScript}" "${specPath}" "${sceneVideoPath}"`, {
        maxBuffer: 10 * 1024 * 1024,
      });

      return { index: i, filePath: sceneVideoPath };
    });

    const completedScenes = await Promise.all(scenePromises);
    completedScenes.sort((a, b) => a.index - b.index);

    const concatFilePath = path.join(tempDir, `concat-${jobId}.txt`);
    tempFiles.push(concatFilePath);
    const mergedVideos = completedScenes.map((s) => `file '${path.basename(s.filePath)}'`);
    fs.writeFileSync(concatFilePath, mergedVideos.join('\n'));

    const finalVideoPath = path.join(tempDir, `final-${jobId}.mp4`);
    const finalVideoUrl = `/temp/final-${jobId}.mp4`;

    await execPromise(`ffmpeg -f concat -safe 0 -i "${concatFilePath}" -c copy -y "${finalVideoPath}"`);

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
