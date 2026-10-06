import { Game, GameCategories, Player } from '../core/models';
import {
  appidsByOwnerCount,
  categoryCounts,
  compareLibraries,
  filterByMode,
  matchesMode,
} from './compare';

function player(steamid: string, games: Game[]): Player {
  return { steamid, name: steamid, avatar: '', color: 1, status: 'ready', games };
}

const portal = { appid: 620, name: 'Portal 2' };
const deepRock = { appid: 548430, name: 'Deep Rock Galactic' };
const valheim = { appid: 892970, name: 'Valheim' };
const arvore = { appid: 1, name: 'Árvore Co-op' };
const bola = { appid: 2, name: 'Bola Co-op' };
const solo = { appid: 99, name: 'Solo Game' };
const cs = { appid: 730, name: 'Counter-Strike 2' };

const COOP: GameCategories = { coop: true, vs: false };

const coop = new Map<number, GameCategories>([
  [portal.appid, COOP],
  [deepRock.appid, { coop: true, vs: true }],
  [valheim.appid, COOP],
  [arvore.appid, COOP],
  [bola.appid, COOP],
  [solo.appid, { coop: false, vs: false }],
  [cs.appid, { coop: false, vs: true }],
]);

describe('compareLibraries', () => {
  it('returns empty lists without players', () => {
    expect(compareLibraries([], coop)).toEqual({ union: [], common: [] });
  });

  it('keeps coop and PvP games, leaving out other games and unknown appids', () => {
    const unknown = { appid: 12345, name: 'Unknown' };
    const result = compareLibraries([player('a', [portal, cs, deepRock, solo, unknown])], coop);
    expect(result.union.map((g) => [g.appid, g.coop, g.vs])).toEqual([
      [cs.appid, false, true],
      [deepRock.appid, true, true],
      [portal.appid, true, false],
    ]);
  });

  it('finds common games of each mode, with a game able to be both', () => {
    const result = compareLibraries(
      [player('a', [portal, deepRock, cs]), player('b', [portal, deepRock, cs, valheim])],
      coop,
    );
    expect(result.common.filter((g) => g.coop).map((g) => g.appid)).toEqual([
      deepRock.appid,
      portal.appid,
    ]);
    expect(result.common.filter((g) => g.vs).map((g) => g.appid)).toEqual([
      cs.appid,
      deepRock.appid,
    ]);
  });

  it('with one player, every coop game is common', () => {
    const result = compareLibraries([player('a', [portal, valheim])], coop);
    expect(result.common).toEqual(result.union);
  });

  it('builds the union with owners and the intersection', () => {
    const result = compareLibraries(
      [player('a', [portal, deepRock]), player('b', [portal, valheim]), player('c', [portal, deepRock])],
      coop,
    );
    expect(result.union).toEqual([
      { appid: portal.appid, name: portal.name, owners: ['a', 'b', 'c'], coop: true, vs: false },
      { appid: deepRock.appid, name: deepRock.name, owners: ['a', 'c'], coop: true, vs: true },
      { appid: valheim.appid, name: valheim.name, owners: ['b'], coop: true, vs: false },
    ]);
    expect(result.common.map((g) => g.appid)).toEqual([portal.appid]);
  });

  it('returns no common games when nothing is shared by everyone', () => {
    const result = compareLibraries([player('a', [portal]), player('b', [valheim])], coop);
    expect(result.common).toEqual([]);
    expect(result.union).toHaveLength(2);
  });

  it('sorts by owner count, then by name in pt-BR order', () => {
    const result = compareLibraries(
      [player('a', [valheim, bola, arvore, deepRock]), player('b', [deepRock])],
      coop,
    );
    expect(result.union.map((g) => g.name)).toEqual([
      'Deep Rock Galactic',
      'Árvore Co-op',
      'Bola Co-op',
      'Valheim',
    ]);
  });

  it('does not count the same owner twice for duplicated games', () => {
    const result = compareLibraries([player('a', [portal, portal])], coop);
    expect(result.union[0].owners).toEqual(['a']);
  });
});

describe('matchesMode', () => {
  it('matches coop, PvP or either', () => {
    const both = { coop: true, vs: true };
    const pvp = { coop: false, vs: true };
    expect([matchesMode(COOP, 'coop'), matchesMode(COOP, 'vs'), matchesMode(COOP, 'all')]).toEqual([true, false, true]);
    expect([matchesMode(pvp, 'coop'), matchesMode(pvp, 'vs'), matchesMode(pvp, 'all')]).toEqual([false, true, true]);
    expect([matchesMode(both, 'coop'), matchesMode(both, 'vs'), matchesMode(both, 'all')]).toEqual([true, true, true]);
  });
});

describe('filterByMode', () => {
  it('narrows union and common to one mode', () => {
    const result = filterByMode(
      compareLibraries([player('a', [portal, deepRock, cs]), player('b', [deepRock, cs])], coop),
      'vs',
    );
    expect(result.union.map((g) => g.appid)).toEqual([cs.appid, deepRock.appid]);
    expect(result.common.map((g) => g.appid)).toEqual([cs.appid, deepRock.appid]);
  });
});

describe('categoryCounts', () => {
  it('counts coop and PvP games, a game counting in both when it has both', () => {
    const games = [portal, deepRock, deepRock, solo, cs, { appid: 5, name: 'x' }];
    expect(categoryCounts(player('a', games), coop)).toEqual({ coop: 2, vs: 2 });
  });
});

describe('appidsByOwnerCount', () => {
  it('lists every owned appid once, most shared first', () => {
    const ids = appidsByOwnerCount([
      player('a', [valheim, portal]),
      player('b', [portal, deepRock]),
      player('c', [deepRock, portal]),
    ]);
    expect(ids).toEqual([portal.appid, deepRock.appid, valheim.appid]);
  });
});
