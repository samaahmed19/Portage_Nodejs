# Book diagrams

Since 2026-12-16 the book's figures come from `docs/diagrams` (53 diagrams drawn from the code, checked by `docs/diagrams/sources/verify.py`).
`png/Figure_4.NN_<name>.png` are copies of `docs/diagrams/png/<name>.png`, numbered in the order they appear in chapter 4
(`docs/book/src/04-analysis.md`). Only `Figure_4.01_incremental_process_model` is still drawn from Mermaid.

`src/*.mmd` are the old Mermaid sources of the phase-6 figures, kept for history; they are no longer used by the book.

After changing a diagram: run `docs/diagrams/sources/build_all.sh`, copy the PNG over its `Figure_4.NN_` name here, then `docs/book/tools/build.sh`.
