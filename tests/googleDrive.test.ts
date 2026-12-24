import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { googleDrive } from '../src/main/googleDrive';

let home: string;
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'hajs-home-'));
});
afterEach(() => rm(home, { recursive: true, force: true }));

it('finds Google Drive on a Mac, also under its Polish name', async () => {
  const account = join(home, 'Library/CloudStorage/GoogleDrive-rodzina@example.com');
  await mkdir(account, { recursive: true });
  expect(await googleDrive(home, 'darwin')).toBe(account);
  await mkdir(join(account, 'Mój dysk'));
  expect(await googleDrive(home, 'darwin')).toBe(join(account, 'Mój dysk'));
});

it('finds a mirrored Google Drive on Windows', async () => {
  await mkdir(join(home, 'My Drive'));
  expect(await googleDrive(home, 'win32')).toBe(join(home, 'My Drive'));
});

it('leaves the picker alone without Google Drive', async () => {
  expect(await googleDrive(home, 'darwin')).toBeUndefined();
  expect(await googleDrive(home, 'win32')).toBeUndefined();
});
