import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const list = (path: string) => readdir(path).catch(() => [] as string[]);

async function myDrive(root: string): Promise<string | undefined> {
  const name = (await list(root)).find((name) => ['My Drive', 'Mój dysk'].includes(name.normalize('NFC')));
  return name && join(root, name);
}

/** Only opens the picker in a handy place. Google Drive can also be kept elsewhere. */
export async function googleDrive(home: string, platform = process.platform): Promise<string | undefined> {
  // By default Google Drive is the G: disk. A mirrored one is a directory of the user.
  if (platform === 'win32') return (await myDrive('G:\\')) ?? myDrive(home);
  const clouds = join(home, 'Library', 'CloudStorage');
  const account = (await list(clouds)).find((name) => name.startsWith('GoogleDrive-'));
  return account && ((await myDrive(join(clouds, account))) ?? join(clouds, account));
}
