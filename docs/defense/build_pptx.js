// Builds out/Smart_Portage_Defense.pptx from content.js (pptxgenjs, structured deck with theme + layouts).
//   node build_pptx.js
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const DECK = require('./content.js');

const SKILL_THEME = process.env.APPLY_THEME_JS; // optional: path to apply_theme.js
const PNG = path.join(__dirname, '..', 'book', 'diagrams', 'png');
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

const THEME = {
  name: 'Smart Portage',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1B2B2A', lt1: 'FFFFFF', dk2: '1F4E4C', lt2: 'EEF5F4',
    accent1: '2F7D7A', accent2: 'E39B3C', accent3: '5FA8A4', accent4: '8FB9B6', accent5: 'C9772A', accent6: '6B7C7B',
    hlink: '2F7D7A', folHlink: '1F4E4C',
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.title = 'Smart Portage - Graduation Defense';
pres.author = 'Smart Portage team';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const W = 13.333, H = 7.5, M = 0.6;

pres.defineSlideMaster({
  title: 'DARK', background: { color: HEX.dk2 },
  objects: [{ placeholder: { options: { name: 'title', type: 'title', x: M, y: 2.3, w: W - 2 * M, h: 1.4, fontSize: 44, bold: true, color: C.background1, align: 'left', valign: 'bottom' }, text: '' } }],
});
pres.defineSlideMaster({
  title: 'LIGHT', background: { color: HEX.lt1 },
  objects: [{ placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.4, w: W - 2 * M, h: 0.9, fontSize: 36, bold: true, color: C.text2, align: 'left', valign: 'middle' }, text: '' } }],
  slideNumber: { x: W - 1.1, y: H - 0.55, w: 0.6, h: 0.35, fontSize: 11, color: '6B7C7B', align: 'right' },
});

function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
function fitImage(slide, name, x, y, maxW, maxH, objectName) {
  const file = path.join(PNG, `${name}.png`);
  const { w, h } = pngSize(file);
  const s = Math.min(maxW / w, maxH / h);
  const iw = w * s, ih = h * s;
  slide.addImage({ path: file, x: x + (maxW - iw) / 2, y: y + (maxH - ih) / 2, w: iw, h: ih, objectName, altText: objectName });
}
const card = (slide, x, y, w, h, head, body, i) => {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: `card-${i}` });
  slide.addShape(pres.shapes.OVAL, { x: x + 0.3, y: y + 0.3, w: 0.62, h: 0.62, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: `dot-${i}` });
  slide.addText(String(i + 1), { x: x + 0.3, y: y + 0.3, w: 0.62, h: 0.62, fontSize: 18, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  slide.addText(head, { x: x + 0.3, y: y + 1.1, w: w - 0.6, h: 0.9, fontSize: 22, bold: true, color: C.text2, margin: 0, valign: 'top', isTextBox: true, fontFace: THEME.headFontFace });
  slide.addText(body, { x: x + 0.3, y: y + 2.05, w: w - 0.6, h: h - 2.3, fontSize: 16, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
};

let section = '';
const SECTION_OF = { title: 'Opening', problem: 'Problem', portage: 'Problem', solution: 'Solution', arch: 'Solution', isolation: 'Solution', catalog: 'Solution', engine: 'Solution', demo: 'Demo', numbers: 'Results', testing: 'Results', future: 'Closing', thanks: 'Closing' };

for (const s of DECK.slides) {
  const sec = SECTION_OF[s.id];
  if (sec !== section) { pres.addSection({ title: sec }); section = sec; }
  const dark = s.kind === 'title' || s.kind === 'end';
  const slide = pres.addSlide({ masterName: dark ? 'DARK' : 'LIGHT', sectionTitle: sec });
  slide.addNotes(`${s.notes}\n\nTime: ${s.minutes} min`);

  if (s.kind === 'title') {
    slide.addText(DECK.title, { placeholder: 'title' });
    slide.addText(DECK.subtitle, { x: M, y: 3.8, w: 9.6, h: 0.9, fontSize: 18, color: C.background2, italic: true, margin: 0, isTextBox: true });
    slide.addText(DECK.university + '  ·  ' + DECK.year, { x: M, y: 0.6, w: W - 2 * M, h: 0.5, fontSize: 14, color: C.accent4, margin: 0, isTextBox: true });
    slide.addText([
      { text: 'Supervised by  ', options: { bold: true, color: C.accent2 } },
      { text: DECK.supervisors.join('  ·  '), options: { color: C.background1 } },
    ], { x: M, y: 5.0, w: W - 2 * M, h: 0.5, fontSize: 15, margin: 0, isTextBox: true });
    slide.addText(DECK.team.join('  ·  '), { x: M, y: 5.6, w: W - 2 * M, h: 1.1, fontSize: 13, color: C.accent4, margin: 0, valign: 'top', isTextBox: true });
    continue;
  }
  if (s.kind === 'end') {
    slide.addText(s.title, { placeholder: 'title' });
    slide.addText(s.text, { x: M, y: 3.8, w: 8, h: 0.7, fontSize: 24, color: C.accent2, margin: 0, isTextBox: true });
    slide.addText('Supervised by ' + DECK.supervisors.join(', '), { x: M, y: 5.2, w: W - 2 * M, h: 0.5, fontSize: 15, color: C.background2, margin: 0, isTextBox: true });
    continue;
  }
  slide.addText(s.title, { placeholder: 'title' });
  const top = 1.55, bottom = H - 0.8;

  if (s.kind === 'stats') {
    const n = s.stats.length, gap = 0.35, w = (W - 2 * M - gap * (n - 1)) / n;
    const y = s.text ? 1.7 : 2.2;
    s.stats.forEach(([big, label], i) => {
      const x = M + i * (w + gap);
      slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 2.6, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: `stat-${i}` });
      slide.addText(big, { x: x + 0.25, y: y + 0.35, w: w - 0.5, h: 1.1, fontSize: big.length > 6 ? 40 : 54, bold: true, color: C.accent1, margin: 0, isTextBox: true, fontFace: THEME.headFontFace });
      slide.addText(label, { x: x + 0.25, y: y + 1.5, w: w - 0.5, h: 0.95, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
    });
    if (s.text) slide.addText(s.text, { x: M, y: 4.75, w: W - 2 * M, h: 1.6, fontSize: 18, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
  } else if (s.kind === 'cards') {
    const n = s.cards.length, gap = 0.3, w = (W - 2 * M - gap * (n - 1)) / n;
    s.cards.forEach(([head, body], i) => card(slide, M + i * (w + gap), top + 0.6, w, 3.6, head, body, i));
  } else if (s.kind === 'figure') {
    fitImage(slide, s.figure, M, top, W - 2 * M, 4.6, 'figure');
    slide.addText(s.caption, { x: M, y: 6.3, w: W - 2 * M, h: 0.45, fontSize: 15, italic: true, color: '6B7C7B', align: 'center', margin: 0, isTextBox: true });
  } else if (s.kind === 'split') {
    slide.addText(s.points.map((p, i) => ({ text: p, options: { bullet: true, breakLine: i < s.points.length - 1 } })),
      { x: M, y: top + 0.2, w: 6.1, h: bottom - top - 0.2, fontSize: 18, color: C.text1, paraSpaceAfter: 10, valign: 'top', isTextBox: true, margin: 0 });
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.0, y: top, w: W - 7.0 - M, h: bottom - top, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: 'figure-frame' });
    fitImage(slide, s.figure, 7.15, top + 0.15, W - 7.3 - M, bottom - top - 0.3, 'figure');
  } else if (s.kind === 'steps') {
    const n = s.steps.length, gap = 0.4, w = (W - 2 * M - gap * (n - 1)) / n, y = 2.4;
    s.steps.forEach(([head, body], i) => {
      const x = M + i * (w + gap);
      slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 3.2, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: `step-${i}` });
      slide.addText(`0${i + 1}`, { x: x + 0.3, y: y + 0.3, w: 1.2, h: 0.7, fontSize: 32, bold: true, color: C.accent2, margin: 0, isTextBox: true, fontFace: THEME.headFontFace });
      slide.addText(head, { x: x + 0.3, y: y + 1.1, w: w - 0.6, h: 0.6, fontSize: 22, bold: true, color: C.text2, margin: 0, isTextBox: true, fontFace: THEME.headFontFace });
      slide.addText(body, { x: x + 0.3, y: y + 1.75, w: w - 0.6, h: 1.3, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
      if (i < n - 1) slide.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.07, y: y + 1.4, w: 0.26, h: 0.4, fill: { color: C.accent3 }, line: { color: C.accent3 }, objectName: `arrow-${i}` });
    });
  }
}

(async () => {
  const file = path.join(OUT, 'Smart_Portage_Defense.pptx');
  await pres.writeFile({ fileName: file });
  if (SKILL_THEME) {
    const { applyTheme } = require(SKILL_THEME);
    await applyTheme(file, THEME);
  }
  console.log('written', file);
})();
