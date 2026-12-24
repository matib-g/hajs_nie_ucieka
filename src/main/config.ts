import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { z } from 'zod';

/** Settings of this computer only. They hold no password and no financial data. */
const configSchema = z.object({
  device: z.string().regex(/^[a-z0-9-]{1,80}$/),
  folder: z.string().nullable(),
});
export type Config = z.infer<typeof configSchema>;

/** Readable in the conflict screen, unique in the shared folder. */
function newDeviceName(): string {
  const host = hostname().toLowerCase().replace(/\.local$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${host.slice(0, 40) || 'computer'}-${randomUUID().slice(0, 8)}`;
}

export async function loadConfig(path: string): Promise<Config> {
  try {
    return configSchema.parse(JSON.parse(await readFile(path, 'utf8')));
  } catch {
    const config = { device: newDeviceName(), folder: null };
    await saveConfig(path, config);
    return config;
  }
}

export const saveConfig = (path: string, config: Config) => writeFile(path, JSON.stringify(config, null, 2));
