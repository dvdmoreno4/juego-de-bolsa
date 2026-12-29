import { adminRoute, ApiError, db, jsonBody, parseId, parseNumber, parseText, unwrap } from '@/src/lib/api';
import { FIXED_ASSETS, normalizeTicker, ROUNDS } from '@/src/lib/game';
import { loadGame, savePrice } from '@/src/lib/gameData';

export const POST = adminRoute(async (req) => {
  const body = await jsonBody(req);
  const roundNumber = parseId(body.round, 'Ronda');
  if (roundNumber > ROUNDS) throw new ApiError(404, 'Ronda no encontrada');
  const ticker = normalizeTicker(parseText(body.ticker, 'El ticker', 10));
  if (!/^[A-Z0-9.\-]+$/.test(ticker)) throw new ApiError(400, 'El ticker solo admite letras, números, punto y guion');
  if (FIXED_ASSETS.some((a) => a.ticker === ticker)) throw new ApiError(400, `${ticker} ya está disponible como comodín en todas las rondas`);
  const title = parseText(body.title, 'El titular', 200);
  const text = typeof body.body === 'string' ? body.body.trim().slice(0, 2000) : '';

  const data = await loadGame();
  const round = data.rounds.find((r) => r.number === roundNumber);
  if (round?.status !== 'pending') throw new ApiError(409, 'Solo se agregan noticias a rondas que no se han abierto');

  const company = parseText(body.company, 'La empresa', 120);

  // Purchase price set by the admin. Required the first time the ticker enters the game;
  // a ticker repeated in a later round keeps its price unless a new one is given.
  const hasPrice = data.assetPrices.some((a) => a.ticker === ticker);
  const priceGiven = body.price !== undefined && body.price !== null && body.price !== '';
  if (!hasPrice && !priceGiven) throw new ApiError(400, `Indica el precio de compra de ${ticker}`);
  if (priceGiven) await savePrice(ticker, company, parseNumber(body.price, 'El precio de compra'));

  const news = unwrap(
    await db()
      .from('news')
      .insert({ round_number: roundNumber, ticker, company, title, body: text })
      .select('id, round_number, ticker, company, title, body')
      .single(),
  );
  return { news };
});
