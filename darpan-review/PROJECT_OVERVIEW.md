# Darpan AI — Project Overview & Technical Handoff

- **Current Branch**: `new-approach`
- **Current Commit**: `d50cf5f22d029f225c0e82147d2ceb98855c7c9a` (`d50cf5f`)
- **Framework**: Next.js `16.2.2` (App Router + Turbopack), React `19.2.4`, MongoDB (`mongoose`), Remotion `4.0.451`, Python `3.14` (`gTTS`, `faster-whisper`)

> Note: `.env.local` is excluded for security. Required env vars: `GEMINI_API_KEY`, `MONGODB_URI`.

---

## 1. Clean Project Folder Structure

```text
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── eslint.config.mjs
├── jsconfig.json
├── next.config.mjs
├── package.json
├── package-lock.json
├── public/
│   ├── assets/ (drawing-hand.png, hand-mask.png — unused legacy assets)
│   └── docs/ (builder.png, demo.webp)
├── scripts/
│   ├── generate_audio.py
│   ├── generate_tts_with_timings.py
│   ├── render_collision_demo.mjs
│   ├── render_remotion_video.mjs
│   ├── run_tests.mjs
│   └── test_e2e_videos.mjs
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── ai/mindmap/route.js
    │   │   ├── ai/transform/route.js
    │   │   ├── analytics/route.js
    │   │   ├── experiences/route.js
    │   │   ├── experiences/[id]/route.js
    │   │   ├── templates/route.js
    │   │   └── video/generate/route.js
    │   ├── analytics/page.js (+ .module.css)
    │   ├── builder/[id]/page.js (+ .module.css)
    │   ├── experiences/page.js (+ .module.css)
    │   ├── preview/[id]/page.js (+ .module.css)
    │   ├── studio/page.js (+ .module.css)
    │   ├── templates/page.js (+ .module.css)
    │   ├── globals.css, layout.js, page.js
    ├── components/
    │   ├── MindMapViewer.js (+ .module.css)
    │   ├── Sidebar.js, TopBar.js (+ .module.css)
    │   └── VideoPlayer.js (+ .module.css)
    ├── lib/
    │   ├── mongodb.js
    │   ├── seed.js
    │   └── storyboard/
    │       ├── cueMapper.js
    │       ├── layoutEngine.js
    │       └── schema.js
    ├── models/
    │   ├── AnalyticsEvent.js, Experience.js, Template.js
    └── remotion/
        ├── components/ChartsAndAlgorithms.jsx
        ├── icons/IconLibrary.jsx
        ├── ExplainerVideo.js
        ├── Root.jsx
        ├── Scene.js (legacy unused component)
        └── WhiteboardScene.jsx
```

---

## 2. Pipeline Files & Responsibilities

| Stage | File Path | Main Functions / Components | Role in Pipeline |
| :--- | :--- | :--- | :--- |
| **User Input UI** | `src/app/studio/page.js` | Studio page component | Accepts user content and calls `POST /api/ai/transform`. |
| **Builder / Preview UI** | `src/app/builder/[id]/page.js`, `src/components/VideoPlayer.js` | `VideoPlayer`, `handleStart` | Displays scenes (`narration`, `imagePrompt`) and calls `POST /api/video/generate`. |
| **Gemini Visual Director** | `src/app/api/ai/transform/route.js` | `POST`, `buildDirectorPrompt`, `extractJson` | Calls Gemini (`gemini-3.5-flash-lite` with fallback to `gemini-flash-latest`, `gemini-flash-lite-latest`, `gemini-pro-latest`) to produce `actors`, `beats`, `continuity`, `narration`, and `meaning`. |
| **Schema & Validation** | `src/lib/storyboard/schema.js` | `validateStoryboard`, `resolveAsset`, `ALLOWED_ACTIONS`, `KNOWN_ICONS` | Validates actor kinds/slots, beat actions, cue presence in narration, target existence, chart/array data, and `keepIds` continuity. |
| **TTS & Word Timestamps** | `scripts/generate_tts_with_timings.py` | `synthesize_with_timings`, `get_whisper_model`, `probe_duration` | Synthesizes MP3 via `gTTS`, decodes to 16kHz PCM via `ffmpeg`, and extracts word timestamps via `faster-whisper` (`tiny.en`). |
| **Audio-to-Beat Sync** | `src/lib/storyboard/cueMapper.js` | `findCueTiming`, `mapBeatsToTimeline`, `normalizeToken` | Matches each `beat.cue` phrase to `wordTimings` and computes `startFrame` / `endFrame` at `30 fps`. |
| **Layout Engine** | `src/lib/storyboard/layoutEngine.js` | `computeSceneLayout`, `clampBox`, `boxesOverlap` | Maps semantic `slot` / `relation` to non-overlapping `1280×720` bounding boxes with `64px` margins and `>= 32px` text. |
| **Vector Assets** | `src/remotion/icons/IconLibrary.jsx` | `WhiteboardIcon`, `resolvePalette` | Renders hand-drawn SVG icons (`tree`, `car`, `client`, `server`, `sun`, `leaf`, `planet`, `cloud`, `gear`, `person`) and labeled dashed-box fallback. |
| **Charts & Algorithms** | `src/remotion/components/ChartsAndAlgorithms.jsx` | `ChartVisualizer`, `ArrayVisualizer`, `TableVisualizer` | Renders progressive line/bar charts, bubble-sort `compare`/`swap` arrays, and row-by-row tables. |
| **Scene & Video Renderer** | `src/remotion/WhiteboardScene.jsx`, `src/remotion/ExplainerVideo.js`, `src/remotion/Root.jsx` | `WhiteboardScene`, `ExplainerVideo`, `hydrateContinuityActors` | Executes beat animations frame-by-frame, carries `keepIds` actors across scenes, and renders rolling 7-word captions + `<Audio>`. |
| **Video Export Orchestrator** | `src/app/api/video/generate/route.js`, `scripts/render_remotion_video.mjs` | `POST`, `main` | Runs `generate_tts_with_timings.py` concurrently via `execFile`, maps cues, and spawns isolated Remotion bundler/renderer to output `public/temp/final-<jobId>.mp4`. |
| **Database** | `src/lib/mongodb.js`, `src/models/Experience.js` | `dbConnect`, `ExperienceSchema` | Persists generated `Experience` documents and scene blocks in MongoDB. |
