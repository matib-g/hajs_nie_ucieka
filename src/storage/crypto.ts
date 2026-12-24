import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scrypt } from 'node:crypto';
import { z } from 'zod';
import { formatRecoveryKey, parseRecoveryKey, RECOVERY_KEY_BYTES } from '../core/recoveryKey';

/**
 * A random data key encrypts the household's files. The shared password only
 * encrypts that key, so the password can change without rewriting any data.
 * A recovery key, if the household has one, encrypts a second copy of it.
 * A household may also choose no password. Its data key is then stored as it is,
 * so the encryption protects nothing.
 */
const KDF = { N: 2 ** 17, r: 8, p: 1 };

const base64 = z.string().regex(/^[A-Za-z0-9+/]+=*$/);
export const sealedSchema = z.object({ iv: base64, tag: base64, data: base64 });
export type Sealed = z.infer<typeof sealedSchema>;

const header = { format: z.literal('hajs-nie-ucieka'), version: z.literal(1) };

const protectedVaultSchema = z.object({
  ...header,
  // Upper bounds stop a tampered file from exhausting memory.
  kdf: z.object({
    name: z.literal('scrypt'),
    N: z.number().int().min(2 ** 14).max(2 ** 20),
    r: z.number().int().min(8).max(16),
    p: z.number().int().min(1).max(4),
    salt: base64,
  }),
  key: sealedSchema,
  // Missing in households created before recovery keys existed.
  recovery: sealedSchema.optional(),
  // The recovery key itself, encrypted with the data key, so that an open wallet can print it again.
  recoveryCopy: sealedSchema.optional(),
});
export type ProtectedVault = z.infer<typeof protectedVaultSchema>;

const unprotectedVaultSchema = z.object({
  ...header,
  unprotectedKey: base64.refine((text) => Buffer.from(text, 'base64').length === 32),
});
export type UnprotectedVault = z.infer<typeof unprotectedVaultSchema>;

export const vaultSchema = z.union([protectedVaultSchema, unprotectedVaultSchema]);
export type Vault = z.infer<typeof vaultSchema>;

export const isUnprotected = (vault: Vault): vault is UnprotectedVault => 'unprotectedKey' in vault;

export class WrongPasswordError extends Error {
  constructor() {
    super('Wrong password');
    this.name = 'WrongPasswordError';
  }
}

export class WrongRecoveryKeyError extends Error {
  constructor() {
    super('Wrong recovery key');
    this.name = 'WrongRecoveryKeyError';
  }
}

/** The wallet has a password that this computer did not expect, for example set on another one. */
export class PasswordSetError extends Error {
  constructor() {
    super('The wallet has a password');
    this.name = 'PasswordSetError';
  }
}

/** `context` binds the ciphertext to its place, so files cannot be swapped unnoticed. */
export function seal(key: Buffer, plain: Buffer, context: string): Sealed {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

export function open(key: Buffer, sealed: Sealed, context: string): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(sealed.iv, 'base64'), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(sealed.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(sealed.data, 'base64')), decipher.final()]);
}

/** Tells households apart without revealing anything about the key. */
export const localName = (key: Buffer) => Buffer.from(hkdfSync('sha256', key, new Uint8Array(), 'hajs-nie-ucieka local', 8)).toString('hex');

function deriveKey(password: string, kdf: Omit<ProtectedVault['kdf'], 'name'>): Promise<Buffer> {
  const { N, r, p } = kdf;
  return new Promise((resolve, reject) => {
    // The same password typed on two systems may use different Unicode forms.
    const secret = password.normalize('NFKC');
    const maxmem = 256 * N * r;
    scrypt(secret, Buffer.from(kdf.salt, 'base64'), 32, { N, r, p, maxmem }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

async function protectWithPassword(key: Buffer, password: string): Promise<Pick<ProtectedVault, 'kdf' | 'key'>> {
  const kdf = { name: 'scrypt' as const, ...KDF, salt: randomBytes(16).toString('base64') };
  return { kdf, key: seal(await deriveKey(password, kdf), key, 'vault-key') };
}

/** The recovery key is random and long, so it needs no slow derivation. */
function recoveryCipherKey(secret: Uint8Array): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, new Uint8Array(), 'hajs-nie-ucieka recovery', 32));
}

const HEADER = { format: 'hajs-nie-ucieka', version: 1 } as const;

export async function createVault(password: string): Promise<{ vault: ProtectedVault; key: Buffer; recoveryKey: string }> {
  const key = randomBytes(32);
  return { ...(await protectVault(key, password)), key };
}

export function createUnprotectedVault(): { vault: UnprotectedVault; key: Buffer } {
  const key = randomBytes(32);
  return { vault: { ...HEADER, unprotectedKey: key.toString('base64') }, key };
}

/** Locks an existing data key behind a password and a new recovery key. */
export async function protectVault(key: Buffer, password: string): Promise<{ vault: ProtectedVault; recoveryKey: string }> {
  return addRecoveryKey({ ...HEADER, ...(await protectWithPassword(key, password)) }, key);
}

/** Replaces the previous recovery key, if there was one. */
export function addRecoveryKey(vault: ProtectedVault, key: Buffer): { vault: ProtectedVault; recoveryKey: string } {
  const secret = randomBytes(RECOVERY_KEY_BYTES);
  const recovery = seal(recoveryCipherKey(secret), key, 'recovery-key');
  return { vault: { ...vault, recovery, recoveryCopy: copyRecoveryKey(key, secret) }, recoveryKey: formatRecoveryKey(secret) };
}

const copyRecoveryKey = (key: Buffer, secret: Uint8Array) => seal(key, Buffer.from(secret), 'recovery-copy');

/** Null when the wallet does not know its key. A key that would not open the wallet counts as unknown. */
export function readRecoveryKey(vault: Vault, key: Buffer): string | null {
  if (isUnprotected(vault) || !vault.recovery || !vault.recoveryCopy) return null;
  try {
    const secret = open(key, vault.recoveryCopy, 'recovery-copy');
    open(recoveryCipherKey(secret), vault.recovery, 'recovery-key');
    return formatRecoveryKey(secret);
  } catch {
    return null;
  }
}

/** Sets a new password. The same recovery key keeps working. */
export async function recoverVault(vault: Vault, recoveryKey: string, password: string): Promise<{ vault: ProtectedVault; key: Buffer }> {
  const secret = parseRecoveryKey(recoveryKey);
  if (!secret || isUnprotected(vault) || !vault.recovery) throw new WrongRecoveryKeyError();
  let key;
  try {
    key = open(recoveryCipherKey(secret), vault.recovery, 'recovery-key');
  } catch {
    throw new WrongRecoveryKeyError();
  }
  return { vault: { ...vault, ...(await protectWithPassword(key, password)), recoveryCopy: copyRecoveryKey(key, secret) }, key };
}

/** Without a password, opens only a wallet that has none. */
export async function unlockVault(vault: Vault, password: string | null): Promise<Buffer> {
  if (isUnprotected(vault)) return Buffer.from(vault.unprotectedKey, 'base64');
  if (password === null) throw new PasswordSetError();
  const passwordKey = await deriveKey(password, vault.kdf);
  try {
    return open(passwordKey, vault.key, 'vault-key');
  } catch {
    throw new WrongPasswordError();
  }
}
