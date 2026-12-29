import { ApiError, db, jsonBody, parseId, parseNumber, publicRoute, unwrap } from '@/src/lib/api';
import { computePortfolio, normalizeTicker, tradableTickers, type Action, type Decision } from '@/src/lib/game';
import { loadGame, openRound, priceBook } from '@/src/lib/gameData';

const ACTIONS: Action[] = ['buy', 'sell', 'hold', 'none'];

export const POST = publicRoute(async (req) => {
  const body = await jsonBody(req);
  const playerId = parseId(body.playerId, 'Persona');
  const ticker = normalizeTicker(typeof body.ticker === 'string' ? body.ticker : '');
  const action = body.action as Action;
  if (!ACTIONS.includes(action)) throw new ApiError(400, 'Acción no válida');

  const data = await loadGame();
  if (!data.players.some((p) => p.id === playerId)) throw new ApiError(404, 'Persona no encontrada');
  const round = openRound(data);
  if (!round) throw new ApiError(409, 'No hay una ronda abierta');
  if (!tradableTickers(data.news, round.number).includes(ticker)) throw new ApiError(400, `${ticker || 'El activo'} no se puede operar en esta ronda`);

  const existing = data.decisions.filter((d) => d.player_id === playerId);
  if (existing.some((d) => d.round_number === round.number && d.ticker === ticker)) {
    throw new ApiError(409, `Ya hay una decisión para ${ticker} en esta ronda. Bórrala para cambiarla.`);
  }

  // Closing a position (sell a long, buy back a short) uses the whole position, so it takes no amount.
  const prices = priceBook(data);
  const position = computePortfolio(existing, prices).openPositions.find((p) => p.ticker === ticker);
  const closing = position && ((action === 'sell' && position.side === 'long') || (action === 'buy' && position.side === 'short'));
  const amount = action === 'hold' || action === 'none' || closing ? null : parseNumber(body.amount, 'El monto');

  const candidate: Decision = {
    id: Number.MAX_SAFE_INTEGER,
    player_id: playerId,
    round_number: round.number,
    ticker,
    action,
    amount,
    created_at: new Date().toISOString(),
  };
  computePortfolio([...existing, candidate], prices); // throws GameRuleError (400) when not allowed

  const decision = unwrap(
    await db()
      .from('decisions')
      .insert({ player_id: playerId, round_number: round.number, ticker, action, amount })
      .select('id')
      .single(),
    `Ya hay una decisión para ${ticker} en esta ronda`,
  );
  return { decision };
});
