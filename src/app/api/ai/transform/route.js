import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Experience from '@/models/Experience';
import { validateStoryboard } from '@/lib/storyboard/schema';
import { logVisualDiagnostics, summarizeSceneVisuals } from '@/lib/storyboard/diagnostics';
import { computeSceneLayout } from '@/lib/storyboard/layoutEngine';
import {
  SUPPORTED_ACTIONS,
  SUPPORTED_ACTOR_KINDS,
  SUPPORTED_COLORS,
  SUPPORTED_ICON_CATEGORIES,
  SUPPORTED_SLOTS,
} from '@/lib/storyboard/registry';

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-pro-latest',
];

function extractJson(text) {
  const fenced = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/\{[\s\S]*\}/);
  const raw = fenced ? (fenced[1] || fenced[0]) : text;
  return JSON.parse(raw);
}

async function callGeminiWithFallback(genAI, prompt, startModelIdx = 0, fallbackGenAI = null) {
  let lastErr = null;
  const clients = fallbackGenAI ? [genAI, fallbackGenAI] : [genAI];

  for (const client of clients) {
    for (let i = startModelIdx; i < GEMINI_MODELS.length; i++) {
      const modelName = GEMINI_MODELS[i];
      const maxTries = modelName.includes('pro') ? 1 : 2;
      for (let t = 0; t < maxTries; t++) {
        try {
          const model = client.getGenerativeModel({
            model: modelName,
            generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 8192 },
          });
          const result = await Promise.race([
            model.generateContent(prompt),
            new Promise((_, reject) => setTimeout(() => reject(new Error(`${modelName} timed out after 40s`)), 40000)),
          ]);
          return { text: result.response.text(), modelUsed: modelName };
        } catch (err) {
          lastErr = err;
          const isTransient = /503|Service Unavailable|timed out|500|fetch failed/i.test(err.message || '');
          console.warn(`[Gemini] ${modelName} (try ${t + 1}/${maxTries}) failed: ${err.message}`);
          if (isTransient && t + 1 < maxTries) {
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          break;
        }
      }
    }
  }
  throw lastErr || new Error('All Gemini models failed.');
}

/**
 * Chunk long documents (> 6000 chars) into a concise semantic outline
 * so important educational context is never lost to truncation.
 */
async function prepareContext(genAI, content) {
  const trimmed = content.trim();
  if (trimmed.length <= 6000) return trimmed;

  const chunks = [];
  for (let i = 0; i < trimmed.length; i += 5500) {
    chunks.push(trimmed.slice(i, i + 5500));
  }

  const summaries = [];
  for (let idx = 0; idx < Math.min(chunks.length, 4); idx++) {
    const { text } = await callGeminiWithFallback(
      genAI,
      `Extract key concepts, entities, processes, numerical data, and relationships from this section (${idx + 1}/${chunks.length}) as JSON {"summary": "...", "keyFacts": ["..."]}:\n\n${chunks[idx]}`
    );
    summaries.push(text);
  }
  return `FULL DOCUMENT OUTLINE:\n${summaries.join('\n')}`;
}

/**
 * Stage 1: Generate high-quality educational narration scenes.
 */
async function generateNarration(genAI, contextText) {
  const prompt = `You are an expert educational scriptwriter. Turn the content below into a clear, engaging multi-scene explainer narration.
RULES:
1. Simplify complex jargon using analogies and concrete examples.
2. Each scene should explain one complete concept (2-4 spoken sentences per scene, ~15-25s). If the input is a single short paragraph (< 100 words), keep it as 1-2 cohesive scenes rather than fragmenting it into tiny 1-sentence scenes.
3. Narrations must flow continuously from introduction -> core mechanism -> example/data -> conclusion.

CONTENT:
"""
${contextText}
"""

Return ONLY valid JSON:
{
  "title": "Descriptive Video Title",
  "scenes": [
    {
      "id": "scene-1",
      "educationalObjective": "What the learner understands here",
      "narration": "Clear, natural spoken narration."
    }
  ]
}`;

  const { text } = await callGeminiWithFallback(genAI, prompt);
  const parsed = extractJson(text);
  if (!parsed?.scenes || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error('Narration generator returned no scenes.');
  }
  return parsed;
}

function buildVisualDirectorPrompt(narrationPlan, contextText, lessonAnalysis = null) {
  const semanticSection = lessonAnalysis
    ? `\nSEMANTIC LESSON PLAN (UNDERSTAND MEANING, DO NOT MATCH KEYWORDS BLINDLY):\n${JSON.stringify(lessonAnalysis, null, 2)}\n`
    : '';
  return `You are a Senior Educational Whiteboard Animation Director.
You are given the COMPLETE narration script and semantic lesson plan below. Design rich, detailed, progressive whiteboard illustrations that visually EXPLAIN the meaning and relationships — NEVER pick an unrelated icon/diagram (e.g., do NOT draw an atom for information, a molecule for entropy, or a CPU for compression)!

TOPIC CONTEXT:
${contextText.substring(0, 3500)}
${semanticSection}
NARRATION SCRIPT:
${JSON.stringify(narrationPlan, null, 2)}

CRITICAL DESIGN PHILOSOPHY:
1. **NO GENERIC BOXES OR ICON-ONLY SLIDES**: Do NOT represent biology, physics, or CS concepts as plain rectangles, plain circles, or 1-2 small icons. Every scene MUST center around a rich, recognizable, multi-layered "custom-svg" (or "neural-net", "process-queue", "db-table", "chart", "schematic").
2. **ORGANIC CUSTOM-SVG ILLUSTRATIONS** (viewBox: "0 0 800 420", slot: "center"):
   - Use organic Bezier "<path d='M ... Q ... C ...'>" curves for anatomical/physical silhouettes (e.g., curved leaf cuticle, kidney-bean guard cells around a stomatal pore, irregular mesophyll cells, double-membrane chloroplasts with internal stacked thylakoid grana, vascular bundle-sheath ring).
   - Include 8-14 separately addressable "svgParts" (EVERY part MUST have "id" and "tag": "path" | "ellipse" | "circle" | "rect" | "line" | "text", with at least 6 non-text structural parts and at least 2 organic "<path>" curves):
     * Place labels ("tag": "text", fontSize 18-22) OUTSIDE small organelles/structures with a leader "<line>" pointing to the part—NEVER cram a long name inside a small circle!
     * Keep all SVG coordinates inside x: 40..760, y: 30..390 so nothing clips.
   - Do NOT wrap the whole scene in an outer rectangle! Let the organic illustration breathe on the whiteboard.
3. **CHRONOLOGICAL SHORT CUES (4-6 BEATS PER SCENE)**:
   - Beat 1 MUST start at the opening phrase of "narration" (so the board is never blank at t=0s).
   - Every "cue" MUST be a SHORT 2-6 word verbatim phrase from "narration", ordered strictly chronologically.
   - Progressively reveal parts ("draw"), animate molecules/signals between parts ("flow" with params: { fromId: "actor.partA", toId: "actor.partB", label: "CO2", color: "#2563eb" }), highlight active structures ("highlight"), and zoom into key details ("zoom").
4. **VISUAL CONTINUITY ACROSS SCENES**:
   - NEVER put a "top" title ID in "continuity.keepIds" (each scene has its own single "top" title).
   - When consecutive scenes explain parts of the same system, keep the main diagram in "continuity.keepIds" rather than resetting the entire board.

EXAMPLE OF A HIGH-QUALITY ORGANIC CUSTOM-SVG SCENE:
{
  "id": "scene-1",
  "educationalObjective": "Show C4 spatial separation from mesophyll cells to bundle-sheath cells",
  "visualType": "anatomy",
  "meaning": "Curved leaf cross-section with guard cells, mesophyll cell, chloroplast with thylakoids, and bundle-sheath ring",
  "narration": "C4 plants spatially separate carbon capture. Outer mesophyll cells capture carbon dioxide and pump it into deep bundle-sheath cells.",
  "continuity": { "keepIds": [] },
  "actors": [
    { "id": "title_1", "kind": "text", "label": "C4 Spatial Separation", "slot": "top", "style": { "color": "navy", "size": "lg" } },
    {
      "id": "c4_leaf",
      "kind": "custom-svg",
      "label": "C4 Leaf Cross-Section",
      "slot": "center",
      "data": {
        "viewBox": "0 0 800 420",
        "svgParts": [
          { "id": "upper_epidermis", "tag": "path", "attrs": { "d": "M 40 70 Q 400 20 760 70 L 760 105 Q 400 60 40 105 Z", "fill": "#dcfce7", "stroke": "#15803d", "strokeWidth": 3.5 } },
          { "id": "lower_epidermis", "tag": "path", "attrs": { "d": "M 40 330 Q 220 355 340 345 M 460 345 Q 580 355 760 330", "fill": "none", "stroke": "#15803d", "strokeWidth": 4 } },
          { "id": "guard_left", "tag": "path", "attrs": { "d": "M 355 325 C 335 325 335 365 365 365 C 380 365 385 352 382 340 C 378 328 368 325 355 325 Z", "fill": "#86efac", "stroke": "#15803d", "strokeWidth": 3 } },
          { "id": "guard_right", "tag": "path", "attrs": { "d": "M 445 325 C 465 325 465 365 435 365 C 420 365 415 352 418 340 C 422 328 432 325 445 325 Z", "fill": "#86efac", "stroke": "#15803d", "strokeWidth": 3 } },
          { "id": "mesophyll_cell", "tag": "path", "attrs": { "d": "M 130 160 C 130 120 270 115 280 165 C 290 215 250 265 190 260 C 130 255 120 205 130 160 Z", "fill": "#bbf7d0", "stroke": "#15803d", "strokeWidth": 3.5 } },
          { "id": "chloroplast_outer", "tag": "ellipse", "attrs": { "cx": 205, "cy": 195, "rx": 46, "ry": 26, "fill": "#4ade80", "stroke": "#14532d", "strokeWidth": 3 } },
          { "id": "thylakoid_grana", "tag": "path", "attrs": { "d": "M 180 190 L 198 190 M 180 198 L 198 198 M 208 188 L 228 188 M 208 196 L 228 196 M 208 204 L 228 204", "fill": "none", "stroke": "#14532d", "strokeWidth": 3.5, "strokeLinecap": "round" } },
          { "id": "bundle_sheath", "tag": "path", "attrs": { "d": "M 480 135 C 540 110 660 120 675 185 C 690 250 630 295 555 290 C 480 285 450 210 480 135 Z", "fill": "#fef9c3", "stroke": "#b45309", "strokeWidth": 4 } },
          { "id": "vascular_core", "tag": "circle", "attrs": { "cx": 575, "cy": 210, "r": 32, "fill": "#fecaca", "stroke": "#b91c1c", "strokeWidth": 3 } },
          { "id": "lbl_stomata", "tag": "text", "text": "Stomatal Pore", "attrs": { "x": 400, "y": 398, "textAnchor": "middle", "fill": "#15803d", "fontSize": 20 } },
          { "id": "lbl_meso", "tag": "text", "text": "Mesophyll (PEP Carboxylase)", "attrs": { "x": 205, "y": 292, "textAnchor": "middle", "fill": "#15803d", "fontSize": 19 } },
          { "id": "lbl_bundle", "tag": "text", "text": "Bundle-Sheath (RuBisCO)", "attrs": { "x": 575, "y": 322, "textAnchor": "middle", "fill": "#b45309", "fontSize": 19 } }
        ]
      }
    }
  ],
  "beats": [
    { "id": "b1", "cue": "C4 plants spatially", "action": "draw", "targets": ["title_1", "c4_leaf.upper_epidermis", "c4_leaf.lower_epidermis", "c4_leaf.guard_left", "c4_leaf.guard_right", "c4_leaf.lbl_stomata"] },
    { "id": "b2", "cue": "Outer mesophyll cells", "action": "draw", "targets": ["c4_leaf.mesophyll_cell", "c4_leaf.chloroplast_outer", "c4_leaf.thylakoid_grana", "c4_leaf.lbl_meso"] },
    { "id": "b3", "cue": "capture carbon dioxide", "action": "flow", "targets": ["c4_leaf.guard_left", "c4_leaf.mesophyll_cell"], "params": { "fromId": "c4_leaf.guard_left", "toId": "c4_leaf.mesophyll_cell", "label": "CO2", "color": "#2563eb" } },
    { "id": "b4", "cue": "pump it into deep", "action": "draw", "targets": ["c4_leaf.bundle_sheath", "c4_leaf.vascular_core", "c4_leaf.lbl_bundle"] },
    { "id": "b5", "cue": "bundle-sheath cells", "action": "flow", "targets": ["c4_leaf.mesophyll_cell", "c4_leaf.bundle_sheath"], "params": { "fromId": "c4_leaf.mesophyll_cell", "toId": "c4_leaf.bundle_sheath", "label": "C4 Acid", "color": "#d97706" } }
  ]
}

STRICT REGISTRY (DO NOT USE ANYTHING OUTSIDE THESE LISTS):
- Allowed actor kind: ${[...SUPPORTED_ACTOR_KINDS].map((k) => `"${k}"`).join(' | ')}
- Allowed icons (supporting props ONLY):
  * CS: ${SUPPORTED_ICON_CATEGORIES.cs.join(', ')}
  * Science: ${SUPPORTED_ICON_CATEGORIES.science.join(', ')}
  * General: ${SUPPORTED_ICON_CATEGORIES.general.join(', ')}
- Allowed slot: ${[...SUPPORTED_SLOTS].map((k) => `"${k}"`).join(' | ')}
- Allowed style.color: ${[...SUPPORTED_COLORS].join(', ')}
- Allowed beat action: ${[...SUPPORTED_ACTIONS].map((k) => `"${k}"`).join(' | ')}

Return ONLY valid JSON:
{
  "title": "${narrationPlan.title}",
  "scenes": [ ... ]
}`;
}

function buildHandanimWhiteboardPrompt(contextText) {
  return `You are an expert educational whiteboard animator,
scientific illustrator, visual storyteller, and teacher.

Your task is to convert the supplied educational content into
a highly detailed, visually rich whiteboard explainer storyboard
using ONLY the existing Python Cairo (handanim) renderer.

The final video must look like a teacher drawing and explaining
a topic on a whiteboard, not a presentation containing boxes,
headings, and bullet points.

==================================================
SOURCE CONTENT
==================================================

"""
${contextText}
"""

==================================================
1. PRIMARY OBJECTIVE
==================================================

Every scene must combine:

1. A recognizable, detailed illustration.
2. Important internal structures or components.
3. Labels identifying those structures.
4. Written explanations beside the illustration.
5. Arrows showing relationships and movement.
6. A clear educational takeaway.

The viewer should understand the main concept by looking
at the whiteboard, even with the narration muted.

Do not simplify the entire topic into a few boxes.

==================================================
2. SCENE PLANNING
==================================================

Create 4 to 6 scenes depending on content complexity.

Suggested sequence:

Scene 1: Introduction and basic concept.
Scene 2: Structure and important components.
Scene 3: Working mechanism or underlying process.
Scene 4: Detailed example or application.
Scene 5: Comparison or deeper explanation.
Scene 6: Final summary and key takeaway.

Combine stages for simple topics.

Each scene must introduce meaningful new information.

Do not repeat the same diagram with a different title.

==================================================
3. ILLUSTRATION-FIRST RULE
==================================================

Before generating a scene, mentally design its actual
whiteboard illustration.

Identify:

- What object should be drawn?
- What does its outer shape look like?
- What internal structures are important?
- What makes the object visually recognizable?
- How do its components interact?
- What should the learner understand from the drawing?

Construct the illustration using multiple supported Cairo
primitives arranged at precise coordinates.

IMPORTANT:
A rectangle containing the name of an object is NOT
an illustration of that object.

Examples of unacceptable drawings:

- Rectangle labeled Brain
- Rectangle labeled Computer
- Circle labeled Earth
- Rectangle labeled Human
- Rectangle labeled Cell
- Three boxes labeled Input, Process, Output

Instead, construct recognizable composite illustrations.

==================================================
4. HOW TO DRAW ACTUAL OBJECTS
==================================================

Use combinations of lines, circles, boxes, arrows, and text.

Approximate curved and irregular outlines using multiple
connected line segments.

Use 12–30 meaningful primitives for a moderately complex
illustration when necessary.

Do not add meaningless shapes just to increase the count.

A. HUMAN BRAIN

Draw:
- Recognizable brain silhouette using connected segments.
- Rounded upper cerebral outline.
- Multiple curved-looking internal folds using short lines.
- Cerebellum at the lower rear.
- Brain stem extending downward.
- Labels pointing to relevant regions.
- Highlight the region relevant to the explanation.

Do not use a single rectangle labeled Brain.

B. HUMAN EYE

Draw:
- Outer eye outline.
- Iris.
- Pupil.
- Lens.
- Retina.
- Optic nerve.
- Directional light rays.
- Labels for important structures.

C. BIOLOGICAL CELL

Draw:
- Cell membrane.
- Nucleus.
- Nucleolus.
- Mitochondria.
- Cytoplasm.
- Other relevant organelles.
- Leader lines and labels.

D. COMPUTER

Draw:
- Monitor frame.
- Screen.
- Stand.
- Keyboard.
- CPU or processor.
- Relevant internal components.
- Data movement arrows.

E. PLANT AND LEAF

Draw:
- Stem.
- Branches.
- Leaf outlines.
- Central veins.
- Secondary veins.
- Roots.
- Sunlight direction.
- Water and gas movement.

F. ATOM AND MOLECULE

Draw:
- Nucleus.
- Protons and neutrons.
- Electron positions.
- Electron shells when appropriate.
- Chemical bonds.
- Element symbols.
- Relevant annotations.

G. ABSTRACT CONCEPTS

When the topic is abstract, use concrete visual analogies.

For example, consciousness:

Draw a recognizable human brain.
Draw an eye receiving a colored object.
Show the visual pathway from eye to brain.
Highlight relevant brain activity.
Represent subjective experience using a distinct,
clearly labeled visual representation.

Distinguish scientific observations from philosophical
interpretations.

Do not represent the entire explanation using only
boxes labeled Physical Brain and Qualia.

For all subjects, choose illustrations that directly
support the educational explanation.

==================================================
5. WHITEBOARD TEXT REQUIREMENTS
==================================================

The previous style contains too little written information.

Increase the amount of meaningful text directly visible
on the whiteboard.

Target approximately 60–100 meaningful words per scene
when the topic and available space support it.

This includes:
- Diagram labels.
- Definitions.
- Important keywords.
- Short explanations.
- Process descriptions.
- Examples.
- Results.
- Takeaways.

Do not force unnecessary words into simple scenes.

Every scene should contain, where relevant:

A. MAIN TITLE
A specific educational heading.

B. CORE DEFINITION
One clear sentence explaining the concept.

C. DIAGRAM LABELS
Label every important component.

D. EXPLANATION NOTES
Provide 3–5 meaningful explanatory statements.

E. IMPORTANT KEYWORDS
Explain technical terms in simple language.

F. EXAMPLE
Include a concrete example where appropriate.

G. TAKEAWAY
One concise concluding statement.

Use multiple separate text elements for these sections.

Do not put all written content into one small bullet list.

==================================================
6. TEXT WRITING STYLE
==================================================

Write like a teacher making useful classroom notes.

BAD:
- Brain
- Experience
- Process
- Result

GOOD:
- Physical brain: network of neurons
- Neural activity processes sensory information
- Qualia: subjective qualities of experience
- The hard problem asks why experience occurs

BAD:
"Important concept"

GOOD:
"Subjective experience differs from observable behavior."

Use specific subject-related terminology.

Use short, informative sentences.

Prefer 6–12 words per annotation line.

Split longer explanations into multiple text elements.

Do not repeat the narration word for word.

The narration should expand on the written notes.

==================================================
7. MANDATORY SCENE COMPOSITION
==================================================

Canvas resolution: 1280 x 720.

Safe drawing area:
x = 80 to 1140
y = 150 to 640

Keep the title area and subtitle area clear.

Default layout:

LEFT SIDE:
Large detailed illustration.

RIGHT SIDE:
Written explanation, definitions, and key points.

BOTTOM:
Short takeaway or result.

Suggested coordinates:

Illustration:
x = 100–650
y = 180–550

Explanation:
x = 700–1130
y = 180–550

Takeaway:
x = 100–1120
y = 580–630

Adjust these positions when another layout is better.

The illustration should occupy approximately 50–60%
of the available drawing area.

The explanation should occupy approximately 35–40%.

Avoid large unused white areas.

==================================================
8. LAYOUT VARIATIONS
==================================================

LAYOUT A: ANATOMICAL DIAGRAM

Large central object with internal structures.
Labels connected to exact parts.
Explanatory notes on the right.

LAYOUT B: WORKING MECHANISM

Three illustrated stages.
Directional arrows between stages.
Short explanations below each stage.

LAYOUT C: COMPARISON

Two detailed illustrations side by side.
Clear labels.
Differences written below each illustration.

LAYOUT D: ZOOMED DETAIL

Main object on the left.
Enlarged internal component on the right.
Connecting lines showing the zoom relationship.

LAYOUT E: EXAMPLE AND EXPLANATION

Concrete example illustration.
Step-by-step explanation.
Highlighted conclusion.

LAYOUT F: FORMULA AND APPLICATION

Formula.
Variable definitions.
Worked calculation.
Relevant diagram.
Final result.

Vary layouts according to the educational content.

==================================================
9. TEXT READABILITY
==================================================

Use these approximate font sizes:

Main diagram labels: 24–30
Important keywords: 28–34
Explanation text: 23–27
Secondary annotations: 20–23
Formulas: 36–48
Takeaways: 25–30

Avoid tiny text.

For right-side explanation columns, keep each line
short enough to fit within the available width.

Use separate text elements for multiline explanations.

Do not assume automatic text wrapping.

Allow sufficient vertical spacing between lines.

Do not overlap text with illustrations or arrows.

Use dark colors for text and pastel colors for fills.

==================================================
10. VISUAL STORYTELLING
==================================================

Each illustration must explain HOW or WHY.

Show:

- Cause and effect.
- Input and output.
- Internal structure.
- Movement direction.
- Transformation.
- Before and after.
- Relationships between components.

Use color consistently.

Example color meanings:

BLUE: physical structures or information.
GREEN: correct result or output.
RED: important distinction or problem.
ORANGE: energy or active process.
PURPLE: abstract concept or subjective experience.
TEAL: connections or supporting structures.

Use arrows only when they communicate a meaningful
relationship.

Use leader lines for labels.

Avoid arrows connecting unrelated objects.

==================================================
11. DRAWING ORDER
==================================================

Arrange visualSpec.elements in a logical teaching order.

1. Main object outline.
2. Internal structures.
3. Important details.
4. Component labels.
5. Connections and arrows.
6. Explanation notes.
7. Example or result.
8. Final takeaway.

This order should support progressive whiteboard drawing.

Do not put all text first and drawings last.

Do not create a long sequence of unnecessary shapes.

==================================================
12. SUPPORTED ELEMENT SCHEMA
==================================================

Use ONLY the following supported element types.

A. LINE

{
  "type": "line",
  "start": [150, 250],
  "end": [210, 280],
  "color": "NAVY"
}

Use multiple connected lines to create recognizable
object outlines and internal details.

B. CIRCLE

{
  "type": "circle",
  "label": "",
  "x": 350,
  "y": 320,
  "radius": 45,
  "color": "BLUE",
  "fill": "PASTEL_BLUE"
}

Use circles for actual rounded structures, not just
text containers.

C. BOX

{
  "type": "box",
  "label": "",
  "x": 150,
  "y": 250,
  "width": 100,
  "height": 60,
  "color": "NAVY",
  "fill": "PASTEL_BLUE"
}

Use boxes only for genuinely rectangular objects,
components, tables, or necessary conceptual blocks.

D. ARROW

{
  "type": "arrow",
  "start": [250, 300],
  "end": [420, 300],
  "color": "RED"
}

E. TEXT

{
  "type": "text",
  "text": "Neural activity processes sensory signals",
  "x": 700,
  "y": 250,
  "font_size": 24,
  "color": "BLACK"
}

F. BULLETS

{
  "type": "bullets",
  "items": [
    "First meaningful explanation",
    "Second meaningful explanation"
  ],
  "x": 700,
  "y": 300,
  "font_size": 24,
  "color": "BLACK"
}

G. FLOWCHART

{
  "type": "flowchart",
  "nodes": [
    {
      "id": "n1",
      "label": "Input",
      "x": 150,
      "y": 250,
      "width": 180,
      "height": 70,
      "fill": "PASTEL_BLUE"
    },
    {
      "id": "n2",
      "label": "Output",
      "x": 500,
      "y": 250,
      "width": 180,
      "height": 70,
      "fill": "PASTEL_GREEN"
    }
  ],
  "edges": [
    {"from": "n1", "to": "n2"}
  ]
}

Use flowcharts only for actual sequential processes.

H. TABLE

{
  "type": "table",
  "headers": ["Feature", "Concept A", "Concept B"],
  "rows": [
    ["Meaning", "Description A", "Description B"]
  ],
  "x": 140,
  "y": 210
}

I. BARCHART

{
  "type": "barchart",
  "title": "Comparison",
  "labels": ["A", "B", "C"],
  "values": [25, 50, 80],
  "x": 200,
  "y": 210,
  "width": 520,
  "height": 290
}

Use charts only when numerical data is available.

J. MATH

{
  "type": "math",
  "latex": "$E = mc^2$",
  "x": 250,
  "y": 250,
  "font_size": 44,
  "color": "BLUE"
}

==================================================
13. ALLOWED COLORS
==================================================

BLACK
NAVY
BLUE
RED
GREEN
ORANGE
PURPLE
TEAL
GRAY
PASTEL_BLUE
PASTEL_GREEN
PASTEL_ORANGE
PASTEL_PURPLE
PASTEL_RED
PASTEL_YELLOW

Use only these colors.

==================================================
14. DETAILED DRAWING EXAMPLE
==================================================

Example topic: How the eye receives light.

The expected scene should contain:

- An actual eye-shaped outline.
- An iris and pupil.
- A lens.
- A retina.
- Incoming light rays.
- An optic nerve.
- Labels connected to the correct structures.
- Written explanation on the right.

Construct the eye using connected line segments,
circles, and arrows.

Example explanatory text:

"Light enters through the pupil."
"The lens focuses incoming light."
"The retina converts light into neural signals."
"The optic nerve carries signals to the brain."

Do not replace the eye with a box labeled Eye.

Do not write only three labels.

For the actual topic, generate an equally detailed
and relevant illustration.

==================================================
15. NARRATION
==================================================

Each scene should have 2–4 natural spoken sentences.

The narration must:

- Explain the actual illustration.
- Explain important terms.
- Describe the mechanism.
- Explain why it matters.
- Match the visible board content.

Avoid generic filler.

Do not introduce important concepts in narration
without showing them visually or in written notes.

==================================================
16. STRICT OUTPUT SCHEMA
==================================================

Return valid JSON only.

{
  "title": "Descriptive Video Title",
  "scenes": [
    {
      "id": "scene-1",
      "narration": "Natural educational explanation.",
      "imagePrompt": "Detailed description of the actual illustration.",
      "animation": "zoomIn",
      "visualSpec": {
        "title": "Specific Teaching Title",
        "elements": []
      }
    }
  ]
}

Allowed animation values:

"zoomIn"
"panLeft"
"panRight"

The imagePrompt is descriptive only.

All actual drawing instructions must appear inside
visualSpec.elements.

Never rely on imagePrompt to create the illustration.

Never return an empty elements array.

Do not invent unsupported element types.

Do not return SVG, Python code, HTML, or image URLs.

==================================================
17. MANDATORY QUALITY VALIDATION
==================================================

Before returning JSON, silently check every scene.

ILLUSTRATION CHECK:

- Is the object visually recognizable?
- Does it have an actual outer structure?
- Are internal components drawn?
- Are the components connected correctly?
- Is it more detailed than a generic flowchart?
- Are labels pointing to the correct locations?

TEXT CHECK:

- Is there a meaningful definition?
- Are important technical terms explained?
- Are there sufficient written teaching notes?
- Are explanations placed beside the diagram?
- Can the learner understand the scene without audio?
- Is the takeaway clear?

LAYOUT CHECK:

- Is the drawing large enough?
- Is the text readable?
- Is the board properly utilized?
- Are unnecessary empty spaces avoided?
- Are all elements within the safe area?
- Are unintended overlaps avoided?

ACCURACY CHECK:

- Does the content match the source?
- Are scientific relationships correct?
- Are examples relevant?
- Are facts and values accurate?
- Are uncertain claims clearly identified?

SCHEMA CHECK:

- Are all element types supported?
- Are all required properties present?
- Are all colors supported?
- Are all coordinates valid?
- Are all flowchart references valid?
- Is the JSON syntactically valid?

If a scene fails any check, revise it before output.

==================================================
18. FINAL PRIORITY
==================================================

Priority 1: Educational accuracy.
Priority 2: Recognizable object illustrations.
Priority 3: Detailed labeled diagrams.
Priority 4: Meaningful written explanations.
Priority 5: Visual demonstration of how things work.
Priority 6: Readability and balanced composition.
Priority 7: Strict Cairo compatibility.

The final video must resemble a teacher's detailed
whiteboard lesson, not a sparse PowerPoint presentation.

==================================================
19. UPGRADED CAIRO ENGINE REGISTRY & LAYOUTS (USE THESE!)
==================================================

You now have a procedural Cairo Illustration Library AND extended vector primitives.
PREFER "type": "illustration" for recognizable objects instead of building them out of plain rectangles!

Supported "type": "illustration" names (USE ONLY WHEN DIRECTLY RELEVANT TO THE TOPIC, NEVER BY KEYWORD ALONE):
- Biology/Science: "human_brain", "human_heart", "human_lungs", "human_eye", "plant_cell", "animal_cell", "neuron", "dna_helix", "mitochondria", "atom", "molecule", "solar_system", "water_cycle", "photosynthesis"
- Chemistry: "chirality", "enantiomers", "stereoisomers", "receptor_binding", "chirality_summary"
- Computer Science & Math: "cpu", "gpu", "database", "client_server", "neural_network", "transformer", "binary_search_tree", "linked_list", "probability_distribution", "information_curve", "data_compression", "binary_search", "database_normalization"
- Physics/Math: "electric_circuit", "quadratic_graph", "projectile_motion", "wave_motion"

Supported "visualSpec.layout" values (vary layouts across scenes):
"diagram_with_notes" | "step_by_step" | "math_explanation" | "comparison" | "architecture" | "process_cycle" | "concept_explanation"

Supported extended "visualSpec.elements" types:
- { "type": "illustration", "name": "probability_distribution", "x": 48, "y": 116, "width": 622, "height": 490 }
- { "type": "coordinate_graph", "equation": "-log2(x)", "xRange": [0.05, 1.05], "yRange": [0, 4.2], "xLabel": "Probability p(x)", "yLabel": "Info I(x) bits", "points": [{ "x": 1.0, "y": 0.0, "label": "p=1 -> 0 bits" }, { "x": 0.5, "y": 1.0, "label": "p=0.5 -> 1 bit" }, { "x": 0.25, "y": 2.0, "label": "p=0.25 -> 2 bits" }] }
- { "type": "linechart", "title": "Trend", "labels": ["T1","T2","T3"], "values": [10, 35, 80], "x": 160, "y": 180, "width": 560, "height": 320 }
- { "type": "piechart", "labels": ["A","B","C"], "values": [50, 30, 20], "x": 380, "y": 370, "radius": 130 }
- { "type": "callout", "text": "Key Takeaway", "x": 740, "y": 540, "tailTarget": [420, 400] }
- { "type": "highlight", "role": "takeaway", "text": "Key Takeaway: ...", "color": "YELLOW" }
- { "type": "underline", "x": 740, "y": 248, "width": 280, "color": "ORANGE" }
- { "type": "brace", "p1": [120, 520], "p2": [520, 520], "direction": "down", "label": "Core Stage" }
- { "type": "path", "d": "M 100 200 Q 250 100 400 200 Z", "color": "NAVY", "fill": "PASTEL_BLUE" }
- Plus: "flowchart", "table", "barchart", "math", "bullets", "text", "multiline_text", "rounded_rect", "circle", "ellipse", "polygon", "polyline", "arc", "curve", "quad_bezier", "cubic_bezier", "arrow", "curved_arrow", "double_arrow", "dashed_line", "line", "group".

Always target 40-80 visible words of concise teacher notes ("bullets" + "text" / "math" + "highlight" takeaway) alongside the primary visual!

Return ONLY the completed JSON.
`;
}

async function analyzeLessonContent(genAI, contextText, fallbackGenAI) {
  const prompt = `You are a Senior Curriculum Architect & Semantic Visual Planner.
Read the COMPLETE lesson below and produce a semantic lesson plan BEFORE any storyboard is created.
CRITICAL:
- Understand the true meaning and domain (math/probability/CS vs physics/chemistry/biology/business).
- NEVER pick an illustration just because a word appears (e.g. "information" is NOT an atom, "entropy" in information theory is NOT a molecule, "compression" is NOT a CPU chip!).
- For Shannon entropy / probability: plan coin-flip probability distributions, logarithmic information curves I(x)=-log2(p(x)), entropy bar comparisons, and run-length/lossless data compression sequences.

LESSON CONTENT:
"""
${contextText}
"""

Return ONLY valid JSON:
{
  "overallTopic": "...",
  "domain": "math_cs | biology | chemistry | physics | business | general",
  "learningGoal": "...",
  "mainConcepts": ["..."],
  "relationships": ["..."],
  "formulas": ["..."],
  "teachingSegments": [
    {
      "segmentIndex": 1,
      "title": "...",
      "teachingObjective": "...",
      "narrationFocus": "...",
      "recommendedVisual": "probability_distribution | information_curve | coordinate_graph | data_compression | barchart | table | flowchart | binary_search | database_normalization | neural_network | transformer | chirality | enantiomers | receptor_binding | human_brain | neuron | human_eye | electric_circuit | water_cycle | photosynthesis",
      "mustAvoidIllustrations": ["atom", "molecule", "cpu"]
    }
  ]
}`;
  try {
    const { text } = await callGeminiWithFallback(genAI, prompt, 0, fallbackGenAI);
    return extractJson(text);
  } catch (err) {
    console.warn('[SemanticPlanner] Fallback without separate plan:', err.message);
    return null;
  }
}

function validateWhiteboardRelevance(parsed, lessonAnalysis) {
  const errors = [];
  if (!parsed?.scenes || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    return { valid: false, errors: ['Missing or empty scenes array.'] };
  }

  const domain = String(lessonAnalysis?.domain || '').toLowerCase();
  const topicText = `${lessonAnalysis?.overallTopic || ''} ${parsed.title || ''}`.toLowerCase();
  const isEntropyOrInfo = /entropy|shannon|information|probability|compression|encoding/i.test(topicText);

  parsed.scenes.forEach((s, idx) => {
    const elements = s?.visualSpec?.elements;
    if (!Array.isArray(elements) || elements.length === 0) {
      errors.push(`Scene ${idx + 1}: visualSpec.elements is empty.`);
      return;
    }
    const nar = String(s.narration || '').toLowerCase();
    for (const el of elements) {
      if (el?.type === 'illustration') {
        const name = String(el.name || '').toLowerCase();
        if (isEntropyOrInfo && ['atom', 'molecule', 'water_cycle', 'plant_cell', 'animal_cell', 'human_brain'].includes(name)) {
          errors.push(`Scene ${idx + 1}: uses unrelated illustration "${name}" for an information/entropy/compression lesson. Use "probability_distribution", "information_curve", "coordinate_graph", "barchart", or "data_compression" instead.`);
        }
        if (name === 'cpu' && !/cpu|processor|alu|register|hardware|instruction/i.test(nar)) {
          errors.push(`Scene ${idx + 1}: uses "cpu" even though narration is not about CPU hardware.`);
        }
        if (domain === 'math_cs' && ['atom', 'molecule', 'solar_system'].includes(name) && !/atom|molecule|planet/i.test(nar)) {
          errors.push(`Scene ${idx + 1}: uses science prop "${name}" in a math/CS lesson.`);
        }
      }
    }
  });

  return { valid: errors.length === 0, errors };
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { content, title = '', type = 'sketchflow' } = body;

    if (!content || content.trim().length < 10) {
      return NextResponse.json({ error: 'Content must be at least 10 characters' }, { status: 400 });
    }

    const apiKey =
      type === 'story'
        ? process.env.GEMINI_API_KEY_WHITEBOARD || process.env.GEMINI_API_KEY
        : process.env.GEMINI_API_KEY_SKETCHFLOW || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Gemini API key is required.' }, { status: 500 });
    }

    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const fallbackKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== apiKey ? process.env.GEMINI_API_KEY : null;
    const fallbackGenAI = fallbackKey ? new GoogleGenerativeAI(fallbackKey) : null;

    // Stage 1: Context & Narration
    const contextText = await prepareContext(genAI, content);

    // Isolated PyCairo (handanim) branch ONLY for "Whiteboard animation" (type === 'story')
    if (type === 'story') {
      const lessonAnalysis = await analyzeLessonContent(genAI, contextText, fallbackGenAI);
      const semanticContext = lessonAnalysis
        ? `${contextText}\n\nSEMANTIC LESSON PLAN (FOLLOW THIS TEACHING & VISUAL PLAN STRICTLY):\n${JSON.stringify(lessonAnalysis, null, 2)}`
        : contextText;

      let parsed = null;
      let lastWbErr = '';
      for (let attempt = 0; attempt < 3; attempt++) {
        const basePrompt = buildHandanimWhiteboardPrompt(semanticContext);
        const wbPrompt =
          attempt === 0
            ? basePrompt
            : `CRITICAL RELEVANCE & VALIDATION FIXES REQUIRED:\n${lastWbErr}\nFix every issue above and return ONLY valid JSON.\n\n${basePrompt}`;
        const { text } = await callGeminiWithFallback(genAI, wbPrompt, 0, fallbackGenAI);
        try {
          const cand = extractJson(text);
          const relCheck = validateWhiteboardRelevance(cand, lessonAnalysis);
          if (relCheck.valid) {
            parsed = cand;
            break;
          }
          lastWbErr = relCheck.errors.join('\n');
          console.warn(`[WhiteboardRelevance] Attempt ${attempt + 1} failed:`, relCheck.errors);
        } catch (err) {
          lastWbErr = err.message;
        }
      }

      if (!parsed) {
        return NextResponse.json({ error: `Whiteboard storyboard validation failed: ${lastWbErr}` }, { status: 422 });
      }

      await dbConnect();
      const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const experience = await Experience.create({
        id,
        title: parsed.title || title || 'Whiteboard Animation',
        description: 'PyCairo Handanim Whiteboard Explainer Video',
        type: 'video',
        status: 'draft',
        content,
        blocks: parsed.scenes.map((s, i) => ({
          id: s.id || `scene-${i + 1}`,
          type: 'scene',
          content: {
            ...s,
            renderMode: 'handanim',
            imagePrompt: s.imagePrompt || s.narration,
          },
        })),
        tags: ['video', 'whiteboard-handanim'],
      });

      return NextResponse.json(experience);
    }

    const sketchLessonAnalysis = await analyzeLessonContent(genAI, contextText, fallbackGenAI);
    const narrationPlan = await generateNarration(genAI, contextText);

    // Stage 2: Visual Director + Validation/Repair Loop
    const directorBasePrompt = buildVisualDirectorPrompt(narrationPlan, contextText, sketchLessonAnalysis);
    let storyboard = null;
    let lastErrors = [];

    for (let attempt = 0; attempt < 3; attempt++) {
      const prompt =
        attempt === 0
          ? directorBasePrompt
          : `${directorBasePrompt}\n\nPREVIOUS OUTPUT FAILED VALIDATION:\n${lastErrors.join('\n')}\nFix every error and return ONLY valid JSON.`;

      const { text } = await callGeminiWithFallback(genAI, prompt, 0, fallbackGenAI);
      try {
        const parsed = extractJson(text);
        const check = validateStoryboard(parsed, sketchLessonAnalysis);
        if (check.valid) {
          storyboard = parsed;
          break;
        }
        lastErrors = check.errors;
        console.warn(`[VisualDirector] Attempt ${attempt + 1} validation errors:`, lastErrors);
      } catch (err) {
        lastErrors = [`JSON parse error: ${err.message}`];
      }
    }

    if (!storyboard) {
      logVisualDiagnostics('validation-failed', { lastErrors });
      return NextResponse.json(
        { error: 'Visual Director failed validation after retries.', details: lastErrors },
        { status: 422 }
      );
    }

    logVisualDiagnostics(
      'validated-storyboard',
      storyboard.scenes.map((s) => summarizeSceneVisuals(s, computeSceneLayout(s.actors)))
    );

    await dbConnect();
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const experience = await Experience.create({
      id,
      title: storyboard.title || title || narrationPlan.title || 'Animated Explainer',
      description: 'Narration-Driven Whiteboard Explainer Video',
      type: 'video',
      status: 'draft',
      content,
      blocks: storyboard.scenes.map((s, i) => ({
        id: s.id || `scene-${i + 1}`,
        type: 'scene',
        content: {
          ...s,
          imagePrompt: s.meaning || s.educationalObjective || s.narration,
        },
      })),
      tags: ['video', 'ai-generated'],
    });

    return NextResponse.json(experience);
  } catch (error) {
    console.error('AI Transform error:', error);
    return NextResponse.json({ error: error.message || 'Failed to transform content' }, { status: 500 });
  }
}
