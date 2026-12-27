import json
import sys
import textwrap
from pathlib import Path

import handanim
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
    BarChart,
    CameraAnimation,
    Circle,
    FillStyle,
    Flowchart,
    Line,
    Math,
    Polygon,
    Rectangle,
    Scene,
    SketchAnimation,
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
    "PASTEL_BLUE": PASTEL_BLUE,
    "PASTEL_GREEN": PASTEL_GREEN,
    "PASTEL_ORANGE": PASTEL_ORANGE,
    "PASTEL_PURPLE": PASTEL_PURPLE,
    "PASTEL_RED": PASTEL_RED,
    "PASTEL_YELLOW": PASTEL_YELLOW,
}


def resolve_color(value, default=BLACK):
    if value is None:
        return default
    if isinstance(value, str):
        return COLOR_MAP.get(value.strip().upper(), default)
    if isinstance(value, (list, tuple)) and len(value) >= 3:
        vals = [float(v) for v in value[:3]]
        if any(v > 1.0 for v in vals):
            vals = [v / 255.0 for v in vals]
        return tuple(vals)
    return default


def clamp_pos(x, y, max_x=1180, max_y=660):
    return (max(40.0, min(float(x), max_x)), max(40.0, min(float(y), max_y)))


def build_drawables(spec: dict) -> list[tuple[object, float]]:
    """Return list of (drawable, weight) pairs for continuous content-paced animation."""
    drawables = []
    visual_spec = spec.get("visualSpec") or {}
    title = (visual_spec.get("title") or "").strip()
    elements = visual_spec.get("elements") or []

    # Backward-compatible fallback if a scene has no visualSpec elements
    if not elements:
        narration = (spec.get("narration") or spec.get("imagePrompt") or "Explaining the concept").strip()
        if not title:
            title = " ".join(narration.split()[:5])
        wrapped = textwrap.wrap(narration, width=48)[:5]
        elements = [{"type": "bullets", "items": wrapped, "x": 100, "y": 200, "font_size": 30}]

    if title:
        drawables.append((
            Text(
                title,
                position=(70, 50),
                font_size=42,
                stroke_style=StrokeStyle(color=NAVY, width=2.4),
            ),
            0.8,
        ))
        line_end_x = min(1200, 70 + max(180, len(title) * 22))
        drawables.append((
            Line(
                start=(70, 105),
                end=(line_end_x, 105),
                stroke_style=StrokeStyle(color=BLUE, width=2.0),
            ),
            0.3,
        ))

    for el in elements:
        if not isinstance(el, dict):
            continue
        el_type = str(el.get("type", "")).lower().strip()
        try:
            if el_type == "flowchart":
                raw_nodes = el.get("nodes") or []
                raw_edges = el.get("edges") or []
                fc_nodes = []
                for idx, n in enumerate(raw_nodes):
                    fc_nodes.append(
                        {
                            "id": str(n.get("id", f"n{idx}")),
                            "label": str(n.get("label", f"Step {idx+1}")),
                            "position": [float(n.get("x", 240 + idx * 320)), float(n.get("y", 360))],
                            "size": [float(n.get("width", 210)), float(n.get("height", 80))],
                            "font_size": int(n.get("font_size", 24)),
                            "fill_style": FillStyle(color=resolve_color(n.get("fill"), PASTEL_BLUE)),
                        }
                    )
                if fc_nodes:
                    weight = max(2.5, len(fc_nodes) * 1.2 + len(raw_edges) * 0.5)
                    drawables.append((Flowchart.from_dict({"nodes": fc_nodes, "edges": raw_edges}), weight))

            elif el_type == "box":
                x, y = clamp_pos(el.get("x", 120), el.get("y", 220), max_x=1000, max_y=560)
                w = max(80.0, min(float(el.get("width", 260)), 1200 - x))
                h = max(50.0, min(float(el.get("height", 95)), 680 - y))
                stroke_color = resolve_color(el.get("color"), NAVY)
                fill_color = resolve_color(el.get("fill"), PASTEL_BLUE)
                drawables.append((
                    Rectangle(
                        top_left=(x, y),
                        width=w,
                        height=h,
                        stroke_style=StrokeStyle(color=stroke_color, width=2.2),
                        fill_style=FillStyle(color=fill_color, opacity=0.65),
                    ),
                    0.9,
                ))
                label = str(el.get("label", "")).strip()
                if label:
                    font_size = int(el.get("font_size", 26))
                    text_x = x + max(16.0, (w - len(label) * font_size * 0.48) / 2.0)
                    text_y = y + max(16.0, (h - font_size) / 2.0)
                    drawables.append((
                        Text(
                            label,
                            position=(text_x, text_y),
                            font_size=font_size,
                            stroke_style=StrokeStyle(color=stroke_color, width=2.0),
                        ),
                        0.8,
                    ))

            elif el_type == "circle":
                cx, cy = clamp_pos(el.get("x", 640), el.get("y", 360), max_x=1120, max_y=580)
                r = max(35.0, min(float(el.get("radius", 80)), 200.0))
                stroke_color = resolve_color(el.get("color"), GREEN)
                fill_color = resolve_color(el.get("fill"), PASTEL_GREEN)
                drawables.append((
                    Circle(
                        center=(cx, cy),
                        radius=r,
                        stroke_style=StrokeStyle(color=stroke_color, width=2.2),
                        fill_style=FillStyle(color=fill_color, opacity=0.65),
                    ),
                    0.9,
                ))
                label = str(el.get("label", "")).strip()
                if label:
                    font_size = int(el.get("font_size", 24))
                    text_x = cx - min(r * 0.8, len(label) * font_size * 0.25)
                    text_y = cy - font_size * 0.45
                    drawables.append((
                        Text(
                            label,
                            position=(text_x, text_y),
                            font_size=font_size,
                            stroke_style=StrokeStyle(color=stroke_color, width=2.0),
                        ),
                        0.8,
                    ))

            elif el_type == "polygon":
                raw_points = el.get("points") or []
                if len(raw_points) >= 3:
                    pts = [clamp_pos(p[0], p[1], max_x=1220, max_y=680) for p in raw_points]
                    stroke_color = resolve_color(el.get("color"), NAVY)
                    fill_color = resolve_color(el.get("fill"), PASTEL_YELLOW)
                    drawables.append((
                        Polygon(
                            points=pts,
                            stroke_style=StrokeStyle(color=stroke_color, width=2.2),
                            fill_style=FillStyle(color=fill_color, opacity=0.55),
                        ),
                        1.1,
                    ))

            elif el_type == "arrow":
                start = el.get("start") or [200, 360]
                end = el.get("end") or [450, 360]
                color = resolve_color(el.get("color"), RED)
                drawables.append((
                    Arrow(
                        start_point=(float(start[0]), float(start[1])),
                        end_point=(float(end[0]), float(end[1])),
                        stroke_style=StrokeStyle(color=color, width=2.5),
                    ),
                    0.6,
                ))

            elif el_type == "line":
                start = el.get("start") or [100, 480]
                end = el.get("end") or [1100, 480]
                color = resolve_color(el.get("color"), GRAY)
                drawables.append((
                    Line(
                        start=(float(start[0]), float(start[1])),
                        end=(float(end[0]), float(end[1])),
                        stroke_style=StrokeStyle(color=color, width=2.0),
                    ),
                    0.5,
                ))

            elif el_type == "math":
                latex = str(el.get("latex") or el.get("text") or "").strip()
                if latex:
                    if not latex.startswith("$"):
                        latex = f"${latex}$"
                    x, y = clamp_pos(el.get("x", 360), el.get("y", 260), max_x=960, max_y=560)
                    drawables.append((
                        Math(
                            latex,
                            position=(x, y),
                            font_size=int(el.get("font_size", 56)),
                            stroke_style=StrokeStyle(color=resolve_color(el.get("color"), BLUE), width=2.5),
                        ),
                        1.8,
                    ))

            elif el_type == "text":
                txt = str(el.get("text", "")).strip()
                if txt:
                    x, y = clamp_pos(el.get("x", 100), el.get("y", 240))
                    font_size = int(el.get("font_size", 30))
                    color = resolve_color(el.get("color"), BLACK)
                    lines = textwrap.wrap(txt, width=52)
                    for line_idx, line_str in enumerate(lines[:5]):
                        drawables.append((
                            Text(
                                line_str,
                                position=(x, y + line_idx * (font_size * 1.45)),
                                font_size=font_size,
                                stroke_style=StrokeStyle(color=color, width=2.0),
                            ),
                            0.9,
                        ))

            elif el_type == "bullets":
                items = el.get("items") or []
                x, y = clamp_pos(el.get("x", 100), el.get("y", 190), max_x=900, max_y=540)
                font_size = int(el.get("font_size", 28))
                color = resolve_color(el.get("color"), BLACK)
                curr_y = y
                for item in items[:6]:
                    wrapped = textwrap.wrap(f"- {str(item)}", width=46)
                    for sub_idx, line_str in enumerate(wrapped[:2]):
                        drawables.append((
                            Text(
                                line_str if sub_idx == 0 else f"  {line_str}",
                                position=(x, curr_y),
                                font_size=font_size,
                                stroke_style=StrokeStyle(color=color, width=1.9),
                            ),
                            1.0,
                        ))
                        curr_y += font_size * 1.45
                    curr_y += 10.0

            elif el_type == "table":
                headers = [str(h) for h in (el.get("headers") or [])]
                rows = [[str(c) for c in r] for r in (el.get("rows") or [])]
                if rows or headers:
                    n_cols = max(len(headers), max((len(r) for r in rows), default=1))
                    n_rows = max(1, len(rows))
                    x, y = clamp_pos(el.get("x", 140), el.get("y", 200), max_x=760, max_y=480)
                    cell_w = min(240.0, max(120.0, (1120.0 - x) / max(1, n_cols)))
                    weight = max(2.5, (n_rows + (1 if headers else 0)) * 1.2)
                    drawables.append((
                        Table(
                            top_left=(x, y),
                            n_rows=n_rows,
                            n_cols=n_cols,
                            cell_width=cell_w,
                            cell_height=54,
                            data=rows or [[""] * n_cols],
                            headers=headers or None,
                            cell_font_size=20,
                            header_font_size=22,
                            header_fill_style=FillStyle(color=PASTEL_BLUE),
                        ),
                        weight,
                    ))

            elif el_type == "barchart":
                values = [float(v) for v in (el.get("values") or [10, 20, 30])]
                labels = [str(l) for l in (el.get("labels") or [f"Item {i+1}" for i in range(len(values))])]
                x, y = clamp_pos(el.get("x", 320), el.get("y", 210), max_x=760, max_y=420)
                w = min(620.0, max(280.0, float(el.get("width", 520))))
                h = min(360.0, max(180.0, float(el.get("height", 290))))
                weight = max(2.5, len(values) * 0.9)
                drawables.append((
                    BarChart(
                        values=values,
                        labels=labels,
                        position=(x, y),
                        width=w,
                        height=h,
                        title=el.get("title"),
                        font_size=20,
                    ),
                    weight,
                ))
        except Exception as exc:
            print(f"[handanim] Skipping element {el_type}: {exc}", file=sys.stderr)

    return drawables


def render_scene(spec_path: str, output_mp4: str) -> None:
    with open(spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    duration = max(3.0, float(spec.get("duration", 6.0)))
    audio_path = spec.get("audioPath")
    has_audio = bool(audio_path and Path(audio_path).exists())

    scene = Scene(
        width=1280,
        height=720,
        fps=24,
        background_color=(0.99, 0.99, 0.98),
    )

    weighted_drawables = build_drawables(spec)
    draw_window = max(2.0, duration - 0.5)
    total_weight = sum(w for _, w in weighted_drawables) or 1.0

    cursor_t = 0.0
    for drawable, weight in weighted_drawables:
        slot = draw_window * (weight / total_weight)
        anim_dur = max(0.3, slot * 0.96)
        if isinstance(drawable, Table):
            scene.add(
                drawable.animate_by_row(
                    SketchAnimation,
                    start_time=round(cursor_t, 3),
                    total_duration=round(anim_dur, 3),
                    glowing_dot={"color": BLUE, "radius": 6},
                ),
                drawable=drawable,
            )
        else:
            scene.add(
                SketchAnimation(
                    start_time=round(cursor_t, 3),
                    duration=round(anim_dur, 3),
                    glowing_dot={"color": BLUE, "radius": 6},
                ),
                drawable=drawable,
            )
        cursor_t += slot

    anim_hint = (spec.get("animation") or "zoomIn").strip()
    if duration >= 3.5:
        cam_start = max(0.5, draw_window * 0.4)
        cam_dur = min(1.8, duration - cam_start - 0.3)
        if cam_dur > 0.4:
            if anim_hint == "panLeft":
                cam_data = {"to_xrange": (-30, 1250), "to_yrange": (0, 720)}
            elif anim_hint == "panRight":
                cam_data = {"to_xrange": (30, 1310), "to_yrange": (0, 720)}
            else:
                cam_data = {"to_xrange": (32, 1248), "to_yrange": (18, 702)}
            scene.add(CameraAnimation(start_time=round(cam_start, 3), duration=round(cam_dur, 3), data=cam_data))

    scene.render(
        output_mp4,
        max_length=duration,
        narration=audio_path if has_audio else None,
        sketch_sound=True,
        sketch_sound_volume=0.16,
        sketch_sound_style="pen",
        preset="fast",
        crf=23,
    )


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python render_handanim_scene.py <spec_json_path> <output_mp4_path>")
        sys.exit(1)
    render_scene(sys.argv[1], sys.argv[2])
