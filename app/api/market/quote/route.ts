import { adminRoute, ApiError } from '@/src/lib/api';
import { normalizeTicker } from '@/src/lib/game';
import { getQuote } from '@/src/lib/market';

export const dynamic = 'force-dynamic';

// Current Yahoo price and name of one ticker, for the admin's news form.
export const GET = adminRoute(async (req) => {
  const symbol = normalizeTicker(req.nextUrl.searchParams.get('symbol') ?? '');
  if (!symbol) throw new ApiError(400, 'Falta el ticker');
  const quote = await getQuote(symbol);
  if (!quote) throw new ApiError(404, `Yahoo Finance no tiene precio para ${symbol}`);
  return { quote };
});
