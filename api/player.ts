import type { VercelRequest, VercelResponse } from '@vercel/node';
import { badRequest, cache, isSteamId64, query, sendError, steamApi } from './_lib/steam';

interface PlayerSummariesResponse {
  response: {
    players: {
      steamid: string;
      personaname: string;
      avatarfull: string;
      communityvisibilitystate: number;
    }[];
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const steamid = query(req, 'steamid');
  if (!isSteamId64(steamid)) return badRequest(res, 'Invalid steamid.');

  try {
    const data = await steamApi<PlayerSummariesResponse>('/ISteamUser/GetPlayerSummaries/v2/', {
      steamids: steamid,
    });
    const player = data.response.players[0];
    if (!player) return res.status(404).json({ error: 'not_found', message: 'Profile not found.' });
    cache(res, 3600);
    return res.status(200).json({
      steamid: player.steamid,
      name: player.personaname,
      avatar: player.avatarfull,
      isPublic: player.communityvisibilitystate === 3,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
