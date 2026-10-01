import type { VercelRequest, VercelResponse } from '@vercel/node';
import { badRequest, cache, isSteamId64, query, sendError, steamApi } from './_lib/steam';

interface OwnedGamesResponse {
  response: { games?: { appid: number; name?: string }[] };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const steamid = query(req, 'steamid');
  if (!isSteamId64(steamid)) return badRequest(res, 'Invalid steamid.');

  try {
    const data = await steamApi<OwnedGamesResponse>('/IPlayerService/GetOwnedGames/v1/', {
      steamid,
      include_appinfo: '1',
      include_played_free_games: '1',
    });
    // Private libraries come back as an empty `response` object.
    const games = data.response.games;
    cache(res, 600);
    return res.status(200).json({
      steamid,
      private: !games,
      games: (games ?? []).map((g) => ({ appid: g.appid, name: g.name ?? String(g.appid) })),
    });
  } catch (err) {
    return sendError(res, err);
  }
}
