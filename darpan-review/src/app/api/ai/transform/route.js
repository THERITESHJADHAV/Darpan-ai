import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Experience from '@/models/Experience';
import { validateStoryboard } from '@/lib/storyboard/schema';

function extractJson(text) {
  const fenced = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/\{[\s\S]*\}/);
  const raw = fenced ? (fenced[1] || fenced[0]) : text;
  return JSON.parse(raw);
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { content, title = '' } = body;

    if (!content || content.trim().length < 10) {
      return NextResponse.json({ error: 'Content must be at least 10 characters' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is required for AI visual direction.' },
        { status: 500 }
      );
    }

    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelCandidates = [
      'gemini-3.5-flash-lite',
      'gemini-flash-latest',
      'gemini-flash-lite-latest',
      'gemini-pro-latest',
    ];

    const basePrompt = buildDirectorPrompt(content);
    let storyboard = null;
    let lastErrors = [];
    let modelIdx = 0;

    for (let attempt = 0; attempt < 4; attempt++) {
      const modelName = modelCandidates[Math.min(modelIdx, modelCandidates.length - 1)];
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { responseMimeType: 'application/json' },
      });

      const prompt =
        attempt === 0 || lastErrors.length === 0
          ? basePrompt
          : `${basePrompt}\n\nPREVIOUS OUTPUT FAILED VALIDATION WITH THESE ERRORS:\n${lastErrors.join('\n')}\nFix every error and return ONLY valid JSON.`;

      try {
        const result = await model.generateContent(prompt);
        const text = result.response.text();

        const parsed = extractJson(text);
        const check = validateStoryboard(parsed);
        if (check.valid) {
          storyboard = parsed;
          break;
        }
        lastErrors = check.errors;
      } catch (err) {
        const msg = err?.message || String(err);
        lastErrors = [`${modelName}: ${msg}`];
        // On 503/429/404 switch to next available Gemini model
        modelIdx++;
      }
    }

    if (!storyboard) {
      return NextResponse.json(
        { error: 'Failed to generate a valid storyboard', details: lastErrors },
        { status: 422 }
      );
    }

    await dbConnect();
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const generatedTitle = storyboard.title || title || 'Animated Explainer';

    const experience = await Experience.create({
      id,
      title: generatedTitle,
      description: 'Narration-Driven Animated Explainer Video',
      type: 'video',
      status: 'draft',
      content,
      blocks: storyboard.scenes.map((s, i) => ({
        id: s.id || `scene-${i + 1}`,
        type: 'scene',
        content: {
          ...s,
          imagePrompt: s.meaning || s.narration,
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

function buildDirectorPrompt(content) {
  return `You are an expert Educational Visual Director. Plan a multi-scene animated explainer video from the user's content.
Each scene has "narration", "meaning", "continuity" (keepIds from the previous scene that stay on screen), "actors" (objects with semantic slots, never raw pixel coordinates), and "beats" (timed actions triggered by exact phrases in "narration").

CONTENT TO EXPLAIN:
"""
${content.substring(0, 4500)}
"""

STRICT RULES:
1. "actors":
   - Every actor has: id, kind, label, slot, optional icon, optional relation, optional style ({color, size}), optional data.
   - Allowed kind: "icon" | "layered-svg" | "shape" | "text" | "chart" | "table" | "equation" | "flow-node" | "array" | "group".
   - Allowed icons: "car", "tree", "sun", "leaf", "client", "person", "server", "database", "cloud", "planet", "cell", "atom", "gear", "neuron", "lock", "book".
   - Allowed slot: "center" | "left" | "right" | "top" | "bottom" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "sequence" | "cycle".
   - For kind="chart": data must have { chartType: "line" | "bar", labels: [...], values: [numbers] }. Never invent numbers if the user provided none; use a non-chart visual instead.
   - For kind="array": data must have { items: [values] }.
2. "beats":
   - Every beat has: id, cue, action, targets (array of actor IDs), optional params.
   - CRITICAL: "cue" MUST be an EXACT contiguous phrase copied verbatim from that scene's "narration".
   - Allowed action: "draw" | "appear" | "write" | "move" | "collide" | "bounce" | "grow" | "shrink" | "split" | "merge" | "shatter" | "rotate" | "orbit" | "flow" | "connect" | "transform" | "highlight" | "cross-out" | "count-up" | "plot" | "swap" | "compare" | "camera-focus" | "exit".
   - Every sentence in "narration" must have at least one beat that visually acts out its meaning (e.g., use "collide" + "bounce" for collisions, "flow" for client-server requests or water/energy transfer, "compare" + "swap" for sorting, "grow" for tree growth, "plot" for charts).
3. "continuity":
   - When the next scene continues explaining an object from the previous scene (e.g., from a tree's structure to photosynthesis in that same tree), list its actor id in "continuity": { "keepIds": ["tree_1"] } and do not redefine it in "actors".

Return ONLY valid JSON matching:
{
  "title": "Short Descriptive Title",
  "scenes": [
    {
      "id": "scene-1",
      "meaning": "What the viewer understands in this scene",
      "narration": "Spoken narration sentences.",
      "continuity": { "keepIds": [] },
      "actors": [
        { "id": "title_1", "kind": "text", "label": "Client-Server Flow", "slot": "top", "style": { "color": "navy", "size": "lg" } },
        { "id": "client_1", "kind": "icon", "icon": "client", "label": "Client", "slot": "left", "style": { "color": "blue", "size": "md" } },
        { "id": "server_1", "kind": "icon", "icon": "server", "label": "Server", "slot": "right", "style": { "color": "green", "size": "md" } }
      ],
      "beats": [
        { "id": "b1", "cue": "Spoken narration", "action": "draw", "targets": ["title_1", "client_1", "server_1"] },
        { "id": "b2", "cue": "narration sentences", "action": "flow", "targets": ["client_1", "server_1"], "params": { "fromId": "client_1", "toId": "server_1", "label": "REQ", "color": "#2563eb" } }
      ]
    }
  ]
}`;
}
