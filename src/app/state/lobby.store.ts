import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CoopCache } from '../core/coop-cache';
import { Player } from '../core/models';
import { SteamApiService, httpStatus } from '../core/steam-api.service';
import {
  GameMode,
  appidsByOwnerCount,
  categoryCounts,
  compareLibraries,
  filterByMode,
} from './compare';

export type GamesFilter = 'all' | 'common';

export const MAX_PLAYERS = 8;

export const MESSAGES = {
  empty: 'Digite um SteamID64 (17 dígitos) ou a URL do perfil.',
  notFound: 'Não encontramos esse perfil na Steam.',
  duplicate: 'Esse jogador já está na sala.',
  full: `A sala já tem ${MAX_PLAYERS} jogadores.`,
  steamDown: 'A Steam não respondeu. Tente de novo.',
} as const;

function errorMessage(err: unknown): string {
  switch (httpStatus(err)) {
    case 400:
      return MESSAGES.empty;
    case 404:
      return MESSAGES.notFound;
    default:
      return MESSAGES.steamDown;
  }
}

function nextColor(players: readonly Player[]): number {
  const used = new Set(players.map((p) => p.color));
  for (let color = 1; color <= MAX_PLAYERS; color++) if (!used.has(color)) return color;
  return 1;
}

@Injectable({ providedIn: 'root' })
export class LobbyStore {
  private readonly api = inject(SteamApiService);
  private readonly coopCache = inject(CoopCache);

  private readonly _players = signal<Player[]>([]);
  readonly players = this._players.asReadonly();
  /** Players set aside in "No lobby": kept for display, but treated as if removed. */
  private readonly _benched = signal<Player[]>([]);
  readonly benched = this._benched.asReadonly();
  readonly filter = signal<GamesFilter>('all');
  readonly mode = signal<GameMode>('coop');

  /** Players that count for comparisons (public library, loaded). */
  readonly validPlayers = computed(() => this._players().filter((p) => p.status === 'ready'));
  readonly canCompare = computed(() => this.validPlayers().length >= 2);

  readonly comparison = computed(() =>
    compareLibraries(this.validPlayers(), this.coopCache.results()),
  );

  /** `comparison` narrowed to the selected mode. */
  readonly modeComparison = computed(() => filterByMode(this.comparison(), this.mode()));

  readonly visibleGames = computed(() =>
    this.canCompare() && this.filter() === 'common'
      ? this.modeComparison().common
      : this.modeComparison().union,
  );

  /** steamid -> number of coop and PvP games found so far. */
  readonly gameCounts = computed(() => {
    const categories = this.coopCache.results();
    return new Map(
      [...this._players(), ...this._benched()].map((p) => [
        p.steamid,
        categoryCounts(p, categories),
      ]),
    );
  });

  private readonly wantedAppids = computed(() => appidsByOwnerCount(this.validPlayers()));

  /** How many of the valid players' games have been classified (or given up on). */
  readonly checkProgress = computed(() => {
    const results = this.coopCache.results();
    const failed = this.coopCache.failed();
    const wanted = this.wantedAppids();
    const done = wanted.filter((id) => results.has(id) || failed.has(id)).length;
    return { done, total: wanted.length };
  });
  readonly checking = computed(() => {
    const { done, total } = this.checkProgress();
    return done < total;
  });

  constructor() {
    effect(() => {
      const appids = this.wantedAppids();
      untracked(() => this.coopCache.sync(appids));
    });
  }

  /** Adds a player from a SteamID64, profile URL or vanity name. Resolves to an error message, or null on success. */
  async addPlayer(input: string): Promise<string | null> {
    const value = input.trim();
    if (!value) return MESSAGES.empty;
    if (this._players().length >= MAX_PLAYERS) return MESSAGES.full;

    let steamid: string;
    try {
      steamid = await this.api.resolve(value);
    } catch (err) {
      return errorMessage(err);
    }
    if (this.has(steamid)) return MESSAGES.duplicate;

    let summary;
    try {
      summary = await this.api.player(steamid);
    } catch (err) {
      return errorMessage(err);
    }
    // Re-check: another add may have finished while we were waiting.
    if (this.has(steamid)) return MESSAGES.duplicate;
    if (this._players().length >= MAX_PLAYERS) return MESSAGES.full;

    // A benched player counts as removed, so adding them again replaces the benched entry.
    this._benched.update((benched) => benched.filter((p) => p.steamid !== steamid));
    this._players.update((players) => [
      ...players,
      {
        steamid,
        name: summary.name,
        avatar: summary.avatar,
        color: nextColor(players),
        status: summary.isPublic ? 'loading' : 'private',
        games: [],
      },
    ]);
    if (!summary.isPublic) return null;

    try {
      const owned = await this.api.ownedGames(steamid);
      this.patch(steamid, { status: owned.private ? 'private' : 'ready', games: owned.games });
      return null;
    } catch {
      this.removePlayer(steamid);
      return MESSAGES.steamDown;
    }
  }

  /** Moves a player from the room to "No lobby", where they no longer count for anything. */
  benchPlayer(steamid: string): void {
    const player = this._players().find((p) => p.steamid === steamid);
    if (!player) return;
    this._players.update((players) => players.filter((p) => p.steamid !== steamid));
    this._benched.update((benched) => [...benched, player]);
  }

  /** Brings a benched player back to the room. Resolves to an error message, or null on success. */
  restorePlayer(steamid: string): string | null {
    const player = this._benched().find((p) => p.steamid === steamid);
    if (!player) return null;
    if (this._players().length >= MAX_PLAYERS) return MESSAGES.full;
    this._benched.update((benched) => benched.filter((p) => p.steamid !== steamid));
    this._players.update((players) => {
      // The color may have been taken by someone added while this player was benched.
      const color = players.some((p) => p.color === player.color) ? nextColor(players) : player.color;
      return [...players, { ...player, color }];
    });
    return null;
  }

  /** Deletes a player for good, from the room or from "No lobby". */
  removePlayer(steamid: string): void {
    this._players.update((players) => players.filter((p) => p.steamid !== steamid));
    this._benched.update((benched) => benched.filter((p) => p.steamid !== steamid));
  }

  private has(steamid: string): boolean {
    return this._players().some((p) => p.steamid === steamid);
  }

  /** Updates a player wherever it is (it may have been benched or removed while loading). */
  private patch(steamid: string, changes: Partial<Player>): void {
    const apply = (players: Player[]) =>
      players.map((p) => (p.steamid === steamid ? { ...p, ...changes } : p));
    this._players.update(apply);
    this._benched.update(apply);
  }
}
