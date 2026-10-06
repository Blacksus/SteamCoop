import type { VercelRequest, VercelResponse } from '@vercel/node';
import { badRequest, cache, query, sendError, steamStore } from './_lib/steam';

/** Steam store category ids. */
const ONLINE_COOP_CATEGORY = 38;
const ONLINE_PVP_CATEGORY = 36;

type AppDetailsResponse = Record<
  string,
  { success: boolean; data?: { categories?: { id: number }[] } }
>;

/**
 * Tells whether one game has the Online Co-op and Online PvP categories. One appid per
 * call keeps each response individually cacheable on the Vercel CDN.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const raw = query(req, 'appid');
  if (!/^\d{1,10}$/.test(raw)) return badRequest(res, 'Invalid appid.');

  try {
    const data = await steamStore<AppDetailsResponse>('/api/appdetails', {
      appids: raw,
      filters: 'categories',
      cc: 'br',
      l: 'portuguese',
    });
    const entry = data?.[raw];
    // A missing entry is treated as rate limiting: it must not be cached as "not coop".
    if (!entry) {
      return res.status(429).json({ error: 'rate_limited', message: 'Steam rate limit hit.' });
    }
    // `success: false` means the app has no store page (removed or delisted): definitive "not coop".
    const ids = new Set(entry.success ? (entry.data?.categories ?? []).map((c) => c.id) : []);
    cache(res, 604800, 86400);
    return res.status(200).json({
      appid: Number(raw),
      coop: ids.has(ONLINE_COOP_CATEGORY),
      vs: ids.has(ONLINE_PVP_CATEGORY),
    });
  } catch (err) {
    return sendError(res, err);
  }
}
