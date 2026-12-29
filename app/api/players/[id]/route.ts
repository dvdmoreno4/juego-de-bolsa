import { check, db, parseId, publicRoute } from '@/src/lib/api';

type Context = { params: Promise<{ id: string }> };

// Advisors add and remove their own people. Removing a person also removes their decisions.
export const DELETE = publicRoute<Context>(async (_req, { params }) => {
  const id = parseId((await params).id, 'Persona');
  check(await db().from('players').delete().eq('id', id));
});
