import type { VercelRequest, VercelResponse } from '@vercel/node';

const API_BASE = 'https://api.steampowered.com';
const STORE_BASE = 'https://store.steampowered.com';

export class SteamError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function getKey(): string {
  const key = process.env.STEAM_API_KEY;
  if (!key) throw new SteamError('missing_key', 'Steam API key is not configured.', 500);
  return key;
}

async function getJson<T>(url: URL): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new SteamError('steam_unreachable', 'Steam did not respond.', 502);
  }
  if (res.status === 429) throw new SteamError('rate_limited', 'Steam rate limit hit.', 429);
  if (res.status === 401 || res.status === 403) {
    throw new SteamError('forbidden', 'Steam rejected the request.', 502);
  }
  if (!res.ok) throw new SteamError('steam_error', `Steam returned ${res.status}.`, 502);
  try {
    return (await res.json()) as T;
  } catch {
    throw new SteamError('steam_error', 'Steam returned an invalid response.', 502);
  }
}

/** Calls api.steampowered.com adding the key. The URL (with the key) is never logged. */
export function steamApi<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, API_BASE);
  url.searchParams.set('key', getKey());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return getJson<T>(url);
}

/** Calls store.steampowered.com (no key needed). */
export function steamStore<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, STORE_BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return getJson<T>(url);
}

export function isSteamId64(value: string): boolean {
  return /^7656119\d{10}$/.test(value);
}

export function query(req: VercelRequest, name: string): string {
  const v = req.query[name];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
}

export function sendError(res: VercelResponse, err: unknown): void {
  if (err instanceof SteamError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  res.status(500).json({ error: 'internal', message: 'Unexpected error.' });
}

export function badRequest(res: VercelResponse, message: string): void {
  res.status(400).json({ error: 'bad_request', message });
}

export function cache(res: VercelResponse, sMaxAge: number, swr = 0): void {
  const swrPart = swr ? `, stale-while-revalidate=${swr}` : '';
  res.setHeader('Cache-Control', `public, s-maxage=${sMaxAge}${swrPart}`);
}
