import json
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from handanim_engine import ensure_handwriting_fonts
from render_handanim_scene import build_scene_and_schedule, render_scene


def test_kalam_font_loaded():
    reg, bld = ensure_handwriting_fonts()
    assert reg == "kalam_regular", f"Expected kalam_regular, got {reg}"
    assert bld == "kalam_bold", f"Expected kalam_bold, got {bld}"
    print("[PASS] Kalam Regular & Bold fonts loaded")


def test_single_pointer_and_non_overlapping_schedule(spec: dict, name: str):
    scene, ops, duration, draw_window = build_scene_and_schedule(spec)
    assert len(ops) >= 4, f"{name}: too few scheduled ops ({len(ops)})"

    # 1. Verify strictly non-overlapping intervals
    for i in range(len(ops) - 1):
        assert ops[i].end_time <= ops[i + 1].start_time + 1e-6, (
            f"{name}: overlapping ops {ops[i]} and {ops[i + 1]}"
        )
    assert ops[-1].end_time <= draw_window + 1e-4, f"{name}: exceeded draw_window"
    assert draw_window < duration, f"{name}: no study hold at end"

    # 2. Sample 200 timestamps across [0, duration] and verify <= 1 active op & <= 1 pointer
    max_active_ops = 0
    max_active_ptrs = 0
    for step in range(201):
        t = (step / 200.0) * duration
        active = [op for op in ops if op.start_time <= t < op.end_time]
        active_ptrs = [op for op in active if op.has_pointer]
        max_active_ops = max(max_active_ops, len(active))
        max_active_ptrs = max(max_active_ptrs, len(active_ptrs))

    assert max_active_ops == 1, f"{name}: max_active_ops={max_active_ops} (expected 1)"
    assert max_active_ptrs == 1, f"{name}: max_active_ptrs={max_active_ptrs} (expected 1)"
    print(f"[PASS] {name}: {len(ops)} ops, max_active_ops=1, max_active_ptrs=1, ends at {ops[-1].end_time:.2f}s / {duration:.2f}s")


def main():
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("public/temp/wb_kalam_test")
    out_dir.mkdir(parents=True, exist_ok=True)

    test_kalam_font_loaded()

    chirality_spec = {
        "duration": 7.0,
        "narration": "A chiral carbon atom bonds to four different groups in 3D tetrahedral geometry, shown with solid wedges and dashed bonds.",
        "animation": "zoomIn",
        "visualSpec": {
            "title": "Molecular Chirality",
            "layout": "diagram_with_notes",
            "elements": [
                {"type": "illustration", "name": "chirality"},
                {"type": "text", "text": "Asymmetric carbon bonded to 4 distinct groups.", "color": "BLUE"},
                {"type": "bullets", "items": [
                    "Solid wedge: bond points toward viewer.",
                    "Dashed bond: points away from viewer.",
                    "4 unique groups create handedness.",
                ]},
                {"type": "highlight", "role": "takeaway", "text": "Key Takeaway: 4 different substituents make a carbon chiral."},
            ],
        },
    }

    enantiomers_spec = {
        "duration": 7.0,
        "narration": "Enantiomers are non-superimposable mirror images of a chiral molecule.",
        "animation": "zoomIn",
        "visualSpec": {
            "title": "Enantiomers: Mirror Images",
            "layout": "diagram_with_notes",
            "elements": [
                {"type": "illustration", "name": "enantiomers"},
                {"type": "text", "text": "Pair of mirror-image stereoisomers.", "color": "BLUE"},
                {"type": "bullets", "items": [
                    "Exact mirror reflections across the plane.",
                    "Cannot be rotated to overlap identically.",
                    "Labeled (R) and (S) configurations.",
                ]},
                {"type": "highlight", "role": "takeaway", "text": "Key Takeaway: Non-superimposable mirror images are enantiomers."},
            ],
        },
    }

    test_single_pointer_and_non_overlapping_schedule(chirality_spec, "chirality")
    test_single_pointer_and_non_overlapping_schedule(enantiomers_spec, "enantiomers")

    sp = out_dir / "chirality_kalam.json"
    mp4 = out_dir / "chirality_kalam.mp4"
    sp.write_text(json.dumps(chirality_spec, indent=2), encoding="utf-8")
    render_scene(str(sp), str(mp4))
    print(f"[RENDERED] {mp4} ({mp4.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
