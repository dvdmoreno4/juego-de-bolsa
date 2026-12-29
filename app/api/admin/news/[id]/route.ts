import { adminRoute, ApiError, check, db, parseId } from '@/src/lib/api';
import { loadGame } from '@/src/lib/gameData';

type Context = { params: Promise<{ id: string }> };

export const DELETE = adminRoute<Context>(async (_req, { params }) => {
  const id = parseId((await params).id, 'Noticia');
  const data = await loadGame();
  const news = data.news.find((n) => n.id === id);
  if (!news) throw new ApiError(404, 'Noticia no encontrada');
  if (data.rounds.find((r) => r.number === news.round_number)?.status !== 'pending') {
    throw new ApiError(409, 'Solo se borran noticias de rondas que no se han abierto');
  }
  check(await db().from('news').delete().eq('id', id));
});
