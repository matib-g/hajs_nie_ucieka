import { net } from 'electron';
import { today } from '../core/dates';
import { mergePrices, outdatedListings, parsePrices, parseSearch, pricesUrl, searchUrl, type FoundListing } from '../core/market';
import type { MarketQuote } from '../core/model';
import type { MarketState } from '../shared';
import { loadMarket, saveMarket } from '../storage/market';
import type { Repository } from '../storage/repository';

type Problem = 'market-key' | 'market-limit' | 'market-refused' | 'network';

export class MarketError extends Error {
  constructor(readonly code: Problem) {
    super(code);
    this.name = 'MarketError';
  }
}

/** 403: the plan does not cover the question. 404: the symbol is unknown. */
const PROBLEMS: Record<number, Problem> = {
  401: 'market-key',
  402: 'market-limit',
  403: 'market-refused',
  404: 'market-refused',
  429: 'market-limit',
};

/** Errors never carry the address, because it contains the key. */
async function ask<T>(url: string, parse: (body: unknown) => T): Promise<T> {
  let status = 0;
  try {
    const response = await net.fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15_000) });
    status = response.status;
    if (response.ok) return parse(await response.json());
  } catch {
    // Reported below like any other unusable answer.
  }
  throw new MarketError(PROBLEMS[status] ?? 'network');
}

/** Fund and share prices of one open household, fetched with the key saved on this computer. */
export class MarketPrices {
  /** Listings already asked about today, so that a holiday does not use up the daily limit. */
  private readonly asked = new Set<string>();
  /** Reads and writes of the file run one after another. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly directory: string) {}

  state(repository: Repository): Promise<MarketState> {
    return this.enqueue(async () => {
      const { key, quotes } = await loadMarket(this.directory, repository);
      return { hasKey: key !== null, quotes };
    });
  }

  setKey(repository: Repository, key: string | null): Promise<MarketState> {
    return this.enqueue(async () => {
      const { quotes } = await loadMarket(this.directory, repository);
      await saveMarket(this.directory, repository, { key, quotes });
      return { hasKey: key !== null, quotes };
    });
  }

  search(repository: Repository, text: string): Promise<FoundListing[]> {
    return this.enqueue(async () => {
      const { key } = await loadMarket(this.directory, repository);
      if (key === null) throw new MarketError('market-key');
      return ask(searchUrl(text, key), parseSearch);
    });
  }

  /** Saves whatever arrived, and only then reports a problem. */
  refresh(repository: Repository): Promise<MarketState> {
    return this.enqueue(async () => {
      const { key, quotes } = await loadMarket(this.directory, repository);
      if (key === null) return { hasKey: false, quotes };
      const day = today();
      const fetched: MarketQuote[] = [];
      let problem: MarketError | null = null;
      for (const { listing, from } of outdatedListings(repository.state().household.asset, quotes, day)) {
        const question = `${day} ${listing.symbol}`;
        if (this.asked.has(question)) continue;
        try {
          fetched.push(...(await ask(pricesUrl(listing.symbol, from, key), (body) => parsePrices(listing, body))));
          this.asked.add(question);
        } catch (error) {
          problem = error as MarketError;
          // One unknown symbol says nothing about the others. Any other problem would repeat.
          if (problem.code !== 'market-refused') break;
        }
      }
      const merged = mergePrices(quotes, fetched);
      if (fetched.length > 0) await saveMarket(this.directory, repository, { key, quotes: merged });
      if (problem) throw problem;
      return { hasKey: true, quotes: merged };
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
