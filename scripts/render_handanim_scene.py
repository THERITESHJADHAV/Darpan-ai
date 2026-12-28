import json
import sys
import textwrap
from pathlib import Path

import handanim
from handanim import (
    BLUE,
    NAVY,
    CameraAnimation,
    FadeInAnimation,
    PopAnimation,
    Scene,
    SketchAnimation,
    StrokeStyle,
    Table,
    Text,
)

# Ensure scripts/ is on sys.path so handanim_engine imports cleanly regardless of CWD
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from handanim_engine import (
    apply_layout_and_repair,
    build_illustration_drawables,
    build_primitive_drawables,
    validate_and_repair_visual_spec,
)


def build_drawables(spec: dict, duration: float) -> list[tuple[object, float, dict]]:
    """Return list of (drawable, weight, meta) tuples for progressive whiteboard drawing."""
    spec, logs = validate_and_repair_visual_spec(spec, duration)
    for msg in logs:
        print(f"[handanim_validator] {msg}", file=sys.stderr)
    spec = apply_layout_and_repair(spec)

    drawables: list[tuple[object, float, dict]] = []
    visual_spec = spec.get("visualSpec") or {}
    title = (visual_spec.get("title") or "").strip()
    elements = visual_spec.get("elements") or []

    if title:
        title_meta = {"startTime": 0.0, "duration": None, "animation": "draw", "layer": 0}
        drawables.append((
            Text(
                title,
                position=(60, 32),
                font_size=44,
                stroke_style=StrokeStyle(color=NAVY, width=2.5),
            ),
            0.65,
            title_meta,
        ))
        line_end_x = min(1220, 60 + max(240, len(title) * 22))
        drawables.append((
            handanim.Line(
                start=(60, 88),
                end=(line_end_x, 88),
                stroke_style=StrokeStyle(color=BLUE, width=2.5),
            ),
            0.2,
            title_meta,
        ))

    # Sort by layer order while preserving relative element order
    indexed_elements = list(enumerate(elements))
    indexed_elements.sort(key=lambda pair: int(pair[1].get("layer", 0)) if isinstance(pair[1], dict) else 0)

    for _, el in indexed_elements:
        if not isinstance(el, dict):
            continue
        el_type = str(el.get("type", "")).lower().strip()
        try:
            if el_type == "illustration":
                drawables.extend(build_illustration_drawables(el))
            else:
                drawables.extend(build_primitive_drawables(el))
        except Exception as exc:
            print(f"[handanim] Skipping element {el_type}: {exc}", file=sys.stderr)

    return drawables


def _add_animated_drawable(scene: Scene, drawable, start_t: float, anim_dur: float, anim_type: str) -> None:
    if isinstance(drawable, Table):
        scene.add(
            drawable.animate_by_row(
                SketchAnimation,
                start_time=round(start_t, 3),
                total_duration=round(anim_dur, 3),
                glowing_dot={"color": BLUE, "radius": 5},
            ),
            drawable=drawable,
        )
    elif anim_type == "fade":
        scene.add(
            FadeInAnimation(start_time=round(start_t, 3), duration=round(anim_dur, 3)),
            drawable=drawable,
        )
    elif anim_type == "pop":
        scene.add(
            PopAnimation(start_time=round(start_t, 3), duration=round(anim_dur, 3)),
            drawable=drawable,
        )
    else:
        scene.add(
            SketchAnimation(
                start_time=round(start_t, 3),
                duration=round(anim_dur, 3),
                glowing_dot={"color": BLUE, "radius": 5},
            ),
            drawable=drawable,
        )


def render_scene(spec_path: str, output_mp4: str) -> None:
    with open(spec_path, "r", encoding="utf-8-sig") as f:
        spec = json.load(f)

    duration = max(3.5, float(spec.get("duration", 6.0)))
    audio_path = spec.get("audioPath")
    has_audio = bool(audio_path and Path(audio_path).exists())

    scene = Scene(
        width=1280,
        height=720,
        fps=24,
        background_color=(0.99, 0.99, 0.98),
    )

    weighted_drawables = build_drawables(spec, duration)
    # Leave a study hold at the end so the completed diagram stays readable
    hold_sec = 1.1 if duration >= 5.0 else 0.55
    draw_window = max(2.2, duration - hold_sec)
    total_weight = sum(w for _, w, _ in weighted_drawables) or 1.0

    cursor_t = 0.0
    for drawable, weight, meta in weighted_drawables:
        slot = draw_window * (weight / total_weight)
        # Honor explicit startTime when provided, otherwise pace sequentially
        if meta.get("startTime") is not None:
            start_t = max(cursor_t * 0.4, min(float(meta["startTime"]), draw_window - 0.4))
            anim_dur = float(meta["duration"]) if meta.get("duration") else max(0.28, min(slot * 0.92, draw_window - start_t))
        else:
            start_t = cursor_t
            anim_dur = max(0.25, slot * 0.92)
        anim_dur = max(0.22, min(anim_dur, max(0.25, draw_window - start_t)))
        _add_animated_drawable(scene, drawable, start_t, anim_dur, meta.get("animation", "draw"))
        cursor_t = min(draw_window, max(cursor_t + slot, start_t + anim_dur * 0.5))

    anim_hint = (spec.get("animation") or "zoomIn").strip()
    if duration >= 4.0:
        cam_start = max(0.8, draw_window * 0.45)
        cam_dur = min(1.8, duration - cam_start - 0.35)
        if cam_dur > 0.4:
            if anim_hint == "panLeft":
                cam_data = {"to_xrange": (-16, 1264), "to_yrange": (0, 720)}
            elif anim_hint == "panRight":
                cam_data = {"to_xrange": (16, 1296), "to_yrange": (0, 720)}
            else:
                cam_data = {"to_xrange": (12, 1268), "to_yrange": (8, 712)}
            scene.add(CameraAnimation(start_time=round(cam_start, 3), duration=round(cam_dur, 3), data=cam_data))

    scene.render(
        output_mp4,
        max_length=duration,
        narration=audio_path if has_audio else None,
        sketch_sound=True,
        sketch_sound_volume=0.14,
        sketch_sound_style="pen",
        preset="fast",
        crf=22,
    )


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python render_handanim_scene.py <spec_json_path> <output_mp4_path>")
        sys.exit(1)
    render_scene(sys.argv[1], sys.argv[2])
