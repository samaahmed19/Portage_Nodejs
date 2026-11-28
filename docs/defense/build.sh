#!/usr/bin/env bash
# Builds the defense deck (pptx, pdf, html) and the Arabic presenting guide from content.js, guide_extra.js, _qa_data.js.
# Optional: APPLY_THEME_JS=/path/to/apply_theme.js to write the theme colors into the pptx.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
python3 ../site/gen.py >/dev/null   # refresh viva.json
node -e "const q=require('../site/viva.json');require('fs').writeFileSync('_qa_data.js','// generated from docs/site/viva.py\nconst QA = '+JSON.stringify(q,null,0)+';\nif (typeof module !== \"undefined\") module.exports = QA;\n')"
node build_pptx.js
node build_html.js
(cd out && soffice --headless --convert-to pdf Smart_Portage_Defense.pptx >/dev/null 2>&1)
ls -la out
