# Darpan-ai (दर्पण): Content-to-Experience Platform

**Darpan-ai** is a full-stack AI platform that transforms raw text, notes, URLs, or educational topics into synchronized **2D Vector SketchFlow Explainer videos**, **Whiteboard animations**, and **Interactive AI Mind Maps**.

Instead of static slideshows or generic boxes, Darpan-ai uses a two-stage **Gemini Visual Director** pipeline paired with **word-level audio alignment** (`gTTS` + `faster-whisper`) and a **Remotion React + SVG whiteboard renderer** (`1280×720` @ `30 fps`) so every visual structure, flow packet, chart, and caption animates in lockstep with the spoken narration.

---

## End-to-End Video Generation Architecture

```mermaid
flowchart TD
    A["User Input (Text / URL / Notes) in AI Studio"] --> B["Click: 2D Vector SketchFlow Explainer"]
    B --> C["POST /api/ai/transform"]

    subgraph Stage1["Stage 1 & 2: Gemini Storyboarding & Validation"]
        C --> D["prepareContext (chunking > 6000 chars)"]
        D --> E["generateNarration (multi-scene script)"]
        E --> F["buildVisualDirectorPrompt (actors, svgParts, beats, cues)"]
        F --> G["validateStoryboard (schema + cue + SVG safety checks, up to 3 attempts)"]
        G --> H["Save Experience Document to MongoDB"]
    end

    H --> I["Step 4 Preview: VideoPlayer"]
    I --> J["POST /api/video/generate"]

    subgraph Stage2["Stage 3: Audio, Alignment & Remotion Rendering"]
        J --> K["scripts/generate_tts_with_timings.py (gTTS MP3 + faster-whisper tiny.en)"]
        K --> L["alignNarrationWords + mapBeatsToTimeline (cueMapper.js)"]
        L --> M["scripts/render_remotion_video.mjs (Remotion ExplainerVideo)"]
        M --> N["WhiteboardScene.jsx + Layout Engine + SVG Visualizers"]
        N --> O["public/temp/final-<jobId>.mp4"]
    end
```

---

## How the Pipeline Works (Step by Step)

### 1. AI Studio Entry Point (`src/app/studio/page.js`)
1. **Step 1 — Input Content:** Paste text, enter a URL, or write content directly.
2. **Step 2 — Choose Experience Type:** Select **2D Vector SketchFlow Explainer** (located right next to **Whiteboard animation**) to immediately trigger storyboard generation and video rendering, or choose **Knowledge Quiz**, **Landing Page**, **Mind map**, **Infographic**, or **Microsite**.
3. **Step 3 — Transform:** Calls `POST /api/ai/transform` (or `/api/ai/mindmap` for Mind Maps).
4. **Step 4 — Preview & Builder:** Streams the rendered MP4 in `src/components/VideoPlayer.js` and lets you inspect or edit scenes in `/builder/[id]` and `/preview/[id]`.

---

### 2. Two-Stage Gemini Visual Director (`src/app/api/ai/transform/route.js`)
- **Models:** Uses `@google/generative-ai` with automatic fallback across `gemini-3.5-flash-lite`, `gemini-flash-latest`, `gemini-flash-lite-latest`, and `gemini-pro-latest` (40s per-model timeout, JSON response mode).
- **Stage 1 — Context & Narration:**
  - `prepareContext()` summarizes documents over `6,000` characters in chunks so long educational material is not truncated.
  - `generateNarration()` produces a cohesive multi-scene spoken script (`narration` + `educationalObjective`).
- **Stage 2 — Visual Director & Repair Loop:**
  - `buildVisualDirectorPrompt()` plans structured scenes with `actors`, `svgParts`, `continuity.keepIds`, and chronological `beats` (`{ id, cue, action, targets, params }`).
  - `validateStoryboard()` (`src/lib/storyboard/schema.js`) validates every scene against the shared registry (`src/lib/storyboard/registry.js`), checks that every `cue` matches the `narration` in chronological order, rejects unsafe SVG tags/attributes, and prevents generic icon-only slides. On failure, validation errors are fed back to Gemini for up to 3 repair attempts before returning an explicit `422` error.

---

### 3. Shared Asset, Visualizer & Action Registry (`src/lib/storyboard/registry.js`)
All actors and animations are constrained to a single registry shared by the Gemini prompt, validator, layout engine, and Remotion renderer:

- **Primary Visualizers (`SUPPORTED_ACTOR_KINDS`):**
  - `custom-svg`: Multi-part organic SVG illustrations (`path`, `ellipse`, `circle`, `rect`, `line`, `polygon`, `text`, `g`) rendered with progressive stroke drawing (`pathLength={100}`), auto-fitted `viewBox`, and `sketchy-ink` SVG turbulence filter (`src/remotion/components/SchematicAndCustomSvg.jsx`).
  - `schematic`: Interactive node-and-link scientific schematics supporting `appear`, `merge`, `shatter`, and legends.
  - `neural-net`, `process-queue`, `db-table`: Domain-specific visualizers for AI/ML, OS scheduling, and relational databases (`src/remotion/components/DomainVisuals.jsx`).
  - `chart`, `table`, `array`, `equation`, `shape`: Data charts, progressive tables, sorting arrays with `swap` animations, equations, and geometric shapes (`src/remotion/components/ChartsAndAlgorithms.jsx`).
  - `icon` / `layered-svg`: Curated vector props across CS (`cpu`, `ram`, `server`, `database`, `router`, `packet`, ...), Science (`cell`, `plant-cell`, `dna`, `atom`, `tree`, `sun`, `leaf`, ...), and General (`car`, `person`, `factory`, `clock`, ...) (`src/remotion/icons/IconLibrary.jsx`).
  - `text`: Scene headings and callouts.
- **Supported Actions (`SUPPORTED_ACTIONS`):** `draw`, `appear`, `write`, `reveal`, `fade-in`, `highlight`, `underline`, `circle-emphasis`, `move`, `connect`, `flow`, `trace-path`, `fill`, `transform`, `compare`, `zoom`, `camera-focus`, `pan`, `clear`, `exit`, `plot`, `swap`, `grow`, `shrink`, `rotate`, `orbit`, `merge`, `split`, `shatter`.

---

### 4. Audio Synthesis & Word-Level Cue Synchronization
- **TTS + Word Timings (`scripts/generate_tts_with_timings.py`):**
  1. Synthesizes each scene's `narration` to `.mp3` via `gTTS`.
  2. Runs `faster-whisper` (`tiny.en`, `word_timestamps=True`) on the generated audio to extract word-level start/end timestamps and total duration.
- **Cue Alignment (`src/lib/storyboard/cueMapper.js`):**
  - `alignNarrationWords()` aligns the authoritative original `narration` words to the Whisper timestamps so subtitles never suffer from ASR spelling errors.
  - `findCueTiming()` maps each beat's `cue` phrase (exact substring or 3-word anchor) to its spoken start/end time, with sentence-level fallback and proportional fallback logging when needed.
  - `mapBeatsToTimeline()` converts cue timestamps into exact Remotion `startFrame` / `endFrame` intervals at `30 fps`.

---

### 5. Layout Engine & Remotion Video Composition
- **Layout Engine (`src/lib/storyboard/layoutEngine.js`):** Maps semantic slots (`top`, `center`, `left`, `right`, `bottom`, `sequence`, `cycle`, `grid`) and relative placements (`above`, `below`, `left-of`, `right-of`) onto a `1280×720` canvas with `40px` safe margins, `32px` minimum text size, collision/overlap adjustment, and reserved bottom subtitle space.
- **Remotion Renderer (`scripts/render_remotion_video.mjs` & `src/remotion/`):**
  - `ExplainerVideo.js` sequences all scenes with `hydrateContinuityActors()` so `continuity.keepIds` objects persist cleanly across consecutive scenes.
  - `WhiteboardScene.jsx` renders the grid paper background, actors, foreground `FlowPacket` / `MotionArrow` / `ImpactBurst` overlays, camera focus/zoom, and a rolling 7-word highlighted caption bar.
  - Exports the final H.264/AAC MP4 to `public/temp/final-<jobId>.mp4`.

---

## Interactive AI Mind Maps

- **Route:** `src/app/api/ai/mindmap/route.js`
- **Viewer:** `src/components/MindMapViewer.js`
- Generates a multi-level hierarchical JSON tree from any topic with SVG Bézier connectors, expand/collapse branches, inline node editing, and drag-and-drop reparenting.

---

## Project Structure

```text
├── scripts/
│   ├── generate_tts_with_timings.py   # gTTS audio + faster-whisper word timestamps
│   ├── render_remotion_video.mjs      # Server-side Remotion bundle & MP4 renderer
│   ├── render_collision_demo.mjs      # Standalone physics collision verification render
│   ├── test_c4_single_scene.mjs       # Single-scene C4 photosynthesis render test
│   └── test_6_topics.mjs              # Multi-topic end-to-end verification script
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── ai/transform/route.js  # Two-stage Gemini narration + Visual Director
│   │   │   ├── ai/mindmap/route.js    # Hierarchical mind map generator
│   │   │   ├── video/generate/route.js# TTS alignment + Remotion MP4 orchestration
│   │   │   ├── experiences/           # Saved experiences CRUD APIs
│   │   │   ├── templates/             # Starter templates API
│   │   │   └── analytics/             # Usage & engagement analytics API
│   │   ├── studio/page.js             # AI Studio (2D Vector SketchFlow Explainer + types)
│   │   ├── builder/[id]/page.js       # Scene & block editor
│   │   ├── preview/[id]/page.js       # Experience & video player preview
│   │   ├── experiences/page.js        # Saved experiences dashboard
│   │   ├── templates/page.js          # Templates gallery
│   │   └── analytics/page.js          # Analytics dashboard
│   ├── components/                    # VideoPlayer, MindMapViewer, Sidebar, TopBar
│   ├── lib/
│   │   ├── mongodb.js                 # Mongoose connection helper
│   │   └── storyboard/
│   │       ├── registry.js            # Shared actors, icons, colors, slots, actions
│   │       ├── schema.js              # Storyboard & SVG safety validator
│   │       ├── layoutEngine.js        # Semantic slot -> 1280x720 pixel layout + bounds
│   │       ├── cueMapper.js           # Word alignment & beat-to-frame mapper
│   │       └── diagnostics.js         # Visual diagnostics logger
│   ├── models/                        # Experience, Template, AnalyticsEvent schemas
│   └── remotion/
│       ├── Root.jsx                   # Remotion composition registration
│       ├── ExplainerVideo.js          # Multi-scene sequence + continuity hydration
│       ├── WhiteboardScene.jsx        # Main animated whiteboard scene & caption bar
│       ├── components/
│       │   ├── SchematicAndCustomSvg.jsx
│       │   ├── DomainVisuals.jsx
│       │   └── ChartsAndAlgorithms.jsx
│       └── icons/IconLibrary.jsx      # Bundled hand-drawn vector icon set
└── public/temp/                       # Generated MP4 output directory
```

---

## Tech Stack

- **Framework:** Next.js 16.2.2 (App Router + Turbopack), React 19
- **Video Engine:** Remotion 4.0.451 (`remotion`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/player`)
- **AI:** Google Generative AI (`@google/generative-ai`)
- **Speech & Alignment:** Python 3.10+, `gTTS`, `faster-whisper` (`tiny.en`), `FFmpeg` / `ffprobe`
- **Database:** MongoDB + Mongoose 9

---

## Getting Started

### 1. Prerequisites
- **Node.js 18+**
- **Python 3.10+**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/darpan-ai`) or via MongoDB Atlas
- **FFmpeg & ffprobe** on system `PATH`

### 2. Install Dependencies
```bash
npm install
pip install gtts faster-whisper
```

### 3. Configure Environment Variables
Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
MONGODB_URI=mongodb://127.0.0.1:27017/darpan-ai
```

### 4. Run the Development Server
```bash
npm run dev
```

Open [http://localhost:3000/studio](http://localhost:3000/studio), paste your content, and click **2D Vector SketchFlow Explainer** to generate and preview a video.

### 5. Lint & Verification Scripts
```bash
npm run lint
node scripts/render_collision_demo.mjs
```
