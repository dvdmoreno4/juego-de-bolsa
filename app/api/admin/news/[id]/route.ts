import { adminRoute, ApiError, check, db, jsonBody, parseId, parseNumber, parseText, unwrap } from '@/src/lib/api';
import { FIXED_ASSETS, normalizeTicker } from '@/src/lib/game';
import { loadGame, savePrice } from '@/src/lib/gameData';

type Context = { params: Promise<{ id: string }> };

/**
 * Edits an event. Title, detail and display name can change in any round. The company (ticker)
 * only changes while the round is pending: once it opens, decisions may already use that ticker.
 * A price, if given, updates the asset's purchase price.
 */
export const PATCH = adminRoute<Context>(async (req, { params }) => {
  const id = parseId((await params).id, 'Evento');
  const body = await jsonBody(req);
  const data = await loadGame();
  const news = data.news.find((n) => n.id === id);
  if (!news) throw new ApiError(404, 'Evento no encontrado');
  const pending = data.rounds.find((r) => r.number === news.round_number)?.status === 'pending';

  const title = parseText(body.title, 'El titular', 200);
  const text = typeof body.body === 'string' ? body.body.trim().slice(0, 2000) : '';
  const company = parseText(body.company, 'La empresa', 120);

  let ticker = news.ticker;
  if (typeof body.ticker === 'string' && normalizeTicker(body.ticker) !== news.ticker) {
    if (!pending) throw new ApiError(409, 'La empresa de un evento solo se cambia antes de abrir la ronda');
    ticker = normalizeTicker(parseText(body.ticker, 'El ticker', 10));
    if (!/^[A-Z0-9.\-]+$/.test(ticker)) throw new ApiError(400, 'El ticker solo admite letras, números, punto y guion');
    if (FIXED_ASSETS.some((a) => a.ticker === ticker)) throw new ApiError(400, `${ticker} ya está disponible como comodín en todas las rondas`);
  }

  const priceGiven = body.price !== undefined && body.price !== null && body.price !== '';
  if (!priceGiven && !data.assetPrices.some((a) => a.ticker === ticker)) throw new ApiError(400, `Indica el precio de compra de ${ticker}`);
  if (priceGiven) await savePrice(ticker, company, parseNumber(body.price, 'El precio de compra'));

  const updated = unwrap(
    await db()
      .from('news')
      .update({ ticker, company, title, body: text })
      .eq('id', id)
      .select('id, round_number, ticker, company, title, body')
      .single(),
  );
  return { news: updated };
});

export const DELETE = adminRoute<Context>(async (_req, { params }) => {
  const id = parseId((await params).id, 'Evento');
  const data = await loadGame();
  const news = data.news.find((n) => n.id === id);
  if (!news) throw new ApiError(404, 'Evento no encontrado');
  if (data.rounds.find((r) => r.number === news.round_number)?.status !== 'pending') {
    throw new ApiError(409, 'Solo se borran eventos de rondas que no se han abierto');
  }
  check(await db().from('news').delete().eq('id', id));
});
