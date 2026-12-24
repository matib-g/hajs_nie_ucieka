import { isWorkbook, readWorkbook } from './xlsx';

/** Rows of text cells, exactly as they are in the file. */
export type Table = string[][];

export type FileProblem = 'pdf' | 'xls' | 'empty' | 'unknown';

export class StatementFileError extends Error {
  constructor(readonly problem: FileProblem) {
    super(problem);
    this.name = 'StatementFileError';
  }
}

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((byte, index) => bytes[index] === byte);

/** Polish banks use UTF-8, Windows-1250 and, rarely, ISO-8859-2. */
export function decodeText(bytes: Uint8Array): string {
  if (startsWith(bytes, [0xff, 0xfe])) return new TextDecoder('utf-16le').decode(bytes);
  if (startsWith(bytes, [0xfe, 0xff])) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // ą, ś and ź are stored here only in ISO-8859-2, where 0x80-0x9f are never letters.
    const latin2 = bytes.some((byte) => [0xa1, 0xa6, 0xac, 0xb1, 0xb6, 0xbc].includes(byte)) && !bytes.some((byte) => byte >= 0x80 && byte <= 0x9f);
    return new TextDecoder(latin2 ? 'iso-8859-2' : 'windows-1250').decode(bytes);
  }
}

/** Returns null when a quoted cell never ends. */
function split(text: string, separator: string, quotes: boolean): Table | null {
  const rows: Table = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    cell = '';
    if (row.some((value) => value !== '')) rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') {
        cell += '"';
        index++;
      } else quoted = false;
    } else if (quotes && char === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (char === separator) {
      row.push(cell.trim());
      cell = '';
    } else if (char === '\n' || char === '\r') endRow();
    else cell += char;
  }
  if (quoted) return null;
  endRow();
  return rows;
}

const SEPARATORS = [';', ',', '\t', '|'];

/** The separator that gives most rows the same number of cells, preferring wide rows. */
export function parseCsv(text: string): Table {
  let best: Table = [];
  let bestScore = 0;
  for (const separator of SEPARATORS) {
    const rows = split(text, separator, true) ?? split(text, separator, false)!;
    const widths = new Map<number, number>();
    for (const row of rows) if (row.length > 1) widths.set(row.length, (widths.get(row.length) ?? 0) + 1);
    const score = Math.max(0, ...[...widths].map(([width, count]) => count * Math.min(width, 6)));
    if (score > bestScore) [best, bestScore] = [rows, score];
  }
  return best;
}

export async function readTable(bytes: Uint8Array): Promise<Table> {
  if (bytes.length === 0) throw new StatementFileError('empty');
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) throw new StatementFileError('pdf');
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) throw new StatementFileError('xls');
  if (isWorkbook(bytes)) {
    try {
      return await readWorkbook(bytes);
    } catch {
      throw new StatementFileError('unknown');
    }
  }
  const table = parseCsv(decodeText(bytes));
  if (table.length === 0) throw new StatementFileError('unknown');
  return table;
}
