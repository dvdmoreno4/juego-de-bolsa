import { adminRoute } from '@/src/lib/api';
import { loadGame, toView } from '@/src/lib/gameData';

export const dynamic = 'force-dynamic';

// Admin view: includes news of rounds that are not open yet.
export const GET = adminRoute(async () => toView(await loadGame(), { admin: true }));
