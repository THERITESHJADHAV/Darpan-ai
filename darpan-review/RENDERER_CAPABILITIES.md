# Renderer Capabilities & Code Citations

## 1. Which Python libraries render the video?
- **Confirmed**: **No Python library renders the video.** Video rendering is done in Node.js via **Remotion (`@remotion/bundler@4.0.451` and `@remotion/renderer@4.0.451`)** using React + SVG + headless Chromium (`scripts/render_remotion_video.mjs` lines 3–30; `src/app/api/video/generate/route.js` lines 69–72).
- Python is only used for **audio synthesis and word-level timestamp extraction** via `gTTS`, `faster-whisper` (`tiny.en`), `numpy`, and `ffmpeg` (`scripts/generate_tts_with_timings.py` lines 1–75).
- *(Previously, `handanim` + `pycairo` rendered videos in `scripts/render_handanim_scene.py`, which was deleted in commit `d50cf5f`.)*

## 2. Can the renderer load and animate layered SVGs, raster images, or other visual assets?
- **Confirmed**:
  - **Layered SVGs (hardcoded in JSX)**: Yes, `WhiteboardIcon` (`src/remotion/icons/IconLibrary.jsx` lines 31–169) renders inline React `<svg>` elements. Specifically, `tree` (lines 33–68) has separate `roots`, `trunk` (scales vertically with `growthProgress`), `xylem` channel (`showInternalParts`), `branches`, and `canopy` layers.
  - **External SVG files / Raster images**: **No.** Neither `WhiteboardScene.jsx` nor `IconLibrary.jsx` loads external `.svg` files or raster `.png`/`.jpg` images (e.g., via `<Img>` or Freepik). All icons are inline JSX `<svg>` paths inside `IconLibrary.jsx`.
  - **Supported inline icons**: Only `tree`, `car`/`vehicle`, `client`/`laptop`/`browser`, `server`/`database`, `person`/`user`, `sun`, `leaf`/`plant`, `planet`/`earth`, `cloud`, `gear` are implemented in `IconLibrary.jsx` (lines 33–160). Note that `schema.js` (`KNOWN_ICONS`, lines 50–70) also lists `atom`, `cell`, `neuron`, `lock`, `book`, which are **not** implemented in `IconLibrary.jsx`.

## 3. Can it animate objects along paths, show collisions, transform diagrams, and plot charts from data?
- **Confirmed**:
  - **Collisions & Bounce**: Yes (`src/remotion/WhiteboardScene.jsx` lines 253–290). `collide` computes bumper-to-bumper contact X from both actors' bounding boxes at `impactFrame`, renders velocity arrows (`v₁ →`, `← v₂`) and an `ImpactBurst` (`IMPACT!`), and `bounce` rebounds them outward.
  - **Motion & Flow**: `move` interpolates `dx`/`dy` toward `left`/`right`/`center`/`top`/`bottom` (`WhiteboardScene.jsx` lines 231–246). `flow` moves a labeled `FlowPacket` (`x1,y1` → `x2,y2`) in a straight line between two actor centers (`WhiteboardScene.jsx` lines 53–68, 333–347). Curved/arbitrary multi-point paths are **not** implemented.
  - **Charts from Data**: Yes, `ChartVisualizer` (`src/remotion/components/ChartsAndAlgorithms.jsx` lines 7–119) plots progressive SVG `line` and `bar` charts from exact `data.labels` and `data.values`. (`pie` and `scatter` are not implemented.)
  - **Algorithms & Tables**: `ArrayVisualizer` (`ChartsAndAlgorithms.jsx` lines 124–223) animates `compare` and `swap` on arrays; `TableVisualizer` (lines 228–278) reveals table rows progressively.
  - **Transform / Split / Merge / Shatter**: `transform` only swaps `actor.label` (`WhiteboardScene.jsx` lines 215–217); it does **not** morph SVG geometry or change `icon`. `split`, `merge`, and `shatter` are in `ALLOWED_ACTIONS` (`schema.js` lines 24–48) but have **no handler** in `WhiteboardScene.jsx`.

## 4. Does Gemini return descriptions, drawing commands, asset references, or executable code?
- **Confirmed**: Gemini returns **structured JSON data only** (`actors`, `beats`, `continuity`, `narration`, `meaning`) with asset references (`icon` names) and semantic layout hints (`slot`, `relation`) (`src/app/api/ai/transform/route.js` lines 29–46, 91–145). It never returns raw pixel coordinates, drawing commands, or executable code.

## 5. Where, if anywhere, are detailed visual instructions reduced to basic shapes or labels?
- **Confirmed**:
  1. `IconLibrary.jsx` lines 163–166: Any `icon` not matched in lines 33–160 (including `atom`, `lock`, `cell`, `neuron`, `book` even though they are in `KNOWN_ICONS`) falls back to a dashed `<rect>` with the actor's text label.
  2. `WhiteboardScene.jsx` lines 376–420: `kind: "shape"`, `"flow-node"`, and `"group"` are not special-cased; they all render through `WhiteboardIcon`, producing the same dashed `<rect>` unless `actor.icon` happens to match an implemented icon.
  3. `WhiteboardScene.jsx` lines 215–217: `transform` reduces any morphing instruction to changing the text label (`intoLabel`).
  4. `IconLibrary.jsx` lines 3–12: `PALETTE` only defines 8 colors (`navy`, `blue`, `red`, `green`, `orange`, `purple`, `teal`, `black`); any other color name (e.g., `gray`, `cyan`, `gold`) silently falls back to `navy`.

## 6. What happens when the renderer cannot draw a requested object?
- **Confirmed**:
  - At the **planning stage**, `validateStoryboard()` (`src/lib/storyboard/schema.js` lines 91–186) rejects unknown `kind`, `slot`, or `action` values and triggers up to 3 Gemini retries (returning HTTP `422` if all fail: `transform/route.js` lines 65–70). However, it does **not** reject `atom`, `lock`, `cell`, `neuron`, `book`, or `kind: "group"`/`"shape"`.
  - At **render time**, `WhiteboardIcon` (`IconLibrary.jsx` lines 163–166) silently draws a dashed rounded rectangle with the actor's `label` underneath (it does not throw or emit a warning).

## 7. How does the system keep the same object consistent across scenes?
- **Confirmed**:
  - Each actor has a stable `id` (`schema.js` lines 113–127).
  - Subsequent scenes list persisted IDs in `continuity.keepIds`. `validateStoryboard()` verifies those IDs existed in prior scenes (`schema.js` lines 113–120).
  - `hydrateContinuityActors()` (`src/remotion/ExplainerVideo.js` lines 5–29) carries the actor definitions forward into the next scene's `actors` array.
  - `WhiteboardScene.jsx` checks `keepIds.has(actor.id)` (lines 163–165) so carried actors start immediately visible (`opacity: 1, drawProgress: 1`) instead of re-drawing.

## 8. How are visual events synchronized with speech?
- **Confirmed**:
  - `scripts/generate_tts_with_timings.py` (lines 46–75) generates `.mp3` audio with `gTTS`, decodes to 16kHz mono PCM with `ffmpeg`, and runs `faster-whisper` (`tiny.en`, `word_timestamps=True`) to produce `{ word, startSec, endSec }`.
  - `mapBeatsToTimeline()` (`src/lib/storyboard/cueMapper.js` lines 55–85) matches each `beat.cue` (normalized, with `"two" <-> "2"` number-word mapping) chronologically against `wordTimings` and converts `startSec` to `startFrame` (`Math.round(startSec * 30)`).
  - If a cue fails to match `wordTimings`, `cueMapper.js` falls back to proportional timing (`(idx / beats.length) * (totalDurationSec - 1.0)`, lines 68–72).
  - Bottom rolling captions (`WhiteboardScene.jsx` lines 339–345, 424–456) highlight each spoken word in real time using `currentSec = frame / fps`.
