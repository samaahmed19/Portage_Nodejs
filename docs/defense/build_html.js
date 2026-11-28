// Builds out/Smart_Portage_Defense.html (self-contained slides) and out/Presenting_Guide_AR.html (Arabic guide)
// from content.js, guide_extra.js and _qa_data.js.   node build_html.js
const fs = require('fs');
const path = require('path');
const DECK = require('./content.js');
const GUIDE = require('./guide_extra.js');
const QA = require('./_qa_data.js');
const OUT = path.join(__dirname, 'out');
const PNG = path.join(__dirname, '..', 'book', 'diagrams', 'png');
fs.mkdirSync(OUT, { recursive: true });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = (name) => `data:image/png;base64,${fs.readFileSync(path.join(PNG, name + '.png')).toString('base64')}`;

// ---------------- slides ----------------
function slideHtml(s, i) {
  const n = `<div class="num">${i + 1}</div>`;
  if (s.kind === 'title') return `<section class="dark"><p class="uni">${esc(DECK.university)} · ${esc(DECK.year)}</p><h1>${esc(DECK.title)}</h1><p class="sub">${esc(DECK.subtitle)}</p><p class="sup"><b>Supervised by</b> ${DECK.supervisors.map(esc).join(' · ')}</p><p class="team">${DECK.team.map(esc).join(' · ')}</p></section>`;
  if (s.kind === 'end') return `<section class="dark"><h1>${esc(s.title)}</h1><p class="accent">${esc(s.text)}</p><p class="sup">Supervised by ${DECK.supervisors.map(esc).join(', ')}</p></section>`;
  let body = '';
  if (s.kind === 'stats') body = `<div class="grid g${s.stats.length}">${s.stats.map(([b, l]) => `<div class="box"><div class="big">${esc(b)}</div><div>${esc(l)}</div></div>`).join('')}</div>${s.text ? `<p class="lead">${esc(s.text)}</p>` : ''}`;
  if (s.kind === 'cards') body = `<div class="grid g${s.cards.length}">${s.cards.map(([h, b], k) => `<div class="box"><span class="dot">${k + 1}</span><h3>${esc(h)}</h3><p>${esc(b)}</p></div>`).join('')}</div>`;
  if (s.kind === 'steps') body = `<div class="grid g${s.steps.length}">${s.steps.map(([h, b], k) => `<div class="box"><div class="stepn">0${k + 1}</div><h3>${esc(h)}</h3><p>${esc(b)}</p></div>`).join('')}</div>`;
  if (s.kind === 'figure') body = `<figure><img src="${img(s.figure)}" alt="${esc(s.caption)}"><figcaption>${esc(s.caption)}</figcaption></figure>`;
  if (s.kind === 'split') body = `<div class="split"><ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><div class="frame"><img src="${img(s.figure)}" alt="${esc(s.title)}"></div></div>`;
  return `<section><h2>${esc(s.title)}</h2>${body}${n}</section>`;
}
const slidesDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(DECK.title)} · Defense</title>
<style>
:root{--pri:#2F7D7A;--dk:#1F4E4C;--lt:#EEF5F4;--acc:#E39B3C;--fg:#1B2B2A}
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0e1514;font-family:Calibri,Carlito,Arial,sans-serif}
.deck{position:relative;width:100vw;height:100vh;overflow:hidden}
section{position:absolute;inset:0;margin:auto;width:min(100vw,177.78vh);height:min(56.25vw,100vh);background:#fff;color:var(--fg);padding:4.5% 4.5% 3%;display:none;font-size:min(1.6vw,2.85vh)}
section.on{display:block}section.dark{background:var(--dk);color:#fff}
h1{font-family:Cambria,Caladea,Georgia,serif;font-size:3.2em;margin:14% 0 .3em}h2{font-family:Cambria,Caladea,Georgia,serif;color:var(--dk);font-size:2.3em;margin:0 0 .8em}
h3{font-family:Cambria,Caladea,Georgia,serif;color:var(--dk);font-size:1.35em;margin:.6em 0 .3em}
.uni{color:#8FB9B6;margin:0}.sub{font-style:italic;color:var(--lt);max-width:70%}.sup b{color:var(--acc)}.team{color:#8FB9B6;font-size:.85em}.accent{color:var(--acc);font-size:1.5em}
.grid{display:grid;gap:2.5%}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr)}
.box{background:var(--lt);border-radius:12px;padding:1.2em;min-height:9em}.big{font-family:Cambria,Caladea,serif;font-size:2.6em;font-weight:700;color:var(--pri)}
.dot{display:inline-grid;place-items:center;width:1.9em;height:1.9em;border-radius:50%;background:var(--pri);color:#fff;font-weight:700}
.stepn{font-family:Cambria,Caladea,serif;font-size:2em;font-weight:700;color:var(--acc)}.lead{font-size:1.15em;margin-top:1.4em}
figure{margin:0;text-align:center}figure img{max-width:100%;max-height:62vh}figcaption{color:#6B7C7B;font-style:italic}
.split{display:grid;grid-template-columns:1fr 1fr;gap:4%}.split li{margin:.5em 0;font-size:1.1em}.frame{background:var(--lt);border-radius:12px;padding:1em;text-align:center}.frame img{max-height:62vh;max-width:100%}
.num{position:absolute;right:3%;bottom:3%;color:#6B7C7B;font-size:.8em}
.notes{position:fixed;left:0;right:0;bottom:0;background:#111;color:#eee;padding:10px 16px;font:15px/1.5 Arial;display:none}.notes.on{display:block}
.help{position:fixed;top:8px;right:12px;color:#9fb0ad;font:12px Arial}
</style></head><body><div class="deck">${DECK.slides.map(slideHtml).join('')}</div>
<div class="notes" id="notes"></div><div class="help">← → or click · N notes · F fullscreen</div>
<script>
const NOTES=${JSON.stringify(DECK.slides.map((s) => `${s.notes} (${s.minutes} min)`))};
const S=[...document.querySelectorAll('section')];let i=0;
function go(k){i=Math.max(0,Math.min(S.length-1,k));S.forEach((s,j)=>s.classList.toggle('on',j===i));document.getElementById('notes').textContent=NOTES[i];location.hash=i+1}
document.addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' '].includes(e.key))go(i+1);if(['ArrowLeft','PageUp'].includes(e.key))go(i-1);if(e.key==='n'||e.key==='N')document.getElementById('notes').classList.toggle('on');if(e.key==='f'||e.key==='F')document.documentElement.requestFullscreen?.()});
document.addEventListener('click',e=>{if(!e.target.closest('.notes'))go(e.clientX>innerWidth/2?i+1:i-1)});
go((parseInt(location.hash.slice(1))||1)-1);
</script></body></html>`;
fs.writeFileSync(path.join(OUT, 'Smart_Portage_Defense.html'), slidesDoc);

// ---------------- Arabic presenting guide ----------------
const guideDoc = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>دليل تقديم Smart Portage</title>
<style>
:root{--bg:#f7f9f9;--fg:#1f2a2a;--muted:#5f6b6b;--card:#fff;--line:#d9e2e1;--pri:#2F7D7A;--acc:#C9772A}
@media (prefers-color-scheme:dark){:root{--bg:#111716;--fg:#e4ecea;--muted:#9fb0ad;--card:#18201f;--line:#2b3735;--pri:#6cc3bd;--acc:#E39B3C}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.7 "Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif}
header{position:sticky;top:0;background:var(--card);border-bottom:1px solid var(--line);padding:10px 16px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;z-index:2}
header h1{flex:1;font-size:18px;margin:0;color:var(--pri);min-width:200px}header a{color:var(--fg);text-decoration:none;border:1px solid var(--line);border-radius:8px;padding:6px 12px;min-height:40px;display:inline-flex;align-items:center}
main{max-width:980px;margin:0 auto;padding:16px}section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin-bottom:16px}
h2{color:var(--pri);margin:0 0 10px;font-size:21px}h3{margin:14px 0 4px;font-size:17px}
label.chk{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer}label.chk input{width:22px;height:22px;margin-top:3px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid var(--line);padding:6px 8px;text-align:start}input[type=number]{width:90px;min-height:40px;font:inherit;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg)}
.slide{border-bottom:1px solid var(--line);padding:10px 0}.muted{color:var(--muted)}.warn{color:var(--acc)}
button{min-height:44px;padding:8px 16px;border-radius:8px;border:1px solid var(--pri);background:var(--pri);color:#fff;font:inherit;cursor:pointer}button.ghost{background:transparent;color:var(--pri)}
#practiceQ{font-size:20px;font-weight:700;margin:12px 0}#practiceA{display:none;border-inline-start:4px solid var(--pri);padding:8px 12px;background:var(--bg)}#timer{font-size:28px;font-variant-numeric:tabular-nums;color:var(--pri)}
details{border-bottom:1px solid var(--line);padding:6px 0}summary{cursor:pointer;font-weight:600}#q{width:100%;min-height:44px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);font:inherit}
.progress{height:8px;background:var(--line);border-radius:4px;overflow:hidden}.progress div{height:100%;background:var(--pri)}
</style></head><body>
<header><h1>دليل تقديم Smart Portage</h1><a href="#prep">التحضير</a><a href="#time">الوقت</a><a href="#slides">السلايدات</a><a href="#steer">التوجيه</a><a href="#practice">تدريب</a><a href="#bank">بنك الأسئلة</a></header>
<main>
<section id="prep"><h2>خطة التحضير</h2><div class="progress"><div id="bar" style="width:0"></div></div>
${GUIDE.prep.map((p, k) => `<label class="chk"><input type="checkbox" data-k="${k}"><span>${esc(p)}</span></label>`).join('')}
<p class="muted">العلامات بتتحفظ على الجهاز ده بس.</p></section>
<section id="time"><h2>توزيع الوقت</h2><p>مدة العرض بالدقايق: <input type="number" id="mins" min="5" max="60" value="${DECK.minutes}"> (الأصل ${DECK.minutes} دقيقة)</p>
<table><thead><tr><th>#</th><th>السلايد</th><th>الوقت</th><th>يبدأ عند</th></tr></thead><tbody id="tt"></tbody></table></section>
<section id="slides"><h2>كل سلايد: الهدف واللي تقوله والأسئلة المتوقعة</h2>
${DECK.slides.map((s, k) => { const g = GUIDE.slides[s.id] || { goal: '', warn: '', ask: [] }; return `<div class="slide"><h3>${k + 1}. ${esc(s.title || DECK.title)}</h3><p><b>الهدف:</b> ${esc(g.goal)}</p><p><b>اللي تقوله:</b> <span dir="ltr">${esc(s.notes)}</span></p><p class="warn"><b>خلي بالك:</b> ${esc(g.warn)}</p>${g.ask.length ? `<p><b>أسئلة متوقعة:</b> ${g.ask.map(esc).join(' · ')}</p>` : ''}</div>`; }).join('')}
</section>
<section id="steer"><h2>جمل توجّه النقاش لنقاط القوة</h2><ul>${GUIDE.steer.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
<h3>لو سؤال مش عارف إجابته</h3><ul>${GUIDE.unknown.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
<section id="practice"><h2>وضع التدريب</h2><p>سؤال عشوائي من البنك. جاوب بصوت عالي قبل ما الوقت يخلص (60 ثانية)، وبعدين اكشف الإجابة.</p>
<button id="next">سؤال جديد</button> <button class="ghost" id="reveal">اكشف الإجابة</button> <span id="timer">60</span>
<div id="practiceT" class="muted"></div><div id="practiceQ"></div><div id="practiceA"></div></section>
<section id="bank"><h2>بنك الأسئلة (${QA.length})</h2><input id="q" type="search" placeholder="دوّر">
<div id="bankList">${QA.map((x) => `<details><summary>${esc(x.q)} <span class="muted">· ${esc(x.topic)}</span></summary><p>${esc(x.a)}</p></details>`).join('')}</div></section>
<section><h2>إزاي تحدّث العرض</h2><ul>${GUIDE.update.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
</main>
<script>
const SL=${JSON.stringify(DECK.slides.map((s) => ({ t: s.title || DECK.title, m: s.minutes })))};const BASE=${DECK.minutes};
const QA=${JSON.stringify(QA)};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const boxes=[...document.querySelectorAll('#prep input')];
function bar(){document.getElementById('bar').style.width=(100*boxes.filter(b=>b.checked).length/boxes.length)+'%'}
boxes.forEach(b=>{b.checked=store.get('portage-prep-'+b.dataset.k)==='1';b.addEventListener('change',()=>{store.set('portage-prep-'+b.dataset.k,b.checked?'1':'0');bar()})});bar();
function fmt(x){const m=Math.floor(x),s=Math.round((x-m)*60);return m+':'+String(s).padStart(2,'0')}
function times(){const tot=Math.max(5,+document.getElementById('mins').value||BASE);let at=0;
 document.getElementById('tt').innerHTML=SL.map((s,k)=>{const d=s.m*tot/BASE;const row='<tr><td>'+(k+1)+'</td><td dir="ltr">'+s.t+'</td><td>'+fmt(d)+'</td><td>'+fmt(at)+'</td></tr>';at+=d;return row}).join('')}
document.getElementById('mins').addEventListener('input',times);times();
let t=null,left=60,cur=null;
function tick(){document.getElementById('timer').textContent=left;if(left<=0){clearInterval(t);reveal()}left--}
function next(){cur=QA[Math.floor(Math.random()*QA.length)];document.getElementById('practiceT').textContent=cur.topic;document.getElementById('practiceQ').textContent=cur.q;
 const a=document.getElementById('practiceA');a.style.display='none';a.textContent=cur.a;clearInterval(t);left=60;tick();t=setInterval(tick,1000)}
function reveal(){if(cur){document.getElementById('practiceA').style.display='block';clearInterval(t)}}
document.getElementById('next').addEventListener('click',next);document.getElementById('reveal').addEventListener('click',reveal);
document.getElementById('q').addEventListener('input',e=>{const v=e.target.value.trim();document.querySelectorAll('#bankList details').forEach(d=>{const m=!v||d.innerText.includes(v);d.style.display=m?'':'none';if(v&&m)d.open=true})});
</script></body></html>`;
fs.writeFileSync(path.join(OUT, 'Presenting_Guide_AR.html'), guideDoc);
console.log('written slides html and guide');
