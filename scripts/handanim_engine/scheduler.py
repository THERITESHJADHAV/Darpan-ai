from dataclasses import dataclass
from handanim import (
    BLUE,
    FadeInAnimation,
    PopAnimation,
    Scene,
    SketchAnimation,
    Table,
    TimeDrivenDrawable,
)


@dataclass
class ScheduledOp:
    element_id: str
    element_type: str
    start_time: float
    duration: float
    end_time: float
    has_pointer: bool


class SequentialAnimationScheduler:
    """
    Centralized animation scheduler that guarantees:
    - Strictly sequential, non-overlapping drawing/writing operations.
    - At most ONE active drawing pointer (glowing_dot) at any timestamp t.
    - All operations complete within `draw_window` so the completed board
      remains visible before the scene ends.
    """

    def __init__(self, draw_window: float, pointer_color=BLUE, pointer_radius: int = 5):
        self.draw_window = max(1.5, float(draw_window))
        self.pointer_color = pointer_color
        self.pointer_radius = int(pointer_radius)
        self.ops: list[ScheduledOp] = []

    def schedule_all(
        self,
        scene: Scene,
        weighted_drawables: list[tuple[object, float, dict]],
    ) -> list[ScheduledOp]:
        if not weighted_drawables:
            return []

        total_weight = sum(max(0.05, float(w)) for _, w, _ in weighted_drawables) or 1.0
        cursor_t = 0.0
        self.ops = []

        for idx, (drawable, weight, meta) in enumerate(weighted_drawables):
            remaining_window = max(0.05, self.draw_window - cursor_t)
            remaining_weight = sum(max(0.05, float(w)) for _, w, _ in weighted_drawables[idx:]) or 1.0
            slot = remaining_window * (max(0.05, float(weight)) / remaining_weight)

            # Small natural pause between separate logical elements, never overlapping
            anim_dur = max(0.08, slot * 0.96)
            start_t = cursor_t
            end_t = min(self.draw_window, start_t + anim_dur)
            anim_dur = max(0.05, end_t - start_t)

            anim_type = str(meta.get("animation") or "draw").lower()
            pointer_cfg = {"color": self.pointer_color, "radius": self.pointer_radius}

            if isinstance(drawable, TimeDrivenDrawable):
                drawable.start_time = round(start_t, 4)
                drawable.duration = round(anim_dur, 4)
                scene.add(drawable.to_event(), drawable=drawable)
                has_ptr = False
            elif isinstance(drawable, Table):
                scene.add(
                    drawable.animate_by_row(
                        SketchAnimation,
                        start_time=round(start_t, 4),
                        total_duration=round(anim_dur, 4),
                        glowing_dot=pointer_cfg,
                    ),
                    drawable=drawable,
                )
                has_ptr = True
            elif anim_type == "fade":
                scene.add(
                    FadeInAnimation(start_time=round(start_t, 4), duration=round(anim_dur, 4)),
                    drawable=drawable,
                )
                has_ptr = False
            elif anim_type == "pop":
                scene.add(
                    PopAnimation(start_time=round(start_t, 4), duration=round(anim_dur, 4)),
                    drawable=drawable,
                )
                has_ptr = False
            else:
                scene.add(
                    SketchAnimation(
                        start_time=round(start_t, 4),
                        duration=round(anim_dur, 4),
                        glowing_dot=pointer_cfg,
                    ),
                    drawable=drawable,
                )
                has_ptr = True

            self.ops.append(
                ScheduledOp(
                    element_id=f"op_{idx}",
                    element_type=type(drawable).__name__,
                    start_time=round(start_t, 4),
                    duration=round(anim_dur, 4),
                    end_time=round(end_t, 4),
                    has_pointer=has_ptr,
                )
            )
            cursor_t = end_t

        return self.ops
