import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv, toCsv } from '../../src/common/portage/csv';
import { matchDomain, parseAgeLabel, rowsFromTable, tableFromPdfLines } from '../../src/common/portage/catalog-rules';
import { checkAnswer, evaluateDomain, includedByAge, Result } from '../../src/common/portage/assessment-rules';

const P: Result = 'pass';
const F: Result = 'fail';
const N: Result = null;

test('CSV: quotes, escaped quotes, CRLF, BOM, semicolons', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
  assert.deepEqual(parseCsv('a;b\n1;2\n'), [['a', 'b'], ['1', '2']]);
  assert.ok(toCsv([['=1+1', 'ok']]).includes("'=1+1"));
});

test('domains match Arabic and English names', () => {
  assert.equal(matchDomain('التنشئة الاجتماعية'), 'social');
  assert.equal(matchDomain('النمو اللغوي'), 'language');
  assert.equal(matchDomain('مساعدة الذات'), 'self_help');
  assert.equal(matchDomain('Self-help'), 'self_help');
  assert.equal(matchDomain('نمو الرضيع'), 'infant');
  assert.equal(matchDomain('motor'), 'motor');
  assert.equal(matchDomain('غير معروف'), null);
});

test('age labels → months', () => {
  assert.deepEqual(parseAgeLabel('صفر - 1'), { from: 0, to: 12 });
  assert.deepEqual(parseAgeLabel('0 - 1'), { from: 0, to: 12 });
  assert.deepEqual(parseAgeLabel('2 - 3'), { from: 24, to: 36 });
  assert.deepEqual(parseAgeLabel('تحت ستة أسابيع'), { from: 0, to: 1 });
  assert.deepEqual(parseAgeLabel('ستة أسابيع فأكثر'), { from: 1, to: 4 });
  assert.deepEqual(parseAgeLabel('12-24 months'), { from: 12, to: 24 });
  assert.equal(parseAgeLabel(''), null);
});

test('age is inherited inside a domain; numbers and duplicates are checked', () => {
  const { rows } = rowsFromTable([
    ['المجال', 'الرقم', 'العمر', 'المهارة / السلوك'],
    ['النمو الحركي', '1', 'صفر - 1', 'أ'],
    ['النمو الحركي', '2', '', 'ب'],
    ['النمو الحركي', '3', '1 - 2', 'ج'],
    ['النمو الحركي', '3', '', 'ب'],
    ['مجال غلط', '1', '', 'د'],
  ]);
  assert.deepEqual([rows[1].ageFromMonths, rows[1].ageToMonths], [0, 12]);
  assert.equal(rows[2].ageFromMonths, 12);
  assert.ok(rows[3].errors.includes('duplicate_number'));
  assert.ok(rows[3].warnings.some((w) => w.startsWith('same_text_as_line')));
  assert.ok(rows[4].errors.includes('unknown_domain'));
});

test('stop after 10 failures in a row (not 10 in total)', () => {
  const tenInRow = [P, P, F, F, F, F, F, F, F, F, F, F, N, N];
  const e = evaluateDomain(tenInRow);
  assert.equal(e.status, 'stopped');
  assert.equal(e.stoppedAt, 11);
  assert.equal(e.failed, 10);

  // 15 failures in total but never 10 in a row → keeps going.
  const scattered: Result[] = [];
  for (let i = 0; i < 3; i++) scattered.push(F, F, F, F, F, P);
  const s = evaluateDomain([...scattered, N]);
  assert.equal(s.status, 'in_progress');
  assert.equal(s.failed, 15);
  assert.equal(s.consecutiveFails, 0);
  assert.equal(s.nextIndex, 18);
});

test('example from the brief: activity 40 then 10 failures (41..50) stops at 50', () => {
  const r: Result[] = Array(100).fill(N);
  for (let i = 0; i < 40; i++) r[i] = P;
  for (let i = 40; i < 50; i++) r[i] = F;
  const e = evaluateDomain(r);
  assert.equal(e.status, 'stopped');
  assert.equal(e.stoppedAt! + 1, 50);
});

test('all answered without the stop → completed; empty domain → completed', () => {
  assert.equal(evaluateDomain([P, F, P]).status, 'completed');
  assert.equal(evaluateDomain([]).status, 'completed');
  assert.equal(evaluateDomain([N, N]).status, 'pending');
});

test('answers go in order; changes and undo of the last answer are allowed', () => {
  const r: Result[] = [P, F, N, N];
  assert.equal(checkAnswer(r, 2, P), 'ok');
  assert.equal(checkAnswer(r, 3, P), 'out_of_order');
  assert.equal(checkAnswer(r, 0, F), 'ok');
  assert.equal(checkAnswer(r, 1, N), 'ok');
  assert.equal(checkAnswer(r, 0, N), 'clear_not_last');
  const stopped: Result[] = [...Array(10).fill(F), N];
  assert.equal(checkAnswer(stopped, 10, P), 'after_stop');
  assert.equal(checkAnswer(stopped, 9, P), 'ok'); // fixing a mistake reopens the domain
});

test('age filter for Part 1 (up to three years)', () => {
  assert.ok(includedByAge(24, 30, 36));
  assert.ok(!includedByAge(36, 48, 36));
  assert.ok(!includedByAge(12, 8, 36));
  assert.ok(includedByAge(0, 2, 36));
});

test('PDF lines → table (best effort)', () => {
  const t = tableFromPdfLines(['النمو الحركي', 'صفر - 1', '1 يمد يده', 'يمسك الشيء 2', 'كلام بلا رقم']);
  assert.deepEqual(t.slice(1), [['motor', '1', 'صفر - 1', 'يمد يده'], ['motor', '2', '', 'يمسك الشيء']]);
});

const realFile = join(__dirname, '..', '..', '..', 'seed-private', 'portage_activities.csv');
test('the center\'s activities file imports cleanly', { skip: !existsSync(realFile) }, () => {
  const { rows, headerErrors } = rowsFromTable(parseCsv(readFileSync(realFile, 'utf8')));
  assert.deepEqual(headerErrors, []);
  const count = (d: string) => rows.filter((r) => r.domainId === d).length;
  assert.deepEqual(
    [count('infant'), count('social'), count('language'), count('self_help'), count('cognitive'), count('motor')],
    [45, 83, 95, 103, 106, 138],
  );
  assert.deepEqual(rows.filter((r) => r.errors.length).map((r) => [r.line, r.errors]), []);
  const motor62 = rows.find((r) => r.domainId === 'motor' && r.itemNo === 63)!;
  assert.deepEqual([motor62.ageFromMonths, motor62.ageToMonths], [12, 24]);
  const social29 = rows.find((r) => r.domainId === 'social' && r.itemNo === 29)!;
  assert.equal(social29.ageFromMonths, 12);
  // Part 1 (2 months – 3 years): how many activities a 36-month-old is assessed on, per domain.
  const part1 = (d: string) => rows.filter((r) => r.domainId === d && includedByAge(r.ageFromMonths!, 36, 36)).length;
  console.log('Part 1 activities per domain:', ['social', 'language', 'self_help', 'cognitive', 'motor'].map((d) => `${d}=${part1(d)}`).join(' '));
  console.log('warnings:', rows.filter((r) => r.warnings.length).map((r) => `${r.line}:${r.warnings.join('|')}`).join(' '));
});

import { readXlsxTable, writeXlsxTable, crc32 } from '../../src/common/portage/xlsx';

test('xlsx: write then read back (Arabic, numbers, empty cells, special characters)', () => {
  const rows = [['المجال', 'الرقم', 'العمر', 'المهارة / السلوك'], ['النمو الحركي', 1, 'صفر - 1', 'يمد يده <&> "x"'], ['social', 2, '', 'b']];
  const back = readXlsxTable(writeXlsxTable(rows));
  assert.deepEqual(back, [['المجال', 'الرقم', 'العمر', 'المهارة / السلوك'], ['النمو الحركي', '1', 'صفر - 1', 'يمد يده <&> "x"'], ['social', '2', '', 'b']]);
});

test('crc32 matches the known value', () => {
  assert.equal(crc32(Buffer.from('123456789')).toString(16), 'cbf43926');
});
