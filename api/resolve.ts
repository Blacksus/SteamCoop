import type { VercelRequest, VercelResponse } from '@vercel/node';
import { badRequest, cache, isSteamId64, query, sendError, steamApi } from './_lib/steam';

interface ResolveVanityResponse {
  response: { success: number; steamid?: string };
}

/** Extracts a SteamID64 or a vanity name from a raw id, profile URL or bare vanity. */
function parseInput(input: string): { steamid?: string; vanity?: string } {
  if (isSteamId64(input)) return { steamid: input };
  const match = input.match(/steamcommunity\.com\/(profiles|id)\/([^/?#\s]+)/i);
  if (match) {
    const value = decodeURIComponent(match[2]);
    return match[1].toLowerCase() === 'profiles' ? { steamid: value } : { vanity: value };
  }
  if (/^[A-Za-z0-9_-]{2,32}$/.test(input)) return { vanity: input };
  return {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const input = query(req, 'input');
  if (!input) return badRequest(res, 'Missing input.');

  const parsed = parseInput(input);
  if (parsed.steamid) {
    if (!isSteamId64(parsed.steamid)) return badRequest(res, 'Invalid SteamID64.');
    cache(res, 86400);
    return res.status(200).json({ steamid: parsed.steamid });
  }
  if (!parsed.vanity) return badRequest(res, 'Unrecognized input.');

  try {
    const data = await steamApi<ResolveVanityResponse>('/ISteamUser/ResolveVanityURL/v1/', {
      vanityurl: parsed.vanity,
    });
    if (data.response.success !== 1 || !data.response.steamid) {
      return res.status(404).json({ error: 'not_found', message: 'Profile not found.' });
    }
    cache(res, 86400);
    return res.status(200).json({ steamid: data.response.steamid });
  } catch (err) {
    return sendError(res, err);
  }
}
