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
    TimeDrivenDrawable,
)

# Ensure scripts/ is on sys.path so handanim_engine imports cleanly regardless of CWD
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from handanim_engine import (
    TYPO_COLORS,
    SequentialAnimationScheduler,
    SolidHandwrittenText,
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
            SolidHandwrittenText(
                title,
                position=(50, 28),
                font_size=44,
                color=TYPO_COLORS["HEADING"],
                weight="bold",
                line_height=1.2,
            ),
            0.75,
            title_meta,
        ))
        line_end_x = min(1220, 50 + max(240, len(title) * 21))
        drawables.append((
            handanim.Line(
                start=(50, 88),
                end=(line_end_x, 88),
                stroke_style=StrokeStyle(color=BLUE, width=2.6),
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


def build_scene_and_schedule(spec: dict):
    duration = max(3.5, float(spec.get("duration", 6.0)))
    scene = Scene(
        width=1280,
        height=720,
        fps=24,
        background_color=(0.99, 0.99, 0.98),
    )

    weighted_drawables = build_drawables(spec, duration)
    hold_sec = 1.1 if duration >= 5.0 else 0.55
    draw_window = max(2.2, duration - hold_sec)

    scheduler = SequentialAnimationScheduler(draw_window=draw_window, pointer_color=BLUE, pointer_radius=5)
    ops = scheduler.schedule_all(scene, weighted_drawables)
    return scene, ops, duration, draw_window


def render_scene(spec_path: str, output_mp4: str) -> None:
    with open(spec_path, "r", encoding="utf-8-sig") as f:
        spec = json.load(f)

    audio_path = spec.get("audioPath")
    has_audio = bool(audio_path and Path(audio_path).exists())
    scene, _, duration, draw_window = build_scene_and_schedule(spec)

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
