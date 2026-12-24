/** Reads the first sheet of an .xlsx file, which is a ZIP archive with XML inside. */

const MAX_UNPACKED = 100_000_000;

export const isWorkbook = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;

interface Entry {
  method: number;
  packed: number;
  unpacked: number;
  offset: number;
}

function listEntries(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('No ZIP directory');
  const entries = new Map<string, Entry>();
  let position = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(position, true) !== 0x02014b50) throw new Error('Damaged ZIP directory');
    const nameLength = view.getUint16(position + 28, true);
    entries.set(new TextDecoder().decode(bytes.subarray(position + 46, position + 46 + nameLength)), {
      method: view.getUint16(position + 10, true),
      packed: view.getUint32(position + 20, true),
      unpacked: view.getUint32(position + 24, true),
      offset: view.getUint32(position + 42, true),
    });
    position += 46 + nameLength + view.getUint16(position + 30, true) + view.getUint16(position + 32, true);
  }
  return entries;
}

async function unpack(bytes: Uint8Array, entry: Entry): Promise<string> {
  if (entry.unpacked > MAX_UNPACKED) throw new Error('Too large');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
  const data = bytes.slice(start, start + entry.packed);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('Unknown compression');
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const unescape = (text: string) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, decimal?: string, name?: string) =>
    name ? (ENTITIES[name] ?? all) : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(decimal)),
  );

/** All elements with this name, whatever their namespace prefix. They must not nest in each other. */
const elements = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map((match) => ({
    attributes: match[1] ?? '',
    content: match[2] ?? '',
  }));

const attribute = (attributes: string, name: string) => new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`).exec(attributes)?.[1];

const textOf = (xml: string) =>
  elements(xml, 't')
    .map((item) => unescape(item.content))
    .join('');

/** Zero-based column of a cell reference such as "AB12". */
const columnOf = (reference: string) =>
  [...reference.replace(/\d+$/, '')].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;

export async function readWorkbook(bytes: Uint8Array): Promise<string[][]> {
  const entries = listEntries(bytes);
  const read = async (path: string) => {
    const entry = entries.get(path);
    return entry ? unpack(bytes, entry) : null;
  };
  const sheetId = attribute(elements((await read('xl/workbook.xml')) ?? '', 'sheet')[0]?.attributes ?? '', 'id');
  const target = elements((await read('xl/_rels/workbook.xml.rels')) ?? '', 'Relationship')
    .map((item) => item.attributes)
    .find((item) => attribute(item, 'Id') === sheetId);
  const path = attribute(target ?? '', 'Target') ?? 'worksheets/sheet1.xml';
  const sheet = await read(path.startsWith('/') ? path.slice(1) : `xl/${path}`);
  if (sheet === null) throw new Error('No sheet');
  const shared = elements((await read('xl/sharedStrings.xml')) ?? '', 'si').map((item) => textOf(item.content));

  return elements(sheet, 'row')
    .map((row) => {
      const cells: string[] = [];
      for (const { attributes, content } of elements(row.content, 'c')) {
        const reference = attribute(attributes, 'r');
        const value = unescape(elements(content, 'v')[0]?.content ?? '');
        const type = attribute(attributes, 't');
        const text = type === 's' ? (shared[Number(value)] ?? '') : type === 'inlineStr' ? textOf(content) : value;
        const column = reference ? columnOf(reference) : cells.length;
        while (cells.length < column) cells.push('');
        cells[column] = text.trim();
      }
      return cells;
    })
    .filter((cells) => cells.some((cell) => cell !== ''));
}
