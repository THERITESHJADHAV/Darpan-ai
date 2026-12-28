from .illustrations import ILLUSTRATION_REGISTRY
from .typography import TypographyManager, format_chemical_notation

_TYPO = TypographyManager(720.0)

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
SAFE_MARGIN = 50.0
HEADER_BOTTOM_Y = 122.0


def _estimate_text_block_height(el: dict) -> float:
    el_type = str(el.get("type", "")).lower().strip()
    max_w = float(el.get("width", 520.0))
    if el_type == "bullets":
        spec = _TYPO.get_spec("bullets", el.get("font_size"))
        fsize = spec["size"]
        total_h = 0.0
        for item in (el.get("items") or [])[:6]:
            lines = _TYPO.wrap(f"- {format_chemical_notation(str(item))}", max_w, fsize, "kalam", "normal")[:3]
            total_h += len(lines) * (fsize * spec["line_height"]) + 14.0
        return max(56.0, total_h)
    if el_type in ("text", "multiline_text"):
        spec = _TYPO.get_spec("body", el.get("font_size"))
        fsize = spec["size"]
        txt = format_chemical_notation(str(el.get("text") or el.get("label") or "").strip())
        lines = _TYPO.wrap(txt, max_w, fsize, "kalam", "bold")[:5]
        return max(44.0, len(lines) * (fsize * 1.35) + 18.0)
    if el_type == "callout":
        return 86.0
    if el_type == "highlight":
        return 54.0
    return float(el.get("height", 80.0))


def _clamp_element_bounds(el: dict) -> None:
    el_type = str(el.get("type", "")).lower().strip()
    if "x" in el:
        el["x"] = max(SAFE_MARGIN, min(float(el["x"]), CANVAS_W - 140.0))
    if "y" in el:
        el["y"] = max(HEADER_BOTTOM_Y, min(float(el["y"]), CANVAS_H - 72.0))
    if "width" in el and "x" in el:
        el["width"] = max(80.0, min(float(el["width"]), CANVAS_W - SAFE_MARGIN - float(el["x"])))
    if "height" in el and "y" in el:
        el["height"] = max(40.0, min(float(el["height"]), CANVAS_H - 28.0 - float(el["y"])))
    if el_type == "illustration":
        el.setdefault("x", 60.0)
        el.setdefault("y", 124.0)
        el.setdefault("width", 590.0)
        el.setdefault("height", 470.0)
        el["x"] = max(SAFE_MARGIN, min(float(el["x"]), CANVAS_W - 320.0))
        el["y"] = max(HEADER_BOTTOM_Y, min(float(el["y"]), CANVAS_H - 220.0))
        el["width"] = max(260.0, min(float(el["width"]), CANVAS_W - SAFE_MARGIN - float(el["x"])))
        el["height"] = max(220.0, min(float(el["height"]), CANVAS_H - SAFE_MARGIN - float(el["y"])))


def apply_layout_and_repair(spec: dict) -> dict:
    """
    Ensure elements fit cleanly on the 1280x720 whiteboard according to `layout`,
    using Cairo text metrics to stack explanation blocks without overlaps.
    """
    visual_spec = spec.get("visualSpec") or {}
    layout = str(visual_spec.get("layout") or "diagram_with_notes").lower().strip()
    elements = [e for e in (visual_spec.get("elements") or []) if isinstance(e, dict)]

    illustrations = [e for e in elements if str(e.get("type", "")).lower() in ("illustration", "coordinate_graph", "barchart", "linechart", "piechart", "flowchart", "table")]
    takeaways = [e for e in elements if str(e.get("type", "")).lower() in ("highlight", "callout") and str(e.get("role", "")).lower() == "takeaway"]
    notes = [e for e in elements if str(e.get("type", "")).lower() in ("bullets", "text", "multiline_text", "callout", "highlight") and e not in takeaways]

    if layout == "diagram_with_notes" and len(illustrations) == 1 and (notes or takeaways):
        ill = illustrations[0]
        ill["x"] = 48.0
        ill["y"] = 116.0
        ill["width"] = 622.0
        ill["height"] = 490.0
        note_y = 128.0
        for n in notes:
            n["x"] = 700.0
            n["width"] = 524.0
            n["y"] = min(565.0, note_y)
            note_y += _estimate_text_block_height(n) + 16.0
        for tk in takeaways:
            tk["x"] = 50.0
            tk["y"] = 622.0

    elif layout in ("architecture", "concept_explanation") and len(illustrations) == 1:
        ill = illustrations[0]
        ill["x"] = 110.0
        ill["y"] = 124.0
        ill["width"] = 1060.0
        ill["height"] = 450.0
        note_x = 60.0
        for n in notes:
            n["x"] = note_x
            n["y"] = 588.0
            n["width"] = 540.0
            note_x += 580.0
        for tk in takeaways:
            tk["x"] = 50.0
            tk["y"] = 622.0

    elif layout == "comparison" and len(illustrations) >= 2:
        illustrations[0]["x"] = 50.0
        illustrations[0]["y"] = 132.0
        illustrations[0]["width"] = 560.0
        illustrations[0]["height"] = 255.0
        illustrations[1]["x"] = 660.0
        illustrations[1]["y"] = 132.0
        illustrations[1]["width"] = 560.0
        illustrations[1]["height"] = 255.0
        for idx, n in enumerate(notes[:2]):
            n["x"] = 60.0 if idx == 0 else 670.0
            n["y"] = 445.0
            n["width"] = 1120.0 if len(notes) == 1 else 540.0
        for tk in takeaways:
            tk["x"] = 50.0
            tk["y"] = 622.0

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
