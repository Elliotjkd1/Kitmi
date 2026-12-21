"""Offline subset for the December 2026 reference only. No live availability."""
import json
from pathlib import Path
from collections import Counter
rows = json.loads((Path(__file__).parent / "data/catalog.json").read_text(encoding="utf8"))
elements = {(r["rebrickablePart"], r["ldrawColor"]): r["elementId"] for r in rows}
inv = Counter({(r["rebrickablePart"], r["ldrawColor"]): int(r["observedInSets"]) for r in rows})
def ids(part, color):
    e = elements.get((part,color))
    return [] if e is None else [e]
