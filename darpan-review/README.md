# 🎥 Darpan-ai दर्पण: AI Content-to-Experience Platform

**Darpan-ai** is a full-stack AI platform that transforms raw text, notes, or topics into synchronized **2D vector whiteboard explainer videos** and **interactive AI mind maps**. Instead of stitching static slides or external raster images, Darpan-ai uses an autonomous storyboarding and vector-sketching pipeline that draws diagrams, flowcharts, tables, bar charts, and math equations stroke-by-stroke in lockstep with voiceover narration.

---

## 🚀 End-to-End Video Generation Architecture

Darpan-ai uses a **Monolithic Vector Whiteboard Pipeline**. The Next.js backend orchestrates AI storyboarding, concurrent voiceover synthesis, vector stroke rendering, and native MP4 concatenation so the frontend plays a single, gap-free `.mp4` stream.

```mermaid
graph TD
    A[User Content / Topic] --> B[POST /api/ai/transform]
    B --> C[Google Gemini Storyboarder]
    C --> D[Structured Scenes + visualSpec JSON]
    D --> E[MongoDB Experience Document]

    E --> F[POST /api/video/generate]
    F --> G[Per-Scene Concurrent Workers]

    subgraph Scene Worker
        G --> H[gTTS Voiceover MP3]
        H --> I[ffprobe Duration Probe]
        I --> J[Vector Whiteboard Renderer]
        D --> J
        J --> K[Stroke-by-Stroke H.264 + AAC MP4]
    end

    K --> L[ffmpeg concat]
    L --> M[Unified final.mp4]
```

---

## 🧠 How the Pipeline Works (Step by Step)

### 1. AI Storyboarding & Visual Planning (`/api/ai/transform`)
- **Route**: [src/app/api/ai/transform/route.js](src/app/api/ai/transform/route.js)
- **Model**: Google Gemini (`gemini-3.5-flash-lite`)
- **What happens**:
  1. The user submits raw content in the AI Studio.
  2. Gemini simplifies the material using analogies and step-by-step explanations, outputting a JSON storyboard of scenes.
  3. Each scene contains:
     - `narration`: Engaging, conversational voiceover text.
     - `imagePrompt`: Human-readable visual summary (editable in the Builder UI).
     - `animation`: Camera motion hint (`zoomIn`, `panLeft`, or `panRight`).
     - `visualSpec`: A structured `1280×720` whiteboard specification containing a `title` and an ordered `elements` array sequenced to match what is spoken.
  4. If the AI call fails or no API key is configured, a built-in fallback generator produces a valid multi-scene `visualSpec` storyboard so the pipeline never breaks.
  5. The resulting Experience and its scene blocks are persisted to MongoDB ([src/models/Experience.js](src/models/Experience.js)).

### 2. Supported Whiteboard Visual Primitives
The storyboarder selects the clearest visual representation for each scene rather than repeating plain text:

| Element Type | Purpose | Behavior |
| :--- | :--- | :--- |
| **`flowchart`** | Processes, pipelines, cause-and-effect | Draws connected nodes and directional edges |
| **`table`** | Comparisons, pros/cons, structured data | Reveals header and rows progressively row-by-row |
| **`barchart`** | Metrics, percentages, growth comparisons | Sketches axes, labeled bars, and values |
| **`math`** | Equations, formulas, chemical reactions | Renders LaTeX math notation stroke-by-stroke |
| **`circle` / `polygon` / `box`** | Spatial diagrams, pyramids, hierarchies | Sketches filled shapes with centered labels |
| **`arrow` / `line`** | Relationships, flows, dividers | Draws directional pointers and connectors |
| **`text` / `bullets`** | Key takeaways and annotations | Wraps and sketches concise callouts |

### 3. Voiceover Synthesis & Exact Timing (`/api/video/generate`)
- **Route**: [src/app/api/video/generate/route.js](src/app/api/video/generate/route.js)
- **Audio Script**: [scripts/generate_audio.py](scripts/generate_audio.py) (`gTTS`)
- **What happens**:
  1. All scenes are processed **concurrently** via `Promise.all`.
  2. For each scene, `generate_audio.py` synthesizes the `narration` into an `.mp3` file.
  3. `ffprobe` reads the exact millisecond duration of the generated audio.
  4. The target scene video duration is locked to `audioDuration + 1.5s` so the narration never cuts off and the completed diagram lingers briefly before the next scene.

### 4. Continuous Vector Whiteboard Rendering
- **Renderer**: Python Cairo vector engine (`1280×720` @ `24 fps`)
- **What happens**:
  1. Reads the scene's JSON spec (`duration`, `audioPath`, `animation`, `visualSpec`).
  2. Allocates a **complexity-weighted time slot** to every element across `0.0s` to `duration - 0.5s` with **zero dead gaps**, ensuring the whiteboard is continuously sketching while the narrator speaks.
  3. Each primitive is drawn progressively along vector Bézier/line paths with a glowing pen tip, subtle `CameraAnimation` (`zoomIn` / `panLeft` / `panRight`), and procedural pen-on-board sound effects mixed with the voiceover track (`H.264` video + `AAC` audio).
  4. If a legacy scene has no `visualSpec`, the renderer automatically generates a clean fallback whiteboard layout from its `narration`.

### 5. Final Compilation & Cleanup
1. Once all scene `.mp4` files finish rendering, they are sorted by scene index.
2. `ffmpeg -f concat -c copy` stitches all scenes into a single `public/temp/final-<jobId>.mp4`.
3. Temporary per-scene `.mp3`, `.json`, `_merged.mp4`, and concat list files are automatically deleted.
4. The frontend [VideoPlayer.js](src/components/VideoPlayer.js) streams the unified MP4 natively with full seek/download support.

---

## 🧠 Interactive AI Mind Maps

Alongside video generation, Darpan-ai includes an interactive **AI Mind Map** workflow:
- **Route**: `src/app/api/ai/mindmap/route.js`
- **Viewer**: `src/components/MindMapViewer.js`
- Generates a multi-level hierarchical JSON tree from any topic, with smooth SVG Bézier connectors, expand/collapse branches, inline node editing, and drag-and-drop reparenting.

---

## 📁 Project Structure

```text
├── scripts/
│   ├── generate_audio.py          # gTTS voiceover generator
│   └── ...                        # Vector whiteboard scene renderer
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── ai/
│   │   │   │   ├── transform/     # Gemini storyboard + visualSpec generator
│   │   │   │   └── mindmap/       # Hierarchical mind map generator
│   │   │   ├── video/generate/    # Concurrent scene orchestration & ffmpeg concat
│   │   │   ├── experiences/       # CRUD APIs for saved experiences
│   │   │   ├── templates/         # Experience templates API
│   │   │   └── analytics/         # Usage & engagement analytics API
│   │   ├── studio/                # AI Studio (content input -> transform -> preview)
│   │   ├── builder/[id]/          # Scene & block editor
│   │   ├── preview/[id]/          # Experience & video player preview
│   │   ├── experiences/           # Saved experiences dashboard
│   │   ├── templates/             # Starter templates gallery
│   │   └── analytics/             # Analytics charts
│   ├── components/                # VideoPlayer, MindMapViewer, Sidebar, TopBar
│   ├── lib/                       # MongoDB connection & seed helpers
│   └── models/                    # Mongoose schemas (Experience, Template, AnalyticsEvent)
└── public/temp/                   # Generated final MP4 output directory
```

---

## 🛠️ Tech Stack

- **Frontend / Backend**: Next.js 16 (App Router + Turbopack), React 19
- **Database**: MongoDB + Mongoose
- **AI Intelligence**: Google Generative AI (`@google/generative-ai`)
- **Vector Rendering Engine**: Python 3.10+, Cairo (`pycairo` / `cairocffi`), `numpy`, `matplotlib`, `svgelements`, `hershey-fonts`, `imageio-ffmpeg`
- **Audio & Media**: `gTTS`, `FFmpeg` / `ffprobe`

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js 18+**
- **Python 3.10+**
- **MongoDB** running locally (or a MongoDB Atlas URI)
- **FFmpeg & ffprobe** installed and available on your system `PATH`

### 2. Environment Variables
Create a `.env.local` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
MONGODB_URI=mongodb://127.0.0.1:27017/darpan-ai
```

### 3. Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install Python dependencies
pip install gTTS pycairo cairocffi numpy matplotlib svgelements hershey-fonts imageio imageio-ffmpeg pillow
```

### 4. Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser, head to **AI Studio**, enter any topic or article, and generate a whiteboard explainer video or mind map.

---

## 📝 License

Licensed under the MIT License. See the `LICENSE` file for details.
