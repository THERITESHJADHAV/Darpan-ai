# Recent Changes & Visual Style Evolution

This repository is on branch `new-approach` (branched from `main` at `d6b2129`). Below is how the video pipeline changed across recent commits:

## Commit Timeline

1. **`8fd32a3` (Initial pipeline on `main`)**
   - **Approach**: Gemini generated `narration` + `imagePrompt`. `generate/route.js` fetched comic-style PNGs from Freepik AI (falling back to Pillow text slides via `generate_fallback_image.py`), generated `gTTS` audio, and ran an OpenCV grid-reveal script (`draw-whiteboard-animations.py`) that stamped `drawing-hand.png` over the raster image.

2. **`a7f5064` — `feat(video): add vector whiteboard animation rendering pipeline`**
   - **Change**: Replaced Freepik + OpenCV raster masking with a Python Cairo vector renderer (`scripts/render_handanim_scene.py`). Gemini outputted `visualSpec` (`flowchart`, `box`, `circle`, `arrow`, `line`, `math`, `text`, `bullets`, `table`, `barchart`).
   - **Why visuals looked basic**: Each scene was rendered as static primitives sketched once via `SketchAnimation` + subtle `CameraAnimation`, with no object interactions or word-level sync.

3. **`18485fa` — `feat(video): add continuous content-synced diagrams, tables, and charts`**
   - **Change**: Added `Polygon` and `Table.animate_by_row`, removed the `1.4s` sketch duration cap in `render_handanim_scene.py`, and weighted drawing slots across `duration - 0.5s`.
   - **Limitation**: Drawing was still weighted proportionally rather than tied to actual spoken timestamps, and objects could not move, collide, or transfer packets.

4. **`e815403` — `feat(video): add word-synced Remotion whiteboard engine and collision prototype`**
   - **Change**: Introduced `scripts/generate_tts_with_timings.py` (`gTTS` + `faster-whisper`), `src/lib/storyboard/cueMapper.js`, `src/lib/storyboard/layoutEngine.js`, and a Remotion prototype (`src/remotion/WhiteboardScene.jsx`, `Root.jsx`, `icons/IconLibrary.jsx`) demonstrating word-synced car collision & bounce.

5. **`d50cf5f` — `feat(video): implement narration-driven visual director, layered assets, and Remotion pipeline`**
   - **Change**:
     - Replaced `transform/route.js` prompt with `actors` + `beats` + `continuity` (`validateStoryboard` in `schema.js`).
     - Replaced `generate/route.js` with `execFile` + Remotion server-side rendering (`ExplainerVideo.js`, `ChartsAndAlgorithms.jsx`), and deleted legacy Python scripts (`draw-whiteboard-animations.py`, `generate_fallback_image.py`, `render_handanim_scene.py`) and legacy routes (`generate-scene`, `init-playlist`, `tts`).
     - *(Note: Subsequent uncommitted local fixes on top of `d50cf5f`—not yet committed since the user asked not to modify further—moved `@remotion/bundler`/`@remotion/renderer` into `scripts/render_remotion_video.mjs` to fix a Turbopack `esbuild` error, and added Gemini 503 model fallback in `transform/route.js`.)*
