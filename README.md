# Darpan-ai (दर्पण): Content-to-Experience Platform

**Darpan-ai** is a full-stack AI platform that transforms raw text, notes, URLs, or educational topics into synchronized **Whiteboard animations**, **2D Vector SketchFlow Explainer videos**, and **Interactive AI Mind Maps**, backed by a MongoDB experience library, scene builder, preview player, templates, and analytics.

Both video engines share a **full-content semantic planning stage** (`analyzeLessonContent`) so visuals represent the actual meaning and domain of a lesson rather than matching isolated keywords to unrelated props.

---

## Video Pipelines at a Glance

Darpan-ai offers two distinct, isolated video rendering pipelines directly from **AI Studio**:

| Feature | Whiteboard animation | 2D Vector SketchFlow Explainer |
| :--- | :--- | :--- |
| **AI Studio Button** | `Whiteboard animation` | `2D Vector SketchFlow Explainer` |
| **API `type` Parameter** | `"story"` | `"sketchflow"` (default) |
| **Gemini API Key Env** | `GEMINI_API_KEY_WHITEBOARD` (fallback: `GEMINI_API_KEY`) | `GEMINI_API_KEY_SKETCHFLOW` (fallback: `GEMINI_API_KEY`) |
| **AI Planning Stage** | `analyzeLessonContent` -> `buildHandanimWhiteboardPrompt` | `analyzeLessonContent` -> `generateNarration` -> `buildVisualDirectorPrompt` |
| **Validation Loop** | `validateWhiteboardRelevance` (up to 3 attempts) | `validateStoryboard(parsed, lessonAnalysis)` (up to 3 attempts) |
| **Renderer** | Python **PyCairo** + **handanim** (`scripts/render_handanim_scene.py`) | **Remotion** React + SVG (`scripts/render_remotion_video.mjs`) |
| **Output Resolution / FPS** | `1280×720` @ `24 fps` (MP4 via `ffmpeg` concat) | `1280×720` @ `30 fps` (H.264 MP4) |
| **Text / Handwriting** | Bundled **Kalam** TTF stroke-by-stroke handwriting + solid marker fill (`SolidHandwrittenText`) | Rolling 7-word kinetic caption bar + crisp SVG/React labels |
| **Pointer / Timing Model** | Single global `glowing_dot` pointer via `SequentialAnimationScheduler` (`1.1s` hold on scenes >= 5s) | Word-level cue alignment via `gTTS` + `faster-whisper` (`tiny.en`) + `cueMapper.js` |
| **Audio** | `gTTS` MP3 + `ffprobe` duration + pen sketch sound | `gTTS` MP3 + `faster-whisper` word timestamps |
| **Experience Tags** | `['video', 'whiteboard-handanim']` | `['video', 'ai-generated']` |

---

## End-to-End Architecture

```mermaid
flowchart TD
    A["User Input (Text / URL / Notes) in AI Studio"] --> B{"Choose Video Mode"}
    B -->|"Whiteboard animation (type='story')"| C["POST /api/ai/transform"]
    B -->|"2D Vector SketchFlow Explainer (type='sketchflow')"| C

    C --> D["prepareContext (chunking > 6000 chars)"]
    D --> E["analyzeLessonContent (full-content semantic plan)"]

    subgraph P1["Pipeline 1: Whiteboard Animation (PyCairo + handanim)"]
        E -->|"story"| W1["buildHandanimWhiteboardPrompt"]
        W1 --> W2["validateWhiteboardRelevance (up to 3 attempts)"]
        W2 --> W3["Save Experience (renderMode='handanim')"]
        W3 --> W4["POST /api/video/generate"]
        W4 --> W5["scripts/generate_audio.py (gTTS) + ffprobe (+1.5s)"]
        W5 --> W6["scripts/render_handanim_scene.py (handanim_engine + Kalam + Scheduler)"]
        W6 --> W7["ffmpeg -f concat -> public/temp/final-<jobId>.mp4"]
    end

    subgraph P2["Pipeline 2: 2D Vector SketchFlow Explainer (Remotion)"]
        E -->|"sketchflow"| S1["generateNarration (multi-scene script)"]
        S1 --> S2["buildVisualDirectorPrompt (actors, svgParts, beats, cues)"]
        S2 --> S3["validateStoryboard (schema + cue + SVG safety + relevance, 3 attempts)"]
        S3 --> S4["Save Experience to MongoDB"]
        S4 --> S5["POST /api/video/generate"]
        S5 --> S6["scripts/generate_tts_with_timings.py (gTTS + faster-whisper tiny.en)"]
        S6 --> S7["cueMapper.js (alignNarrationWords + mapBeatsToTimeline)"]
        S7 --> S8["scripts/render_remotion_video.mjs (ExplainerVideo + WhiteboardScene)"]
        S8 --> S9["H.264 MP4 -> public/temp/final-<jobId>.mp4"]
    end
```

---

## Shared AI Intelligence & Reliability Layer

Implemented in [`src/app/api/ai/transform/route.js`](src/app/api/ai/transform/route.js):

- **Long-Document Chunking (`prepareContext`):** Documents longer than `6,000` characters are summarized in `5,500`-character chunks (up to 4 chunks) into a structured outline before storyboarding so key concepts are not truncated.
- **Full-Content Semantic Planning (`analyzeLessonContent`):** Runs before storyboard generation for **both** pipelines. It identifies the overall topic, domain (`math_cs`, `biology`, `chemistry`, `physics`, `business`, `general`), learning goal, relationships, formulas, and per-segment `recommendedVisual` / `mustAvoidIllustrations` lists. This prevents keyword traps such as drawing an atom for *information*, a molecule for *Shannon entropy*, or a CPU chip for *data compression*.
- **Model Fallback & Retry (`callGeminiWithFallback`):**
  - Uses `@google/generative-ai` in JSON mode (`responseMimeType: 'application/json'`, `maxOutputTokens: 8192`) with a `40s` timeout per request.
  - Fallback model chain: `gemini-3.5-flash-lite` -> `gemini-flash-latest` -> `gemini-flash-lite-latest` -> `gemini-pro-latest`.
  - Retries transient errors (`503`, `Service Unavailable`, `timed out`, `500`, `fetch failed`) up to 2 times with a `1.5s` backoff on non-Pro models.
  - Falls back to the default `GEMINI_API_KEY` client if a mode-specific key (`GEMINI_API_KEY_WHITEBOARD` or `GEMINI_API_KEY_SKETCHFLOW`) is distinct and fails.

---

## Pipeline 1: Whiteboard Animation (`PyCairo` + `handanim`)

Triggered by clicking **Whiteboard animation** (`type: 'story'`). Scenes are saved with `renderMode: 'handanim'` and rendered entirely with Python vector graphics (no external image assets).

### 1. Semantic Storyboarding & Relevance Validation
- `buildHandanimWhiteboardPrompt()` turns the semantic lesson plan into structured scenes containing `visualSpec` (`title`, `layout`, `elements`).
- `validateWhiteboardRelevance()` rejects empty specs and catches domain mismatches (for example, `atom`/`molecule`/`water_cycle` in an entropy/information/compression lesson, `cpu` when narration is not about CPU hardware, or science props in `math_cs` lessons). Failed outputs are sent back to Gemini with explicit error feedback for up to 3 attempts; unrecoverable failures return HTTP `422`.

### 2. Modular Python Engine (`scripts/handanim_engine/`)
- **`primitives.py` — Vector Primitives:**
  - Shapes & lines: `line`, `dashed_line`, `box` / `rectangle` / `rounded_rect`, `circle`, `ellipse`, `polygon`, `polyline`, `arc`, `curve` / `quad_bezier` / `cubic_bezier`, SVG `path` (`M`/`L`/`H`/`V`/`Q`/`C`/`Z`).
  - Connectors & annotations: `arrow`, `connector`, `double_arrow`, `curved_arrow`, `bracket` / `brace`, `highlight`, `underline`, `callout`, `group`.
  - Educational elements: `text` / `multiline_text`, `bullets`, `math`, `table`, `barchart`, `linechart`, `piechart`, `flowchart`, and `coordinate_graph` (supports `log2`/`log10` equations and labeled `points: [{ x, y, label, color }]`).
- **`illustrations.py` — Procedural Illustration Registry (`ILLUSTRATION_REGISTRY`):**
  - **Biology:** `human_brain`, `human_heart`, `human_lungs`, `human_eye`, `plant_cell`, `animal_cell`, `neuron`, `dna_helix`, `mitochondria`, `photosynthesis`
  - **Science:** `atom`, `molecule`, `solar_system`, `water_cycle`
  - **Chemistry / Stereochemistry:** `chirality`, `enantiomers`, `stereoisomers`, `receptor_binding`, `chirality_summary`
  - **Computer Science & Math / Information Theory:** `cpu`, `database`, `client_server`, `neural_network`, `transformer`, `binary_search_tree`, `linked_list`, `binary_search`, `database_normalization`, `probability_distribution`, `information_curve`, `data_compression`, `quadratic_graph`
  - **Physics:** `electric_circuit`, `projectile_motion`, `wave_motion`
  - Also maps aliases (`brain`, `heart`, `lungs`, `respiratory_system`, `eye`, `cell`, `dna`, `ai_model`, `cnn`, `gpu`, `attention`, `ml_pipeline`, `binary_tree`, `tree`, `circuit`, `coordinate_graph`, `newtons_laws`, `chiral_center`, `biological_interaction`, `shannon_entropy`) and falls back to `_draw_generic_composite()` for custom unregistered names.
- **`layout_and_validator.py` — Layout & Bounds Repair:**
  - Enforces 7 `SUPPORTED_LAYOUTS`: `diagram_with_notes`, `step_by_step`, `math_explanation`, `comparison`, `architecture`, `process_cycle`, `concept_explanation`.
  - Clamps elements inside a `1280×720` canvas (`SAFE_MARGIN = 50`, `HEADER_BOTTOM_Y = 122`), reserves takeaway pills at `y = 622`, sizes primary `diagram_with_notes` illustrations to `622 px` wide, and aligns `comparison` dual-chart heights (`255 px`) with notes at `y = 445`.
- **`typography.py` — Kalam Handwriting & Font Metrics:**
  - Bundles `Kalam-Regular.ttf` and `Kalam-Bold.ttf` under `scripts/handanim_engine/fonts/` (fallback: `feasibly`).
  - `SolidHandwrittenText` traces actual Kalam glyph strokes letter-by-letter (`disable_sketch=True`) followed by a solid marker fill pass so text animates naturally and finishes crisp and high-contrast.
  - `format_chemical_notation()` normalizes Unicode subscripts (`₀–₉`) to ASCII digits for clean Kalam stroke paths.
  - `TypographyManager` measures and wraps text using font metrics (not character-count guesses) at `1280×720`:

| Category | Size | Weight | Color |
| :--- | ---: | :--- | :--- |
| `main_heading` | `50 px` | Bold | `#153A75` |
| `scene_title` | `44 px` | Bold | `#153A75` |
| `subheading` | `34 px` | Bold | `#1456B8` |
| `body` / `bullets` | `28 px` | Regular | `#172033` |
| `takeaway` | `28 px` | Bold | `#172033` (bg `#FEF3C7`, border `#D97706`) |
| `math_formula` | `34 px` | Bold | `#1456B8` |
| `chemical_label` | `26 px` | Bold | `#172033` |
| `diagram_label` | `25 px` | Bold | `#172033` |
| `annotation` | `23 px` | Regular | `#283548` |

- **`scheduler.py` — Single-Pointer Sequential Scheduler:**
  - `SequentialAnimationScheduler` schedules every operation in strictly non-overlapping `[start_time, end_time]` slots inside `draw_window`, ensuring **at most one active `glowing_dot` drawing pointer** exists at any frame.
  - Reserves a study hold (`1.1s` for scenes >= `5.0s`, `0.55s` for shorter scenes) so the completed board stays visible before transitioning.

### 3. Audio & Video Export
- `scripts/generate_audio.py` generates per-scene MP3s with `gTTS`, and `ffprobe` measures duration (`+1.5s` padding).
- `scripts/render_handanim_scene.py` reads the scene JSON spec (`utf-8-sig`), adds subtle `CameraAnimation` (`zoomIn`, `panLeft`, `panRight`), renders with `handanim` (`1280×720` @ `24 fps`, `sketch_sound=True`, `sketch_sound_style="pen"`, `preset="fast"`, `crf=22`), and `ffmpeg -f concat` merges scenes into `public/temp/final-<jobId>.mp4`.

---

## Pipeline 2: 2D Vector SketchFlow Explainer (`Remotion`)

Triggered by clicking **2D Vector SketchFlow Explainer** (`type: 'sketchflow'`, default). Uses a shared actor/action registry, word-level audio alignment, and React + SVG rendering.

### 1. Narration, Visual Director & Validation
- `generateNarration()` creates a multi-scene script (`title`, `scenes[{ id, educationalObjective, narration }]`).
- `buildVisualDirectorPrompt()` plans structured scenes with `actors`, `svgParts`, `continuity.keepIds`, and chronological `beats` (`{ id, cue, action, targets, params }`).
- `validateStoryboard(storyboard, lessonAnalysis)` (`src/lib/storyboard/schema.js`) checks:
  - Registry compliance for actor kinds, icon keys, slots, colors, and beat actions.
  - Chronological cue presence inside `narration`.
  - Strict SVG tag/attribute allowlists (`SAFE_SVG_TAGS`, `SAFE_SVG_ATTRS`) and rejects unsafe patterns (`javascript:`, `<script`, `on*=`).
  - Domain relevance against `lessonAnalysis`.
  - Retries up to 3 times with explicit validation error feedback before returning HTTP `422`.

### 2. Centralized Registry (`src/lib/storyboard/registry.js`)
Single source of truth shared across the prompt, validator, layout engine, and renderer:
- **`SUPPORTED_ACTOR_KINDS`:** `icon`, `layered-svg`, `custom-svg`, `schematic`, `neural-net`, `process-queue`, `db-table`, `chart`, `table`, `equation`, `array`, `shape`, `timeline`, `venn`, `number-line`, `text`.
- **`SUPPORTED_ICON_CATEGORIES`:**
  - *CS:* `cpu`, `ram`, `hard-disk`, `computer`, `laptop`, `client`, `server`, `database`, `cloud`, `router`, `mobile`, `file`, `folder`, `app`, `microchip`, `os`, `packet`
  - *Science:* `cell`, `plant-cell`, `animal-cell`, `brain`, `heart`, `lungs`, `dna`, `atom`, `molecule`, `solar-system`, `battery`, `circuit`, `magnet`, `microscope`, `tree`, `sun`, `leaf`, `planet`
  - *General:* `car`, `person`, `teacher`, `student`, `book`, `calendar`, `clock`, `factory`, `building`, `money`, `document`, `gear`, `lock`
- **`SUPPORTED_SLOTS`:** `center`, `left`, `right`, `top`, `bottom`, `top-left`, `top-right`, `bottom-left`, `bottom-right`, `sequence`, `cycle`, `grid`.
- **`SUPPORTED_ACTIONS`:** `draw`, `appear`, `write`, `reveal`, `fade-in`, `highlight`, `underline`, `circle-emphasis`, `move`, `connect`, `flow`, `trace-path`, `fill`, `transform`, `compare`, `zoom`, `camera-focus`, `pan`, `clear`, `exit`, `plot`, `swap`, `grow`, `shrink`, `rotate`, `orbit`, `merge`, `split`, `shatter`.
- **`SAFE_SVG_TAGS`:** `g`, `path`, `circle`, `rect`, `line`, `polygon`, `ellipse`, `text`.

### 3. Audio Synthesis & Word-Level Cue Mapping
- `scripts/generate_tts_with_timings.py` synthesizes narration to MP3 via `gTTS`, decodes to 16 kHz mono PCM via `ffmpeg` (avoiding PyAV metadata issues), and extracts word timestamps via `faster-whisper` (`tiny.en`, `device="cpu"`, `compute_type="int8"`, `word_timestamps=True`).
- `src/lib/storyboard/cueMapper.js` aligns authoritative narration words to Whisper timestamps (`alignNarrationWords`), matches each beat's `cue` (`findCueTiming`), and maps beats to exact Remotion frames at `30 fps` (`mapBeatsToTimeline`).

### 4. Remotion Layout & Rendering
- `src/remotion/ExplainerVideo.js` hydrates `continuity.keepIds` across adjacent scenes (`hydrateContinuityActors`).
- `src/remotion/WhiteboardScene.jsx` combines `src/lib/storyboard/layoutEngine.js` with the rolling **7-word kinetic caption bar** and specialized visualizers:
  - `src/remotion/components/SchematicAndCustomSvg.jsx` (`custom-svg`, `schematic`)
  - `src/remotion/components/DomainVisuals.jsx` (`neural-net`, `process-queue`, `db-table`)
  - `src/remotion/components/ChartsAndAlgorithms.jsx` (`chart`, `table`, `array`, `equation`, `shape`, `timeline`, `venn`, `number-line`)
  - `src/remotion/icons/IconLibrary.jsx` (curated vector icons)
- `scripts/render_remotion_video.mjs` bundles `src/remotion/Root.jsx` and renders `ExplainerVideo` to `public/temp/final-<jobId>.mp4` (`h264`, `30 fps`).

---

## Other Platform Features

- **AI Studio (`/studio`):** 4-step workflow (*Input Content -> Choose Type -> Transform -> Preview*) supporting **Whiteboard animation**, **2D Vector SketchFlow Explainer**, **Knowledge Quiz**, **Landing Page**, **Mind map**, **Infographic**, and **Microsite**.
- **Interactive AI Mind Maps:** Generated via `POST /api/ai/mindmap` and explored interactively in `src/components/MindMapViewer.js`.
- **Experiences, Builder & Preview:** Manage saved items in `/experiences`, edit scenes in `/builder/[id]`, and preview in `/preview/[id]`.
- **Templates & Analytics:** Browse starter templates (`/templates`) and view engagement metrics (`/analytics`).

---

## API Reference

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/ai/transform` | `POST` | Runs semantic planning, storyboard generation (`story` or `sketchflow`), validation/repair, and saves an `Experience` in MongoDB. |
| `/api/ai/mindmap` | `POST` | Generates structured mind map nodes and edges from input content. |
| `/api/video/generate` | `POST` | Dispatches to PyCairo/`handanim` (`renderMode: 'handanim'`) or Remotion (`SketchFlow`) rendering and returns `/temp/final-<jobId>.mp4`. |
| `/api/video/generate-scene` | `POST` | Generates an individual scene video segment. |
| `/api/video/init-playlist` | `POST` | Initializes a scene playlist manifest. |
| `/api/tts` | `POST` | Synthesizes text-to-speech audio. |
| `/api/experiences` | `GET`, `POST` | Lists or creates saved experiences. |
| `/api/experiences/[id]` | `GET`, `PUT`, `DELETE` | Fetches, updates, or deletes a specific experience. |
| `/api/templates` | `GET` | Lists starter templates. |
| `/api/analytics` | `GET` | Retrieves analytics events and metrics. |

---

## Project Structure

```text
├── scripts/
│   ├── handanim_engine/
│   │   ├── fonts/
│   │   │   ├── Kalam-Bold.ttf
│   │   │   └── Kalam-Regular.ttf
│   │   ├── __init__.py
│   │   ├── illustrations.py          # Procedural Cairo educational illustration registry
│   │   ├── layout_and_validator.py   # 7 layouts, canvas clamping, bounds repair
│   │   ├── primitives.py             # Vector shapes, charts, tables, coordinate_graph
│   │   ├── scheduler.py              # Single-pointer SequentialAnimationScheduler
│   │   └── typography.py             # SolidHandwrittenText, Kalam metrics & palette
│   ├── draw-whiteboard-animations.py
│   ├── generate_audio.py             # gTTS MP3 synthesis (Whiteboard pipeline)
│   ├── generate_fallback_image.py
│   ├── generate_tts_with_timings.py  # gTTS + faster-whisper tiny.en word timings
│   ├── render_collision_demo.mjs
│   ├── render_handanim_scene.py      # PyCairo/handanim scene renderer (1280×720 @ 24 fps)
│   ├── render_remotion_video.mjs     # Remotion bundler & H.264 MP4 renderer (30 fps)
│   ├── test_6_topics.mjs
│   ├── test_c4_single_scene.mjs
│   ├── test_handanim_15_topics.py
│   └── test_handanim_single_pointer.py
├── src/
│   ├── app/
│   │   ├── analytics/                # Analytics dashboard
│   │   ├── api/                      # 10 Next.js App Router API routes
│   │   ├── builder/[id]/             # Scene builder UI
│   │   ├── experiences/              # Saved experiences library
│   │   ├── preview/[id]/             # Preview player page
│   │   ├── studio/                   # AI Studio (Whiteboard & SketchFlow triggers)
│   │   └── templates/                # Starter templates gallery
│   ├── components/
│   │   ├── MindMapViewer.js
│   │   ├── Sidebar.js
│   │   ├── TopBar.js
│   │   └── VideoPlayer.js
│   ├── lib/
│   │   ├── mongodb.js
│   │   ├── seed.js
│   │   └── storyboard/
│   │       ├── cueMapper.js          # Whisper-to-narration word alignment & frame mapping
│   │       ├── diagnostics.js        # Visual storyboard diagnostics logging
│   │       ├── layoutEngine.js       # Slot-based Remotion layout engine
│   │       ├── registry.js           # Shared assets, icons, slots, actions & SVG allowlist
│   │       └── schema.js             # Storyboard + SVG + semantic relevance validator
│   ├── models/
│   │   ├── AnalyticsEvent.js
│   │   ├── Experience.js
│   │   └── Template.js
│   └── remotion/
│       ├── components/
│       │   ├── ChartsAndAlgorithms.jsx
│       │   ├── DomainVisuals.jsx
│       │   └── SchematicAndCustomSvg.jsx
│       ├── icons/
│       │   └── IconLibrary.jsx
│       ├── ExplainerVideo.js         # Scene series + continuity hydration
│       ├── Root.jsx
│       ├── Scene.js
│       └── WhiteboardScene.jsx       # Remotion scene renderer + 7-word caption bar
├── package.json
└── README.md
```

---

## Tech Stack

- **Frontend / Full-Stack:** Next.js `16.2.2`, React `19.2.4`, React DOM `19.2.4`, Framer Motion `12.38.0`, Lucide React `1.7.0`, Recharts `3.8.1`, `@dnd-kit/*`
- **Database:** MongoDB with Mongoose `9.5.0`
- **AI:** Google Gemini via `@google/generative-ai` `0.24.1`
- **Remotion Video Pipeline:** `remotion` `4.0.451`, `@remotion/bundler`, `@remotion/player`, `@remotion/renderer`, `hls.js`, `react-player`
- **Python Whiteboard & Audio Pipeline:** `handanim`, `pycairo`, `fonttools`, `numpy`, `gtts`, `faster-whisper` (`tiny.en`)
- **Media Tooling:** `ffmpeg` and `ffprobe`
- **Linting:** ESLint `9`, `eslint-config-next` `16.2.2`

---

## Getting Started

### 1. Prerequisites
- **Node.js** `18+` and `npm`
- **Python** `3.10+`
- **MongoDB** (local instance or Atlas connection string)
- **FFmpeg & ffprobe** available on `PATH`

### 2. Install Dependencies
```bash
npm install
pip install gtts faster-whisper handanim pycairo fonttools numpy
```

### 3. Configure Environment Variables
Create a `.env.local` file in the repository root (**never commit real API keys**):

```env
MONGODB_URI=mongodb://localhost:27017/darpan-ai

# Shared fallback Gemini key
GEMINI_API_KEY=your_default_gemini_api_key

# Optional per-pipeline Gemini keys (falls back to GEMINI_API_KEY if unset)
GEMINI_API_KEY_WHITEBOARD=your_whiteboard_gemini_api_key
GEMINI_API_KEY_SKETCHFLOW=your_sketchflow_gemini_api_key
```

### 4. Run the Application
```bash
npm run dev      # Start Next.js development server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## Verification & Test Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | Runs ESLint across the Next.js codebase. |
| `python scripts/test_handanim_15_topics.py` | Renders multi-topic regression scenes for the PyCairo/`handanim` engine. |
| `python scripts/test_handanim_single_pointer.py` | Verifies strictly sequential, single-pointer scheduling (`SequentialAnimationScheduler`). |
| `node scripts/render_collision_demo.mjs` | Renders a standalone Remotion collision demonstration. |
| `node scripts/test_c4_single_scene.mjs` | Tests a single Remotion C4 photosynthesis scene render. |
| `node scripts/test_6_topics.mjs` | Runs multi-topic checks across the SketchFlow/Remotion pipeline. |

---

## Security & Operational Notes

- **No shell-string command injection:** `src/app/api/video/generate/route.js` invokes Python, `ffprobe`, `ffmpeg`, and Node render scripts via `execFile` with argument arrays.
- **Strict SVG sanitization:** AI-generated `custom-svg` parts in the SketchFlow pipeline are validated against `SAFE_SVG_TAGS` and `SAFE_SVG_ATTRS`, blocking scripts and inline event handlers.
- **Temporary file cleanup:** Intermediate MP3, JSON timing/spec, concat, and per-scene MP4 artifacts created under `public/temp/` are deleted in a `finally` block after each render job, leaving only the final MP4.
- **Secrets:** Keep all API keys and database URIs in `.env.local` (git-ignored) and never hardcode credentials in source files.
