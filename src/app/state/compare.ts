import { Player } from '../core/models';

export interface GameEntry {
  appid: number;
  name: string;
  /** steamids of the players who own the game, in player order. */
  owners: string[];
}

export interface Comparison {
  /** Coop games owned by at least one player. */
  union: GameEntry[];
  /** Coop games owned by every player. */
  common: GameEntry[];
}

const collator = new Intl.Collator('pt-BR');

function byOwnersThenName(a: GameEntry, b: GameEntry): number {
  return b.owners.length - a.owners.length || collator.compare(a.name, b.name);
}

/**
 * Compares the coop games of `players` (expected to be the valid ones only).
 * A game counts only when `coop` says it is coop; unknown appids are left out.
 */
export function compareLibraries(
  players: readonly Player[],
  coop: ReadonlyMap<number, boolean>,
): Comparison {
  const byAppid = new Map<number, GameEntry>();
  for (const player of players) {
    for (const game of player.games) {
      if (coop.get(game.appid) !== true) continue;
      const entry = byAppid.get(game.appid);
      if (!entry) {
        byAppid.set(game.appid, { appid: game.appid, name: game.name, owners: [player.steamid] });
      } else if (!entry.owners.includes(player.steamid)) {
        entry.owners.push(player.steamid);
      }
    }
  }
  const union = [...byAppid.values()].sort(byOwnersThenName);
  const common = union.filter((entry) => entry.owners.length === players.length);
  return { union, common };
}

export function coopCount(player: Player, coop: ReadonlyMap<number, boolean>): number {
  return player.games.filter((game) => coop.get(game.appid) === true).length;
}

/** All appids owned by `players`, most shared first, so common games are checked earliest. */
export function appidsByOwnerCount(players: readonly Player[]): number[] {
  const counts = new Map<number, number>();
  for (const player of players) {
    for (const game of player.games) counts.set(game.appid, (counts.get(game.appid) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([appid]) => appid);
}
