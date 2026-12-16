import { parseCsv } from './csv';
import { readXlsxTable } from './xlsx';

/**
 * WHY: readTable() used to be one if-chain over the file format, so every new format meant editing it.
 * Each format is now a small reader that says whether it recognises the bytes and how to read them;
 * a new format is one new reader added to the list (Strategy + registry, open/closed).
 */
export interface TableReader {
  /** The value reported to the client as `format`. */
  readonly format: string;
  /** Decides from the bytes only, never from the file name. */
  canRead(buf: Buffer): boolean;
  /** The table, first row = headers. */
  read(buf: Buffer): Promise<string[][]> | string[][];
}

export const xlsxReader: TableReader = {
  format: 'xlsx',
  // .xlsx = a ZIP archive.
  canRead: (buf) => buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04,
  read: (buf) => readXlsxTable(buf),
};

export const csvReader: TableReader = {
  format: 'csv',
  // CSV / plain text: no NUL bytes. Keep it last in a list: it accepts almost any text.
  canRead: (buf) => buf.length > 0 && !buf.subarray(0, 4096).includes(0),
  read: (buf) => parseCsv(buf.toString('utf8')),
};

/** The first reader, in list order, that recognises the bytes (or null). */
export function pickReader(buf: Buffer, readers: readonly TableReader[]): TableReader | null {
  return readers.find((r) => r.canRead(buf)) ?? null;
}
