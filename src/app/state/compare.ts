import { GameCategories, Player } from '../core/models';

/** A game that is Online Co-op, Online PvP or both, with the players who own it. */
export interface GameEntry extends GameCategories {
  appid: number;
  name: string;
  /** steamids of the players who own the game, in player order. */
  owners: string[];
}

/** Which games to show: coop only, PvP only, or both. */
export type GameMode = 'coop' | 'vs' | 'all';

export interface Comparison {
  /** Coop or PvP games owned by at least one player. */
  union: GameEntry[];
  /** Coop or PvP games owned by every player. */
  common: GameEntry[];
}

const collator = new Intl.Collator('pt-BR');

function byOwnersThenName(a: GameEntry, b: GameEntry): number {
  return b.owners.length - a.owners.length || collator.compare(a.name, b.name);
}

/**
 * Compares the coop and PvP games of `players` (expected to be the valid ones only).
 * A game counts when `categories` says it is coop, PvP or both; unknown appids are left out.
 * Each entry keeps both flags, so callers can narrow the lists to one mode.
 */
export function compareLibraries(
  players: readonly Player[],
  categories: ReadonlyMap<number, GameCategories>,
): Comparison {
  const byAppid = new Map<number, GameEntry>();
  for (const player of players) {
    for (const game of player.games) {
      const found = categories.get(game.appid);
      if (!found?.coop && !found?.vs) continue;
      const entry = byAppid.get(game.appid);
      if (!entry) {
        byAppid.set(game.appid, {
          appid: game.appid,
          name: game.name,
          owners: [player.steamid],
          coop: found.coop,
          vs: found.vs,
        });
      } else if (!entry.owners.includes(player.steamid)) {
        entry.owners.push(player.steamid);
      }
    }
  }
  const union = [...byAppid.values()].sort(byOwnersThenName);
  const common = union.filter((entry) => entry.owners.length === players.length);
  return { union, common };
}

export function matchesMode(game: GameCategories, mode: GameMode): boolean {
  return mode === 'all' ? game.coop || game.vs : game[mode];
}

/** Narrows both lists of `comparison` to the games of `mode`. */
export function filterByMode(comparison: Comparison, mode: GameMode): Comparison {
  return {
    union: comparison.union.filter((game) => matchesMode(game, mode)),
    common: comparison.common.filter((game) => matchesMode(game, mode)),
  };
}

export interface CategoryCounts {
  coop: number;
  vs: number;
}

/** How many of the player's games are known to be coop and PvP (a game may count in both). */
export function categoryCounts(
  player: Player,
  categories: ReadonlyMap<number, GameCategories>,
): CategoryCounts {
  const counts = { coop: 0, vs: 0 };
  for (const game of new Set(player.games.map((g) => g.appid))) {
    const found = categories.get(game);
    if (found?.coop) counts.coop++;
    if (found?.vs) counts.vs++;
  }
  return counts;
}

/** All appids owned by `players`, most shared first, so common games are checked earliest. */
export function appidsByOwnerCount(players: readonly Player[]): number[] {
  const counts = new Map<number, number>();
  for (const player of players) {
    for (const game of player.games) counts.set(game.appid, (counts.get(game.appid) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([appid]) => appid);
}
