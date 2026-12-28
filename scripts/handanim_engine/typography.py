from pathlib import Path
import re
import handanim
from handanim import SketchStyle, StrokeStyle, Text
from handanim.core.draw_ops import Ops, OpsSet, OpsType

# High-contrast educational whiteboard palette
TYPO_COLORS = {
    "MAIN_TEXT": (0x17 / 255.0, 0x20 / 255.0, 0x33 / 255.0),       # #172033
    "HEADING": (0x15 / 255.0, 0x3A / 255.0, 0x75 / 255.0),         # #153A75
    "KEYWORD": (0x14 / 255.0, 0x56 / 255.0, 0xB8 / 255.0),         # #1456B8
    "SUPPORTING": (0x28 / 255.0, 0x35 / 255.0, 0x48 / 255.0),      # #283548
    "CORRECT": (0x16 / 255.0, 0x70 / 255.0, 0x44 / 255.0),         # #167044
    "WARNING": (0xB4 / 255.0, 0x23 / 255.0, 0x18 / 255.0),         # #B42318
    "TAKEAWAY_BG": (0xFE / 255.0, 0xF3 / 255.0, 0xC7 / 255.0),     # #FEF3C7
    "TAKEAWAY_BORDER": (0xD9 / 255.0, 0x77 / 255.0, 0x06 / 255.0), # #D97706
}

_FONTS_DIR = Path(__file__).resolve().parent / "fonts"
_KALAM_REGULAR = _FONTS_DIR / "Kalam-Regular.ttf"
_KALAM_BOLD = _FONTS_DIR / "Kalam-Bold.ttf"
_FONTS_REGISTERED = False


def ensure_handwriting_fonts() -> tuple[str, str]:
    """Register bundled Kalam fonts with handanim once, falling back to feasibly."""
    global _FONTS_REGISTERED
    if not _FONTS_REGISTERED:
        if _KALAM_REGULAR.exists():
            handanim.register_font("kalam_regular", str(_KALAM_REGULAR), "ttf")
        if _KALAM_BOLD.exists():
            handanim.register_font("kalam_bold", str(_KALAM_BOLD), "ttf")
        _FONTS_REGISTERED = True
    reg = "kalam_regular" if _KALAM_REGULAR.exists() else "feasibly"
    bld = "kalam_bold" if _KALAM_BOLD.exists() else "feasibly"
    return (reg, bld)


# Category specs at 1280x720 reference resolution (preserving existing readable sizes)
TYPO_SCALE = {
    "main_heading": {"size": 50, "weight": "bold", "line_height": 1.2, "color": TYPO_COLORS["HEADING"]},
    "scene_title": {"size": 44, "weight": "bold", "line_height": 1.2, "color": TYPO_COLORS["HEADING"]},
    "subheading": {"size": 34, "weight": "bold", "line_height": 1.3, "color": TYPO_COLORS["KEYWORD"]},
    "body": {"size": 28, "weight": "normal", "line_height": 1.45, "color": TYPO_COLORS["MAIN_TEXT"]},
    "bullets": {"size": 28, "weight": "normal", "line_height": 1.45, "color": TYPO_COLORS["MAIN_TEXT"]},
    "diagram_label": {"size": 25, "weight": "bold", "line_height": 1.25, "color": TYPO_COLORS["MAIN_TEXT"]},
    "chemical_label": {"size": 26, "weight": "bold", "line_height": 1.2, "color": TYPO_COLORS["MAIN_TEXT"]},
    "math_formula": {"size": 34, "weight": "bold", "line_height": 1.3, "color": TYPO_COLORS["KEYWORD"]},
    "takeaway": {"size": 28, "weight": "bold", "line_height": 1.3, "color": TYPO_COLORS["MAIN_TEXT"]},
    "annotation": {"size": 23, "weight": "normal", "line_height": 1.35, "color": TYPO_COLORS["SUPPORTING"]},
}

_SUBSCRIPT_REV = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def format_chemical_notation(text: str) -> str:
    """Normalize chemical subscript characters to clean ASCII digits for Kalam stroke paths."""
    return str(text or "").translate(_SUBSCRIPT_REV)


class SolidHandwrittenText(Text):
    """
    True stroke-by-stroke handwritten Text using Kalam TTF glyph strokes,
    augmented with a solid marker fill pass so letters animate letter-by-letter
    with a single pointer and finish crisp and solid.
    """

    def __init__(
        self,
        text: str,
        position: tuple[float, float],
        font_size: int = 28,
        color: tuple[float, float, float] = TYPO_COLORS["MAIN_TEXT"],
        weight: str = "normal",
        stroke_width: float | None = None,
        line_height: float = 1.45,
        **kwargs,
    ) -> None:
        reg_font, bold_font = ensure_handwriting_fonts()
        chosen_font = bold_font if weight in ("bold", "semibold") else reg_font
        sw = stroke_width if stroke_width is not None else (1.55 if font_size >= 38 else 1.15)
        super().__init__(
            text=format_chemical_notation(text),
            position=position,
            font_size=int(font_size),
            font_name=chosen_font,
            line_height=line_height,
            stroke_style=StrokeStyle(color=color, width=sw),
            sketch_style=SketchStyle(disable_sketch=True),
            **kwargs,
        )

    def draw(self) -> OpsSet:
        opsset = super().draw()
        fill_ops = OpsSet(initial_set=[])
        fill_ops.add(Ops(OpsType.METADATA, {"drawing_mode": "fill"}))
        col = self.stroke_style.color if self.stroke_style else TYPO_COLORS["MAIN_TEXT"]
        fill_ops.add(Ops(OpsType.SET_PEN, {"color": col, "opacity": 1.0, "mode": "fill"}))
        for op in opsset.opsset:
            if op.type in (OpsType.MOVE_TO, OpsType.LINE_TO, OpsType.CURVE_TO, OpsType.QUAD_CURVE_TO, OpsType.CLOSE_PATH):
                fill_ops.add(Ops(op.type, op.data))
        opsset.extend(fill_ops)
        return opsset


class TypographyManager:
    """Centralized Kalam font-metric measurement and wrapping for whiteboard layouts."""

    def __init__(self, canvas_height: float = 720.0):
        ensure_handwriting_fonts()
        self.scale = max(0.5, float(canvas_height) / 720.0)

    def get_spec(self, category: str = "body", override_size: int | None = None) -> dict:
        base = dict(TYPO_SCALE.get(category, TYPO_SCALE["body"]))
        if override_size is not None:
            min_sz = 24 if category in ("diagram_label", "chemical_label") else (22 if category == "annotation" else 26)
            base["size"] = max(min_sz, int(override_size))
        base["size"] = int(round(base["size"] * self.scale))
        return base

    def measure(self, text: str, font_size: int = 28, family: str = "kalam", weight: str = "normal") -> tuple[float, float]:
        txt = format_chemical_notation(str(text or ""))
        if not txt:
            return (0.0, float(font_size) * 1.2)
        try:
            t = SolidHandwrittenText(txt, position=(0.0, 0.0), font_size=int(font_size), weight=weight)
            min_x, min_y, max_x, max_y = t.get_bbox()
            w = max(8.0, float(max_x - min_x))
            h = max(float(font_size) * 1.15, float(max_y - min_y))
            return (w, h)
        except Exception:
            return (len(txt) * font_size * 0.48, font_size * 1.25)

    def wrap(self, text: str, max_width: float, font_size: int = 28, family: str = "kalam", weight: str = "normal") -> list[str]:
        words = format_chemical_notation(str(text or "")).split()
        if not words:
            return []
        lines: list[str] = []
        curr = words[0]
        for w in words[1:]:
            cand = f"{curr} {w}"
            cw, _ = self.measure(cand, font_size, family, weight)
            if cw <= max_width:
                curr = cand
            else:
                lines.append(curr)
                curr = w
        lines.append(curr)
        return lines
