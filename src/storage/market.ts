import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { MARKET_SOURCES } from '../core/market';
import { marketQuoteSchema } from '../core/model';
import { writeAtomically, type Repository } from './repository';

/**
 * Where this computer takes prices of funds and shares from, and the prices it got.
 * The sources let only the person who asked use the answers, so nothing here goes to the
 * shared folder. The file is encrypted with the household's key, because it shows what
 * the family owns.
 */
const marketSchema = z.object({
  source: z.enum(MARKET_SOURCES),
  /** For EODHD. Kept after choosing another source, so that nobody has to look for it again. */
  key: z.string().nullable(),
  quotes: marketQuoteSchema.array(),
});
export type Market = z.infer<typeof marketSchema>;

const nameFor = (repository: Repository) => `market-${repository.localName}.json`;

/** A missing or damaged file only means that the source has to be chosen again. */
export async function loadMarket(directory: string, repository: Repository): Promise<Market> {
  try {
    return marketSchema.parse(JSON.parse(repository.openLocal(await readFile(join(directory, nameFor(repository)), 'utf8'))));
  } catch {
    return { source: 'none', key: null, quotes: [] };
  }
}

export async function saveMarket(directory: string, repository: Repository, market: Market): Promise<void> {
  await writeAtomically(directory, nameFor(repository), repository.sealLocal(JSON.stringify(marketSchema.parse(market))));
}
