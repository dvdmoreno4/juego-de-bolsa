// Server only: Yahoo Finance company search through yahoo-finance2. Used for tickers and names only;
// prices are set by the admin.
import YahooFinance from 'yahoo-finance2';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

export type MarketSearchResult = { symbol: string; name: string; exchange: string | null; type: string };

type RawSearchQuote = {
  symbol?: string;
  shortname?: string;
  longname?: string;
  exchDisp?: string;
  quoteType?: string;
  isYahooFinance?: boolean;
};

export async function searchCompanies(query: string): Promise<MarketSearchResult[]> {
  try {
    const result = await yahooFinance.search(query, { quotesCount: 8, newsCount: 0 });
    return (result.quotes as unknown as RawSearchQuote[])
      .filter((q) => q.isYahooFinance && q.symbol && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF'))
      .map((q) => ({
        symbol: q.symbol!,
        name: q.longname ?? q.shortname ?? q.symbol!,
        exchange: q.exchDisp ?? null,
        type: q.quoteType!,
      }));
  } catch (error) {
    console.error(`Yahoo search failed for ${query}:`, error);
    return [];
  }
}
