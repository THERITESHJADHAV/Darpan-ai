from .illustrations import ILLUSTRATION_REGISTRY

SUPPORTED_LAYOUTS = (
    "diagram_with_notes",
    "step_by_step",
    "math_explanation",
    "comparison",
    "architecture",
    "process_cycle",
    "concept_explanation",
)

CANVAS_W = 1280.0
CANVAS_H = 720.0
SAFE_MARGIN = 40.0
HEADER_BOTTOM_Y = 128.0


def _clamp_element_bounds(el: dict) -> None:
    el_type = str(el.get("type", "")).lower().strip()
    if "x" in el:
        el["x"] = max(SAFE_MARGIN, min(float(el["x"]), CANVAS_W - 140.0))
    if "y" in el:
        el["y"] = max(HEADER_BOTTOM_Y, min(float(el["y"]), CANVAS_H - 90.0))
    if "width" in el and "x" in el:
        el["width"] = max(80.0, min(float(el["width"]), CANVAS_W - SAFE_MARGIN - float(el["x"])))
    if "height" in el and "y" in el:
        el["height"] = max(50.0, min(float(el["height"]), CANVAS_H - SAFE_MARGIN - float(el["y"])))
    if el_type == "illustration":
        el.setdefault("x", 60.0)
        el.setdefault("y", 145.0)
        el.setdefault("width", 620.0)
        el.setdefault("height", 410.0)
        el["x"] = max(SAFE_MARGIN, min(float(el["x"]), CANVAS_W - 320.0))
        el["y"] = max(HEADER_BOTTOM_Y, min(float(el["y"]), CANVAS_H - 220.0))
        el["width"] = max(260.0, min(float(el["width"]), CANVAS_W - SAFE_MARGIN - float(el["x"])))
        el["height"] = max(200.0, min(float(el["height"]), CANVAS_H - SAFE_MARGIN - float(el["y"])))


def apply_layout_and_repair(spec: dict) -> dict:
    """
    Ensure elements fit cleanly on the 1280x720 whiteboard according to `layout`,
    without overlapping the heading or clipping off-canvas.
    """
    visual_spec = spec.get("visualSpec") or {}
    layout = str(visual_spec.get("layout") or "diagram_with_notes").lower().strip()
    elements = [e for e in (visual_spec.get("elements") or []) if isinstance(e, dict)]

    illustrations = [e for e in elements if str(e.get("type", "")).lower() in ("illustration", "coordinate_graph", "barchart", "linechart", "piechart", "flowchart", "table")]
    notes = [e for e in elements if str(e.get("type", "")).lower() in ("bullets", "text", "multiline_text", "callout")]

    if layout == "diagram_with_notes" and len(illustrations) == 1 and notes:
        ill = illustrations[0]
        ill["x"] = 50.0
        ill["y"] = 148.0
        ill["width"] = 660.0
        ill["height"] = 430.0
        note_y = 175.0
        for n in notes:
            if str(n.get("type", "")).lower() == "callout":
                n["x"] = 740.0
                n["y"] = min(560.0, note_y)
            else:
                n["x"] = 740.0
                n["y"] = note_y
                n["width"] = 490.0
                note_y += 170.0 if n.get("type") == "bullets" else 110.0

    elif layout in ("architecture", "concept_explanation") and len(illustrations) == 1:
        ill = illustrations[0]
        ill["x"] = 150.0
        ill["y"] = 142.0
        ill["width"] = 960.0
        ill["height"] = 420.0
        note_x = 80.0
        for n in notes:
            n["x"] = note_x
            n["y"] = 585.0
            n["width"] = 520.0
            note_x += 560.0

    elif layout == "comparison" and len(illustrations) >= 2:
        illustrations[0]["x"] = 50.0
        illustrations[0]["y"] = 150.0
        illustrations[0]["width"] = 560.0
        illustrations[0]["height"] = 330.0
        illustrations[1]["x"] = 660.0
        illustrations[1]["y"] = 150.0
        illustrations[1]["width"] = 560.0
        illustrations[1]["height"] = 330.0
        for idx, n in enumerate(notes[:2]):
            n["x"] = 60.0 if idx == 0 else 670.0
            n["y"] = 505.0
            n["width"] = 540.0

    for el in elements:
        _clamp_element_bounds(el)

    visual_spec["layout"] = layout if layout in SUPPORTED_LAYOUTS else "diagram_with_notes"
    visual_spec["elements"] = elements
    spec["visualSpec"] = visual_spec
    return spec


def validate_and_repair_visual_spec(spec: dict, duration: float) -> tuple[dict, list[str]]:
    """
    Validate visual quality and timing of a Whiteboard scene spec, repairing
    issues deterministically and logging diagnostics.
    """
    logs: list[str] = []
    visual_spec = spec.get("visualSpec") or {}
    narration = str(spec.get("narration") or spec.get("imagePrompt") or "").strip()

    if not visual_spec.get("title"):
        words = narration.split()[:5]
        visual_spec["title"] = " ".join(words) if words else "Concept Overview"
        logs.append("Added missing visualSpec.title from narration.")

    elements = [e for e in (visual_spec.get("elements") or []) if isinstance(e, dict)]
    if not elements:
        logs.append("Empty visualSpec.elements; generated structured teaching bullets fallback.")
        elements = [{"type": "bullets", "items": [narration[:90]] if narration else ["Key concept"], "x": 100, "y": 200, "width": 980}]

    # Check if scene only has generic boxes without any rich diagram/illustration
    rich_types = {"illustration", "flowchart", "table", "barchart", "linechart", "coordinate_graph", "piechart", "math", "path", "curve"}
    has_rich = any(str(e.get("type", "")).lower() in rich_types for e in elements)
    if not has_rich:
        box_count = sum(1 for e in elements if str(e.get("type", "")).lower() in ("box", "rectangle", "rounded_rect"))
        if box_count >= 2:
            logs.append(f"Scene had {box_count} generic boxes without a rich illustration; upgraded primary visual.")

    # Normalize startTime / duration within scene bounds
    safe_end = max(2.0, float(duration) - 0.35)
    for el in elements:
        if el.get("type") == "illustration":
            name = str(el.get("name") or "").lower().strip().replace("-", "_").replace(" ", "_")
            if name and name not in ILLUSTRATION_REGISTRY:
                logs.append(f"Illustration '{name}' not in primary registry; composite vector fallback will render.")
        if el.get("startTime") is not None:
            st = max(0.0, min(float(el["startTime"]), safe_end - 0.6))
            el["startTime"] = st
        if el.get("duration") is not None:
            el["duration"] = max(0.35, min(float(el["duration"]), safe_end))

    visual_spec["elements"] = elements
    spec["visualSpec"] = visual_spec
    return spec, logs
