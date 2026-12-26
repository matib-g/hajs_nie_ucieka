/** All money is stored and calculated as whole grosze (1 PLN = 100 grosze). */

/** Rounds half up, tolerating binary floating point noise such as 1.005 * 100. */
export function round(value: number): number {
  return Math.round(value + Math.sign(value) * 1e-6);
}

export function fromPln(pln: number): number {
  return round(pln * 100);
}

/** Rounds grosze to a whole zloty, as tax forms require, and returns grosze. */
export function roundToPln(grosze: number): number {
  return round(grosze / 100) * 100;
}

/** Reads "1 234,56", "1234.56" or "1234 PLN". Returns null for anything that is not a number. */
export function parseDecimal(text: string): number | null {
  const clean = text.replace(/[\s\u00a0\u202f]|zł|pln/gi, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

export function parseMoney(text: string): number | null {
  const value = parseDecimal(text);
  return value === null ? null : fromPln(value);
}
