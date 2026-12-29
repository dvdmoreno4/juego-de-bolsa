import { publicRoute } from '@/src/lib/api';
import { loadGame, toView } from '@/src/lib/gameData';

export const dynamic = 'force-dynamic';

// Advisors' view: news of pending rounds stays hidden until the admin opens the round.
export const GET = publicRoute(async () => toView(await loadGame(), { admin: false }));
