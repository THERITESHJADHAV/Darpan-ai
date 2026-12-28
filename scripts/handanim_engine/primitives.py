import math as pymath
import re
import textwrap
import cairo
from handanim import (
    AQUA,
    BLACK,
    BLUE,
    BROWN,
    CYAN,
    DARK_GRAY,
    GRAY,
    GREEN,
    LIGHT_GRAY,
    NAVY,
    ORANGE,
    PASTEL_BLUE,
    PASTEL_GREEN,
    PASTEL_ORANGE,
    PASTEL_PURPLE,
    PASTEL_RED,
    PASTEL_YELLOW,
    PINK,
    PURPLE,
    RED,
    SKY_BLUE,
    TEAL,
    WHITE,
    YELLOW,
    Arrow,
    Axes,
    BarChart,
    CalloutBubble,
    Circle,
    CurlyBrace,
    Curve,
    CurvedArrow,
    DrawableGroup,
    Ellipse,
    FillStyle,
    Flowchart,
    FunctionGraph,
    HighlightMarker,
    Line,
    LineChart,
    LinearPath,
    Math,
    NumberLine,
    Polygon,
    Rectangle,
    RoundedRectangle,
    StrokeStyle,
    Table,
    Text,
)

COLOR_MAP = {
    "BLACK": BLACK,
    "NAVY": NAVY,
    "BLUE": BLUE,
    "RED": RED,
    "GREEN": GREEN,
    "ORANGE": ORANGE,
    "PURPLE": PURPLE,
    "TEAL": TEAL,
    "GRAY": GRAY,
    "DARK_GRAY": DARK_GRAY,
    "LIGHT_GRAY": LIGHT_GRAY,
    "BROWN": BROWN,
    "CYAN": CYAN,
    "AQUA": AQUA,
    "PINK": PINK,
    "YELLOW": YELLOW,
    "SKY_BLUE": SKY_BLUE,
    "WHITE": WHITE,
    "PASTEL_BLUE": PASTEL_BLUE,
    "PASTEL_GREEN": PASTEL_GREEN,
    "PASTEL_ORANGE": PASTEL_ORANGE,
    "PASTEL_PURPLE": PASTEL_PURPLE,
    "PASTEL_RED": PASTEL_RED,
    "PASTEL_YELLOW": PASTEL_YELLOW,
}

from .typography import (
    TYPO_COLORS,
    SolidHandwrittenText,
    TypographyManager,
    format_chemical_notation,
)

_TYPO = TypographyManager(720.0)


def resolve_color(value, default=BLACK):
    if value is None:
        return default
    if isinstance(value, str):
        s = value.strip()
        if s.startswith("#") and len(s) in (7, 4):
            if len(s) == 4:
                r, g, b = [int(c * 2, 16) / 255.0 for c in s[1:]]
            else:
                r = int(s[1:3], 16) / 255.0
                g = int(s[3:5], 16) / 255.0
                b = int(s[5:7], 16) / 255.0
            return (r, g, b)
        return COLOR_MAP.get(s.upper(), default)
    if isinstance(value, (list, tuple)) and len(value) >= 3:
        vals = [float(v) for v in value[:3]]
        if any(v > 1.0 for v in vals):
            vals = [v / 255.0 for v in vals]
        return tuple(max(0.0, min(1.0, v)) for v in vals)
    return default


def measure_text(text: str, font_size: int = 28) -> tuple[float, float]:
    """Measure rendered width/height using centralized Cairo TypographyManager."""
    return _TYPO.measure(format_chemical_notation(text), font_size, "Segoe UI", "bold")


def wrap_text_to_width(text: str, max_width: float, font_size: int = 28) -> list[str]:
    """Wrap text cleanly so each line fits within max_width using Cairo metrics."""
    return _TYPO.wrap(format_chemical_notation(text), max_width, font_size, "Segoe UI", "normal")


def clamp_pos(x, y, max_x=1220.0, max_y=680.0):
    return (max(32.0, min(float(x), max_x)), max(32.0, min(float(y), max_y)))


def rotate_points(points: list[tuple[float, float]], angle_deg: float, origin: tuple[float, float] | None = None):
    if not angle_deg or abs(angle_deg) < 1e-3 or not points:
        return points
    rad = pymath.radians(angle_deg)
    ca, sa = pymath.cos(rad), pymath.sin(rad)
    if origin is None:
        ox = sum(p[0] for p in points) / len(points)
        oy = sum(p[1] for p in points) / len(points)
    else:
        ox, oy = origin
    out = []
    for px, py in points:
        dx, dy = px - ox, py - oy
        out.append((ox + dx * ca - dy * sa, oy + dx * sa + dy * ca))
    return out


def sample_arc_points(cx: float, cy: float, rx: float, ry: float, start_deg: float, end_deg: float, steps: int = 24):
    pts = []
    for i in range(steps + 1):
        t = i / max(1, steps)
        ang = pymath.radians(start_deg + (end_deg - start_deg) * t)
        pts.append((cx + rx * pymath.cos(ang), cy + ry * pymath.sin(ang)))
    return pts


def sample_quad_bezier(p0, p1, p2, steps: int = 20):
    pts = []
    for i in range(steps + 1):
        t = i / max(1, steps)
        mt = 1.0 - t
        x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]
        y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]
        pts.append((x, y))
    return pts


def sample_cubic_bezier(p0, p1, p2, p3, steps: int = 24):
    pts = []
    for i in range(steps + 1):
        t = i / max(1, steps)
        mt = 1.0 - t
        x = (mt**3) * p0[0] + 3 * (mt**2) * t * p1[0] + 3 * mt * (t**2) * p2[0] + (t**3) * p3[0]
        y = (mt**3) * p0[1] + 3 * (mt**2) * t * p1[1] + 3 * mt * (t**2) * p2[1] + (t**3) * p3[1]
        pts.append((x, y))
    return pts


def parse_svg_path_to_polylines(d: str) -> list[tuple[list[tuple[float, float]], bool]]:
    """Parse basic SVG path commands (M, L, H, V, Q, C, Z) into polylines."""
    tokens = re.findall(r"[MLHVQCZmlhvqcz]|-?\d+(?:\.\d+)?", str(d or ""))
    idx = 0
    cmd = None
    cx, cy = 0.0, 0.0
    sx, sy = 0.0, 0.0
    curr_pts: list[tuple[float, float]] = []
    shapes: list[tuple[list[tuple[float, float]], bool]] = []

    def next_f():
        nonlocal idx
        v = float(tokens[idx])
        idx += 1
        return v

    while idx < len(tokens):
        tok = tokens[idx]
        if re.match(r"^[MLHVQCZmlhvqcz]$", tok):
            cmd = tok
            idx += 1
            if cmd in ("Z", "z"):
                if curr_pts:
                    shapes.append((curr_pts, True))
                    curr_pts = []
                cx, cy = sx, sy
            continue
        if cmd is None:
            idx += 1
            continue
        rel = cmd.islower()
        uc = cmd.upper()
        if uc == "M":
            nx, ny = next_f(), next_f()
            if rel:
                nx, ny = cx + nx, cy + ny
            if curr_pts:
                shapes.append((curr_pts, False))
            cx, cy = nx, ny
            sx, sy = nx, ny
            curr_pts = [(cx, cy)]
            cmd = "l" if rel else "L"
        elif uc == "L":
            nx, ny = next_f(), next_f()
            if rel:
                nx, ny = cx + nx, cy + ny
            cx, cy = nx, ny
            curr_pts.append((cx, cy))
        elif uc == "H":
            nx = next_f()
            cx = cx + nx if rel else nx
            curr_pts.append((cx, cy))
        elif uc == "V":
            ny = next_f()
            cy = cy + ny if rel else ny
            curr_pts.append((cx, cy))
        elif uc == "Q":
            x1, y1, nx, ny = next_f(), next_f(), next_f(), next_f()
            if rel:
                x1, y1, nx, ny = cx + x1, cy + y1, cx + nx, cy + ny
            curr_pts.extend(sample_quad_bezier((cx, cy), (x1, y1), (nx, ny))[1:])
            cx, cy = nx, ny
        elif uc == "C":
            x1, y1, x2, y2, nx, ny = next_f(), next_f(), next_f(), next_f(), next_f(), next_f()
            if rel:
                x1, y1, x2, y2, nx, ny = cx + x1, cy + y1, cx + x2, cy + y2, cx + nx, cy + ny
            curr_pts.extend(sample_cubic_bezier((cx, cy), (x1, y1), (x2, y2), (nx, ny))[1:])
            cx, cy = nx, ny
        else:
            idx += 1

    if curr_pts:
        shapes.append((curr_pts, False))
    return shapes


def make_stroke(el: dict, default_color=NAVY, default_width=2.2):
    color = resolve_color(el.get("color") or el.get("strokeColor"), default_color)
    width = float(el.get("strokeWidth") or el.get("stroke_width") or default_width)
    opacity = float(el.get("opacity", 1.0))
    return StrokeStyle(color=color, width=width, opacity=opacity)


def make_fill(el: dict, default_fill=None, default_opacity=0.65):
    fill_val = el.get("fill") or el.get("fillColor") or default_fill
    if not fill_val or str(fill_val).lower() == "none":
        return None
    op = float(el.get("fillOpacity", el.get("opacity", default_opacity)))
    return FillStyle(color=resolve_color(fill_val, PASTEL_BLUE), opacity=op)


def _eval_math_expr(expr: str):
    """Safely evaluate simple 1D math expression f(x) for coordinate graphs."""
    safe_ns = {
        "x": 0.0,
        "sin": pymath.sin,
        "cos": pymath.cos,
        "tan": pymath.tan,
        "sqrt": pymath.sqrt,
        "abs": abs,
        "exp": pymath.exp,
        "log": pymath.log,
        "log2": pymath.log2,
        "log10": pymath.log10,
        "pi": pymath.pi,
        "e": pymath.e,
        "pow": pow,
    }
    clean = str(expr or "x**2").replace("^", "**")

    def fn(x_val: float) -> float:
        safe_ns["x"] = float(x_val)
        try:
            val = float(eval(clean, {"__builtins__": {}}, safe_ns))
            return val if pymath.isfinite(val) else 0.0
        except Exception:
            return 0.0

    return fn


def build_primitive_drawables(el: dict) -> list[tuple[object, float, dict]]:
    """
    Convert a single storyboard element dict into a list of
    (handanim_drawable, weight, meta) tuples.
    """
    el_type = str(el.get("type", "")).lower().strip()
    meta = {
        "startTime": el.get("startTime"),
        "duration": el.get("duration"),
        "animation": str(el.get("animation") or "draw").lower(),
        "layer": int(el.get("layer", 0)),
        "groupId": el.get("groupId"),
    }
    if el.get("visible") is False:
        return []

    out: list[tuple[object, float, dict]] = []
    rot = float(el.get("rotation", 0.0))

    if el_type == "line":
        start = el.get("start") or [el.get("x1", 100), el.get("y1", 480)]
        end = el.get("end") or [el.get("x2", 1100), el.get("y2", 480)]
        pts = rotate_points([(float(start[0]), float(start[1])), (float(end[0]), float(end[1]))], rot)
        out.append((Line(start=pts[0], end=pts[1], stroke_style=make_stroke(el, GRAY, 2.2)), 0.5, meta))

    elif el_type == "dashed_line":
        start = el.get("start") or [el.get("x1", 100), el.get("y1", 360)]
        end = el.get("end") or [el.get("x2", 600), el.get("y2", 360)]
        p1, p2 = (float(start[0]), float(start[1])), (float(end[0]), float(end[1]))
        dist = pymath.hypot(p2[0] - p1[0], p2[1] - p1[1])
        segs = max(2, int(dist / 26))
        ss = make_stroke(el, GRAY, 2.2)
        for i in range(0, segs, 2):
            t0 = i / segs
            t1 = min(1.0, (i + 1) / segs)
            a = (p1[0] + (p2[0] - p1[0]) * t0, p1[1] + (p2[1] - p1[1]) * t0)
            b = (p1[0] + (p2[0] - p1[0]) * t1, p1[1] + (p2[1] - p1[1]) * t1)
            out.append((Line(start=a, end=b, stroke_style=ss), 0.15, meta))

    elif el_type in ("box", "rectangle", "rounded_rect"):
        x, y = clamp_pos(el.get("x", 120), el.get("y", 220), max_x=1140, max_y=600)
        w = max(60.0, min(float(el.get("width", 260)), 1240.0 - x))
        h = max(44.0, min(float(el.get("height", 95)), 690.0 - y))
        ss = make_stroke(el, NAVY, 2.2)
        fs = make_fill(el, PASTEL_BLUE, 0.55)
        if el_type == "rounded_rect":
            br = float(el.get("borderRadius", el.get("rx", 0.18)))
            rect = RoundedRectangle(top_left=(x, y), width=w, height=h, border_radius=br, stroke_style=ss, fill_style=fs)
        else:
            rect = Rectangle(top_left=(x, y), width=w, height=h, stroke_style=ss, fill_style=fs)
        out.append((rect, 0.85, meta))
        label = str(el.get("label", "")).strip()
        if label:
            fsize = int(el.get("font_size", 24))
            lines = wrap_text_to_width(label, w - 20, fsize)[:2]
            for li, lstr in enumerate(lines):
                lw, _ = measure_text(lstr, fsize)
                tx = x + max(10.0, (w - lw) / 2.0)
                ty = y + max(12.0, (h - len(lines) * fsize * 1.2) / 2.0) + li * (fsize * 1.25)
                out.append((Text(lstr, position=(tx, ty), font_size=fsize, stroke_style=make_stroke(el, NAVY, 1.9)), 0.6, meta))

    elif el_type == "circle":
        cx, cy = clamp_pos(el.get("x", 640), el.get("y", 360), max_x=1160, max_y=620)
        r = max(20.0, min(float(el.get("radius", 75)), 220.0))
        out.append((Circle(center=(cx, cy), radius=r, stroke_style=make_stroke(el, GREEN, 2.3), fill_style=make_fill(el, PASTEL_GREEN, 0.55)), 0.85, meta))
        label = str(el.get("label", "")).strip()
        if label:
            fsize = int(el.get("font_size", 22))
            lw, _ = measure_text(label, fsize)
            out.append((Text(label, position=(cx - lw / 2.0, cy - fsize * 0.5), font_size=fsize, stroke_style=make_stroke(el, NAVY, 1.9)), 0.6, meta))

    elif el_type == "ellipse":
        cx, cy = clamp_pos(el.get("x", 640), el.get("y", 360), max_x=1160, max_y=620)
        rx = max(20.0, float(el.get("rx", el.get("width", 140) / 2)))
        ry = max(16.0, float(el.get("ry", el.get("height", 80) / 2)))
        out.append((Ellipse(center=(cx, cy), width=rx * 2, height=ry * 2, stroke_style=make_stroke(el, TEAL, 2.3), fill_style=make_fill(el, PASTEL_BLUE, 0.5)), 0.85, meta))
        label = str(el.get("label", "")).strip()
        if label:
            fsize = int(el.get("font_size", 22))
            lw, _ = measure_text(label, fsize)
            out.append((Text(label, position=(cx - lw / 2.0, cy - fsize * 0.5), font_size=fsize, stroke_style=make_stroke(el, NAVY, 1.9)), 0.6, meta))

    elif el_type in ("polygon", "polyline"):
        raw_points = el.get("points") or []
        if len(raw_points) >= 2:
            pts = rotate_points([clamp_pos(p[0], p[1], max_x=1240, max_y=690) for p in raw_points], rot)
            if el_type == "polygon" and len(pts) >= 3:
                out.append((Polygon(points=pts, stroke_style=make_stroke(el, NAVY, 2.2), fill_style=make_fill(el, PASTEL_YELLOW, 0.5)), 1.0, meta))
            else:
                out.append((LinearPath(points=pts, close=bool(el.get("close", False)), stroke_style=make_stroke(el, NAVY, 2.4)), 0.9, meta))

    elif el_type in ("arc", "curve", "quad_bezier", "cubic_bezier"):
        if el_type == "arc":
            cx, cy = float(el.get("x", 640)), float(el.get("y", 360))
            rx, ry = float(el.get("rx", el.get("radius", 80))), float(el.get("ry", el.get("radius", 80)))
            pts = sample_arc_points(cx, cy, rx, ry, float(el.get("startAngle", 0)), float(el.get("endAngle", 180)))
        elif el_type == "quad_bezier" or (el_type == "curve" and len(el.get("points", [])) == 3):
            p0, p1, p2 = [tuple(map(float, p[:2])) for p in el.get("points", [[100, 360], [300, 200], [500, 360]])]
            pts = sample_quad_bezier(p0, p1, p2)
        elif el_type == "cubic_bezier" or (el_type == "curve" and len(el.get("points", [])) == 4):
            p0, p1, p2, p3 = [tuple(map(float, p[:2])) for p in el.get("points", [[100, 360], [220, 200], [380, 500], [500, 360]])]
            pts = sample_cubic_bezier(p0, p1, p2, p3)
        else:
            pts = [tuple(map(float, p[:2])) for p in (el.get("points") or [[100, 360], [400, 300]])]
        pts = rotate_points(pts, rot)
        out.append((Curve(points=pts, stroke_style=make_stroke(el, BLUE, 2.5), fill_style=make_fill(el, None)), 0.9, meta))

    elif el_type == "path":
        shapes = parse_svg_path_to_polylines(el.get("d", ""))
        ss = make_stroke(el, NAVY, 2.4)
        fs = make_fill(el, None)
        for pts, closed in shapes:
            if len(pts) >= 2:
                pts = rotate_points(pts, rot)
                if closed and len(pts) >= 3 and fs is not None:
                    out.append((Polygon(points=pts, stroke_style=ss, fill_style=fs), 0.7, meta))
                else:
                    out.append((Curve(points=pts, stroke_style=ss), 0.7, meta))

    elif el_type in ("arrow", "connector"):
        start = el.get("start") or [200, 360]
        end = el.get("end") or [450, 360]
        out.append((Arrow(start_point=(float(start[0]), float(start[1])), end_point=(float(end[0]), float(end[1])), stroke_style=make_stroke(el, RED, 2.5)), 0.6, meta))
        lbl = str(el.get("label", "")).strip()
        if lbl:
            mx, my = (float(start[0]) + float(end[0])) / 2.0, (float(start[1]) + float(end[1])) / 2.0 - 26
            lw, _ = measure_text(lbl, 20)
            out.append((Text(lbl, position=(mx - lw / 2.0, my), font_size=20, stroke_style=make_stroke(el, NAVY, 1.8)), 0.4, meta))

    elif el_type == "double_arrow":
        start = el.get("start") or [200, 360]
        end = el.get("end") or [450, 360]
        ss = make_stroke(el, BLUE, 2.5)
        out.append((Arrow(start_point=(float(start[0]), float(start[1])), end_point=(float(end[0]), float(end[1])), stroke_style=ss), 0.4, meta))
        out.append((Arrow(start_point=(float(end[0]), float(end[1])), end_point=(float(start[0]), float(start[1])), stroke_style=ss), 0.4, meta))

    elif el_type == "curved_arrow":
        pts = [tuple(map(float, p[:2])) for p in (el.get("points") or [[200, 360], [320, 260], [460, 360]])]
        if len(pts) == 3:
            pts = sample_quad_bezier(pts[0], pts[1], pts[2])
        out.append((CurvedArrow(points=pts, stroke_style=make_stroke(el, ORANGE, 2.5)), 0.7, meta))

    elif el_type in ("text", "multiline_text"):
        txt = format_chemical_notation(str(el.get("text") or el.get("label") or "").strip())
        if txt:
            x, y = clamp_pos(el.get("x", 100), el.get("y", 140), max_x=1140, max_y=650)
            spec = _TYPO.get_spec("body", el.get("font_size"))
            fsize = spec["size"]
            max_w = float(el.get("width", min(520.0, 1230.0 - x)))
            lines = _TYPO.wrap(txt, max_w, fsize, "kalam", "bold")[:5]
            col = resolve_color(el.get("color"), TYPO_COLORS["KEYWORD"])
            for li, lstr in enumerate(lines):
                out.append((SolidHandwrittenText(lstr, position=(x, y + li * (fsize * 1.35)), font_size=fsize, color=col, weight="bold"), 0.75, meta))

    elif el_type == "bullets":
        items = el.get("items") or []
        x, y = clamp_pos(el.get("x", 700), el.get("y", 160), max_x=1080, max_y=580)
        spec = _TYPO.get_spec("bullets", el.get("font_size"))
        fsize = spec["size"]
        max_w = float(el.get("width", min(520.0, 1230.0 - x)))
        col = resolve_color(el.get("color"), TYPO_COLORS["MAIN_TEXT"])
        curr_y = y
        for item in items[:6]:
            fmt_item = format_chemical_notation(str(item)).lstrip("-•* ").strip()
            lines = _TYPO.wrap(f"- {fmt_item}", max_w, fsize, "kalam", "normal")[:3]
            if curr_y > 590 or not lines:
                break
            for li, lstr in enumerate(lines):
                if curr_y > 600:
                    break
                out.append((SolidHandwrittenText(lstr if li == 0 else f"  {lstr}", position=(x, curr_y), font_size=fsize, color=col, weight="normal"), 0.75, meta))
                curr_y += fsize * spec["line_height"]
            curr_y += 14.0

    elif el_type == "math":
        latex = str(el.get("latex") or el.get("text") or "").strip()
        if latex:
            if not latex.startswith("$"):
                latex = f"${latex}$"
            x, y = clamp_pos(el.get("x", 240), el.get("y", 250), max_x=1020, max_y=600)
            out.append((Math(latex, position=(x, y), font_size=int(el.get("font_size", 46)), stroke_style=make_stroke(el, BLUE, 2.4)), 1.4, meta))

    elif el_type == "table":
        headers = [str(h) for h in (el.get("headers") or [])]
        rows = [[str(c) for c in r] for r in (el.get("rows") or [])]
        if rows or headers:
            n_cols = max(len(headers), max((len(r) for r in rows), default=1))
            n_rows = max(1, len(rows))
            x, y = clamp_pos(el.get("x", 140), el.get("y", 200), max_x=860, max_y=500)
            cell_w = min(240.0, max(120.0, (1180.0 - x) / max(1, n_cols)))
            weight = max(2.2, (n_rows + (1 if headers else 0)) * 1.1)
            out.append((Table(top_left=(x, y), n_rows=n_rows, n_cols=n_cols, cell_width=cell_w, cell_height=52, data=rows or [[""] * n_cols], headers=headers or None, cell_font_size=19, header_font_size=21, header_fill_style=FillStyle(color=PASTEL_BLUE)), weight, meta))

    elif el_type == "barchart":
        values = [float(v) for v in (el.get("values") or [10, 20, 30])]
        labels = [str(l) for l in (el.get("labels") or [f"Item {i+1}" for i in range(len(values))])]
        x, y = clamp_pos(el.get("x", 260), el.get("y", 200), max_x=820, max_y=450)
        w = min(640.0, max(280.0, float(el.get("width", 520))))
        h = min(360.0, max(180.0, float(el.get("height", 290))))
        out.append((BarChart(values=values, labels=labels, position=(x, y), width=w, height=h, title=el.get("title"), font_size=19), max(2.2, len(values) * 0.8), meta))

    elif el_type == "linechart":
        values = [float(v) for v in (el.get("values") or [10, 25, 45, 70])]
        labels = [str(l) for l in (el.get("labels") or [f"T{i+1}" for i in range(len(values))])]
        x, y = clamp_pos(el.get("x", 220), el.get("y", 200), max_x=820, max_y=450)
        w = min(640.0, max(280.0, float(el.get("width", 520))))
        h = min(360.0, max(180.0, float(el.get("height", 280))))
        out.append((LineChart(values=values, labels=labels, position=(x, y), width=w, height=h, title=el.get("title"), color=resolve_color(el.get("color"), BLUE), font_size=19), 2.4, meta))

    elif el_type == "coordinate_graph":
        x, y = clamp_pos(el.get("x", 60), el.get("y", 140), max_x=820, max_y=460)
        w = min(620.0, max(280.0, float(el.get("width", 560))))
        h = min(440.0, max(220.0, float(el.get("height", 390))))
        xr = tuple(map(float, el.get("xRange", [-5, 5])[:2]))
        yr = tuple(map(float, el.get("yRange", [-4, 10])[:2]))
        axes = Axes(x_range=xr, y_range=yr, width=w, height=h, position=(x, y), include_numbers=True, x_label=el.get("xLabel", "x"), y_label=el.get("yLabel", "y"), font_size=18, stroke_style=StrokeStyle(color=NAVY, width=2.2))
        out.append((axes, 1.3, meta))
        fn = _eval_math_expr(el.get("equation", "x**2"))
        curve_xr = (max(xr[0], 0.06), xr[1]) if "log" in str(el.get("equation", "")).lower() and xr[0] <= 0 else xr
        fg = FunctionGraph(func=fn, axes=axes, x_range=curve_xr, color=resolve_color(el.get("color"), BLUE), stroke_width=3.2)
        out.append((fg, 1.4, meta))
        for pt in (el.get("points") or [])[:5]:
            if not isinstance(pt, dict):
                continue
            px_val = float(pt.get("x", 0.5))
            py_val = float(pt.get("y", fn(px_val)))
            sx = x + ((px_val - xr[0]) / max(1e-6, xr[1] - xr[0])) * w
            sy = y + h - ((py_val - yr[0]) / max(1e-6, yr[1] - yr[0])) * h
            pt_col = resolve_color(pt.get("color"), TYPO_COLORS["WARNING"])
            out.append((Circle(center=(sx, sy), radius=8, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=pt_col, opacity=0.95)), 0.35, meta))
            lbl = str(pt.get("label") or "").strip()
            if lbl:
                lw, _ = measure_text(lbl, 22)
                lx = (sx - lw - 12) if (px_val >= (xr[0] + (xr[1] - xr[0]) * 0.78)) else (sx + 12)
                ly = sy - 26 if py_val <= (yr[0] + (yr[1] - yr[0]) * 0.15) else sy - 10
                out.append((SolidHandwrittenText(lbl, position=(lx, ly), font_size=22, color=pt_col, weight="bold"), 0.45, meta))

    elif el_type == "piechart":
        values = [max(0.01, float(v)) for v in (el.get("values") or [40, 35, 25])]
        labels = [str(l) for l in (el.get("labels") or [f"Part {i+1}" for i in range(len(values))])]
        cx, cy = clamp_pos(el.get("x", 440), el.get("y", 370), max_x=980, max_y=540)
        r = max(70.0, min(float(el.get("radius", 130)), 170.0))
        total = sum(values) or 1.0
        palette = [PASTEL_BLUE, PASTEL_GREEN, PASTEL_ORANGE, PASTEL_PURPLE, PASTEL_YELLOW, PASTEL_RED]
        ang = -90.0
        for idx, val in enumerate(values):
            sweep = 360.0 * (val / total)
            arc_pts = [(cx, cy)] + sample_arc_points(cx, cy, r, r, ang, ang + sweep, steps=18) + [(cx, cy)]
            out.append((Polygon(points=arc_pts, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=palette[idx % len(palette)], opacity=0.85)), 0.7, meta))
            mid_ang = pymath.radians(ang + sweep / 2.0)
            lx = cx + (r + 34) * pymath.cos(mid_ang)
            ly = cy + (r + 28) * pymath.sin(mid_ang)
            lbl = f"{labels[idx]} ({round(100 * val / total)}%)"
            lw, _ = measure_text(lbl, 18)
            out.append((Text(lbl, position=(max(36.0, lx - lw / 2.0), ly - 9), font_size=18, stroke_style=StrokeStyle(color=NAVY, width=1.7)), 0.4, meta))
            ang += sweep

    elif el_type in ("bracket", "brace"):
        p1 = tuple(map(float, el.get("p1", [el.get("x", 200), el.get("y", 420)])[:2]))
        p2 = tuple(map(float, el.get("p2", [p1[0] + float(el.get("width", 260)), p1[1]])[:2]))
        out.append((CurlyBrace(target_or_p1=p1, p2=p2, direction=str(el.get("direction", "down")), label=el.get("label"), font_size=int(el.get("font_size", 22)), stroke_style=make_stroke(el, NAVY, 2.0)), 0.7, meta))

    elif el_type == "highlight":
        x, y = clamp_pos(el.get("x", 50), el.get("y", 622), max_x=1140, max_y=660)
        txt = format_chemical_notation(str(el.get("text") or "").strip())
        spec = _TYPO.get_spec("takeaway", el.get("font_size"))
        fsize = spec["size"]
        if txt:
            max_w = float(el.get("width", 1120.0))
            lines = _TYPO.wrap(txt, max_w, fsize, "kalam", "bold")[:2]
            widths = [_TYPO.measure(ln, fsize, "kalam", "bold")[0] for ln in lines] or [300.0]
            box_w = min(1180.0, max(widths) + 40.0)
            box_h = len(lines) * (fsize * 1.3) + 22.0
            bg_meta = dict(meta, animation="fade")
            out.append((RoundedRectangle(top_left=(x, y - fsize * 0.65), width=box_w, height=box_h, border_radius=0.22, stroke_style=StrokeStyle(color=TYPO_COLORS["TAKEAWAY_BORDER"], width=2.4), fill_style=FillStyle(color=TYPO_COLORS["TAKEAWAY_BG"], opacity=0.92)), 0.3, bg_meta))
            for li, lstr in enumerate(lines):
                out.append((SolidHandwrittenText(lstr, position=(x + 20.0, y + 4.0 + li * (fsize * 1.3)), font_size=fsize, color=TYPO_COLORS["MAIN_TEXT"], weight="bold"), 0.85, meta))
        else:
            w = float(el.get("width", 220))
            h = float(el.get("height", 44))
            out.append((HighlightMarker(target=(x - 6, y - 4, x + w, y + h), color=resolve_color(el.get("color"), YELLOW), opacity=0.40), 0.45, meta))

    elif el_type == "underline":
        x, y = clamp_pos(el.get("x", 160), el.get("y", 300), max_x=1140, max_y=660)
        w = float(el.get("width", 220))
        out.append((Line(start=(x, y), end=(x + w, y), stroke_style=make_stroke(el, ORANGE, 3.5)), 0.4, meta))

    elif el_type == "callout":
        txt = str(el.get("text") or el.get("label") or "").strip()
        if txt:
            x, y = clamp_pos(el.get("x", 660), el.get("y", 200), max_x=1040, max_y=560)
            tail = tuple(map(float, el.get("tailTarget")[:2])) if el.get("tailTarget") else None
            out.append((CalloutBubble(text=txt, position=(x, y), tail_target=tail, font_size=int(el.get("font_size", 22)), fill_color=resolve_color(el.get("fill"), PASTEL_YELLOW), stroke_style=make_stroke(el, ORANGE, 2.2)), 1.0, meta))

    elif el_type == "flowchart":
        raw_nodes = el.get("nodes") or []
        raw_edges = el.get("edges") or []
        fc_nodes = []
        for idx, n in enumerate(raw_nodes):
            if not isinstance(n, dict):
                continue
            fc_nodes.append({
                "id": str(n.get("id", f"n{idx}")),
                "label": str(n.get("label", f"Step {idx+1}")),
                "position": [float(n.get("x", 220 + idx * 300)), float(n.get("y", 340))],
                "size": [float(n.get("width", 200)), float(n.get("height", 76))],
                "font_size": int(n.get("font_size", 22)),
                "fill_style": FillStyle(color=resolve_color(n.get("fill"), PASTEL_BLUE)),
            })
        if fc_nodes:
            out.append((Flowchart.from_dict({"nodes": fc_nodes, "edges": raw_edges}), max(2.4, len(fc_nodes) * 1.1), meta))

    elif el_type == "group":
        children = el.get("elements") or []
        child_drawables = []
        for ch in children:
            for d, _, _ in build_primitive_drawables(ch):
                child_drawables.append(d)
        if child_drawables:
            out.append((DrawableGroup(child_drawables, grouping_method=str(el.get("grouping", "parallel"))), max(1.2, len(child_drawables) * 0.4), meta))

    return out
