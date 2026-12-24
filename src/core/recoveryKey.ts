/**
 * 160 random bits written as eight groups of four characters. The alphabet is
 * Crockford's Base32, which has no letters that look like digits.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const RECOVERY_KEY_BYTES = 20;
const LENGTH = (RECOVERY_KEY_BYTES * 8) / 5;

export function formatRecoveryKey(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_KEY_BYTES) throw new Error('Unexpected key length');
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('');
  const characters = bits.match(/.{5}/g)!.map((group) => ALPHABET[parseInt(group, 2)]);
  return characters.join('').match(/.{4}/g)!.join('-');
}

/** Accepts any spacing and case, and the letters people mistake for 0 and 1. */
export function parseRecoveryKey(text: string): Uint8Array | null {
  const characters = [...text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')];
  const values = characters.map((character) => ALPHABET.indexOf(character));
  if (values.length !== LENGTH || values.includes(-1)) return null;
  const bits = values.map((value) => value.toString(2).padStart(5, '0')).join('');
  return Uint8Array.from(bits.match(/.{8}/g)!, (group) => parseInt(group, 2));
}
