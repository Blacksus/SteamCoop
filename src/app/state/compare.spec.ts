import { Game, Player } from '../core/models';
import { appidsByOwnerCount, compareLibraries, coopCount } from './compare';

function player(steamid: string, games: Game[]): Player {
  return { steamid, name: steamid, avatar: '', color: 1, status: 'ready', games };
}

const portal = { appid: 620, name: 'Portal 2' };
const deepRock = { appid: 548430, name: 'Deep Rock Galactic' };
const valheim = { appid: 892970, name: 'Valheim' };
const arvore = { appid: 1, name: 'Árvore Co-op' };
const bola = { appid: 2, name: 'Bola Co-op' };
const solo = { appid: 99, name: 'Solo Game' };

const coop = new Map<number, boolean>([
  [portal.appid, true],
  [deepRock.appid, true],
  [valheim.appid, true],
  [arvore.appid, true],
  [bola.appid, true],
  [solo.appid, false],
]);

describe('compareLibraries', () => {
  it('returns empty lists without players', () => {
    expect(compareLibraries([], coop)).toEqual({ union: [], common: [] });
  });

  it('keeps only coop games, leaving out non-coop and unknown appids', () => {
    const unknown = { appid: 12345, name: 'Unknown' };
    const result = compareLibraries([player('a', [portal, solo, unknown])], coop);
    expect(result.union.map((g) => g.appid)).toEqual([portal.appid]);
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
      { appid: portal.appid, name: portal.name, owners: ['a', 'b', 'c'] },
      { appid: deepRock.appid, name: deepRock.name, owners: ['a', 'c'] },
      { appid: valheim.appid, name: valheim.name, owners: ['b'] },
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

describe('coopCount', () => {
  it('counts only games known to be coop', () => {
    expect(coopCount(player('a', [portal, solo, { appid: 5, name: 'x' }]), coop)).toBe(1);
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
