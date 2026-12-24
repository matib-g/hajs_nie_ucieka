import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { formatRecoveryKey, parseRecoveryKey } from '../src/core/recoveryKey';

it('writes 160 bits as eight groups of four characters', () => {
  expect(formatRecoveryKey(new Uint8Array(20))).toBe('0000-0000-0000-0000-0000-0000-0000-0000');
  expect(formatRecoveryKey(new Uint8Array(20).fill(255))).toBe('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
});

it('reads back every key it writes', () => {
  for (let round = 0; round < 200; round++) {
    const bytes = new Uint8Array(randomBytes(20));
    expect(parseRecoveryKey(formatRecoveryKey(bytes))).toEqual(bytes);
  }
});

it('forgives spacing, case and lookalike letters', () => {
  const key = '0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ';
  expect(parseRecoveryKey(' oi23 4567 89ab cdef\nghjk mnpq rstv wxyz ')).toEqual(parseRecoveryKey(key));
  expect(parseRecoveryKey(key)).not.toBeNull();
});

it('refuses a key of the wrong length or with other letters', () => {
  expect(parseRecoveryKey('0123-4567')).toBeNull();
  expect(parseRecoveryKey('')).toBeNull();
  expect(parseRecoveryKey('U123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ')).toBeNull();
});
