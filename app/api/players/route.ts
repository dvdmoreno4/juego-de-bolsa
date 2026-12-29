import { ApiError, db, jsonBody, parseId, parseText, publicRoute, unwrap } from '@/src/lib/api';

export const POST = publicRoute(async (req) => {
  const body = await jsonBody(req);
  const advisorId = parseId(body.advisorId, 'Asesor');
  const name = parseText(body.name, 'El nombre de la persona', 80);
  const advisor = await db().from('advisors').select('id').eq('id', advisorId).maybeSingle();
  if (!advisor.data) throw new ApiError(404, 'Asesor no encontrado');
  const player = unwrap(await db().from('players').insert({ advisor_id: advisorId, name }).select('id, advisor_id, name').single());
  return { player };
});
