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

    def add_leader(items: list, target_uv, text_uv, text_str: str, color=NAVY, font_size=18, weight=0.55):
        if not show_labels or not text_str:
            return
        tx, ty = px(text_uv[0]), py(text_uv[1])
        ax, ay = px(target_uv[0]), py(target_uv[1])
        items.append((Line(start=(ax, ay), end=(tx, ty), stroke_style=StrokeStyle(color=GRAY, width=1.6)), weight * 0.45, meta))
        lw, _ = measure_text(text_str, font_size)
        if text_uv[0] < target_uv[0]:
            lx = max(32.0, tx - lw - 4)
        elif text_uv[0] > target_uv[0]:
            lx = min(1240.0 - lw, tx + 4)
        else:
            lx = max(32.0, tx - lw / 2.0)
        items.append((Text(text_str, position=(lx, ty - font_size * 0.55), font_size=font_size, stroke_style=StrokeStyle(color=color, width=1.75)), weight * 0.65, meta))

    def add_text(items: list, uv, text_str: str, color=NAVY, font_size=18, center=True, weight=0.5):
        if not show_labels or not text_str:
            return
        tx, ty = px(uv[0]), py(uv[1])
        lw, _ = measure_text(text_str, font_size)
        lx = tx - lw / 2.0 if center else tx
        items.append((Text(text_str, position=(max(32.0, min(1240.0 - lw, lx)), ty - font_size * 0.5), font_size=font_size, stroke_style=StrokeStyle(color=color, width=1.75)), weight, meta))

    return x, y, w, h, params, show_labels, meta, px, py, add_leader, add_text


# ---------------------------------------------------------------------------
# 1. SCIENCE & BIOLOGY ILLUSTRATIONS
# ---------------------------------------------------------------------------

def _draw_human_brain(el):
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Main cerebrum organic silhouette
    cerebrum_pts = (
        sample_cubic_bezier((px(0.22), py(0.62)), (px(0.12), py(0.45)), (px(0.16), py(0.18)), (px(0.42), py(0.14)))
        + sample_cubic_bezier((px(0.42), py(0.14)), (px(0.68), py(0.10)), (px(0.86), py(0.24)), (px(0.84), py(0.50)))[1:]
        + sample_cubic_bezier((px(0.84), py(0.50)), (px(0.82), py(0.64)), (px(0.66), py(0.66)), (px(0.54), py(0.62)))[1:]
        + sample_cubic_bezier((px(0.54), py(0.62)), (px(0.42), py(0.68)), (px(0.30), py(0.68)), (px(0.22), py(0.62)))[1:]
    )
    items.append((Polygon(points=cerebrum_pts, stroke_style=StrokeStyle(color=NAVY, width=2.8), fill_style=FillStyle(color=PASTEL_RED, opacity=0.45)), 1.6, meta))

    # Cerebellum (posterior lower lobe with horizontal striations)
    cereb_pts = sample_cubic_bezier((px(0.56), py(0.63)), (px(0.74), py(0.60)), (px(0.80), py(0.76)), (px(0.64), py(0.80))) + sample_cubic_bezier((px(0.64), py(0.80)), (px(0.52), py(0.80)), (px(0.50), py(0.68)), (px(0.56), py(0.63)))[1:]
    items.append((Polygon(points=cereb_pts, stroke_style=StrokeStyle(color=PURPLE, width=2.4), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.6)), 1.0, meta))
    for fy in (0.68, 0.72, 0.76):
        items.append((Line(start=(px(0.55), py(fy)), end=(px(0.73), py(fy)), stroke_style=StrokeStyle(color=PURPLE, width=1.4)), 0.25, meta))

    # Brainstem
    stem_pts = [(px(0.44), py(0.64)), (px(0.48), py(0.92)), (px(0.56), py(0.92)), (px(0.54), py(0.63))]
    items.append((Polygon(points=stem_pts, stroke_style=StrokeStyle(color=TEAL, width=2.4), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.6)), 0.8, meta))

    # Internal cortical folds (sulci/gyri)
    folds = [
        [(0.28, 0.36), (0.36, 0.26), (0.46, 0.34)],
        [(0.46, 0.24), (0.56, 0.32), (0.64, 0.24)],
        [(0.32, 0.48), (0.44, 0.42), (0.56, 0.50)],
        [(0.58, 0.40), (0.68, 0.36), (0.76, 0.46)],
        [(0.24, 0.52), (0.34, 0.56), (0.44, 0.52)],
    ]
    for f in folds:
        pts = sample_quad_bezier((px(f[0][0]), py(f[0][1])), (px(f[1][0]), py(f[1][1])), (px(f[2][0]), py(f[2][1])))
        items.append((Curve(points=pts, stroke_style=StrokeStyle(color=RED, width=2.0)), 0.45, meta))

    add_leader(items, (0.34, 0.22), (0.16, 0.10), "Cerebrum (Thinking)", NAVY, 18)
    add_leader(items, (0.70, 0.34), (0.86, 0.22), "Cortical Folds", RED, 17)
    add_leader(items, (0.70, 0.72), (0.86, 0.74), "Cerebellum (Balance)", PURPLE, 18)
    add_leader(items, (0.48, 0.84), (0.20, 0.86), "Brainstem", TEAL, 18)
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
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    items.append((Circle(center=(px(0.50), py(0.50)), radius=min(w, h) * 0.32, stroke_style=StrokeStyle(color=NAVY, width=2.6), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.25)), 1.1, meta))
    # Cornea bulge
    cornea = sample_quad_bezier((px(0.24), py(0.36)), (px(0.14), py(0.50)), (px(0.24), py(0.64)))
    items.append((Curve(points=cornea, stroke_style=StrokeStyle(color=BLUE, width=3.0)), 0.6, meta))
    # Lens
    items.append((Ellipse(center=(px(0.31), py(0.50)), width=w * 0.08, height=h * 0.26, stroke_style=StrokeStyle(color=TEAL, width=2.2), fill_style=FillStyle(color=PASTEL_BLUE, opacity=0.65)), 0.7, meta))
    # Optic nerve
    items.append((Rectangle(top_left=(px(0.78), py(0.45)), width=w * 0.14, height=h * 0.10, stroke_style=StrokeStyle(color=ORANGE, width=2.2), fill_style=FillStyle(color=PASTEL_ORANGE, opacity=0.6)), 0.6, meta))
    add_leader(items, (0.19, 0.50), (0.12, 0.22), "Cornea", BLUE, 18)
    add_leader(items, (0.31, 0.50), (0.34, 0.16), "Lens", TEAL, 18)
    add_leader(items, (0.76, 0.50), (0.86, 0.24), "Retina", NAVY, 18)
    add_leader(items, (0.86, 0.50), (0.86, 0.78), "Optic Nerve", ORANGE, 18)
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
    x, y, w, h, params, _, meta, px, py, add_leader, _ = _ctx_helpers(el)
    items = []
    # Soma
    items.append((Circle(center=(px(0.28), py(0.48)), radius=min(w, h) * 0.13, stroke_style=StrokeStyle(color=PURPLE, width=2.5), fill_style=FillStyle(color=PASTEL_PURPLE, opacity=0.6)), 0.9, meta))
    items.append((Circle(center=(px(0.28), py(0.48)), radius=min(w, h) * 0.05, stroke_style=StrokeStyle(color=NAVY, width=2.0), fill_style=FillStyle(color=BLUE, opacity=0.6)), 0.4, meta))
    # Dendrites
    for dy in (-0.20, -0.10, 0.0, 0.12, 0.22):
        items.append((Line(start=(px(0.20), py(0.48 + dy * 0.4)), end=(px(0.10), py(0.48 + dy)), stroke_style=StrokeStyle(color=PURPLE, width=2.0)), 0.25, meta))
    # Axon + myelin sheaths
    items.append((Line(start=(px(0.36), py(0.48)), end=(px(0.80), py(0.48)), stroke_style=StrokeStyle(color=NAVY, width=3.2)), 0.7, meta))
    for mx in (0.42, 0.54, 0.66):
        items.append((RoundedRectangle(top_left=(px(mx), py(0.43)), width=w * 0.09, height=h * 0.10, border_radius=0.35, stroke_style=StrokeStyle(color=ORANGE, width=2.0), fill_style=FillStyle(color=PASTEL_YELLOW, opacity=0.8)), 0.4, meta))
    # Axon terminals
    for ty in (0.36, 0.48, 0.60):
        items.append((Line(start=(px(0.80), py(0.48)), end=(px(0.90), py(ty)), stroke_style=StrokeStyle(color=NAVY, width=2.2)), 0.25, meta))
        items.append((Circle(center=(px(0.91), py(ty)), radius=6, stroke_style=StrokeStyle(color=RED, width=2.0), fill_style=FillStyle(color=PASTEL_RED, opacity=0.8)), 0.2, meta))
    add_leader(items, (0.12, 0.34), (0.12, 0.16), "Dendrites", PURPLE, 18)
    add_leader(items, (0.28, 0.48), (0.30, 0.76), "Cell Body (Soma)", NAVY, 18)
    add_leader(items, (0.58, 0.43), (0.58, 0.20), "Myelin Sheath", ORANGE, 18)
    add_leader(items, (0.90, 0.48), (0.86, 0.76), "Axon Terminals", RED, 18)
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
}


def build_illustration_drawables(el: dict) -> list[tuple[object, float, dict]]:
    name = str(el.get("name") or el.get("illustration") or "").lower().strip().replace("-", "_").replace(" ", "_")
    builder = _BUILDERS.get(name)
    if builder is not None:
        return builder(el)
    return _draw_generic_composite(el, name or "concept")
