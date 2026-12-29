import { db, jsonBody, parseText, publicRoute, unwrap } from '@/src/lib/api';

export const POST = publicRoute(async (req) => {
  const name = parseText((await jsonBody(req)).name, 'El nombre del asesor', 80);
  const advisor = unwrap(
    await db().from('advisors').insert({ name }).select('id, name').single(),
    `Ya existe un asesor llamado ${name}`,
  );
  return { advisor };
});
