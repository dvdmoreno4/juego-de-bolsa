import { adminRoute, check, db } from '@/src/lib/api';

// Starts the game over: deletes every decision, price move and start price, and sets all rounds back
// to pending. Advisors, people and news are kept. Start prices are taken again from Yahoo as rounds open.
export const POST = adminRoute(async () => {
  check(await db().from('decisions').delete().gt('id', 0));
  check(await db().from('price_moves').delete().gt('round_number', 0));
  check(await db().from('asset_prices').delete().neq('ticker', ''));
  check(await db().from('rounds').update({ status: 'pending', opened_at: null, closed_at: null }).gt('number', 0));
});
