import { net } from 'electron';
import { today, type IsoDate } from '../core/dates';
import { eodhdPricesUrl, eodhdSearchUrl, parseEodhdPrices, parseEodhdSearch } from '../core/eodhd';
import { mergePrices, outdatedListings, type FoundListing, type MarketSource } from '../core/market';
import type { Listing, MarketQuote } from '../core/model';
import { parseYahooListing, parseYahooPrices, parseYahooSearch, toYahoo, yahooListingUrl, yahooPricesUrl, yahooSearchUrl } from '../core/yahoo';
import type { MarketState } from '../shared';
import { loadMarket, saveMarket, type Market } from '../storage/market';
import type { Repository } from '../storage/repository';

type Problem = 'market-key' | 'market-limit' | 'market-refused' | 'network';

export class MarketError extends Error {
  constructor(readonly code: Problem) {
    super(code);
    this.name = 'MarketError';
  }
}

/** Errors never carry the address, because it can contain the key. */
async function ask<T>(url: string, problems: Record<number, Problem>, parse: (body: unknown) => T): Promise<T> {
  let status = 0;
  try {
    const response = await net.fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15_000) });
    status = response.status;
    if (response.ok) return parse(await response.json());
  } catch {
    // Reported below like any other unusable answer.
  }
  throw new MarketError(problems[status] ?? 'network');
}

interface Source {
  prices(listing: Listing, from: IsoDate): Promise<MarketQuote[]>;
  search(text: string): Promise<FoundListing[]>;
}

function eodhd(key: string): Source {
  // 403: the plan does not cover the question. 404: the symbol is unknown.
  const problems = { 401: 'market-key', 402: 'market-limit', 403: 'market-refused', 404: 'market-refused', 429: 'market-limit' } as const;
  return {
    prices: (listing, from) => ask(eodhdPricesUrl(listing.symbol, from, key), problems, (body) => parseEodhdPrices(listing, body)),
    search: (text) => ask(eodhdSearchUrl(text, key), problems, parseEodhdSearch),
  };
}

function yahoo(): Source {
  const problems = { 401: 'market-limit', 403: 'market-limit', 404: 'market-refused', 429: 'market-limit' } as const;
  return {
    async prices({ symbol }, from) {
      const yahooSymbol = toYahoo(symbol);
      if (yahooSymbol === null) throw new MarketError('market-refused');
      return ask(yahooPricesUrl(yahooSymbol, from, today()), problems, (body) => parseYahooPrices(symbol, body));
    },
    async search(text) {
      const found = await ask(yahooSearchUrl(text), problems, parseYahooSearch);
      const listings = await Promise.allSettled(
        found.map(({ symbol, yahooSymbol, name }) =>
          ask(yahooListingUrl(yahooSymbol), problems, (body) => parseYahooListing(symbol, name, body)),
        ),
      );
      const failed = listings.find((result) => result.status === 'rejected');
      if (failed && listings.every((result) => result.status === 'rejected')) throw failed.reason;
      return listings.flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []));
    },
  };
}

function sourceOf({ source, key }: Market): Source | null {
  if (source === 'yahoo') return yahoo();
  return source === 'eodhd' && key !== null ? eodhd(key) : null;
}

const toState = ({ source, key, quotes }: Market): MarketState => ({ source, hasKey: key !== null, quotes });

/** Fund and share prices of the open household, from the source chosen on this computer. */
export class MarketPrices {
  /** Listings already asked about today, so that a holiday does not use up a daily limit. */
  private readonly asked = new Set<string>();
  /** Reads and writes of the file run one after another. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly directory: string) {}

  state(repository: Repository): Promise<MarketState> {
    return this.enqueue(async () => toState(await loadMarket(this.directory, repository)));
  }

  /** Without a new key, EODHD uses the one saved before. */
  choose(repository: Repository, source: MarketSource, newKey: string | null): Promise<MarketState> {
    return this.enqueue(async () => {
      const saved = await loadMarket(this.directory, repository);
      const market = { ...saved, source, key: newKey ?? saved.key };
      if (source === 'eodhd' && market.key === null) throw new MarketError('market-key');
      await saveMarket(this.directory, repository, market);
      return toState(market);
    });
  }

  search(repository: Repository, text: string): Promise<FoundListing[]> {
    return this.enqueue(async () => sourceOf(await loadMarket(this.directory, repository))?.search(text) ?? []);
  }

  /** Saves whatever arrived, and only then reports a problem. */
  refresh(repository: Repository): Promise<MarketState> {
    return this.enqueue(async () => {
      const market = await loadMarket(this.directory, repository);
      const source = sourceOf(market);
      if (!source) return toState(market);
      const day = today();
      const fetched: MarketQuote[] = [];
      let problem: MarketError | null = null;
      for (const { listing, from } of outdatedListings(repository.state().household.asset, market.quotes, day)) {
        const question = `${day} ${market.source} ${listing.symbol}`;
        if (this.asked.has(question)) continue;
        try {
          fetched.push(...(await source.prices(listing, from)));
          this.asked.add(question);
        } catch (error) {
          problem = error as MarketError;
          // One unknown symbol says nothing about the others. Any other problem would repeat.
          if (problem.code !== 'market-refused') break;
        }
      }
      const updated = { ...market, quotes: mergePrices(market.quotes, fetched) };
      if (fetched.length > 0) await saveMarket(this.directory, repository, updated);
      if (problem) throw problem;
      return toState(updated);
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
