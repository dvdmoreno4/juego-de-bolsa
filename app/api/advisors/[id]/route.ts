import { adminRoute, check, db, parseId } from '@/src/lib/api';

type Context = { params: Promise<{ id: string }> };

// Removing an advisor also removes their people and decisions (on delete cascade), so it is admin-only.
export const DELETE = adminRoute<Context>(async (_req, { params }) => {
  const id = parseId((await params).id, 'Asesor');
  check(await db().from('advisors').delete().eq('id', id));
});
