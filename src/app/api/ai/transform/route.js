import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Experience from '@/models/Experience';

export async function POST(request) {
  try {
    const body = await request.json();
    const { content, type = 'story', title = '' } = body;

    if (!content || content.trim().length < 10) {
      return NextResponse.json({ error: 'Content must be at least 10 characters' }, { status: 400 });
    }

    // Check for API key
    const apiKey = process.env.GEMINI_API_KEY;

    let scenes;
    let generatedTitle = title;

    if (apiKey) {
      // Use Gemini API
      const { GoogleGenerativeAI } = require('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

      try {
        const prompt = buildVideoPrompt(content);
        const result = await model.generateContent(prompt);
        const response = result.response.text();

        // Parse JSON from response
        const jsonMatch = response.match(/```json\n?([\s\S]*?)\n?```/) || response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
            scenes = parsed.scenes || [];
            generatedTitle = parsed.title || generatedTitle;
          } catch (e) {
            scenes = generateFallbackScenes(content);
          }
        } else {
          scenes = generateFallbackScenes(content);
        }
      } catch (geminiError) {
        console.error('Gemini API Error, falling back:', geminiError.message);
        scenes = generateFallbackScenes(content);
        if (!generatedTitle) {
          const words = content.split(/\s+/).slice(0, 6).join(' ');
          generatedTitle = words + (content.split(/\s+/).length > 6 ? '...' : '');
        }
      }
    } else {
      // Fallback: generate blocks without AI
      scenes = generateFallbackScenes(content);
      if (!generatedTitle) {
        const words = content.split(/\s+/).slice(0, 6).join(' ');
        generatedTitle = words + (content.split(/\s+/).length > 6 ? '...' : '');
      }
    }

    // Save to DB
    await dbConnect();
    const id = `exp-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

    const experience = await Experience.create({
      id,
      title: generatedTitle,
      description: `Animated Explainer Video`,
      type: 'video',
      status: 'draft',
      content,
      blocks: scenes.map((s, i) => ({ 
        id: `scene-${i}`,
        type: 'scene', 
        content: { ...s } 
      })),
      tags: ['video', 'ai-generated']
    });

    return NextResponse.json(experience);
  } catch (error) {
    console.error('AI Transform error:', error);
    return NextResponse.json({ error: 'Failed to transform content' }, { status: 500 });
  }
}

function buildVideoPrompt(content) {
  return `You are a world-class Explainer Video Director who creates whiteboard animation storyboards. Your job is to turn complex content into a sequence of visually clear, perfectly synchronized scenes.

CONTENT TO EXPLAIN:
"""
${content.substring(0, 4000)}
"""

YOUR TASK:
Create a storyboard with as many scenes as necessary to fully explain the topic. EACH scene must have a narration and an image that PERFECTLY matches. Generate a complete and thorough explanation.

CRITICAL RULES:

**NARRATION RULES:**
1. SIMPLIFY the language. Use analogies, metaphors, and everyday comparisons. Never copy the input verbatim.
2. The narration should be natural and engaging, containing as much detail as necessary to explain the scene fully.
3. The narrations must flow together as a continuous explanation — the first scene introduces, middle scenes explain step-by-step, the last scene concludes.

**VISUAL SPEC RULES (MOST IMPORTANT — FOR VECTOR WHITEBOARD DRAWING):**
Every scene is rendered on a 1280x720 whiteboard canvas using vector sketch primitives (NOT a raster image).
Provide BOTH a short human-readable "imagePrompt" summary AND a structured "visualSpec" object:
- Keep "visualSpec.title" to 2-6 words (drawn at top-left y=55).
- Place all body elements inside safe bounds: x between 70 and 1180, y between 150 and 630.
- Choose the clearest visual elements for the scene:
  - "flowchart": {"type": "flowchart", "nodes": [{"id": "n1", "label": "Step 1", "x": 240, "y": 360, "width": 210, "height": 80, "fill": "PASTEL_BLUE"}], "edges": [{"from": "n1", "to": "n2", "from_side": "right", "to_side": "left"}]} (note: node x,y is the CENTER of the node)
  - "box": {"type": "box", "label": "Short Label", "x": 120, "y": 200, "width": 280, "height": 100, "fill": "PASTEL_YELLOW", "color": "NAVY"} (x,y is top-left)
  - "circle": {"type": "circle", "label": "Core", "x": 640, "y": 360, "radius": 80, "fill": "PASTEL_GREEN", "color": "GREEN"} (x,y is center)
  - "arrow": {"type": "arrow", "start": [400, 250], "end": [550, 360], "color": "RED"}
  - "line": {"type": "line", "start": [100, 480], "end": [1100, 480], "color": "GRAY"}
  - "math": {"type": "math", "latex": "$E = mc^2$", "x": 420, "y": 260, "font_size": 58, "color": "BLUE"}
  - "text": {"type": "text", "text": "Concise caption", "x": 120, "y": 540, "font_size": 30, "color": "BLACK"}
  - "bullets": {"type": "bullets", "items": ["Point 1", "Point 2", "Point 3"], "x": 100, "y": 190, "font_size": 28}
  - "table": {"type": "table", "headers": ["Col A", "Col B"], "rows": [["Val 1", "Val 2"]], "x": 180, "y": 200}
  - "barchart": {"type": "barchart", "title": "Comparison", "labels": ["A", "B", "C"], "values": [25, 60, 90], "x": 360, "y": 210, "width": 540, "height": 300}
- Allowed colors: BLACK, NAVY, BLUE, RED, GREEN, ORANGE, PURPLE, TEAL, GRAY, PASTEL_BLUE, PASTEL_GREEN, PASTEL_ORANGE, PASTEL_PURPLE, PASTEL_RED, PASTEL_YELLOW.
- Keep node/box labels short (2-5 words) so text fits cleanly inside shapes, and avoid overlapping coordinates!

Respond with ONLY valid JSON:
\`\`\`json
{
  "title": "A catchy, descriptive title",
  "scenes": [
    {
      "id": "scene-1",
      "narration": "Short, simple narration sentence here.",
      "imagePrompt": "Brief summary of the whiteboard diagram for this scene.",
      "animation": "zoomIn",
      "visualSpec": {
        "title": "Scene Heading",
        "elements": [
          { "type": "box", "label": "Input", "x": 140, "y": 260, "width": 240, "height": 90, "fill": "PASTEL_BLUE", "color": "NAVY" },
          { "type": "arrow", "start": [380, 305], "end": [560, 305], "color": "BLUE" },
          { "type": "box", "label": "Output", "x": 560, "y": 260, "width": 240, "height": 90, "fill": "PASTEL_GREEN", "color": "GREEN" }
        ]
      }
    }
  ]
}
\`\`\`
The "animation" field must be one of: "zoomIn", "panLeft", "panRight".`;
}

function generateFallbackScenes(content) {
  const words = content.split(/\s+/);
  const titleWords = words.slice(0, 6).join(' ');

  return [
    {
      id: `scene-1`,
      narration: "Welcome to this interactive whiteboard video. We break complex ideas into clear visual steps.",
      imagePrompt: `Whiteboard overview diagram introducing ${titleWords}`,
      animation: "zoomIn",
      visualSpec: {
        title: titleWords || "Overview",
        elements: [
          {
            type: "flowchart",
            nodes: [
              { id: "n1", label: "Core Idea", x: 250, y: 360, width: 210, height: 84, fill: "PASTEL_BLUE" },
              { id: "n2", label: "Visual Model", x: 640, y: 360, width: 220, height: 84, fill: "PASTEL_ORANGE" },
              { id: "n3", label: "Clear Insight", x: 1030, y: 360, width: 210, height: 84, fill: "PASTEL_GREEN" }
            ],
            edges: [
              { from: "n1", to: "n2", from_side: "right", to_side: "left" },
              { from: "n2", to: "n3", from_side: "right", to_side: "left" }
            ]
          }
        ]
      }
    },
    {
      id: `scene-2`,
      narration: "Instead of dense paragraphs, each concept is sketched stroke by stroke so you can follow along naturally.",
      imagePrompt: "Key takeaways bullet list and highlighted summary box",
      animation: "panRight",
      visualSpec: {
        title: "Why Visual Learning Works",
        elements: [
          {
            type: "bullets",
            items: [
              "Step-by-step stroke animations",
              "Clear diagrams & math notation",
              "Synced voiceover & sound effects"
            ],
            x: 110,
            y: 210,
            font_size: 30
          },
          {
            type: "box",
            label: "Better Retention",
            x: 780,
            y: 270,
            width: 340,
            height: 110,
            fill: "PASTEL_YELLOW",
            color: "NAVY"
          }
        ]
      }
    }
  ];
}
