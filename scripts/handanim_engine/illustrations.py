import math as pymath
from handanim import (
    BLACK,
    BLUE,
    GRAY,
    GREEN,
    NAVY,
    ORANGE,
    PASTEL_BLUE,
    PASTEL_GREEN,
    PASTEL_ORANGE,
    PASTEL_PURPLE,
    PASTEL_RED,
    PASTEL_YELLOW,
    PURPLE,
    RED,
    TEAL,
    Arrow,
    Axes,
    Circle,
    Curve,
    CurvedArrow,
    Ellipse,
    FillStyle,
    FunctionGraph,
    Line,
    LinearPath,
    Math,
    NumberLine,
    Polygon,
    Rectangle,
    RoundedRectangle,
    StrokeStyle,
    Text,
)
from .typography import TYPO_COLORS, SolidHandwrittenText, format_chemical_notation
from .primitives import (
    measure_text,
    resolve_color,
    sample_arc_points,
    sample_cubic_bezier,
    sample_quad_bezier,
)


def _ctx_helpers(el: dict):
    x = float(el.get("x", 70))
    y = float(el.get("y", 160))
    w = float(el.get("width", 560))
    h = float(el.get("height", 380))
    params = el.get("parameters") or {}
    show_labels = params.get("showLabels", True) is not False
    meta = {
        "startTime": el.get("startTime"),
        "duration": el.get("duration"),
        "animation": str(el.get("animation") or "draw").lower(),
        "layer": int(el.get("layer", 0)),
        "groupId": el.get("groupId"),
    }

    def px(u: float) -> float:
        return x + u * w

    def py(v: float) -> float:
        return y + v * h

    def add_leader(items: list, target_uv, text_uv, text_str: str, color=TYPO_COLORS["MAIN_TEXT"], font_size=24, weight=0.55):
        if not show_labels or not text_str:
            return
        fmt = format_chemical_notation(text_str)
        fsize = max(24, int(font_size))
        tx, ty = px(text_uv[0]), py(text_uv[1])
        ax, ay = px(target_uv[0]), py(target_uv[1])
        items.append((Line(start=(ax, ay), end=(tx, ty), stroke_style=StrokeStyle(color=GRAY, width=1.8)), weight * 0.45, meta))
        lw, lh = measure_text(fmt, fsize)
        if text_uv[0] < target_uv[0]:
            lx = max(36.0, tx - lw - 12)
        elif text_uv[0] > target_uv[0]:
            lx = min(1240.0 - lw, tx + 8)
        else:
            lx = max(36.0, tx - lw / 2.0)
        items.append((SolidHandwrittenText(fmt, position=(lx, ty + lh * 0.25), font_size=fsize, color=color, weight="bold"), weight * 0.65, meta))

    def add_text(items: list, uv, text_str: str, color=TYPO_COLORS["MAIN_TEXT"], font_size=25, center=True, weight=0.5):
        if not show_labels or not text_str:
            return
        fmt = format_chemical_notation(text_str)
        fsize = max(24, int(font_size))
        tx, ty = px(uv[0]), py(uv[1])
        lw, lh = measure_text(fmt, fsize)
        lx = tx - lw / 2.0 if center else tx
        items.append((SolidHandwrittenText(fmt, position=(max(36.0, min(1240.0 - lw, lx)), ty + lh * 0.25), font_size=fsize, color=color, weight="bold"), weight, meta))

    return x, y, w, h, params, show_labels, meta, px, py, add_leader, add_text


# ---------------------------------------------------------------------------
# 1. SCIENCE & BIOLOGY ILLUSTRATIONS
# ---------------------------------------------------------------------------

def _draw_human_brain(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Anatomically recognizable side-view cerebrum (frontal, parietal, occipital, temporal lobe + Sylvian notch)
    cerebrum_pts = (
        sample_cubic_bezier((px(0.20), py(0.56)), (px(0.11), py(0.42)), (px(0.15), py(0.16)), (px(0.42), py(0.13)))
        + sample_cubic_bezier((px(0.42), py(0.13)), (px(0.70), py(0.10)), (px(0.87), py(0.24)), (px(0.85), py(0.48)))[1:]
        + sample_cubic_bezier((px(0.85), py(0.48)), (px(0.83), py(0.60)), (px(0.70), py(0.62)), (px(0.56), py(0.58)))[1:]
        + sample_cubic_bezier((px(0.56), py(0.58)), (px(0.48), py(0.65)), (px(0.38), py(0.66)), (px(0.32), py(0.62)))[1:]
        + sample_cubic_bezier((px(0.32), py(0.62)), (px(0.25), py(0.62)), (px(0.21), py(0.60)), (px(0.20), py(0.56)))[1:]
    )
    items.append((Polygon(points=cerebrum_pts, stroke_style=StrokeStyle(color=NAVY, width=3.0), fill_style=FillStyle(color=PASTEL_RED, opacity=0.42)), 1.5, meta))

    # Cerebellum tucked under occipital lobe with internal folia texture
    cereb_pts = (
        sample_cubic_bezier((px(0.57), py(0.59)), (px(0.75), py(0.56)), (px(0.83), py(0.74)), (px(0.67), py(0.79)))
        + sample_cubic_bezier((px(0.67), py(0.79)), (px(0.55), py(0.80)), (px(0.51), py(0.67)), (px(0.57), py(0.59)))[1:]
    )
    items.append((Polygon(points=cereb_pts, stroke_style=StrokeStyle(color=PURPLE, width=2.6), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.62)), 1.0, meta))
    for fv in (0.64, 0.68, 0.72, 0.75):
        folia = sample_quad_bezier((px(0.55), py(fv)), (px(0.66), py(fv - 0.02)), (px(0.76), py(fv)))
        items.append((Curve(points=folia, stroke_style=StrokeStyle(color=PURPLE, width=1.6)), 0.2, meta))

    # Brainstem (pons bulge + medulla descending)
    stem_pts = (
        sample_cubic_bezier((px(0.42), py(0.62)), (px(0.39), py(0.72)), (px(0.44), py(0.82)), (px(0.46), py(0.92)))
        + [(px(0.55), py(0.92)), (px(0.54), py(0.60)), (px(0.42), py(0.62))]
    )
    items.append((Polygon(points=stem_pts, stroke_style=StrokeStyle(color=TEAL, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.6)), 0.85, meta))

    # Sylvian fissure + multiple curved cortical folds (sulci/gyri)
    sylvian = sample_cubic_bezier((px(0.24), py(0.48)), (px(0.36), py(0.46)), (px(0.48), py(0.42)), (px(0.58), py(0.38)))
    items.append((Curve(points=sylvian, stroke_style=StrokeStyle(color=NAVY, width=2.4)), 0.45, meta))
    folds = [
        [(0.22, 0.34), (0.31, 0.23), (0.41, 0.30)],
        [(0.43, 0.21), (0.53, 0.29), (0.62, 0.20)],
        [(0.64, 0.24), (0.74, 0.30), (0.80, 0.40)],
        [(0.28, 0.40), (0.38, 0.34), (0.48, 0.36)],
        [(0.52, 0.46), (0.63, 0.41), (0.73, 0.49)],
        [(0.29, 0.55), (0.39, 0.51), (0.48, 0.55)],
    ]
    for f in folds:
        pts = sample_quad_bezier((px(f[0][0]), py(f[0][1])), (px(f[1][0]), py(f[1][1])), (px(f[2][0]), py(f[2][1])))
        items.append((Curve(points=pts, stroke_style=StrokeStyle(color=RED, width=2.1)), 0.35, meta))

    add_leader(items, (0.32, 0.18), (0.14, 0.08), "Cerebrum (Thinking)", NAVY, 19)
    add_leader(items, (0.72, 0.30), (0.88, 0.16), "Cortical Folds", RED, 18)
    add_leader(items, (0.72, 0.70), (0.88, 0.74), "Cerebellum (Balance)", PURPLE, 19)
    add_leader(items, (0.45, 0.82), (0.18, 0.86), "Brainstem", TEAL, 19)
    return items


def _draw_human_heart(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    heart_pts = (
        sample_cubic_bezier((px(0.50), py(0.88)), (px(0.20), py(0.68)), (px(0.18), py(0.32)), (px(0.38), py(0.28)))
        + sample_cubic_bezier((px(0.38), py(0.28)), (px(0.48), py(0.26)), (px(0.50), py(0.38)), (px(0.50), py(0.38)))[1:]
        + sample_cubic_bezier((px(0.50), py(0.38)), (px(0.52), py(0.26)), (px(0.64), py(0.26)), (px(0.76), py(0.34)))[1:]
        + sample_cubic_bezier((px(0.76), py(0.34)), (px(0.84), py(0.52)), (px(0.68), py(0.74)), (px(0.50), py(0.88)))[1:]
    )
    items.append((Polygon(points=heart_pts, stroke_style=StrokeStyle(color=RED, width=2.8), fill_style=FillStyle(color=PASTEL_RED, opacity=0.45)), 1.5, meta))
    # Aorta arch
    aorta = sample_cubic_bezier((px(0.46), py(0.34)), (px(0.44), py(0.12)), (px(0.64), py(0.10)), (px(0.62), py(0.28)))
    items.append((Curve(points=aorta, stroke_style=StrokeStyle(color=RED, width=6.0)), 0.8, meta))
    # Septum + valve lines
    items.append((Line(start=(px(0.50), py(0.40)), end=(px(0.50), py(0.82)), stroke_style=StrokeStyle(color=NAVY, width=2.4)), 0.5, meta))
    items.append((Line(start=(px(0.26), py(0.52)), end=(px(0.74), py(0.52)), stroke_style=StrokeStyle(color=NAVY, width=2.0)), 0.4, meta))
    add_leader(items, (0.55, 0.14), (0.80, 0.14), "Aorta", RED, 18)
    add_leader(items, (0.36, 0.42), (0.14, 0.36), "Right Atrium", BLUE, 17)
    add_leader(items, (0.64, 0.64), (0.84, 0.66), "Left Ventricle", RED, 17)
    return items


def _draw_human_lungs(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Trachea
    items.append((Rectangle(top_left=(px(0.47), py(0.12)), width=w * 0.06, height=h * 0.28, stroke_style=StrokeStyle(color=NAVY, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.5)), 0.7, meta))
    # Bronchi
    items.append((Line(start=(px(0.50), py(0.38)), end=(px(0.35), py(0.48)), stroke_style=StrokeStyle(color=NAVY, width=3.5)), 0.4, meta))
    items.append((Line(start=(px(0.50), py(0.38)), end=(px(0.65), py(0.48)), stroke_style=StrokeStyle(color=NAVY, width=3.5)), 0.4, meta))
    # Left & right lobes
    l_lung = sample_cubic_bezier((px(0.44), py(0.34)), (px(0.24), py(0.32)), (px(0.18), py(0.68)), (px(0.24), py(0.84))) + [(px(0.45), py(0.82)), (px(0.44), py(0.34))]
    r_lung = sample_cubic_bezier((px(0.56), py(0.34)), (px(0.76), py(0.32)), (px(0.82), py(0.68)), (px(0.76), py(0.84))) + [(px(0.55), py(0.82)), (px(0.56), py(0.34))]
    items.append((Polygon(points=l_lung, stroke_style=StrokeStyle(color=RED, width=2.5), fill_style=FillStyle(color=PASTEL_RED, opacity=0.45)), 1.1, meta))
    items.append((Polygon(points=r_lung, stroke_style=StrokeStyle(color=RED, width=2.5), fill_style=FillStyle(color=PASTEL_RED, opacity=0.45)), 1.1, meta))
    add_leader(items, (0.50, 0.22), (0.76, 0.18), "Trachea", NAVY, 18)
    add_leader(items, (0.34, 0.48), (0.14, 0.34), "Bronchi", NAVY, 18)
    add_leader(items, (0.70, 0.65), (0.86, 0.68), "Alveoli / Lobe", RED, 18)
    return items


def _draw_human_eye(el):
    x, y, w, h, params, _, meta, px, py, add_leader, add_text = _ctx_helpers(el)
    items = []
    # Cross-sectional eyeball outline (sclera) with corneal bulge & optic nerve exit
    sclera_top = sample_cubic_bezier((px(0.24), py(0.32)), (px(0.38), py(0.14)), (px(0.72), py(0.16)), (px(0.78), py(0.43)))
    sclera_bot = sample_cubic_bezier((px(0.78), py(0.57)), (px(0.72), py(0.84)), (px(0.38), py(0.86)), (px(0.24), py(0.68)))
    items.append((Curve(points=sclera_top, stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.8, meta))
    items.append((Curve(points=sclera_bot, stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.8, meta))
    # Cornea bulge at front
    cornea = sample_cubic_bezier((px(0.24), py(0.32)), (px(0.11), py(0.42)), (px(0.11), py(0.58)), (px(0.24), py(0.68)))
    items.append((Curve(points=cornea, stroke_style=StrokeStyle(color=BLUE, width=3.2)), 0.7, meta))
    # Iris flaps + Pupil opening
    items.append((RoundedRectangle(top_left=(px(0.24), py(0.33)), width=w * 0.035, height=h * 0.12, border_radius=0.3, stroke_style=StrokeStyle(color=TEAL, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.85)), 0.35, meta))
    items.append((RoundedRectangle(top_left=(px(0.24), py(0.55)), width=w * 0.035, height=h * 0.12, border_radius=0.3, stroke_style=StrokeStyle(color=TEAL, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.85)), 0.35, meta))
    items.append((Ellipse(center=(px(0.255), py(0.50)), width=w * 0.025, height=h * 0.09, stroke_style=StrokeStyle(color=BLACK, width=2.0), fill_style=FillStyle(color=BLACK, opacity=0.9)), 0.3, meta))
    # Biconvex Lens
    items.append((Ellipse(center=(px(0.34), py(0.50)), width=w * 0.08, height=h * 0.28, stroke_style=StrokeStyle(color=BLUE, width=2.5), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.55)), 0.7, meta))
    # Retina inner arc along back wall
    retina = sample_arc_points(px(0.48), py(0.50), w * 0.27, h * 0.29, -58, 58, steps=28)
    items.append((Curve(points=retina, stroke_style=StrokeStyle(color=ORANGE, width=3.4)), 0.65, meta))
    # Optic Nerve bundle exiting posteriorly
    items.append((Line(start=(px(0.78), py(0.43)), end=(px(0.94), py(0.40)), stroke_style=StrokeStyle(color=ORANGE, width=2.8)), 0.3, meta))
    items.append((Line(start=(px(0.78), py(0.57)), end=(px(0.94), py(0.60)), stroke_style=StrokeStyle(color=ORANGE, width=2.8)), 0.3, meta))
    items.append((Line(start=(px(0.77), py(0.50)), end=(px(0.93), py(0.50)), stroke_style=StrokeStyle(color=RED, width=1.8)), 0.2, meta))
    # Incoming light rays refracting to retina
    items.append((Arrow(start_point=(px(0.03), py(0.40)), end_point=(px(0.34), py(0.42)), stroke_style=StrokeStyle(color=ORANGE, width=2.0)), 0.35, meta))
    items.append((Arrow(start_point=(px(0.34), py(0.42)), end_point=(px(0.74), py(0.50)), stroke_style=StrokeStyle(color=ORANGE, width=2.0)), 0.35, meta))
    items.append((Arrow(start_point=(px(0.03), py(0.60)), end_point=(px(0.34), py(0.58)), stroke_style=StrokeStyle(color=ORANGE, width=2.0)), 0.35, meta))
    items.append((Arrow(start_point=(px(0.34), py(0.58)), end_point=(px(0.74), py(0.50)), stroke_style=StrokeStyle(color=ORANGE, width=2.0)), 0.35, meta))
    add_text(items, (0.09, 0.32), "Light Rays", ORANGE, 17)

    add_leader(items, (0.15, 0.44), (0.14, 0.14), "Cornea", BLUE, 18)
    add_leader(items, (0.26, 0.36), (0.28, 0.10), "Iris & Pupil", TEAL, 18)
    add_leader(items, (0.34, 0.38), (0.49, 0.10), "Lens", BLUE, 18)
    add_leader(items, (0.71, 0.32), (0.86, 0.18), "Retina", ORANGE, 18)
    add_leader(items, (0.86, 0.52), (0.88, 0.78), "Optic Nerve", RED, 18)
    return items


def _draw_plant_cell(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Hexagonal/rounded plant cell wall
    wall = RoundedRectangle(top_left=(px(0.14), py(0.14)), width=w * 0.72, height=h * 0.72, border_radius=0.14, stroke_style=StrokeStyle(color=GREEN, width=3.4), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.35))
    items.append((wall, 1.3, meta))
    # Central vacuole
    vac = sample_cubic_bezier((px(0.32), py(0.32)), (px(0.62), py(0.24)), (px(0.72), py(0.62)), (px(0.54), py(0.72))) + sample_cubic_bezier((px(0.54), py(0.72)), (px(0.32), py(0.76)), (px(0.24), py(0.50)), (px(0.32), py(0.32)))[1:]
    items.append((Polygon(points=vac, stroke_style=StrokeStyle(color=BLUE, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.5)), 1.0, meta))
    # Nucleus
    items.append((Circle(center=(px(0.28), py(0.34)), radius=min(w, h) * 0.10, stroke_style=StrokeStyle(color=PURPLE, width=2.4), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.7)), 0.8, meta))
    # Chloroplasts
    for cx_u, cy_v in [(0.70, 0.30), (0.74, 0.66), (0.26, 0.68)]:
        items.append((Ellipse(center=(px(cx_u), py(cy_v)), width=w * 0.11, height=h * 0.08, stroke_style=StrokeStyle(color=GREEN, width=2.2), fill_style=FillStyle(color=GREEN, opacity=0.5)), 0.45, meta))
    add_leader(items, (0.14, 0.24), (0.10, 0.10), "Cell Wall", GREEN, 18)
    add_leader(items, (0.28, 0.34), (0.10, 0.46), "Nucleus", PURPLE, 18)
    add_leader(items, (0.50, 0.50), (0.88, 0.50), "Vacuole", BLUE, 18)
    add_leader(items, (0.70, 0.30), (0.88, 0.20), "Chloroplast", GREEN, 18)
    return items


def _draw_animal_cell(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    mem = sample_cubic_bezier((px(0.20), py(0.42)), (px(0.22), py(0.14)), (px(0.74), py(0.14)), (px(0.82), py(0.44))) + sample_cubic_bezier((px(0.82), py(0.44)), (px(0.86), py(0.78)), (px(0.24), py(0.86)), (px(0.20), py(0.42)))[1:]
    items.append((Polygon(points=mem, stroke_style=StrokeStyle(color=NAVY, width=2.8), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.35)), 1.3, meta))
    items.append((Circle(center=(px(0.48), py(0.46)), radius=min(w, h) * 0.13, stroke_style=StrokeStyle(color=PURPLE, width=2.4), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.65)), 0.9, meta))
    items.append((Ellipse(center=(px(0.68), py(0.60)), width=w * 0.12, height=h * 0.08, stroke_style=StrokeStyle(color=RED, width=2.0), fill_style=FillStyle(color=PASTEL_RED, opacity=0.65)), 0.5, meta))
    items.append((Ellipse(center=(px(0.32), py(0.62)), width=w * 0.11, height=h * 0.07, stroke_style=StrokeStyle(color=RED, width=2.0), fill_style=FillStyle(color=PASTEL_RED, opacity=0.65)), 0.5, meta))
    add_leader(items, (0.24, 0.24), (0.12, 0.14), "Cell Membrane", NAVY, 18)
    add_leader(items, (0.48, 0.46), (0.86, 0.26), "Nucleus", PURPLE, 18)
    add_leader(items, (0.68, 0.60), (0.86, 0.68), "Mitochondria", RED, 18)
    return items


def _draw_neuron(el):
    x, y, w, h, params, _, meta, px, py, add_leader, add_text = _ctx_helpers(el)
    items = []
    # Star-shaped soma (cell body) using curved lobes
    soma_pts = (
        sample_quad_bezier((px(0.22), py(0.40)), (px(0.28), py(0.36)), (px(0.33), py(0.44)))
        + sample_quad_bezier((px(0.33), py(0.44)), (px(0.36), py(0.50)), (px(0.33), py(0.56)))[1:]
        + sample_quad_bezier((px(0.33), py(0.56)), (px(0.27), py(0.64)), (px(0.21), py(0.58)))[1:]
        + sample_quad_bezier((px(0.21), py(0.58)), (px(0.18), py(0.49)), (px(0.22), py(0.40)))[1:]
    )
    items.append((Polygon(points=soma_pts, stroke_style=StrokeStyle(color=PURPLE, width=2.8), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.58)), 1.0, meta))
    items.append((Circle(center=(px(0.27), py(0.50)), radius=min(w, h) * 0.055, stroke_style=StrokeStyle(color=NAVY, width=2.2), fill_style=FillStyle(color=BLUE, opacity=0.65)), 0.45, meta))
    # Branching primary + secondary dendrites
    dendrites = [
        ((0.22, 0.42), (0.14, 0.30), (0.08, 0.24)),
        ((0.14, 0.30), (0.15, 0.20), None),
        ((0.20, 0.47), (0.11, 0.44), (0.05, 0.39)),
        ((0.20, 0.53), (0.11, 0.57), (0.06, 0.64)),
        ((0.22, 0.59), (0.15, 0.69), (0.10, 0.76)),
        ((0.15, 0.69), (0.20, 0.76), None),
    ]
    for p0, p1, p2 in dendrites:
        items.append((Curve(points=[ (px(p0[0]), py(p0[1])), (px(p1[0]), py(p1[1])) ], stroke_style=StrokeStyle(color=PURPLE, width=2.3)), 0.2, meta))
        if p2:
            items.append((Line(start=(px(p1[0]), py(p1[1])), end=(px(p2[0]), py(p2[1])), stroke_style=StrokeStyle(color=PURPLE, width=1.8)), 0.15, meta))

    # Axon + 3 Myelin Sheath capsules with clear Nodes of Ranvier gaps
    items.append((Line(start=(px(0.34), py(0.50)), end=(px(0.82), py(0.50)), stroke_style=StrokeStyle(color=NAVY, width=3.4)), 0.65, meta))
    for mx in (0.39, 0.53, 0.67):
        items.append((RoundedRectangle(top_left=(px(mx), py(0.44)), width=w * 0.11, height=h * 0.12, border_radius=0.38, stroke_style=StrokeStyle(color=ORANGE, width=2.2), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.85)), 0.4, meta))

    # Branching axon terminals + synaptic boutons
    for ty in (0.34, 0.45, 0.55, 0.66):
        branch = sample_quad_bezier((px(0.82), py(0.50)), (px(0.87), py((0.50 + ty) / 2.0)), (px(0.92), py(ty)))
        items.append((Curve(points=branch, stroke_style=StrokeStyle(color=NAVY, width=2.3)), 0.25, meta))
        items.append((Circle(center=(px(0.93), py(ty)), radius=6, stroke_style=StrokeStyle(color=RED, width=2.0), fill_style=FillStyle(color=PASTEL_RED, opacity=0.85)), 0.2, meta))

    # Signal transmission direction arrow
    items.append((Arrow(start_point=(px(0.42), py(0.32)), end_point=(px(0.80), py(0.32)), stroke_style=StrokeStyle(color=GREEN, width=2.8)), 0.55, meta))
    add_text(items, (0.61, 0.25), "Signal Transmission", GREEN, 18)

    add_leader(items, (0.11, 0.30), (0.12, 0.12), "Dendrites", PURPLE, 18)
    add_leader(items, (0.27, 0.50), (0.26, 0.80), "Cell Body & Nucleus", NAVY, 18)
    add_leader(items, (0.43, 0.44), (0.46, 0.14), "Myelin Sheath", ORANGE, 18)
    add_leader(items, (0.515, 0.52), (0.52, 0.80), "Node of Ranvier", BLUE, 18)
    add_leader(items, (0.91, 0.64), (0.84, 0.86), "Axon Terminals", RED, 18)
    return items


def _draw_dna_helix(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    pts1, pts2 = [], []
    steps = 40
    for i in range(steps + 1):
        t = i / steps
        yy = py(0.10 + 0.80 * t)
        dx = w * 0.18 * pymath.sin(t * 2.5 * pymath.pi)
        pts1.append((px(0.50) + dx, yy))
        pts2.append((px(0.50) - dx, yy))
    items.append((Curve(points=pts1, stroke_style=StrokeStyle(color=BLUE, width=3.2)), 1.0, meta))
    items.append((Curve(points=pts2, stroke_style=StrokeStyle(color=RED, width=3.2)), 1.0, meta))
    for i in range(2, steps, 4):
        items.append((Line(start=pts1[i], end=pts2[i], stroke_style=StrokeStyle(color=GREEN, width=2.2)), 0.2, meta))
    add_leader(items, (0.62, 0.30), (0.84, 0.24), "Sugar-Phosphate Backbone", BLUE, 17)
    add_leader(items, (0.50, 0.52), (0.84, 0.54), "Base Pairs (A-T, G-C)", GREEN, 17)
    return items


def _draw_mitochondria(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    items.append((Ellipse(center=(px(0.50), py(0.50)), width=w * 0.72, height=h * 0.48, stroke_style=StrokeStyle(color=ORANGE, width=3.0), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.45)), 1.2, meta))
    cristae = [
        (0.24, 0.50), (0.30, 0.34), (0.36, 0.62), (0.44, 0.34),
        (0.52, 0.64), (0.60, 0.34), (0.68, 0.62), (0.76, 0.50),
    ]
    pts = [(px(u), py(v)) for u, v in cristae]
    items.append((Curve(points=pts, stroke_style=StrokeStyle(color=RED, width=2.6)), 1.1, meta))
    add_leader(items, (0.50, 0.26), (0.50, 0.12), "Outer Membrane", ORANGE, 18)
    add_leader(items, (0.44, 0.46), (0.48, 0.84), "Cristae (ATP Synthesis)", RED, 18)
    return items


def _draw_atom(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Nucleus cluster
    for dx, dy, col in [(-7, -5, RED), (7, 4, RED), (-2, 7, BLUE), (5, -6, BLUE)]:
        items.append((Circle(center=(px(0.50) + dx, py(0.50) + dy), radius=10, stroke_style=StrokeStyle(color=NAVY, width=1.8), fill_style=FillStyle(color=col, opacity=0.85)), 0.25, meta))
    # 3 tilted orbital ellipses
    for ang_deg in (0.0, 60.0, -60.0):
        rad = pymath.radians(ang_deg)
        ca, sa = pymath.cos(rad), pymath.sin(rad)
        pts = []
        for i in range(49):
            t = (i / 48.0) * 2 * pymath.pi
            ox = w * 0.34 * pymath.cos(t)
            oy = h * 0.13 * pymath.sin(t)
            pts.append((px(0.50) + ox * ca - oy * sa, py(0.50) + ox * sa + oy * ca))
        items.append((Curve(points=pts, stroke_style=StrokeStyle(color=BLUE, width=2.0)), 0.65, meta))
        items.append((Circle(center=pts[8], radius=7, stroke_style=StrokeStyle(color=NAVY, width=1.8), fill_style=FillStyle(color=GREEN, opacity=0.9)), 0.2, meta))
    add_leader(items, (0.50, 0.50), (0.82, 0.18), "Nucleus (Protons + Neutrons)", RED, 17)
    add_leader(items, (0.72, 0.42), (0.84, 0.78), "Electrons in Orbitals", GREEN, 17)
    return items


def _draw_molecule(el):
    x, y, w, h, params, _, meta, px, py, add_leader, add_text = _ctx_helpers(el)
    items = []
    # H2O / bent molecule
    o_pt = (px(0.50), py(0.40))
    h1_pt = (px(0.28), py(0.66))
    h2_pt = (px(0.72), py(0.66))
    items.append((Line(start=o_pt, end=h1_pt, stroke_style=StrokeStyle(color=NAVY, width=5.0)), 0.5, meta))
    items.append((Line(start=o_pt, end=h2_pt, stroke_style=StrokeStyle(color=NAVY, width=5.0)), 0.5, meta))
    items.append((Circle(center=o_pt, radius=min(w, h) * 0.14, stroke_style=StrokeStyle(color=RED, width=2.5), fill_style=FillStyle(color=PASTEL_RED, opacity=0.75)), 0.8, meta))
    items.append((Circle(center=h1_pt, radius=min(w, h) * 0.09, stroke_style=StrokeStyle(color=BLUE, width=2.5), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.75)), 0.6, meta))
    items.append((Circle(center=h2_pt, radius=min(w, h) * 0.09, stroke_style=StrokeStyle(color=BLUE, width=2.5), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.75)), 0.6, meta))
    add_text(items, (0.50, 0.40), "O", RED, 24)
    add_text(items, (0.28, 0.66), "H", BLUE, 22)
    add_text(items, (0.72, 0.66), "H", BLUE, 22)
    add_leader(items, (0.39, 0.53), (0.16, 0.30), "Covalent Bond", NAVY, 18)
    return items


def _draw_solar_system(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    items.append((Circle(center=(px(0.16), py(0.52)), radius=min(w, h) * 0.14, stroke_style=StrokeStyle(color=ORANGE, width=2.6), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.9)), 0.9, meta))
    add_text(items, (0.16, 0.72), "Sun", ORANGE, 18)
    planets = [(0.34, 10, GRAY, "Mercury"), (0.48, 15, BLUE, "Earth"), (0.64, 13, RED, "Mars"), (0.82, 24, ORANGE, "Jupiter")]
    for u, r, col, name in planets:
        arc = sample_arc_points(px(0.16), py(0.52), (u - 0.16) * w, (u - 0.16) * h * 0.55, -55, 55, steps=24)
        items.append((Curve(points=arc, stroke_style=StrokeStyle(color=GRAY, width=1.4)), 0.35, meta))
        items.append((Circle(center=(px(u), py(0.52)), radius=r, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=col, opacity=0.75)), 0.45, meta))
        add_text(items, (u, 0.64), name, NAVY, 16)
    return items


def _draw_water_cycle(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Sun
    items.append((Circle(center=(px(0.18), py(0.20)), radius=32, stroke_style=StrokeStyle(color=ORANGE, width=2.4), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.9)), 0.7, meta))
    # Ocean wave
    ocean = [(px(0.08), py(0.82)), (px(0.92), py(0.82)), (px(0.92), py(0.92)), (px(0.08), py(0.92))]
    items.append((Polygon(points=ocean, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.75)), 0.8, meta))
    add_text(items, (0.30, 0.87), "Ocean / Collection", BLUE, 18)
    # Cloud
    for cu, cv, cr in [(0.62, 0.24, 30), (0.70, 0.21, 36), (0.78, 0.25, 28)]:
        items.append((Circle(center=(px(cu), py(cv)), radius=cr, stroke_style=StrokeStyle(color=GRAY, width=2.0), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.5)), 0.4, meta))
    add_text(items, (0.70, 0.12), "Condensation", NAVY, 18)
    # Evaporation arrows
    items.append((Arrow(start_point=(px(0.28), py(0.76)), end_point=(px(0.36), py(0.38)), stroke_style=StrokeStyle(color=ORANGE, width=2.6)), 0.5, meta))
    add_text(items, (0.24, 0.55), "Evaporation", ORANGE, 18)
    # Precipitation drops/arrows
    items.append((Arrow(start_point=(px(0.70), py(0.36)), end_point=(px(0.70), py(0.76)), stroke_style=StrokeStyle(color=BLUE, width=2.6)), 0.5, meta))
    add_text(items, (0.83, 0.55), "Precipitation", BLUE, 18)
    return items


def _draw_photosynthesis(el):
    x, y, w, h, params, _, meta, px, py, add_leader, add_text = _ctx_helpers(el)
    items = []
    # Sun
    items.append((Circle(center=(px(0.16), py(0.18)), radius=30, stroke_style=StrokeStyle(color=ORANGE, width=2.4), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.9)), 0.6, meta))
    # Leaf organic shape
    leaf = sample_cubic_bezier((px(0.34), py(0.68)), (px(0.32), py(0.28)), (px(0.68), py(0.24)), (px(0.76), py(0.46))) + sample_cubic_bezier((px(0.76), py(0.46)), (px(0.72), py(0.74)), (px(0.44), py(0.78)), (px(0.34), py(0.68)))[1:]
    items.append((Polygon(points=leaf, stroke_style=StrokeStyle(color=GREEN, width=2.8), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.6)), 1.2, meta))
    items.append((Line(start=(px(0.34), py(0.68)), end=(px(0.72), py(0.46)), stroke_style=StrokeStyle(color=GREEN, width=2.0)), 0.4, meta))
    # Arrows in & out
    items.append((Arrow(start_point=(px(0.22), py(0.24)), end_point=(px(0.42), py(0.40)), stroke_style=StrokeStyle(color=ORANGE, width=2.4)), 0.45, meta))
    add_text(items, (0.28, 0.24), "Sunlight", ORANGE, 17)
    items.append((Arrow(start_point=(px(0.14), py(0.56)), end_point=(px(0.34), py(0.56)), stroke_style=StrokeStyle(color=BLUE, width=2.4)), 0.45, meta))
    add_text(items, (0.14, 0.49), "CO2 + H2O", BLUE, 17)
    items.append((Arrow(start_point=(px(0.74), py(0.52)), end_point=(px(0.90), py(0.52)), stroke_style=StrokeStyle(color=GREEN, width=2.4)), 0.45, meta))
    add_text(items, (0.86, 0.42), "Glucose + O2", GREEN, 17)
    add_leader(items, (0.54, 0.50), (0.54, 0.86), "Chloroplast", GREEN, 18)
    return items


# ---------------------------------------------------------------------------
# 2. COMPUTER SCIENCE & DATA STRUCTURE ILLUSTRATIONS
# ---------------------------------------------------------------------------

def _draw_neural_network(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    layers = params.get("layers") or [3, 4, 4, 2]
    layers = [max(1, min(int(c), 6)) for c in layers[:5]]
    n_layers = len(layers)
    layer_names = ["Input Layer"] + [f"Hidden {i}" for i in range(1, n_layers - 1)] + ["Output Layer"]
    coords = []
    for li, count in enumerate(layers):
        u = 0.14 + (0.72 * li / max(1, n_layers - 1))
        col_pts = []
        for ni in range(count):
            v = 0.20 + (0.60 * (ni + 0.5) / count)
            col_pts.append((px(u), py(v)))
        coords.append(col_pts)

    # Connections first or after? Draw nodes then connections for clarity
    colors = [BLUE, PURPLE, PURPLE, GREEN]
    fills = [PASTEL_BLUE, PASTEL_PURPLE, PASTEL_PURPLE, PASTEL_GREEN]
    for li, col_pts in enumerate(coords):
        c_idx = 0 if li == 0 else (3 if li == n_layers - 1 else 1)
        for pt in col_pts:
            items.append((Circle(center=pt, radius=min(20, max(12, int(h / 18))), stroke_style=StrokeStyle(color=colors[c_idx], width=2.2), fill_style=FillStyle(color=fills[c_idx], opacity=0.8)), 0.3, meta))
        add_text(items, (0.14 + (0.72 * li / max(1, n_layers - 1)), 0.90), layer_names[li], colors[c_idx], 17)

    for li in range(n_layers - 1):
        for p1 in coords[li]:
            for p2 in coords[li + 1]:
                items.append((Line(start=p1, end=p2, stroke_style=StrokeStyle(color=GRAY, width=1.2)), 0.08, meta))
    return items


def _draw_cpu(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Chip pins around perimeter
    for i in range(6):
        u = 0.26 + i * 0.095
        items.append((Line(start=(px(u), py(0.10)), end=(px(u), py(0.18)), stroke_style=StrokeStyle(color=ORANGE, width=3.2)), 0.1, meta))
        items.append((Line(start=(px(u), py(0.82)), end=(px(u), py(0.90)), stroke_style=StrokeStyle(color=ORANGE, width=3.2)), 0.1, meta))
    for i in range(5):
        v = 0.26 + i * 0.12
        items.append((Line(start=(px(0.10), py(v)), end=(px(0.18), py(v)), stroke_style=StrokeStyle(color=ORANGE, width=3.2)), 0.1, meta))
        items.append((Line(start=(px(0.82), py(v)), end=(px(0.90), py(v)), stroke_style=StrokeStyle(color=ORANGE, width=3.2)), 0.1, meta))

    # Main chip package
    items.append((RoundedRectangle(top_left=(px(0.18), py(0.18)), width=w * 0.64, height=h * 0.64, border_radius=0.08, stroke_style=StrokeStyle(color=NAVY, width=3.0), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.35)), 1.0, meta))
    # Control Unit, ALU, Registers
    items.append((RoundedRectangle(top_left=(px(0.24), py(0.25)), width=w * 0.24, height=h * 0.22, border_radius=0.1, stroke_style=StrokeStyle(color=BLUE, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.7)), 0.6, meta))
    add_text(items, (0.36, 0.36), "Control Unit", NAVY, 18)
    items.append((RoundedRectangle(top_left=(px(0.52), py(0.25)), width=w * 0.24, height=h * 0.22, border_radius=0.1, stroke_style=StrokeStyle(color=GREEN, width=2.2), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.7)), 0.6, meta))
    add_text(items, (0.64, 0.36), "ALU", GREEN, 20)
    items.append((RoundedRectangle(top_left=(px(0.24), py(0.55)), width=w * 0.52, height=h * 0.18, border_radius=0.1, stroke_style=StrokeStyle(color=PURPLE, width=2.2), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.65)), 0.6, meta))
    add_text(items, (0.50, 0.64), "Registers & Cache", PURPLE, 18)
    # Internal buses
    items.append((Arrow(start_point=(px(0.36), py(0.47)), end_point=(px(0.36), py(0.55)), stroke_style=StrokeStyle(color=RED, width=2.2)), 0.3, meta))
    items.append((Arrow(start_point=(px(0.64), py(0.55)), end_point=(px(0.64), py(0.47)), stroke_style=StrokeStyle(color=RED, width=2.2)), 0.3, meta))
    return items


def _draw_database(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # 3D cylinder
    items.append((Line(start=(px(0.25), py(0.24)), end=(px(0.25), py(0.76)), stroke_style=StrokeStyle(color=NAVY, width=2.8)), 0.5, meta))
    items.append((Line(start=(px(0.75), py(0.24)), end=(px(0.75), py(0.76)), stroke_style=StrokeStyle(color=NAVY, width=2.8)), 0.5, meta))
    items.append((Ellipse(center=(px(0.50), py(0.24)), width=w * 0.50, height=h * 0.16, stroke_style=StrokeStyle(color=BLUE, width=2.8), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.75)), 0.8, meta))
    for vy in (0.42, 0.59, 0.76):
        arc = sample_arc_points(px(0.50), py(vy), w * 0.25, h * 0.08, 0, 180, steps=24)
        items.append((Curve(points=arc, stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.45, meta))
    add_text(items, (0.50, 0.24), params.get("label", "Database"), NAVY, 20)
    add_text(items, (0.50, 0.50), "Tables & Indexes", BLUE, 17)
    add_text(items, (0.50, 0.67), "Stored Records", TEAL, 17)
    return items


def _draw_client_server(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Client monitor
    items.append((RoundedRectangle(top_left=(px(0.08), py(0.28)), width=w * 0.26, height=h * 0.34, border_radius=0.1, stroke_style=StrokeStyle(color=BLUE, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.6)), 0.9, meta))
    items.append((Line(start=(px(0.21), py(0.62)), end=(px(0.21), py(0.72)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    items.append((Line(start=(px(0.14), py(0.72)), end=(px(0.28), py(0.72)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    add_text(items, (0.21, 0.45), "Client", NAVY, 20)
    # Server rack
    items.append((RoundedRectangle(top_left=(px(0.68), py(0.20)), width=w * 0.24, height=h * 0.56, border_radius=0.08, stroke_style=StrokeStyle(color=GREEN, width=2.6), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.55)), 0.9, meta))
    for sy in (0.32, 0.46, 0.60):
        items.append((Line(start=(px(0.71), py(sy)), end=(px(0.89), py(sy)), stroke_style=StrokeStyle(color=NAVY, width=2.0)), 0.2, meta))
    add_text(items, (0.80, 0.84), "Server", GREEN, 20)
    # Request & Response arrows
    items.append((Arrow(start_point=(px(0.36), py(0.38)), end_point=(px(0.66), py(0.38)), stroke_style=StrokeStyle(color=ORANGE, width=2.8)), 0.6, meta))
    add_text(items, (0.51, 0.30), "HTTP Request", ORANGE, 18)
    items.append((Arrow(start_point=(px(0.66), py(0.56)), end_point=(px(0.36), py(0.56)), stroke_style=StrokeStyle(color=BLUE, width=2.8)), 0.6, meta))
    add_text(items, (0.51, 0.64), "Response (JSON/HTML)", BLUE, 17)
    return items


def _draw_transformer(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Input tokens
    items.append((RoundedRectangle(top_left=(px(0.06), py(0.36)), width=w * 0.16, height=h * 0.28, border_radius=0.12, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.6)), 0.7, meta))
    add_text(items, (0.14, 0.50), "Tokens + Pos", NAVY, 16)
    # Self-Attention
    items.append((RoundedRectangle(top_left=(px(0.28), py(0.22)), width=w * 0.22, height=h * 0.56, border_radius=0.12, stroke_style=StrokeStyle(color=PURPLE, width=2.6), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.6)), 0.9, meta))
    add_text(items, (0.39, 0.44), "Multi-Head", PURPLE, 18)
    add_text(items, (0.39, 0.54), "Self-Attention", PURPLE, 18)
    # Feed Forward
    items.append((RoundedRectangle(top_left=(px(0.56), py(0.26)), width=w * 0.20, height=h * 0.48, border_radius=0.12, stroke_style=StrokeStyle(color=ORANGE, width=2.4), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.6)), 0.8, meta))
    add_text(items, (0.66, 0.50), "Feed Forward", ORANGE, 18)
    # Output
    items.append((RoundedRectangle(top_left=(px(0.82), py(0.36)), width=w * 0.14, height=h * 0.28, border_radius=0.12, stroke_style=StrokeStyle(color=GREEN, width=2.4), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.65)), 0.7, meta))
    add_text(items, (0.89, 0.50), "Output", GREEN, 18)
    for u1, u2 in [(0.22, 0.28), (0.50, 0.56), (0.76, 0.82)]:
        items.append((Arrow(start_point=(px(u1), py(0.50)), end_point=(px(u2), py(0.50)), stroke_style=StrokeStyle(color=NAVY, width=2.4)), 0.35, meta))
    return items


def _draw_binary_search_tree(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    vals = params.get("values") or [50, 25, 75, 12, 35, 60, 90]
    nodes = [
        (0.50, 0.18, str(vals[0])),
        (0.28, 0.46, str(vals[1] if len(vals) > 1 else 25)),
        (0.72, 0.46, str(vals[2] if len(vals) > 2 else 75)),
        (0.16, 0.76, str(vals[3] if len(vals) > 3 else 12)),
        (0.38, 0.76, str(vals[4] if len(vals) > 4 else 35)),
        (0.62, 0.76, str(vals[5] if len(vals) > 5 else 60)),
        (0.84, 0.76, str(vals[6] if len(vals) > 6 else 90)),
    ]
    edges = [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (2, 6)]
    for a, b in edges:
        items.append((Line(start=(px(nodes[a][0]), py(nodes[a][1])), end=(px(nodes[b][0]), py(nodes[b][1])), stroke_style=StrokeStyle(color=NAVY, width=2.2)), 0.3, meta))
    for i, (u, v, lbl) in enumerate(nodes):
        col = BLUE if i == 0 else (GREEN if i in (1, 2) else TEAL)
        fill = PASTEL_BLUE if i == 0 else PASTEL_GREEN
        items.append((Circle(center=(px(u), py(v)), radius=24, stroke_style=StrokeStyle(color=col, width=2.4), fill_style=FillStyle(color=fill, opacity=0.85)), 0.45, meta))
        add_text(items, (u, v), lbl, NAVY, 20)
    return items


def _draw_linked_list(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    vals = params.get("values") or ["10", "24", "37", "NULL"]
    for i, val in enumerate(vals[:4]):
        u = 0.08 + i * 0.24
        if val == "NULL":
            add_text(items, (u + 0.04, 0.50), "NULL", RED, 20)
            break
        items.append((Rectangle(top_left=(px(u), py(0.38)), width=w * 0.11, height=h * 0.22, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.7)), 0.55, meta))
        items.append((Rectangle(top_left=(px(u + 0.11), py(0.38)), width=w * 0.05, height=h * 0.22, stroke_style=StrokeStyle(color=NAVY, width=2.4), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.7)), 0.35, meta))
        add_text(items, (u + 0.055, 0.49), str(val), NAVY, 20)
        items.append((Arrow(start_point=(px(u + 0.16), py(0.49)), end_point=(px(u + 0.24), py(0.49)), stroke_style=StrokeStyle(color=RED, width=2.5)), 0.35, meta))
    add_text(items, (0.14, 0.26), "HEAD", GREEN, 18)
    items.append((Arrow(start_point=(px(0.14), py(0.30)), end_point=(px(0.14), py(0.38)), stroke_style=StrokeStyle(color=GREEN, width=2.2)), 0.3, meta))
    return items


# ---------------------------------------------------------------------------
# 3. PHYSICS, ENGINEERING & MATH ILLUSTRATIONS
# ---------------------------------------------------------------------------

def _draw_electric_circuit(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Loop wires
    items.append((Line(start=(px(0.20), py(0.24)), end=(px(0.80), py(0.24)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.4, meta))
    items.append((Line(start=(px(0.80), py(0.24)), end=(px(0.80), py(0.76)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.4, meta))
    items.append((Line(start=(px(0.80), py(0.76)), end=(px(0.20), py(0.76)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.4, meta))
    items.append((Line(start=(px(0.20), py(0.76)), end=(px(0.20), py(0.56)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.3, meta))
    items.append((Line(start=(px(0.20), py(0.44)), end=(px(0.20), py(0.24)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.3, meta))
    # Battery symbol on left
    items.append((Line(start=(px(0.13), py(0.44)), end=(px(0.27), py(0.44)), stroke_style=StrokeStyle(color=RED, width=3.5)), 0.3, meta))
    items.append((Line(start=(px(0.16), py(0.56)), end=(px(0.24), py(0.56)), stroke_style=StrokeStyle(color=BLUE, width=4.5)), 0.3, meta))
    add_text(items, (0.08, 0.50), "V (Battery)", RED, 18)
    # Resistor zigzag on top
    zz = [(px(0.38), py(0.24)), (px(0.42), py(0.16)), (px(0.46), py(0.32)), (px(0.50), py(0.16)), (px(0.54), py(0.32)), (px(0.58), py(0.24))]
    items.append((LinearPath(points=zz, stroke_style=StrokeStyle(color=ORANGE, width=2.8)), 0.7, meta))
    add_text(items, (0.48, 0.10), "R (Resistor)", ORANGE, 18)
    # Bulb / Load on right
    items.append((Circle(center=(px(0.80), py(0.50)), radius=24, stroke_style=StrokeStyle(color=GREEN, width=2.6), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.8)), 0.6, meta))
    add_text(items, (0.91, 0.50), "Load", GREEN, 18)
    # Current direction arrow
    items.append((Arrow(start_point=(px(0.64), py(0.18)), end_point=(px(0.76), py(0.18)), stroke_style=StrokeStyle(color=BLUE, width=2.4)), 0.4, meta))
    add_text(items, (0.70, 0.11), "Current (I)", BLUE, 17)
    return items


def _draw_quadratic_graph(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    axes = Axes(x_range=(-4, 4), y_range=(-2, 10), width=w * 0.85, height=h * 0.82, position=(px(0.08), py(0.08)), include_numbers=True, x_label="x", y_label="y", font_size=16, stroke_style=StrokeStyle(color=NAVY, width=2.0))
    items.append((axes, 1.3, meta))
    fg = FunctionGraph(func=lambda xv: xv * xv, axes=axes, color=BLUE, stroke_width=3.2)
    items.append((fg, 1.5, meta))
    add_text(items, (0.74, 0.18), params.get("equation", "y = x^2"), BLUE, 22)
    return items


def _draw_projectile_motion(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    items.append((Line(start=(px(0.08), py(0.82)), end=(px(0.92), py(0.82)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.5, meta))
    arc = sample_quad_bezier((px(0.14), py(0.82)), (px(0.50), py(0.10)), (px(0.86), py(0.82)))
    items.append((Curve(points=arc, stroke_style=StrokeStyle(color=BLUE, width=3.0)), 1.2, meta))
    items.append((Circle(center=(px(0.50), py(0.46)), radius=14, stroke_style=StrokeStyle(color=RED, width=2.2), fill_style=FillStyle(color=PASTEL_RED, opacity=0.85)), 0.4, meta))
    items.append((Arrow(start_point=(px(0.14), py(0.82)), end_point=(px(0.28), py(0.58)), stroke_style=StrokeStyle(color=ORANGE, width=2.6)), 0.45, meta))
    add_text(items, (0.28, 0.52), "v0", ORANGE, 20)
    add_text(items, (0.50, 0.34), "Max Height", RED, 18)
    add_text(items, (0.50, 0.90), "Range (R)", NAVY, 18)
    return items


def _draw_wave_motion(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    items.append((Line(start=(px(0.08), py(0.50)), end=(px(0.92), py(0.50)), stroke_style=StrokeStyle(color=GRAY, width=1.8)), 0.4, meta))
    pts = [(px(0.08 + 0.84 * (i / 60.0)), py(0.50 - 0.28 * pymath.sin((i / 60.0) * 4 * pymath.pi))) for i in range(61)]
    items.append((Curve(points=pts, stroke_style=StrokeStyle(color=BLUE, width=3.0)), 1.2, meta))
    items.append((Arrow(start_point=(px(0.185), py(0.20)), end_point=(px(0.605), py(0.20)), stroke_style=StrokeStyle(color=RED, width=2.2)), 0.5, meta))
    add_text(items, (0.39, 0.12), "Wavelength", RED, 18)
    items.append((Arrow(start_point=(px(0.82), py(0.50)), end_point=(px(0.82), py(0.22)), stroke_style=StrokeStyle(color=GREEN, width=2.2)), 0.4, meta))
    add_text(items, (0.89, 0.36), "Amplitude", GREEN, 17)
    return items


# ---------------------------------------------------------------------------
# 4. CHEMISTRY & STEREOCHEMISTRY ILLUSTRATIONS
# ---------------------------------------------------------------------------

def _add_tetrahedral_center(items, px, py, add_text, meta, cu=0.50, cv=0.48, scale=1.0, mirror=False, top_lbl="H", right_lbl="OH", front_lbl="CH3", back_lbl="COOH"):
    s = scale
    dir_x = -1.0 if mirror else 1.0
    # Central chiral carbon C*
    items.append((Circle(center=(px(cu), py(cv)), radius=24 * s, stroke_style=StrokeStyle(color=NAVY, width=2.8), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.75)), 0.55, meta))
    add_text(items, (cu, cv), "C*", TYPO_COLORS["HEADING"], int(25 * s))

    # 1. Top in-plane bond (clean label, no unnecessary circle)
    items.append((Line(start=(px(cu), py(cv - 0.05 * s)), end=(px(cu), py(cv - 0.25 * s)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    add_text(items, (cu, cv - 0.31 * s), top_lbl, TYPO_COLORS["MAIN_TEXT"], int(26 * s))

    # 2. Side in-plane bond
    rx = cu + 0.21 * s * dir_x
    ry = cv + 0.05 * s
    items.append((Line(start=(px(cu + 0.045 * s * dir_x), py(cv)), end=(px(rx - 0.03 * s * dir_x), py(ry)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    add_text(items, (rx + 0.035 * s * dir_x, ry), right_lbl, TYPO_COLORS["WARNING"], int(26 * s))

    # 3. Front solid wedge (toward viewer)
    fx = cu - 0.16 * s * dir_x
    fy = cv + 0.22 * s
    wedge_pts = [
        (px(cu - 0.03 * s * dir_x), py(cv + 0.03 * s)),
        (px(fx - 0.024 * s * dir_x), py(fy + 0.02 * s)),
        (px(fx + 0.024 * s * dir_x), py(fy - 0.02 * s)),
    ]
    items.append((Polygon(points=wedge_pts, stroke_style=StrokeStyle(color=NAVY, width=2.2), fill_style=FillStyle(color=NAVY, opacity=0.92)), 0.45, meta))
    add_text(items, (fx - 0.04 * s * dir_x, fy + 0.06 * s), front_lbl, TYPO_COLORS["CORRECT"], int(26 * s))

    # 4. Back dashed wedge (away from viewer)
    bx = cu - 0.18 * s * dir_x
    by = cv - 0.09 * s
    for k in range(1, 6):
        t = k / 5.5
        mx = cu + (bx - cu) * t
        my = cv + (by - cv) * t
        half = 0.008 * k * s
        items.append((Line(start=(px(mx), py(my - half)), end=(px(mx), py(my + half)), stroke_style=StrokeStyle(color=BLUE, width=2.6)), 0.1, meta))
    add_text(items, (bx - 0.095 * s * dir_x, by - 0.02 * s), back_lbl, TYPO_COLORS["KEYWORD"], int(25 * s))


def _draw_chirality(el):
    x, y, w, h, params, _, meta, px, py, add_leader, add_text = _ctx_helpers(el)
    items = []
    _add_tetrahedral_center(items, px, py, add_text, meta, cu=0.52, cv=0.48, scale=1.0, mirror=False)
    add_leader(items, (0.42, 0.62), (0.18, 0.84), "Solid Wedge (Toward)", NAVY, 19)
    add_leader(items, (0.38, 0.42), (0.16, 0.16), "Dashed Bond (Away)", BLUE, 19)
    add_text(items, (0.52, 0.92), "4 Different Groups = Chiral Center", PURPLE, 20)
    return items


def _draw_enantiomers(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Vertical mirror plane in the middle
    for i in range(12):
        v0 = 0.12 + i * 0.065
        items.append((Line(start=(px(0.50), py(v0)), end=(px(0.50), py(v0 + 0.035)), stroke_style=StrokeStyle(color=PURPLE, width=2.4)), 0.06, meta))
    add_text(items, (0.50, 0.07), "Mirror Plane", PURPLE, 20)
    _add_tetrahedral_center(items, px, py, add_text, meta, cu=0.26, cv=0.50, scale=0.78, mirror=False)
    _add_tetrahedral_center(items, px, py, add_text, meta, cu=0.74, cv=0.50, scale=0.78, mirror=True)
    add_text(items, (0.26, 0.86), "(R)-Enantiomer", BLUE, 20)
    add_text(items, (0.74, 0.86), "(S)-Enantiomer", ORANGE, 20)
    add_text(items, (0.50, 0.94), "Mirror Images — Non-Superimposable", RED, 19)
    return items


def _draw_stereoisomers(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Top: cis-2-butene (same side CH3)
    add_text(items, (0.50, 0.08), "cis-2-Butene (Same Side)", BLUE, 20)
    items.append((Line(start=(px(0.38), py(0.28)), end=(px(0.62), py(0.28)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    items.append((Line(start=(px(0.38), py(0.31)), end=(px(0.62), py(0.31)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    add_text(items, (0.35, 0.295), "C", NAVY, 21)
    add_text(items, (0.65, 0.295), "C", NAVY, 21)
    for cx_u, ch3_v, h_v in [(0.35, 0.17, 0.41), (0.65, 0.17, 0.41)]:
        items.append((Line(start=(px(cx_u), py(0.27)), end=(px(cx_u - 0.07 if cx_u < 0.5 else cx_u + 0.07), py(ch3_v)), stroke_style=StrokeStyle(color=GREEN, width=2.6)), 0.2, meta))
        add_text(items, (cx_u - 0.11 if cx_u < 0.5 else cx_u + 0.11, ch3_v), "CH3", GREEN, 19)
        items.append((Line(start=(px(cx_u), py(0.32)), end=(px(cx_u - 0.07 if cx_u < 0.5 else cx_u + 0.07), py(h_v)), stroke_style=StrokeStyle(color=GRAY, width=2.2)), 0.2, meta))
        add_text(items, (cx_u - 0.10 if cx_u < 0.5 else cx_u + 0.10, h_v), "H", GRAY, 19)

    # Bottom: trans-2-butene (opposite side CH3)
    add_text(items, (0.50, 0.56), "trans-2-Butene (Opposite Sides)", ORANGE, 20)
    items.append((Line(start=(px(0.38), py(0.74)), end=(px(0.62), py(0.74)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    items.append((Line(start=(px(0.38), py(0.77)), end=(px(0.62), py(0.77)), stroke_style=StrokeStyle(color=NAVY, width=3.0)), 0.3, meta))
    add_text(items, (0.35, 0.755), "C", NAVY, 21)
    add_text(items, (0.65, 0.755), "C", NAVY, 21)
    items.append((Line(start=(px(0.35), py(0.73)), end=(px(0.28), py(0.63)), stroke_style=StrokeStyle(color=GREEN, width=2.6)), 0.2, meta))
    add_text(items, (0.24, 0.63), "CH3", GREEN, 19)
    items.append((Line(start=(px(0.35), py(0.78)), end=(px(0.28), py(0.88)), stroke_style=StrokeStyle(color=GRAY, width=2.2)), 0.2, meta))
    add_text(items, (0.25, 0.88), "H", GRAY, 19)
    items.append((Line(start=(px(0.65), py(0.73)), end=(px(0.72), py(0.63)), stroke_style=StrokeStyle(color=GRAY, width=2.2)), 0.2, meta))
    add_text(items, (0.75, 0.63), "H", GRAY, 19)
    items.append((Line(start=(px(0.65), py(0.78)), end=(px(0.72), py(0.88)), stroke_style=StrokeStyle(color=GREEN, width=2.6)), 0.2, meta))
    add_text(items, (0.76, 0.88), "CH3", GREEN, 19)
    return items


def _draw_receptor_binding(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    add_text(items, (0.50, 0.08), "Schematic: Selective Receptor Binding", PURPLE, 20)
    # Left receptor pocket + matching enantiomer
    rec1 = [(px(0.08), py(0.62)), (px(0.16), py(0.62)), (px(0.20), py(0.74)), (px(0.32), py(0.74)), (px(0.36), py(0.62)), (px(0.44), py(0.62)), (px(0.44), py(0.84)), (px(0.08), py(0.84))]
    items.append((Polygon(points=rec1, stroke_style=StrokeStyle(color=NAVY, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.45)), 0.8, meta))
    add_text(items, (0.26, 0.79), "Chiral Receptor", NAVY, 17)
    # Matching ligand fitting cleanly
    lig1 = [(px(0.18), py(0.56)), (px(0.21), py(0.68)), (px(0.31), py(0.68)), (px(0.34), py(0.56)), (px(0.26), py(0.42))]
    items.append((Polygon(points=lig1, stroke_style=StrokeStyle(color=GREEN, width=2.6), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.7)), 0.7, meta))
    add_text(items, (0.26, 0.54), "(R)-Fits", GREEN, 18)
    add_text(items, (0.26, 0.91), "Binds & Activates", GREEN, 19)

    # Right receptor pocket + mismatched enantiomer
    rec2 = [(px(0.56), py(0.62)), (px(0.64), py(0.62)), (px(0.68), py(0.74)), (px(0.80), py(0.74)), (px(0.84), py(0.62)), (px(0.92), py(0.62)), (px(0.92), py(0.84)), (px(0.56), py(0.84))]
    items.append((Polygon(points=rec2, stroke_style=StrokeStyle(color=NAVY, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.45)), 0.8, meta))
    add_text(items, (0.74, 0.79), "Chiral Receptor", NAVY, 17)
    lig2 = [(px(0.62), py(0.46)), (px(0.86), py(0.46)), (px(0.80), py(0.32)), (px(0.68), py(0.32))]
    items.append((Polygon(points=lig2, stroke_style=StrokeStyle(color=RED, width=2.6), fill_style=FillStyle(color=PASTEL_RED, opacity=0.65)), 0.7, meta))
    add_text(items, (0.74, 0.39), "(S)-Clash", RED, 18)
    add_text(items, (0.74, 0.91), "Does Not Fit", RED, 19)
    return items


def _draw_chirality_summary(el):
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    stages = [
        (0.16, 0.44, "1. Chiral Center", "4 different groups", BLUE, PASTEL_BLUE),
        (0.50, 0.44, "2. Enantiomers", "Non-superimposable", PURPLE, PASTEL_PURPLE),
        (0.84, 0.44, "3. Bio-Selectivity", "Different receptor fit", GREEN, PASTEL_GREEN),
    ]
    for u, v, t1, t2, col, fill in stages:
        items.append((RoundedRectangle(top_left=(px(u) - 136, py(v) - 54), width=272, height=108, border_radius=0.18, stroke_style=StrokeStyle(color=col, width=2.6), fill_style=FillStyle(color=fill, opacity=0.65)), 0.65, meta))
        add_text(items, (u, v - 0.05), t1, col, 24)
        add_text(items, (u, v + 0.06), t2, TYPO_COLORS["MAIN_TEXT"], 22)
    items.append((Arrow(start_point=(px(0.30), py(0.44)), end_point=(px(0.36), py(0.44)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.3, meta))
    items.append((Arrow(start_point=(px(0.64), py(0.44)), end_point=(px(0.70), py(0.44)), stroke_style=StrokeStyle(color=NAVY, width=2.6)), 0.3, meta))
    return items


def _draw_probability_distribution(el):
    """Compare Fair Coin (0.5 / 0.5 -> Max Entropy) vs Biased Coin (0.9 / 0.1 -> Low Entropy)."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    # Left: Fair Coin (p=0.5, 0.5)
    add_text(items, (0.26, 0.08), "Fair Coin (Max Uncertainty)", TYPO_COLORS["KEYWORD"], 24)
    items.append((Circle(center=(px(0.18), py(0.24)), radius=28, stroke_style=StrokeStyle(color=BLUE, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.7)), 0.45, meta))
    add_text(items, (0.18, 0.24), "H", TYPO_COLORS["HEADING"], 24)
    items.append((Circle(center=(px(0.34), py(0.24)), radius=28, stroke_style=StrokeStyle(color=BLUE, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.7)), 0.45, meta))
    add_text(items, (0.34, 0.24), "T", TYPO_COLORS["HEADING"], 24)
    # Probability bars (0.5, 0.5)
    items.append((Rectangle(top_left=(px(0.13), py(0.50)), width=w * 0.10, height=h * 0.24, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.8)), 0.4, meta))
    add_text(items, (0.18, 0.43), "0.5", TYPO_COLORS["KEYWORD"], 22)
    items.append((Rectangle(top_left=(px(0.29), py(0.50)), width=w * 0.10, height=h * 0.24, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.8)), 0.4, meta))
    add_text(items, (0.34, 0.43), "0.5", TYPO_COLORS["KEYWORD"], 22)
    add_text(items, (0.26, 0.84), "H(X) = 1.0 bit (Max)", TYPO_COLORS["CORRECT"], 24)

    # Divider
    items.append((Line(start=(px(0.50), py(0.10)), end=(px(0.50), py(0.88)), stroke_style=StrokeStyle(color=GRAY, width=2.0)), 0.25, meta))

    # Right: Biased Coin (p=0.9, 0.1)
    add_text(items, (0.74, 0.08), "Biased Coin (Predictable)", TYPO_COLORS["WARNING"], 24)
    items.append((Circle(center=(px(0.66), py(0.24)), radius=28, stroke_style=StrokeStyle(color=ORANGE, width=2.6), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.7)), 0.45, meta))
    add_text(items, (0.66, 0.24), "H", TYPO_COLORS["WARNING"], 24)
    items.append((Circle(center=(px(0.82), py(0.24)), radius=28, stroke_style=StrokeStyle(color=GRAY, width=2.2), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.5)), 0.45, meta))
    add_text(items, (0.82, 0.24), "T", TYPO_COLORS["SUPPORTING"], 24)
    # Probability bars (0.9 vs 0.1)
    items.append((Rectangle(top_left=(px(0.61), py(0.36)), width=w * 0.10, height=h * 0.38, stroke_style=StrokeStyle(color=ORANGE, width=2.4), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.85)), 0.4, meta))
    add_text(items, (0.66, 0.32), "0.9", TYPO_COLORS["WARNING"], 22)
    items.append((Rectangle(top_left=(px(0.77), py(0.68)), width=w * 0.10, height=h * 0.06, stroke_style=StrokeStyle(color=GRAY, width=2.2), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.8)), 0.3, meta))
    add_text(items, (0.82, 0.62), "0.1", TYPO_COLORS["SUPPORTING"], 22)
    add_text(items, (0.74, 0.84), "H(X) = 0.47 bits (Low)", TYPO_COLORS["WARNING"], 24)
    return items


def _draw_information_curve(el):
    """Plot I(x) = -log2(p(x)) with highlighted points p=1, 0.5, 0.25."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    axes = Axes(x_range=(0.0, 1.05), y_range=(0.0, 4.2), width=w * 0.78, height=h * 0.76, position=(px(0.14), py(0.12)), include_numbers=True, x_label="Probability p(x)", y_label="Info I(x) bits", font_size=18, stroke_style=StrokeStyle(color=NAVY, width=2.2))
    items.append((axes, 1.2, meta))
    fg = FunctionGraph(func=lambda p: -pymath.log2(max(0.06, p)), axes=axes, x_range=(0.07, 1.0), color=BLUE, stroke_width=3.2)
    items.append((fg, 1.3, meta))
    pts = [(1.0, 0.0, "p=1 -> 0 bits", TYPO_COLORS["CORRECT"]), (0.5, 1.0, "p=0.5 -> 1 bit", TYPO_COLORS["KEYWORD"]), (0.25, 2.0, "p=0.25 -> 2 bits", TYPO_COLORS["WARNING"])]
    for pv, iv, lbl, col in pts:
        sx = px(0.14) + (pv / 1.05) * (w * 0.78)
        sy = py(0.12) + (h * 0.76) - (iv / 4.2) * (h * 0.76)
        items.append((Circle(center=(sx, sy), radius=8, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=col, opacity=0.95)), 0.35, meta))
        add_text(items, ((sx - x) / w + 0.14, (sy - y) / h - 0.04), lbl, col, 22, center=False)
    return items


def _draw_data_compression(el):
    """Show lossless run-length encoding: AAAAABBBCC (10 chars) -> 5A3B2C (6 chars)."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    add_text(items, (0.50, 0.10), "Original Data (10 symbols)", TYPO_COLORS["WARNING"], 24)
    items.append((RoundedRectangle(top_left=(px(0.10), py(0.18)), width=w * 0.80, height=h * 0.16, border_radius=0.15, stroke_style=StrokeStyle(color=RED, width=2.4), fill_style=FillStyle(color=PASTEL_RED, opacity=0.45)), 0.65, meta))
    add_text(items, (0.50, 0.26), "A A A A A B B B C C", TYPO_COLORS["MAIN_TEXT"], 26)

    items.append((Arrow(start_point=(px(0.50), py(0.36)), end_point=(px(0.50), py(0.50)), stroke_style=StrokeStyle(color=BLUE, width=2.8)), 0.45, meta))
    add_text(items, (0.72, 0.43), "Entropy Encoding", TYPO_COLORS["KEYWORD"], 22)

    add_text(items, (0.50, 0.56), "Compressed Data (6 symbols)", TYPO_COLORS["CORRECT"], 24)
    items.append((RoundedRectangle(top_left=(px(0.22), py(0.64)), width=w * 0.56, height=h * 0.16, border_radius=0.15, stroke_style=StrokeStyle(color=GREEN, width=2.6), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.55)), 0.65, meta))
    add_text(items, (0.50, 0.72), "5A  3B  2C", TYPO_COLORS["CORRECT"], 28)
    add_text(items, (0.50, 0.90), "Entropy H(X) sets the lossless compression limit", TYPO_COLORS["HEADING"], 22)
    return items


def _draw_binary_search(el):
    """Sorted array with low, mid, high pointers."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    vals = params.get("values") or [4, 11, 18, 25, 33, 42, 56]
    n = min(len(vals), 7)
    box_w = (w * 0.86) / n
    add_text(items, (0.50, 0.14), "Target = 33 (Compare Middle Element)", TYPO_COLORS["KEYWORD"], 24)
    for i, v in enumerate(vals[:n]):
        bx = px(0.07) + i * box_w
        is_mid = (i == n // 2)
        fill = PASTEL_YELLOW if is_mid else PASTEL_BLUE
        col = ORANGE if is_mid else BLUE
        items.append((Rectangle(top_left=(bx, py(0.36)), width=box_w - 6, height=h * 0.22, stroke_style=StrokeStyle(color=col, width=2.4), fill_style=FillStyle(color=fill, opacity=0.75)), 0.3, meta))
        add_text(items, ((bx - x + box_w / 2) / w, 0.47), str(v), TYPO_COLORS["MAIN_TEXT"], 24)
    add_text(items, (0.12, 0.72), "low", TYPO_COLORS["SUPPORTING"], 22)
    add_text(items, (0.50, 0.72), "mid (25 < 33 -> go right)", TYPO_COLORS["WARNING"], 22)
    add_text(items, (0.88, 0.72), "high", TYPO_COLORS["SUPPORTING"], 22)
    return items


def _draw_database_normalization(el):
    """1NF repeating table split into 3NF related tables."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    add_text(items, (0.24, 0.12), "Unnormalized (Redundant)", TYPO_COLORS["WARNING"], 22)
    items.append((RoundedRectangle(top_left=(px(0.06), py(0.20)), width=w * 0.36, height=h * 0.50, border_radius=0.1, stroke_style=StrokeStyle(color=RED, width=2.4), fill_style=FillStyle(color=PASTEL_RED, opacity=0.35)), 0.6, meta))
    add_text(items, (0.24, 0.34), "Student + Dept + Room", TYPO_COLORS["MAIN_TEXT"], 20)
    add_text(items, (0.24, 0.50), "(Repeated Dept Info)", TYPO_COLORS["WARNING"], 19)

    items.append((Arrow(start_point=(px(0.43), py(0.45)), end_point=(px(0.55), py(0.45)), stroke_style=StrokeStyle(color=BLUE, width=2.8)), 0.4, meta))

    add_text(items, (0.76, 0.12), "Normalized (3NF Tables)", TYPO_COLORS["CORRECT"], 22)
    items.append((RoundedRectangle(top_left=(px(0.57), py(0.20)), width=w * 0.37, height=h * 0.22, border_radius=0.1, stroke_style=StrokeStyle(color=GREEN, width=2.4), fill_style=FillStyle(color=PASTEL_GREEN, opacity=0.45)), 0.5, meta))
    add_text(items, (0.755, 0.31), "Students (ID, Name, DeptID)", TYPO_COLORS["MAIN_TEXT"], 19)
    items.append((RoundedRectangle(top_left=(px(0.57), py(0.52)), width=w * 0.37, height=h * 0.22, border_radius=0.1, stroke_style=StrokeStyle(color=BLUE, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.45)), 0.5, meta))
    add_text(items, (0.755, 0.63), "Departments (DeptID, Room)", TYPO_COLORS["MAIN_TEXT"], 19)
    return items


def _draw_generic_composite(el, name: str):
    """Fallback composite illustration (never an empty labeled box)."""
    x, y, w, h, params, _, meta, px, py, _, add_text = _ctx_helpers(el)
    items = []
    title_lbl = name.replace("_", " ").title()
    items.append((Circle(center=(px(0.50), py(0.46)), radius=min(w, h) * 0.18, stroke_style=StrokeStyle(color=BLUE, width=2.8), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.65)), 0.9, meta))
    add_text(items, (0.50, 0.46), title_lbl, NAVY, 20)
    satellites = [(0.20, 0.24, "Input", PASTEL_GREEN), (0.80, 0.24, "Process", PASTEL_ORANGE), (0.20, 0.72, "Structure", PASTEL_PURPLE), (0.80, 0.72, "Output", PASTEL_YELLOW)]
    for u, v, lbl, fill in satellites:
        items.append((RoundedRectangle(top_left=(px(u) - 64, py(v) - 24), width=128, height=48, border_radius=0.25, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=fill, opacity=0.7)), 0.45, meta))
        add_text(items, (u, v), lbl, NAVY, 17)
        items.append((Arrow(start_point=(px(u), py(v)), end_point=(px(0.50), py(0.46)), stroke_style=StrokeStyle(color=GRAY, width=1.8)), 0.2, meta))
    return items


# ---------------------------------------------------------------------------
# REGISTRY & DISPATCH
# ---------------------------------------------------------------------------

_BUILDERS = {
    "human_brain": _draw_human_brain,
    "brain": _draw_human_brain,
    "human_heart": _draw_human_heart,
    "heart": _draw_human_heart,
    "human_lungs": _draw_human_lungs,
    "lungs": _draw_human_lungs,
    "respiratory_system": _draw_human_lungs,
    "human_eye": _draw_human_eye,
    "eye": _draw_human_eye,
    "plant_cell": _draw_plant_cell,
    "animal_cell": _draw_animal_cell,
    "cell": _draw_animal_cell,
    "neuron": _draw_neuron,
    "dna_helix": _draw_dna_helix,
    "dna": _draw_dna_helix,
    "mitochondria": _draw_mitochondria,
    "atom": _draw_atom,
    "molecule": _draw_molecule,
    "solar_system": _draw_solar_system,
    "water_cycle": _draw_water_cycle,
    "photosynthesis": _draw_photosynthesis,
    "neural_network": _draw_neural_network,
    "ai_model": _draw_neural_network,
    "cnn": _draw_neural_network,
    "cpu": _draw_cpu,
    "gpu": _draw_cpu,
    "database": _draw_database,
    "client_server": _draw_client_server,
    "transformer": _draw_transformer,
    "attention": _draw_transformer,
    "ml_pipeline": _draw_transformer,
    "binary_search_tree": _draw_binary_search_tree,
    "binary_tree": _draw_binary_search_tree,
    "tree": _draw_binary_search_tree,
    "linked_list": _draw_linked_list,
    "electric_circuit": _draw_electric_circuit,
    "circuit": _draw_electric_circuit,
    "quadratic_graph": _draw_quadratic_graph,
    "coordinate_graph": _draw_quadratic_graph,
    "projectile_motion": _draw_projectile_motion,
    "newtons_laws": _draw_projectile_motion,
    "wave_motion": _draw_wave_motion,
    "chirality": _draw_chirality,
    "chiral_center": _draw_chirality,
    "enantiomers": _draw_enantiomers,
    "stereoisomers": _draw_stereoisomers,
    "receptor_binding": _draw_receptor_binding,
    "biological_interaction": _draw_receptor_binding,
    "chirality_summary": _draw_chirality_summary,
    "probability_distribution": _draw_probability_distribution,
    "shannon_entropy": _draw_probability_distribution,
    "information_curve": _draw_information_curve,
    "data_compression": _draw_data_compression,
    "binary_search": _draw_binary_search,
    "database_normalization": _draw_database_normalization,
}

ILLUSTRATION_REGISTRY = {
    "human_brain": {"category": "biology", "params": ["showLabels"]},
    "human_heart": {"category": "biology", "params": ["showLabels"]},
    "human_lungs": {"category": "biology", "params": ["showLabels"]},
    "human_eye": {"category": "biology", "params": ["showLabels"]},
    "plant_cell": {"category": "biology", "params": ["showLabels"]},
    "animal_cell": {"category": "biology", "params": ["showLabels"]},
    "neuron": {"category": "biology", "params": ["showLabels"]},
    "dna_helix": {"category": "biology", "params": ["showLabels"]},
    "mitochondria": {"category": "biology", "params": ["showLabels"]},
    "atom": {"category": "science", "params": ["showLabels"]},
    "molecule": {"category": "science", "params": ["showLabels"]},
    "solar_system": {"category": "science", "params": ["showLabels"]},
    "water_cycle": {"category": "science", "params": ["showLabels"]},
    "photosynthesis": {"category": "biology", "params": ["showLabels"]},
    "neural_network": {"category": "cs", "params": ["layers", "showLabels"]},
    "cpu": {"category": "cs", "params": ["showLabels"]},
    "database": {"category": "cs", "params": ["label", "showLabels"]},
    "client_server": {"category": "cs", "params": ["showLabels"]},
    "transformer": {"category": "cs", "params": ["showLabels"]},
    "binary_search_tree": {"category": "cs", "params": ["values"]},
    "linked_list": {"category": "cs", "params": ["values"]},
    "electric_circuit": {"category": "physics", "params": ["showLabels"]},
    "quadratic_graph": {"category": "math", "params": ["equation"]},
    "projectile_motion": {"category": "physics", "params": ["showLabels"]},
    "wave_motion": {"category": "physics", "params": ["showLabels"]},
    "chirality": {"category": "chemistry", "params": ["showLabels"]},
    "enantiomers": {"category": "chemistry", "params": ["showLabels"]},
    "stereoisomers": {"category": "chemistry", "params": ["showLabels"]},
    "receptor_binding": {"category": "chemistry", "params": ["showLabels"]},
    "chirality_summary": {"category": "chemistry", "params": ["showLabels"]},
    "probability_distribution": {"category": "math_cs", "params": ["showLabels"]},
    "information_curve": {"category": "math_cs", "params": ["showLabels"]},
    "data_compression": {"category": "cs", "params": ["showLabels"]},
    "binary_search": {"category": "cs", "params": ["values"]},
    "database_normalization": {"category": "cs", "params": ["showLabels"]},
}


def build_illustration_drawables(el: dict) -> list[tuple[object, float, dict]]:
    name = str(el.get("name") or el.get("illustration") or "").lower().strip().replace("-", "_").replace(" ", "_")
    builder = _BUILDERS.get(name)
    if builder is not None:
        return builder(el)
    return _draw_generic_composite(el, name or "concept")
