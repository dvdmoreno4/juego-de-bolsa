import { FIXED_ASSETS, type News } from '../../lib/game';

/** Display name of a ticker: the company from its news, or the fixed ETF name. */
export function assetName(ticker: string, news: News[]): string {
  const fixed = FIXED_ASSETS.find((a) => a.ticker === ticker);
  if (fixed) return fixed.name;
  return news.find((n) => n.ticker === ticker)?.company ?? ticker;
}
