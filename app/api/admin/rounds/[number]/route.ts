import { adminRoute, ApiError, check, db, jsonBody, parseId, parseNumber } from '@/src/lib/api';
import { NEWS_PER_ROUND, ROUNDS, tickersToPrice, tradableTickers } from '@/src/lib/game';
import { captureStartPrices, loadGame } from '@/src/lib/gameData';

type Context = { params: Promise<{ number: string }> };

/**
 * { action: 'open' }: publishes the round's news so advisors can record decisions.
 * { action: 'close', moves: { TICKER: pct } }: applies the price moves and ends the round.
 */
export const POST = adminRoute<Context>(async (req, { params }) => {
  const number = parseId((await params).number, 'Ronda');
  if (number > ROUNDS) throw new ApiError(404, 'Ronda no encontrada');
  const body = await jsonBody(req);
  const data = await loadGame();
  const round = data.rounds.find((r) => r.number === number);
  if (!round) throw new ApiError(404, 'Ronda no encontrada');

  if (body.action === 'open') {
    if (round.status !== 'pending') throw new ApiError(409, `La ronda ${number} ya se abrió`);
    if (data.rounds.some((r) => r.status === 'open')) throw new ApiError(409, 'Cierra la ronda abierta antes de abrir otra');
    if (number > 1 && data.rounds.find((r) => r.number === number - 1)?.status !== 'closed') {
      throw new ApiError(409, `Primero cierra la ronda ${number - 1}`);
    }
    const count = data.news.filter((n) => n.round_number === number).length;
    if (count !== NEWS_PER_ROUND) throw new ApiError(409, `La ronda ${number} necesita ${NEWS_PER_ROUND} noticias (tiene ${count})`);
    // Real Yahoo price of this round's assets (and SPY, GLD, SH on round 1) becomes their start price.
    await captureStartPrices(data, tradableTickers(data.news, number));
    check(await db().from('rounds').update({ status: 'open', opened_at: new Date().toISOString() }).eq('number', number).eq('status', 'pending'));
    return;
  }

  if (body.action === 'close') {
    if (round.status !== 'open') throw new ApiError(409, `La ronda ${number} no está abierta`);
    const input = typeof body.moves === 'object' && body.moves !== null ? (body.moves as Record<string, unknown>) : {};
    const moves = tickersToPrice(data.news, number).map((ticker) => {
      const pct = parseNumber(input[ticker], `El movimiento de ${ticker}`);
      if (pct <= -100) throw new ApiError(400, `El movimiento de ${ticker} debe ser mayor que -100%`);
      if (pct > 1000) throw new ApiError(400, `El movimiento de ${ticker} no puede pasar de 1000%`);
      return { round_number: number, ticker, pct };
    });
    check(await db().from('price_moves').upsert(moves, { onConflict: 'round_number,ticker' }));
    check(await db().from('rounds').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('number', number).eq('status', 'open'));
    return;
  }

  throw new ApiError(400, 'Acción no válida');
});
