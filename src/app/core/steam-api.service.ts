import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GameCategories, OwnedGames, PlayerSummary } from './models';

/** HTTP status of a failed API call; 0 for network failures or unknown errors. */
export function httpStatus(err: unknown): number {
  return err instanceof HttpErrorResponse ? err.status : 0;
}

/** Talks only to the app's own `/api` routes, never to Steam directly. */
@Injectable({ providedIn: 'root' })
export class SteamApiService {
  private readonly http = inject(HttpClient);

  async resolve(input: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.get<{ steamid: string }>('/api/resolve', { params: { input } }),
    );
    return res.steamid;
  }

  player(steamid: string): Promise<PlayerSummary> {
    return firstValueFrom(this.http.get<PlayerSummary>('/api/player', { params: { steamid } }));
  }

  ownedGames(steamid: string): Promise<OwnedGames> {
    return firstValueFrom(
      this.http.get<OwnedGames>('/api/owned-games', { params: { steamid } }),
    );
  }

  async categories(appid: number): Promise<GameCategories> {
    const res = await firstValueFrom(
      this.http.get<{ appid: number } & GameCategories>('/api/categories', { params: { appid } }),
    );
    return { coop: res.coop, vs: res.vs };
  }
}
