import { adminRoute, check, db } from '@/src/lib/api';

// Starts the game over: deletes every decision and price move and sets all rounds back to pending.
// Advisors, people, news and the admin's purchase prices are kept.
export const POST = adminRoute(async () => {
  check(await db().from('decisions').delete().gt('id', 0));
  check(await db().from('price_moves').delete().gt('round_number', 0));
  check(await db().from('rounds').update({ status: 'pending', opened_at: null, closed_at: null }).gt('number', 0));
});
