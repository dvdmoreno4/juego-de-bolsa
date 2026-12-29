// Server only: Yahoo Finance access through yahoo-finance2.
import YahooFinance from 'yahoo-finance2';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

export type MarketQuote = { symbol: string; name: string; price: number; currency: string | null };
export type MarketSearchResult = { symbol: string; name: string; exchange: string | null; type: string };

export async function getQuote(symbol: string): Promise<MarketQuote | null> {
  try {
    const quote = await yahooFinance.quote(symbol);
    if (!quote || quote.regularMarketPrice == null) return null;
    return {
      symbol: quote.symbol,
      name: quote.longName ?? quote.shortName ?? quote.symbol,
      price: quote.regularMarketPrice,
      currency: quote.currency ?? null,
    };
  } catch (error) {
    console.error(`Yahoo quote failed for ${symbol}:`, error);
    return null;
  }
}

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
