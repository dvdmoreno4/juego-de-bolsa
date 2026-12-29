import { adminRoute, ApiError, jsonBody, parseNumber } from '@/src/lib/api';
import { FIXED_ASSETS, normalizeTicker } from '@/src/lib/game';
import { loadGame, savePrice } from '@/src/lib/gameData';

// Sets the purchase price of SPY, GLD, SH or a ticker that already has news. Returns are % based,
// so a price change only changes the dollars shown, never anyone's result.
export const POST = adminRoute(async (req) => {
  const body = await jsonBody(req);
  const ticker = normalizeTicker(typeof body.ticker === 'string' ? body.ticker : '');
  const data = await loadGame();
  const name = FIXED_ASSETS.find((a) => a.ticker === ticker)?.name ?? data.news.find((n) => n.ticker === ticker)?.company;
  if (!name) throw new ApiError(404, `${ticker || 'El activo'} no está en el juego`);
  await savePrice(ticker, name, parseNumber(body.price, 'El precio de compra'));
});
