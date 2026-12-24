import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { marketQuoteSchema } from '../core/model';
import { writeAtomically, type Repository } from './repository';

/**
 * The key to the price provider and the prices it returned. They belong to the person
 * who has the key, so they are kept on this computer, outside the shared folder.
 * The file is encrypted with the household's key, because it shows what the family owns.
 */
const marketSchema = z.object({
  key: z.string().nullable(),
  quotes: marketQuoteSchema.array(),
});
export type Market = z.infer<typeof marketSchema>;

const nameFor = (repository: Repository) => `market-${repository.localName}.json`;

/** A missing or damaged file only means that the prices have to be fetched again. */
export async function loadMarket(directory: string, repository: Repository): Promise<Market> {
  const name = nameFor(repository);
  try {
    return marketSchema.parse(JSON.parse(repository.openLocal(await readFile(join(directory, name), 'utf8'))));
  } catch {
    return { key: null, quotes: [] };
  }
}

export async function saveMarket(directory: string, repository: Repository, market: Market): Promise<void> {
  await writeAtomically(directory, nameFor(repository), repository.sealLocal(JSON.stringify(marketSchema.parse(market))));
}
