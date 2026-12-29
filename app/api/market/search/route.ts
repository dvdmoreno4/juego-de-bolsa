import { adminRoute } from '@/src/lib/api';
import { searchCompanies } from '@/src/lib/market';

export const dynamic = 'force-dynamic';

// Company search for the admin's news form.
export const GET = adminRoute(async (req) => {
  const query = req.nextUrl.searchParams.get('q')?.trim().slice(0, 60) ?? '';
  return { results: query ? await searchCompanies(query) : [] };
});
