import json
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from render_handanim_scene import build_drawables, render_scene

TOPICS = [
    ("01_human_brain", "Human Brain Anatomy", "diagram_with_notes", "human_brain",
     "The human brain controls thinking in the cerebrum and balance in the cerebellum.",
     ["Cerebrum controls reasoning & memory.", "Cerebellum coordinates balance & posture.", "Brainstem regulates vital functions."]),
    ("02_neural_network", "Artificial Neural Network", "diagram_with_notes", "neural_network",
     "A neural network processes inputs through hidden layers to produce predictions.",
     ["Input layer receives raw features.", "Hidden layers extract patterns.", "Output layer predicts results."]),
    ("03_cpu", "CPU Architecture", "diagram_with_notes", "cpu",
     "The CPU executes instructions using the Control Unit, ALU, and Registers.",
     ["Control Unit fetches & decodes instructions.", "ALU performs arithmetic & logic.", "Registers hold fast temporary data."]),
    ("04_transformer", "Transformer Architecture", "architecture", "transformer",
     "Transformers use multi-head self-attention and feed-forward layers to model sequences.",
     ["Tokens + positional encodings enter.", "Self-attention weighs token relationships."]),
    ("05_electric_circuit", "Ohm's Law & Electric Circuit", "diagram_with_notes", "electric_circuit",
     "In a closed circuit, voltage drives current through a resistor and load.",
     ["Battery supplies potential difference (V).", "Resistor limits current flow (I = V / R).", "Closed loop enables steady current."]),
    ("06_database", "Database Architecture", "diagram_with_notes", "database",
     "A relational database organizes records into tables and indexes for fast queries.",
     ["Tables store structured rows & columns.", "Indexes accelerate B-tree lookups.", "ACID guarantees reliable transactions."]),
    ("07_bst", "Binary Search Tree", "diagram_with_notes", "binary_search_tree",
     "A binary search tree keeps smaller keys on the left and larger keys on the right.",
     ["Left subtree < node key.", "Right subtree > node key.", "Average search takes O(log n) time."]),
    ("08_photosynthesis", "Photosynthesis Process", "diagram_with_notes", "photosynthesis",
     "Plants convert sunlight, water, and carbon dioxide into glucose and oxygen.",
     ["Chloroplasts capture light energy.", "CO2 and water react inside leaves.", "Produces glucose and releases oxygen."]),
    ("09_interest", "Simple vs Compound Interest", "comparison", "quadratic_graph",
     "Compound interest grows exponentially because interest earns interest over time.",
     ["Simple: I = P * r * t (linear growth).", "Compound: A = P(1 + r)^t (exponential)."]),
    ("10_quadratic", "Quadratic Equation Graph", "math_explanation", "quadratic_graph",
     "A quadratic function y = x squared forms a symmetric U-shaped parabola.",
     ["Vertex is at the minimum (0, 0).", "Symmetric around the y-axis.", "Grows faster as |x| increases."]),
    ("11_water_cycle", "The Water Cycle", "diagram_with_notes", "water_cycle",
     "Solar heat evaporates ocean water, which condenses into clouds and falls as rain.",
     ["Evaporation: sun heats surface water.", "Condensation: vapor forms clouds.", "Precipitation returns water to Earth."]),
    ("12_client_server", "Client-Server Architecture", "architecture", "client_server",
     "A client sends an HTTP request to a server, which processes and returns a response.",
     ["Client initiates request; server responds."]),
    ("13_linked_list", "Linked List Data Structure", "diagram_with_notes", "linked_list",
     "Each node in a linked list stores data and a pointer to the next node.",
     ["HEAD points to the first node.", "Each node links to the next node.", "Last node points to NULL."]),
    ("14_newtons_laws", "Projectile & Newton's Laws", "diagram_with_notes", "projectile_motion",
     "Gravity pulls a projectile downward while horizontal inertia keeps it moving forward.",
     ["Initial velocity v0 launches the object.", "Gravity curves the path into a parabola.", "Peak occurs when vertical velocity is zero."]),
    ("15_ml_workflow", "Machine Learning Pipeline", "diagram_with_notes", "transformer",
     "An ML pipeline transforms raw data into trained models and predictions.",
     ["Preprocess & clean raw datasets.", "Train model on labeled features.", "Evaluate accuracy and deploy."]),
]


def main():
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("public/temp/handanim_15_test")
    out_dir.mkdir(parents=True, exist_ok=True)

    render_samples = {"01_human_brain", "02_neural_network", "05_electric_circuit"}
    for slug, title, layout, ill_name, narration, bullets in TOPICS:
        spec = {
            "duration": 5.0,
            "narration": narration,
            "animation": "zoomIn",
            "visualSpec": {
                "title": title,
                "layout": layout,
                "elements": [
                    {"type": "illustration", "name": ill_name, "x": 50, "y": 148, "width": 650, "height": 420, "startTime": 0.4, "duration": 2.4},
                    {"type": "bullets", "items": bullets, "x": 740, "y": 180, "width": 490, "startTime": 2.2, "duration": 2.0},
                ],
            },
        }
        drawables = build_drawables(spec, 5.0)
        assert len(drawables) >= 3, f"{slug} produced too few drawables: {len(drawables)}"
        print(f"[PASS] {slug}: {len(drawables)} drawables")

        if slug in render_samples:
            spec_path = out_dir / f"{slug}.json"
            mp4_path = out_dir / f"{slug}.mp4"
            spec_path.write_text(json.dumps(spec, indent=2), encoding="utf-8")
            render_scene(str(spec_path), str(mp4_path))
            print(f"[RENDERED] {mp4_path} ({mp4_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
