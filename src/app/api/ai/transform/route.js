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

function buildVisualDirectorPrompt(narrationPlan, contextText) {
  return `You are a Senior Educational Whiteboard Animation Director.
You are given the COMPLETE narration script below. Design rich, detailed, progressive whiteboard illustrations that visually EXPLAIN every concept — NEVER just 1-2 generic icons!

TOPIC CONTEXT:
${contextText.substring(0, 3500)}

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
  return `You are an Expert Educational Whiteboard Animation Director using a Python Cairo (handanim) vector whiteboard renderer (1280x720 canvas).
Turn the educational content below into a multi-scene whiteboard explainer storyboard.

CONTENT:
"""
${contextText}
"""

RULES:
1. Create 3 to 5 clear, engaging scenes covering introduction -> mechanism -> example/data -> takeaway.
2. Each scene MUST have:
   - "id": "scene-1", "scene-2", ...
   - "narration": Clear, natural spoken voiceover (2-3 sentences per scene).
   - "imagePrompt": Concise 1-line visual summary.
   - "animation": "zoomIn" | "panLeft" | "panRight"
   - "visualSpec": { "title": "Short Board Title", "elements": [ ... ] }
3. Use ONLY these supported element types in "visualSpec.elements" (coordinate space x: 80..1140, y: 150..640):
   - "flowchart": { "type": "flowchart", "nodes": [{ "id": "n1", "label": "Step 1", "x": 220, "y": 320, "width": 210, "height": 80, "fill": "PASTEL_BLUE" }], "edges": [{ "from": "n1", "to": "n2" }] }
   - "table": { "type": "table", "headers": ["Col1", "Col2"], "rows": [["A", "B"]], "x": 140, "y": 210 }
   - "barchart": { "type": "barchart", "title": "Chart Title", "labels": ["A", "B", "C"], "values": [25, 50, 80], "x": 320, "y": 210, "width": 520, "height": 290 }
   - "math": { "type": "math", "latex": "$E = mc^2$", "x": 360, "y": 280, "font_size": 52, "color": "BLUE" }
   - "box": { "type": "box", "label": "Concept", "x": 160, "y": 230, "width": 260, "height": 95, "color": "NAVY", "fill": "PASTEL_BLUE" }
   - "circle": { "type": "circle", "label": "Core", "x": 640, "y": 360, "radius": 80, "color": "GREEN", "fill": "PASTEL_GREEN" }
   - "arrow": { "type": "arrow", "start": [320, 320], "end": [520, 320], "color": "RED" }
   - "line": { "type": "line", "start": [120, 480], "end": [1100, 480], "color": "GRAY" }
   - "bullets": { "type": "bullets", "items": ["Point 1", "Point 2", "Point 3"], "x": 120, "y": 200, "font_size": 28, "color": "BLACK" }
   - "text": { "type": "text", "text": "Short callout", "x": 120, "y": 240, "font_size": 30, "color": "NAVY" }
   Allowed colors: BLACK, NAVY, BLUE, RED, GREEN, ORANGE, PURPLE, TEAL, GRAY, PASTEL_BLUE, PASTEL_GREEN, PASTEL_ORANGE, PASTEL_PURPLE, PASTEL_RED, PASTEL_YELLOW.
4. Pick the visual type that best fits each scene (flowchart for processes, table for comparisons, barchart for numbers, math for formulas, box/circle/arrow for diagrams, bullets for takeaways).

Return ONLY valid JSON:
{
  "title": "Descriptive Video Title",
  "scenes": [ ... ]
}`;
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
      const { text } = await callGeminiWithFallback(genAI, buildHandanimWhiteboardPrompt(contextText), 0, fallbackGenAI);
      const parsed = extractJson(text);
      if (!parsed?.scenes || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        return NextResponse.json({ error: 'Whiteboard storyboard generator returned no scenes.' }, { status: 422 });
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

    const narrationPlan = await generateNarration(genAI, contextText);

    // Stage 2: Visual Director + Validation/Repair Loop
    const directorBasePrompt = buildVisualDirectorPrompt(narrationPlan, contextText);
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
        const check = validateStoryboard(parsed);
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
