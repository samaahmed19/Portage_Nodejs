#!/usr/bin/env bash
# Regenerates every diagram (draw.io + SVG + PNG), checks them against the code and rebuilds the explanation page.
# Needs: python3 with Pillow, graphviz (dot), librsvg (rsvg-convert). FLUTTER_DIR points at the Flutter repo for the check.
set -euo pipefail
cd "$(dirname "$0")"
python3 schema_from_sql.py ../../../migrations > schema.json
for f in d_usecase d_erd d_class d_seq d_state d_activity d_arch d_solid; do python3 "$f.py"; done
python3 verify.py
python3 make_page.py
python3 combine.py
