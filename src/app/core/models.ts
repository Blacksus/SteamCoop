export interface Game {
  appid: number;
  name: string;
}

/**
 * `loading`: library being fetched. `private`: profile or library hidden, left out of comparisons.
 * `cached`: remembered from a previous visit, library not fetched yet.
 */
export type PlayerStatus = 'loading' | 'ready' | 'private' | 'cached';

export interface Player {
  steamid: string;
  name: string;
  avatar: string;
  /** 1-based index into the `--player-N` palette. */
  color: number;
  status: PlayerStatus;
  games: readonly Game[];
}

export interface PlayerSummary {
  steamid: string;
  name: string;
  avatar: string;
  isPublic: boolean;
}

export interface OwnedGames {
  steamid: string;
  private: boolean;
  games: Game[];
}

/** Store categories the app cares about for one game. */
export interface GameCategories {
  /** Online Co-op (category 38). */
  coop: boolean;
  /** Online PvP (category 36). */
  vs: boolean;
}
