# Book diagrams

`src/*.mmd` are the Mermaid sources; `png/*.png` are rendered at 2x. File names follow the figure numbers in the book.
Re-render one diagram after editing it:

```bash
cd docs/book/diagrams
mmdc -i src/Figure_4.11_sequence_answer_item.mmd -o png/Figure_4.11_sequence_answer_item.png -s 2 -w 1200 -b white -c mermaid.json -p puppeteer.json
```
`mmdc` is `@mermaid-js/mermaid-cli` (a dev tool on the writer's machine, not a project dependency).
