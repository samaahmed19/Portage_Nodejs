// Writes seed-private/credentials.html: the LOCAL development accounts on one page (copy / print).
//   node scripts/credentials-page.mjs
// The platform owner's password is read from this machine's .env, so the page exists only here:
// seed-private/ is git-ignored. Never commit, upload or paste this page. Development only.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = {};
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m) env[m[1]] = m[2];
  }
}
if (env.NODE_ENV === 'production') {
  console.error('Refusing: NODE_ENV=production. This page is for local development only.');
  process.exit(1);
}

const childPassword = env.CHILD_DEFAULT_PASSWORD || '123@portage';
const appUrl = (env.CLIENT_URL || 'http://localhost:8090').split(',')[0].trim();
const demo = env.SEED_DEMO === 'true';

// [role, username, password, note]
const rows = [
  ['مالك المنصة (مخفي)', env.PLATFORM_OWNER_USERNAME || '(not set)', env.PLATFORM_OWNER_PASSWORD || '(not set in .env)',
    'بيتعمل أول تشغيل بس. لو غيّرت كلمة السر من الأبليكيشن، الصفحة دي مش هتعرف.'],
  ...(demo
    ? [
        ['مدير المركز التجريبي', 'admin-demo', 'Demo@12345', 'المدير الرئيسي لـ "مركز تجريبي"'],
        ['الأدمن الاحتياطي (مخفي)', 'sys-demo', 'Demo@backup1', 'دخول طوارئ للمركز التجريبي'],
        ['أخصائي', 'dr-demo', 'Demo@12345', 'د. سارة، ومعاها طفل واحد'],
        ['حساب طفل (ولي الأمر)', 'ahmeddemo', childPassword, 'كلمة السر الافتراضية لكل الأطفال'],
      ]
    : []),
  ['ضيف', '—', '—', 'زرار "استكشف كضيف" في شاشة الدخول (للعرض بس)'],
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cell = (v) =>
  v === '—' ? '<td class="muted">—</td>' : `<td><code dir="ltr">${esc(v)}</code><button type="button" class="copy" data-v="${esc(v)}">نسخ</button></td>`;

const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Smart Portage: حسابات التجربة المحلية</title>
<style>
  :root { --primary: #2F7D7A; --text: #1f2a2a; --muted: #5f6b6b; --line: #d9e2e1; --warn-bg: #fff4e5; --warn: #8a5300; --bg: #f7f9f9; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.6 "Segoe UI", Tahoma, "Noto Sans Arabic", sans-serif; }
  main { max-width: 920px; margin: 32px auto; padding: 0 16px; }
  h1 { font-size: 22px; margin: 0 0 4px; color: var(--primary); }
  .sub { color: var(--muted); margin: 0 0 20px; }
  .warn { background: var(--warn-bg); color: var(--warn); border: 1px solid #f0d2a8; border-radius: 10px; padding: 12px 14px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
  th, td { padding: 12px; text-align: start; border-bottom: 1px solid var(--line); vertical-align: middle; }
  th { background: #eef5f4; font-weight: 600; font-size: 14px; }
  tr:last-child td { border-bottom: 0; }
  code { font: 14px/1.4 ui-monospace, Consolas, monospace; background: #f1f4f4; padding: 3px 6px; border-radius: 6px; }
  .copy { margin-inline-start: 8px; min-height: 32px; padding: 4px 10px; border: 1px solid var(--line); background: #fff; border-radius: 8px; cursor: pointer; font: inherit; font-size: 13px; }
  .copy:hover { border-color: var(--primary); color: var(--primary); }
  .muted, .note { color: var(--muted); font-size: 13px; }
  .bar { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
  .bar a, .bar button { min-height: 44px; padding: 10px 16px; border-radius: 10px; font: inherit; cursor: pointer; text-decoration: none; }
  .primary { background: var(--primary); color: #fff; border: 0; }
  .ghost { background: #fff; color: var(--primary); border: 1px solid var(--primary); }
  footer { color: var(--muted); font-size: 12px; margin-top: 16px; }
  @media (max-width: 640px) { th:nth-child(4), td:nth-child(4) { display: none; } }
  @media print { .copy, .bar { display: none; } body { background: #fff; } }
</style>
</head>
<body>
<main>
  <h1>حسابات التجربة المحلية</h1>
  <p class="sub">Smart Portage · ${esc(appUrl)}</p>
  <div class="warn">الصفحة دي فيها كلمات سر حقيقية للجهاز ده بس. ما تبعتهاش لحد، وما ترفعهاش على git أو أي موقع. ومسموحة للتجربة المحلية بس، مش للسيرفر الحقيقي.</div>
  <table>
    <thead><tr><th>الحساب</th><th>اسم المستخدم</th><th>كلمة السر</th><th>ملاحظة</th></tr></thead>
    <tbody>
${rows.map(([role, user, pass, note]) => `      <tr><td>${esc(role)}</td>${cell(user)}${cell(pass)}<td class="note">${esc(note)}</td></tr>`).join('\n')}
    </tbody>
  </table>
  ${demo ? '' : '<p class="note">الحسابات التجريبية مش ظاهرة لأن SEED_DEMO مش true في .env.</p>'}
  <div class="bar">
    <a class="primary" href="${esc(appUrl)}" target="_blank" rel="noopener">افتح الأبليكيشن</a>
    <button type="button" class="ghost" onclick="window.print()">طباعة</button>
  </div>
  <footer>اتعملت بـ scripts/credentials-page.mjs في ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (UTC)</footer>
</main>
<script>
  document.querySelectorAll('.copy').forEach(function (b) {
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(b.dataset.v).then(function () {
        var t = b.textContent; b.textContent = 'اتنسخ'; setTimeout(function () { b.textContent = t; }, 1200);
      });
    });
  });
</script>
</body>
</html>
`;

const outDir = join(root, 'seed-private');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'credentials.html');
writeFileSync(out, html, { mode: 0o600 });
console.log(`Written: ${out}`);
console.log('Local only (git-ignored). Do not share it.');
