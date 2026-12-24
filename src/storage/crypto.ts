import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { z } from 'zod';

/**
 * A random data key encrypts the household's files. The shared password only
 * encrypts that key, so the password can change without rewriting any data.
 */
const KDF = { N: 2 ** 17, r: 8, p: 1 };

const base64 = z.string().regex(/^[A-Za-z0-9+/]+=*$/);
export const sealedSchema = z.object({ iv: base64, tag: base64, data: base64 });
export type Sealed = z.infer<typeof sealedSchema>;

export const vaultSchema = z.object({
  format: z.literal('hajs-nie-ucieka'),
  version: z.literal(1),
  // Upper bounds stop a tampered file from exhausting memory.
  kdf: z.object({
    name: z.literal('scrypt'),
    N: z.number().int().min(2 ** 14).max(2 ** 20),
    r: z.number().int().min(8).max(16),
    p: z.number().int().min(1).max(4),
    salt: base64,
  }),
  key: sealedSchema,
});
export type Vault = z.infer<typeof vaultSchema>;

export class WrongPasswordError extends Error {
  constructor() {
    super('Wrong password');
    this.name = 'WrongPasswordError';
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

function deriveKey(password: string, kdf: Omit<Vault['kdf'], 'name'>): Promise<Buffer> {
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

export async function createVault(password: string): Promise<{ vault: Vault; key: Buffer }> {
  const key = randomBytes(32);
  const kdf = { name: 'scrypt' as const, ...KDF, salt: randomBytes(16).toString('base64') };
  const wrapped = seal(await deriveKey(password, kdf), key, 'vault-key');
  return { vault: { format: 'hajs-nie-ucieka', version: 1, kdf, key: wrapped }, key };
}

export async function unlockVault(vault: Vault, password: string): Promise<Buffer> {
  const passwordKey = await deriveKey(password, vault.kdf);
  try {
    return open(passwordKey, vault.key, 'vault-key');
  } catch {
    throw new WrongPasswordError();
  }
}
