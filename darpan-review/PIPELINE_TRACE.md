# Pipeline Trace — Most Recent Generated Video

## 1. Run Summary
- **Experience ID**: `exp-1798355783539-x11q9u` (stored in MongoDB `darpan-ai.experiences`; full document saved in `samples/latest_experience.json`)
- **Title**: `"Quantum Chromodynamics Explained"`
- **Exported Video**: `public/temp/final-1798355786594-7k1de.mp4` (`1280×720`, `30 fps`, `h264` + `aac`, `68.48s` total duration)
- **Server Timings** (from Next.js dev log, see `samples/server_log_excerpt.txt`):
  - First `POST /api/ai/transform` failed with `500` (`503 Service Unavailable` from `gemini-3.5-flash-lite` before the multi-model fallback was added).
  - Second `POST /api/ai/transform` succeeded (`200` in `11.0s`), producing 6 scenes.
  - `POST /api/video/generate` succeeded (`200` in `81s`).

---

## 2. Missing Intermediate Artifacts (Not Saved)
- `src/app/api/video/generate/route.js` deletes per-scene `tts-<jobId>-<idx>.mp3`, `tts-<jobId>-<idx>.json` (the `faster-whisper` word-level timestamp files), and `scenes-<jobId>.json` in its `finally` block (lines 84–92).
- Therefore, exact per-scene word-timestamp JSONs for `final-1798355786594-7k1de.mp4` were **not** preserved on disk. The scene plan below comes directly from the saved MongoDB `Experience` document (`samples/latest_experience.json`), and the 4 frames in `frames/` were extracted directly from `final-1798355786594-7k1de.mp4`.

---

## 3. Original User Input & Final Narration
- **Original Input** (`content` in `samples/latest_experience.json`):
  A 5-sentence physics explanation of Quantum Chromodynamics (QCD), color charge, gluons, flux tubes, asymptotic freedom, color confinement, and quark-antiquark pair creation.
- **Generated 6-Scene Narration**:
  1. `scene-1`: *"Quantum Chromodynamics is the fundamental quantum field theory that describes the strong force, binding quarks into protons, neutrons, and other hadrons."*
  2. `scene-2`: *"Unlike electromagnetism relying on electric charge and photons, QCD operates through color charge categorized as red, green, and blue, mediated by gluons."*
  3. `scene-3`: *"Because gluons carry color charge, they interact strongly, squeezing the force field into a narrow flux tube rather than spreading out."*
  4. `scene-4`: *"This gives rise to asymptotic freedom at high energies and color confinement as quarks are pulled apart."*
  5. `scene-5`: *"If enough energy is applied, the flux tube snaps, converting input energy directly into a brand-new quark-antiquark pair."*
  6. `scene-6`: *"Consequently, individual quarks and gluons can never be observed independently, existing permanently locked inside colorless composite states."*

---

## 4. Three Representative Moments (Extracted Frames vs. Intended Visuals)

### Moment A — `t = 0.5s` (`frames/frame_00_5s.png`, Scene 1)
- **Narration**: *"Quantum Chromodynamics is the fundamental quantum field theory that describes the strong force, binding quarks into protons, neutrons, and other hadrons."*
- **Gemini Visual Plan**:
  - Actors: `qcd_title` (`kind: "text"`, `slot: "top"`), `quark_group` (`kind: "group"`, `slot: "left"`), `hadron_atom` (`kind: "icon"`, `icon: "atom"`, `slot: "right"`).
  - Beats: `b1_1` (`draw` `qcd_title` on `"Quantum Chromodynamics"`), `b1_2` (`merge` `quark_group` & `hadron_atom` on `"binding quarks into protons, neutrons, and other hadrons"`).
- **What Actually Rendered**:
  - `qcd_title` rendered cleanly at top.
  - Both `Quarks` (`kind: "group"`) and `Hadron` (`icon: "atom"`) rendered as **dashed rounded rectangles** (`WhiteboardIcon` fallback in `IconLibrary.jsx`) because `atom` is listed in `KNOWN_ICONS` (`schema.js`) but has no SVG implementation in `IconLibrary.jsx`, and `group` falls through to `WhiteboardIcon`. Later in Scene 1, `merge` had no effect because `WhiteboardScene.jsx` does not implement `merge`.

### Moment B — `t = 22.0s` (`frames/frame_22_0s.png`, Scene 2)
- **Narration**: *"Unlike electromagnetism relying on electric charge and photons, QCD operates through color charge categorized as red, green, and blue, mediated by gluons."*
- **Gemini Visual Plan**:
  - Actors: `em_label` (`text`, `top-left`), `qcd_label` (`text`, `top-right`), `gluon_particle` (`icon: "atom"`, `center`).
  - Beats: `draw` `em_label`, `appear` `qcd_label` & `gluon_particle`.
- **What Actually Rendered**:
  - `em_label` (`color: "gray"`) fell back to navy text (`gray` is not in `PALETTE`), `qcd_label` rendered in green at `top-right`, and `Gluon` rendered as a **dashed orange rectangle** (again because `atom` has no SVG in `IconLibrary.jsx`).

### Moment C — `t = 67.5s` (`frames/frame_67_5s.png`, Scene 6)
- **Narration**: *"Consequently, individual quarks and gluons can never be observed independently, existing permanently locked inside colorless composite states."*
- **Gemini Visual Plan**:
  - Continuity: `keepIds: ["new_quark"]` (carried from Scene 5).
  - New Actor: `lock_icon` (`icon: "lock"`, `slot: "center"`, `style: { color: "gold", size: "lg" }`).
  - Beats: `b6_1` (`merge` `new_quark` + `lock_icon`), `b6_2` (`draw` `lock_icon`).
- **What Actually Rendered**:
  - Continuity worked: `Quark Pair` (`new_quark`) persisted from Scene 5 and was automatically nudged below `Permanent Confinement` (`lock_icon`) by `layoutEngine.js` with zero overlap.
  - However, both `lock` and `atom` rendered as **blue dashed rectangles** (`lock` is in `KNOWN_ICONS` but missing from `IconLibrary.jsx`; `gold` and `cyan` are not in `PALETTE`), and `merge` produced no motion.
