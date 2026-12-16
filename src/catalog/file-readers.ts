import { tableFromPdfLines } from '../common/portage/catalog-rules';
import { csvReader, pickReader, TableReader, xlsxReader } from '../common/portage/table-readers';
import { AppError } from '../common/errors/app-error';

export type SourceFormat = 'csv' | 'xlsx' | 'pdf';

// Native dynamic import (the build is CommonJS; pdfjs-dist ships ES modules only).
const importEsm = new Function('s', 'return import(s)') as (s: string) => Promise<any>;

/**
 * PDF → lines of text. Needs the optional `pdfjs-dist` package; without it, PDF import answers
 * PDF_NOT_AVAILABLE and the other formats keep working.
 */
export async function readPdfLines(buf: Buffer): Promise<string[]> {
  let pdfjs: any;
  try {
    pdfjs = await importEsm('pdfjs-dist/legacy/build/pdf.mjs');
  } catch {
    throw new AppError(400, 'PDF_NOT_AVAILABLE', 'PDF import is not installed on this server; use Excel or CSV');
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, isEvalSupported: false }).promise;
  const lines: string[] = [];
  const pages = Math.min(doc.numPages, 200);
  for (let p = 1; p <= pages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const byY = new Map<number, { x: number; s: string }[]>();
    for (const it of content.items as { str?: string; transform?: number[] }[]) {
      if (!it.str?.trim() || !it.transform) continue;
      const y = Math.round(it.transform[5] / 3) * 3;
      const list = byY.get(y) ?? [];
      list.push({ x: it.transform[4], s: it.str });
      byY.set(y, list);
    }
    for (const y of [...byY.keys()].sort((a, b) => b - a)) {
      const parts = byY.get(y)!;
      const arabic = parts.some((t) => /[؀-ۿ]/.test(t.s));
      parts.sort((a, b) => (arabic ? b.x - a.x : a.x - b.x));
      lines.push(parts.map((t) => t.s).join(' ').replace(/\s+/g, ' ').trim());
    }
  }
  await doc.destroy();
  return lines;
}

export const pdfReader: TableReader = {
  format: 'pdf',
  canRead: (buf) => buf.length > 4 && buf.toString('ascii', 0, 5) === '%PDF-',
  read: async (buf) => tableFromPdfLines(await readPdfLines(buf)),
};

/** The supported formats, most specific first (CSV accepts almost any text, so it comes last). */
export const TABLE_READERS: readonly TableReader[] = [pdfReader, xlsxReader, csvReader];

/** File type from its bytes (never from the name alone). */
export function sniffFormat(buf: Buffer): SourceFormat | null {
  return (pickReader(buf, TABLE_READERS)?.format as SourceFormat | undefined) ?? null;
}

/** Any supported file → table (first row = headers). */
export async function readTable(buf: Buffer, readers: readonly TableReader[] = TABLE_READERS): Promise<{ format: SourceFormat; table: string[][] }> {
  const reader = pickReader(buf, readers);
  if (!reader) throw new AppError(400, 'UNSUPPORTED_FILE', 'Use an Excel (.xlsx), CSV or PDF file');
  try {
    return { format: reader.format as SourceFormat, table: await reader.read(buf) };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(400, 'IMPORT_PARSE_FAILED', 'The file could not be read');
  }
}
