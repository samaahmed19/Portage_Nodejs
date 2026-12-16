// Builds the Smart Portage graduation book (DOCX) from docs/book/src/*.md and docs/book/diagrams/png.
//   node build_book.js [pages.json]
// Format follows the October 6 University template: Letter, 1-inch margins, Times New Roman, double page border,
// a divider page before every front-matter section and chapter, Roman numbers before Chapter One, Arabic after.
// Pass 1 writes placeholder page numbers; build.sh converts to PDF, finds the real pages and runs pass 2.
const fs = require('fs');
const path = require('path');
const d = require('docx');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, PageBreak, Footer, Header, PageNumber, NumberFormat, BorderStyle, PageBorderDisplay, PageBorderOffsetFrom,
  PositionalTab, PositionalTabAlignment, PositionalTabLeader, PositionalTabRelativeTo, LevelFormat, Bookmark, VerticalAlign,
  TableLayoutType,
} = d;

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const PNG = path.join(ROOT, 'diagrams', 'png');
const ASSETS = process.env.BOOK_ASSETS || '/home/claude/book-src/assets';
// BOOK_PART=ch23 builds the separate file of Chapters Two and Three (same sources, same formatting).
const PART = process.env.BOOK_PART === 'ch23' ? 'ch23' : 'book';
const OUT_NAME = PART === 'ch23' ? 'Smart_Portage_Ch2_Ch3' : 'Smart_Portage_Book';
const pages = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : {};

const FONT = 'Times New Roman';
const BODY = 24; // half-points: 12 pt
const NAVY = '1F3864';
const CONTENT_W = 9360; // 6.5 in in DXA

// ---------- text helpers ----------
function runs(text, opts = {}) {
  // **bold** and `code` inside a paragraph
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, size: opts.size || BODY, bold: opts.bold, italics: opts.italics, color: opts.color }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), font: FONT, size: opts.size || BODY, bold: true, italics: opts.italics, color: opts.color }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: 'Courier New', size: (opts.size || BODY) - 3, color: opts.color }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, size: opts.size || BODY, bold: opts.bold, italics: opts.italics, color: opts.color }));
  return out;
}
const para = (text, o = {}) => new Paragraph({
  children: runs(text, o), alignment: o.align ?? AlignmentType.JUSTIFIED,
  spacing: { after: o.after ?? 120, before: o.before ?? 0, line: o.line ?? 276 }, keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore,
  indent: o.indent,
});
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

let bmCounter = 0;
const bmId = () => `_bm${++bmCounter}`;

// ---------- collected lists for TOC / figures / tables ----------
const toc = []; // {level, text, key}
const figs = []; // {text, key}
const tabs = [];
const pageOf = (key) => (pages[key] != null ? String(pages[key]) : '00');

function tocLine(text, num, level) {
  return new Paragraph({
    spacing: { after: 40, line: 260 },
    indent: { left: (level - 1) * 360, right: 360 },
    tabStops: [{ type: d.TabStopType.RIGHT, position: CONTENT_W, leader: 'dot' }],
    children: [
      new TextRun({ text, font: FONT, size: level === 1 ? 23 : 22, bold: level === 1 }),
      new TextRun({ children: [new d.Tab()], font: FONT, size: 22 }),
      new TextRun({ text: num, font: FONT, size: 22, bold: level === 1 }),
    ],
  });
}

// ---------- divider page (template: big title alone on a page) ----------
const dividerSpacer = [];
function dividerWithSpacer(...a) { const p = divider(...a); return [dividerSpacer.pop(), p]; }
function divider(title, level1Text, key) {
  const id = bmId();
  if (level1Text) toc.push({ level: 1, text: level1Text, key, find: title.replace('\n', ' ') });
  // An empty spacer paragraph first: space *before* is dropped at the top of a page, space *after* is kept.
  dividerSpacer.push(new Paragraph({ pageBreakBefore: true, spacing: { before: 0, after: 4600 }, children: [] }));
  return new Paragraph({
    heading: level1Text ? HeadingLevel.HEADING_1 : undefined,
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 0 },
    children: [new Bookmark({ id, children: title.split('\n').map((t, i) => new TextRun({ text: t, font: FONT, size: 80, bold: true, break: i ? 1 : 0 })) })],
  });
}

// ---------- tables ----------
function table(caption, rows, chap, counters) {
  counters.tab++;
  const label = `Table ${chap}.${counters.tab}: ${caption}`;
  const key = `tab:${chap}.${counters.tab}`;
  tabs.push({ text: label, key });
  const cols = rows[0].length;
  // column widths from the longest text in each column (bounded)
  const lens = Array.from({ length: cols }, (_, c) => Math.min(60, Math.max(6, ...rows.map((r) => (r[c] || '').length))));
  const sum = lens.reduce((a, b) => a + b, 0);
  const widths = lens.map((l) => Math.floor((l / sum) * CONTENT_W));
  // No body cell may break inside a word (e.g. "T-54", "Written"): each column is at least as wide as its
  // longest word; the width this takes is given back by the columns that have room above their own minimum.
  const word = (t) => Math.max(0, ...String(t || '').replace(/[*`]/g, '').split(/\s+/).map((w) => w.length));
  const mins = Array.from({ length: cols }, (_, c) => Math.min(2400, Math.max(...rows.map((r) => word(r[c]))) * 100 + 220));
  for (let pass = 0; pass < 3; pass++) {
    let need = 0;
    widths.forEach((w, c) => { if (w < mins[c]) { need += mins[c] - w; widths[c] = mins[c]; } });
    if (!need) break;
    const room = widths.map((w, c) => Math.max(0, w - mins[c]));
    const total = room.reduce((a, b) => a + b, 0);
    if (!total) break;
    widths.forEach((w, c) => { widths[c] = Math.floor(w - (room[c] / total) * need); });
  }
  widths[cols - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
  const small = cols >= 5 ? 18 : 20;
  const border = { style: BorderStyle.SINGLE, size: 4, color: '8EA0BF' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const t = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: i === 0,
      cantSplit: true,
      children: r.map((cell, c) => new TableCell({
        width: { size: widths[c], type: WidthType.DXA },
        borders,
        shading: i === 0 ? { type: ShadingType.CLEAR, color: 'auto', fill: NAVY } : i % 2 === 0 ? { type: ShadingType.CLEAR, color: 'auto', fill: 'EEF2F8' } : undefined,
        margins: { top: 50, bottom: 50, left: 90, right: 90 },
        verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ spacing: { after: 0, line: 240 }, children: runs(cell, { size: small, bold: i === 0, color: i === 0 ? 'FFFFFF' : undefined }) })],
      })),
    })),
  });
  const cap = new Paragraph({
    keepNext: true, alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 },
    children: [new Bookmark({ id: bmId(), children: [new TextRun({ text: label, font: FONT, size: 21, bold: true })] })],
  });
  return [cap, t, new Paragraph({ spacing: { after: 120 }, children: [] })];
}

// ---------- figures ----------
function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function figure(name, caption, chap, counters) {
  counters.fig++;
  const label = `Fig. ${chap}.${counters.fig}: ${caption}`;
  const key = `fig:${chap}.${counters.fig}`;
  figs.push({ text: label, key });
  const file = path.join(PNG, `${name}.png`);
  const { w, h } = pngSize(file);
  const maxW = 624, maxH = 760; // px at 96 dpi: 6.5 in x 7.9 in
  const s = Math.min(maxW / w, maxH / h, 1);
  return [
    new Paragraph({ keepNext: true, alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: Math.round(w * s), height: Math.round(h * s) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new Bookmark({ id: bmId(), children: [new TextRun({ text: label, font: FONT, size: 21, italics: true })] })] }),
  ];
}

// ---------- markdown-ish source ----------
const ORD = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
function apiRows() {
  const rows = JSON.parse(fs.readFileSync(path.join(SRC, 'api_routes.json'), 'utf8'));
  return [['Method', 'Path', 'Access'], ...rows.map((r) => [r[0], '`' + r[1] + '`', r[2]])];
}
function renderSource(text, state) {
  const out = [];
  const lines = text.split('\n');
  let i = 0;
  let bullets = [];
  const flushBullets = () => {
    for (const b of bullets) out.push(new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing: { after: 60, line: 276 }, alignment: AlignmentType.JUSTIFIED, children: runs(b) }));
    bullets = [];
  };
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('- ')) { bullets.push(line.slice(2)); i++; continue; }
    flushBullets();
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('# ')) {
      const [left, right] = line.slice(2).split('|').map((s) => s.trim());
      const m = /^Chapter (\w+)$/.exec(left);
      if (m) {
        state.chap = ORD.indexOf(m[1]);
        state.counters = { fig: 0, tab: 0 };
        const key = `h1:${left}`;
        out.push(...dividerWithSpacer(`${left}\n“${right}”`, `Chapter ${state.chap}: ${right}`, key));
        out.push(new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: left, font: FONT, size: 44, bold: true })] }));
        out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: right, font: FONT, size: 32, bold: true })] }));
      } else {
        // References / Appendix X
        const title = right ? `${left}: ${right}` : left;
        state.chap = left.startsWith('Appendix') ? left.split(' ')[1] : 'R';
        state.counters = { fig: 0, tab: 0 };
        out.push(...dividerWithSpacer(right ? `${left}\n${right}` : left, title, `h1:${title}`));
        out.push(new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: title, font: FONT, size: 36, bold: true })] }));
      }
      i++; continue;
    }
    if (line.startsWith('## ') || line.startsWith('### ')) {
      const lvl = line.startsWith('### ') ? 3 : 2;
      const t = line.replace(/^#+ /, '');
      toc.push({ level: lvl, text: t, key: `h${lvl}:${t}` });
      out.push(new Paragraph({
        heading: lvl === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3, keepNext: true,
        spacing: { before: lvl === 2 ? 300 : 200, after: 120 },
        children: [new Bookmark({ id: bmId(), children: [new TextRun({ text: t, font: FONT, size: lvl === 2 ? 30 : 26, bold: true, color: lvl === 2 ? NAVY : undefined })] })],
      }));
      i++; continue;
    }
    if (line.startsWith('FIG: ')) {
      const [name, cap] = line.slice(5).split('|').map((s) => s.trim());
      out.push(...figure(name, cap, state.chap, state.counters));
      i++; continue;
    }
    if (line.startsWith('TABLE: ')) {
      const cap = line.slice(7).trim();
      i++;
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
        i++;
      }
      out.push(...table(cap, rows, state.chap, state.counters));
      continue;
    }
    if (line.trim() === 'APPENDIX_API') {
      out.push(...table(`API routes (${apiRows().length - 1})`, apiRows(), state.chap, state.counters));
      i++; continue;
    }
    if (line.startsWith('```')) {
      i++;
      const code = [];
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++;
      out.push(new Paragraph({
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' }, spacing: { before: 80, after: 160, line: 240 },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: NAVY, space: 6 } },
        children: code.map((c, k) => new TextRun({ text: c, font: 'Courier New', size: 18, break: k ? 1 : 0 })),
      }));
      continue;
    }
    if (/^\[\d+\]/.test(line)) { // reference
      out.push(new Paragraph({ spacing: { after: 100, line: 260 }, indent: { left: 540, hanging: 540 }, children: runs(line, { size: 22 }) }));
      i++; continue;
    }
    out.push(para(line));
    i++;
  }
  flushBullets();
  return out;
}

// ---------- front matter ----------
const cover = JSON.parse(fs.readFileSync(path.join(SRC, 'cover.json'), 'utf8'));
function coverPage() {
  const logo = (f, w, h) => new ImageRun({ type: f.endsWith('png') ? 'png' : 'jpg', data: fs.readFileSync(path.join(ASSETS, f)), transformation: { width: w, height: h } });
  const nb = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const noBorders = { top: nb, bottom: nb, left: nb, right: nb, insideHorizontal: nb, insideVertical: nb };
  const logos = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [4680, 4680], borders: noBorders,
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: 4680, type: WidthType.DXA }, borders: noBorders, children: [new Paragraph({ children: [logo('image1.png', 100, 102)] })] }),
      new TableCell({ width: { size: 4680, type: WidthType.DXA }, borders: noBorders, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [logo('image2.jpeg', 110, 97)] })] }),
    ] })],
  });
  const c = (t, size, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 80, before: o.before ?? 0 }, children: [new TextRun({ text: t, font: FONT, size, bold: o.bold !== false, italics: o.italics })] });
  const tw = [600, 4600, 1900, 2260];
  const bd = { style: BorderStyle.SINGLE, size: 4, color: '8EA0BF' };
  const bds = { top: bd, bottom: bd, left: bd, right: bd };
  const cell = (t, w, head) => new TableCell({ width: { size: w, type: WidthType.DXA }, borders: bds, margins: { top: 30, bottom: 30, left: 80, right: 80 },
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: NAVY } : undefined,
    children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [new TextRun({ text: t, font: FONT, size: 21, bold: head, color: head ? 'FFFFFF' : undefined })] })] });
  const team = new Table({
    width: { size: 9360, type: WidthType.DXA }, columnWidths: tw,
    rows: [new TableRow({ children: ['No.', 'Name', 'ID', 'Department'].map((t, k) => cell(t, tw[k], true)) }),
      ...cover.team.map((m, k) => new TableRow({ children: [String(k + 1), m.name, m.id, m.dept].map((t, j) => cell(t, tw[j])) }))],
  });
  return [
    logos,
    c(cover.university, 30, { before: 120 }),
    c(cover.faculty, 24, { after: 200 }),
    c('Graduation Project', 32, { after: 160 }),
    c(cover.title, 44, { after: 60 }),
    c(PART === 'ch23' ? 'Chapter Two: Literature Review · Chapter Three: Market Research' : cover.subtitle, 24, { bold: false, italics: true, after: 240 }),
    c('Prepared by', 26, { after: 100 }),
    team,
    c('Supervised by', 26, { before: 260 }),
    c(cover.supervisor, 26, { bold: false }),
    c('Co-Supervised by', 26, { before: 120 }),
    ...cover.coSupervisors.map((s) => c(s, 26, { bold: false, after: 40 })),
    c(cover.year, 28, { before: 240 }),
  ];
}

function frontMatter() {
  const fm = JSON.parse(fs.readFileSync(path.join(SRC, 'front.json'), 'utf8'));
  const out = [];
  const sectionTitle = (t) => new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: t, font: FONT, size: 36, bold: true })] });
  if (PART === 'ch23') {
    out.push(...dividerWithSpacer('Table of Contents', 'Table of Contents', 'fm:toc'));
    out.push(sectionTitle('Table of Contents'));
    out.push({ __placeholder: 'TOC' });
    out.push(...dividerWithSpacer('List of Tables', 'List of Tables', 'fm:lot'));
    out.push(sectionTitle('List of Tables'));
    out.push({ __placeholder: 'LOT' });
    return out;
  }
  // Acknowledgment
  out.push(...dividerWithSpacer('Acknowledgment', 'Acknowledgment', 'fm:ack'));
  out.push(sectionTitle('Acknowledgment'));
  fm.acknowledgment.forEach((p) => out.push(para(p, { after: 160 })));
  // Table of contents (filled in pass 2)
  out.push(...dividerWithSpacer('Table of Contents', 'Table of Contents', 'fm:toc'));
  out.push(sectionTitle('Table of Contents'));
  out.push({ __placeholder: 'TOC' });
  // Abstract
  out.push(...dividerWithSpacer('Abstract', 'Abstract', 'fm:abstract'));
  out.push(sectionTitle('Abstract'));
  fm.abstract.forEach((p) => out.push(para(p, { after: 160 })));
  out.push(para(`**Keywords:** ${fm.keywords}`, { before: 120 }));
  // Abbreviations
  out.push(...dividerWithSpacer('List of Abbreviations', 'List of Abbreviations', 'fm:abbr'));
  out.push(sectionTitle('List of Abbreviations'));
  fm.abbreviations.forEach(([a, b]) => out.push(new Paragraph({ spacing: { after: 60 }, tabStops: [{ type: 'left', position: 1800 }], children: [new TextRun({ text: a, font: FONT, size: 23, bold: true }), new TextRun({ text: `\t${b}`, font: FONT, size: 23 })] })));
  // Lists of figures and tables
  out.push(...dividerWithSpacer('List of Figures', 'List of Figures', 'fm:lof'));
  out.push(sectionTitle('List of Figures'));
  out.push({ __placeholder: 'LOF' });
  out.push(...dividerWithSpacer('List of Tables', 'List of Tables', 'fm:lot'));
  out.push(sectionTitle('List of Tables'));
  out.push({ __placeholder: 'LOT' });
  return out;
}

// ---------- assemble ----------
const state = { chap: 0, counters: { fig: 0, tab: 0 } };
const front = frontMatter();
const body = [];
if (PART === 'ch23') {
  // Chapters Two and Three, then only the references they cite (numbers kept as in the book).
  const ch23 = fs.readFileSync(path.join(SRC, '02-lit-market.md'), 'utf8');
  const cited = new Set([...ch23.matchAll(/\[(\d+)\]/g)].map((m) => m[1]));
  const last = fs.readFileSync(path.join(SRC, '06-test-end.md'), 'utf8');
  const refs = last.slice(last.indexOf('# References'), last.indexOf('# Appendix A')).split('\n')
    .filter((l) => !/^\[\d+\]/.test(l) || cited.has(/^\[(\d+)\]/.exec(l)[1])).join('\n');
  body.push(...renderSource(ch23, state), ...renderSource(refs, state));
} else {
  for (const f of fs.readdirSync(SRC).filter((f) => f.endsWith('.md')).sort()) body.push(...renderSource(fs.readFileSync(path.join(SRC, f), 'utf8'), state));
}

// front matter entries go first in the TOC (they were pushed first)
const fill = (arr) => arr.flatMap((x) => {
  if (!x || !x.__placeholder) return [x];
  if (x.__placeholder === 'TOC') return toc.map((t) => tocLine(t.text, pageOf(t.key), t.level));
  if (x.__placeholder === 'LOF') return figs.map((t) => tocLine(t.text, pageOf(t.key), 2));
  return tabs.map((t) => tocLine(t.text, pageOf(t.key), 2));
});

const pageProps = {
  page: {
    size: { width: 12240, height: 15840 },
    margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 720, footer: 720 },
    borders: {
      pageBorderTop: { style: BorderStyle.DOUBLE, size: 4, color: 'auto', space: 24 },
      pageBorderBottom: { style: BorderStyle.DOUBLE, size: 4, color: 'auto', space: 24 },
      pageBorderLeft: { style: BorderStyle.DOUBLE, size: 4, color: 'auto', space: 24 },
      pageBorderRight: { style: BorderStyle.DOUBLE, size: 4, color: 'auto', space: 24 },
      pageBorders: { display: PageBorderDisplay.ALL_PAGES, offsetFrom: PageBorderOffsetFrom.PAGE },
    },
  },
};
// The running title sits in the footer with the page number (no header): it leaves the top of each page to the chapter text.
const footer = () => new Footer({ children: [new Paragraph({ tabStops: [{ type: d.TabStopType.RIGHT, position: CONTENT_W }], border: { top: { style: BorderStyle.SINGLE, size: 4, color: '8EA0BF', space: 4 } }, children: [new TextRun({ text: 'Graduation Project 2026 / 2027 | Trisomy (Smart Portage)', font: FONT, size: 18, italics: true, color: '555555' }), new TextRun({ text: '\t', font: FONT, size: 18 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] });

const doc = new Document({
  creator: 'Smart Portage team', title: PART === 'ch23' ? 'Smart Portage - Chapters Two and Three' : 'Smart Portage - Graduation Project Book',
  styles: {
    default: { document: { run: { font: FONT, size: BODY } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 80, bold: true }, paragraph: { spacing: { before: 0, after: 0 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 30, bold: true }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 26, bold: true }, paragraph: { spacing: { before: 200, after: 120 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [
    { properties: { ...pageProps }, children: coverPage() },
    { properties: { ...pageProps, page: { ...pageProps.page, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } } }, footers: { default: footer() }, children: fill(front) },
    { properties: { ...pageProps, page: { ...pageProps.page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } }, footers: { default: footer() }, children: body },
  ],
});

// headings/captions to locate in the PDF (pass 1 -> pages.json)
const locate = [
  ...toc.map((t) => ({ key: t.key, find: t.find || t.text, mode: t.level === 1 ? 'divider' : 'line' })),
  ...figs.map((f) => ({ key: f.key, find: f.text, mode: 'line' })),
  ...tabs.map((f) => ({ key: f.key, find: f.text, mode: 'line' })),
];
fs.writeFileSync(path.join(__dirname, 'out', PART === 'ch23' ? 'locate_ch23.json' : 'locate.json'), JSON.stringify(locate, null, 1));
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(path.join(__dirname, 'out', `${OUT_NAME}.docx`), buf);
  console.log(`docx written: ${toc.length} headings, ${figs.length} figures, ${tabs.length} tables`);
});
