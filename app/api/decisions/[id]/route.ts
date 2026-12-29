import { ApiError, check, db, parseId, publicRoute } from '@/src/lib/api';
import { computePortfolio } from '@/src/lib/game';
import { loadGame, openRound, priceBook } from '@/src/lib/gameData';

type Context = { params: Promise<{ id: string }> };

// Only decisions of the open round can be undone, and only if the rest still adds up
// (for example, a sale whose cash paid for another purchase cannot be removed first).
export const DELETE = publicRoute<Context>(async (_req, { params }) => {
  const id = parseId((await params).id, 'Decisión');
  const data = await loadGame();
  const decision = data.decisions.find((d) => d.id === id);
  if (!decision) throw new ApiError(404, 'Decisión no encontrada');
  if (decision.round_number !== openRound(data)?.number) throw new ApiError(409, 'Solo se pueden borrar decisiones de la ronda abierta');

  const remaining = data.decisions.filter((d) => d.player_id === decision.player_id && d.id !== id);
  computePortfolio(remaining, priceBook(data));

  check(await db().from('decisions').delete().eq('id', id));
});
