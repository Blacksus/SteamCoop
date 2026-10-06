import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { CoopCache } from '../core/coop-cache';
import { GameCategories, OwnedGames, PlayerSummary } from '../core/models';
import { SteamApiService } from '../core/steam-api.service';
import { LobbyStore, MESSAGES } from './lobby.store';

const ID_A = '76561197960287930';
const ID_B = '76561197960287931';

describe('LobbyStore', () => {
  let api: {
    resolve: ReturnType<typeof vi.fn<(input: string) => Promise<string>>>;
    player: ReturnType<typeof vi.fn<(id: string) => Promise<PlayerSummary>>>;
    ownedGames: ReturnType<typeof vi.fn<(id: string) => Promise<OwnedGames>>>;
    categories: ReturnType<typeof vi.fn<(appid: number) => Promise<GameCategories>>>;
  };
  let store: LobbyStore;

  const coopApps = new Set([620, 548430]);

  beforeEach(() => {
    localStorage.clear();
    api = {
      resolve: vi.fn(async (input: string) => input),
      player: vi.fn(async (steamid: string) => ({
        steamid,
        name: `Player ${steamid.slice(-1)}`,
        avatar: '',
        isPublic: true,
      })),
      ownedGames: vi.fn(async (steamid: string) => ({
        steamid,
        private: false,
        games:
          steamid === ID_A
            ? [
                { appid: 620, name: 'Portal 2' },
                { appid: 548430, name: 'Deep Rock Galactic' },
                { appid: 99, name: 'Solo' },
              ]
            : [{ appid: 620, name: 'Portal 2' }],
      })),
      categories: vi.fn(async (appid: number) => ({ coop: coopApps.has(appid), vs: appid === 620 || appid === 99 })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: SteamApiService, useValue: api }] });
    store = TestBed.inject(LobbyStore);
  });

  /** Simulates reloading the page: a new store reading what the previous one saved. */
  function revisit(): void {
    TestBed.tick();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SteamApiService, useValue: api }] });
    store = TestBed.inject(LobbyStore);
  }

  async function settle(): Promise<void> {
    TestBed.tick();
    const cache = TestBed.inject(CoopCache);
    await vi.waitFor(() => expect(store.checking()).toBe(false));
    expect(cache.results().size).toBeGreaterThan(0);
  }

  it('rejects empty input', async () => {
    expect(await store.addPlayer('   ')).toBe(MESSAGES.empty);
    expect(api.resolve).not.toHaveBeenCalled();
  });

  it('reports profiles not found', async () => {
    api.resolve.mockRejectedValueOnce(new HttpErrorResponse({ status: 404 }));
    expect(await store.addPlayer('nobody')).toBe(MESSAGES.notFound);
    expect(store.players()).toEqual([]);
  });

  it('rejects duplicated players', async () => {
    expect(await store.addPlayer(ID_A)).toBeNull();
    expect(await store.addPlayer(ID_A)).toBe(MESSAGES.duplicate);
    expect(store.players()).toHaveLength(1);
  });

  it('keeps private players in the lobby but out of comparisons', async () => {
    await store.addPlayer(ID_A);
    api.player.mockResolvedValueOnce({ steamid: ID_B, name: 'B', avatar: '', isPublic: false });
    await store.addPlayer(ID_B);

    expect(store.players().map((p) => p.status)).toEqual(['ready', 'private']);
    expect(store.validPlayers()).toHaveLength(1);
    expect(store.canCompare()).toBe(false);
    expect(api.ownedGames).toHaveBeenCalledTimes(1);
  });

  it('removes the player and reports when the library fails to load', async () => {
    api.ownedGames.mockRejectedValueOnce(new HttpErrorResponse({ status: 502 }));
    expect(await store.addPlayer(ID_A)).toBe(MESSAGES.steamDown);
    expect(store.players()).toEqual([]);
  });

  it('gives each player the first free color', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    store.removePlayer(ID_A);
    await store.addPlayer('76561197960287932');
    expect(store.players().map((p) => p.color)).toEqual([2, 1]);
  });

  it('benches players as if they had been removed', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    await settle();
    store.benchPlayer(ID_A);

    expect(store.players().map((p) => p.steamid)).toEqual([ID_B]);
    expect(store.benched().map((p) => p.steamid)).toEqual([ID_A]);
    expect(store.canCompare()).toBe(false);
    expect(store.comparison().union.map((g) => g.appid)).toEqual([620]);
  });

  it('restores benched players, reassigning a taken color', async () => {
    await store.addPlayer(ID_A);
    store.benchPlayer(ID_A);
    await store.addPlayer(ID_B);
    expect(await store.restorePlayer(ID_A)).toBeNull();

    expect(store.benched()).toEqual([]);
    expect(store.players().map((p) => [p.steamid, p.color])).toEqual([
      [ID_B, 1],
      [ID_A, 2],
    ]);
  });

  it('moves a benched player back to the room when added again', async () => {
    await store.addPlayer(ID_A);
    store.benchPlayer(ID_A);
    expect(await store.addPlayer(ID_A)).toBeNull();
    expect(store.benched()).toEqual([]);
    expect(store.players().map((p) => p.steamid)).toEqual([ID_A]);
  });

  it('deletes benched players for good', async () => {
    await store.addPlayer(ID_A);
    store.benchPlayer(ID_A);
    store.removePlayer(ID_A);
    expect(store.benched()).toEqual([]);
    expect(store.players()).toEqual([]);
  });

  it('puts every previously added player in "No lobby" on the next visit', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    store.benchPlayer(ID_B);
    revisit();

    expect(store.players()).toEqual([]);
    expect(store.benched().map((p) => [p.steamid, p.name, p.status])).toEqual([
      [ID_A, 'Player 0', 'cached'],
      [ID_B, 'Player 1', 'cached'],
    ]);
  });

  it('forgets deleted players', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    store.removePlayer(ID_A);
    revisit();
    expect(store.benched().map((p) => p.steamid)).toEqual([ID_B]);
  });

  it('fetches the library when restoring a cached player', async () => {
    await store.addPlayer(ID_A);
    revisit();
    api.ownedGames.mockClear();

    expect(await store.restorePlayer(ID_A)).toBeNull();
    expect(api.ownedGames).toHaveBeenCalledWith(ID_A);
    expect(store.players().map((p) => [p.steamid, p.status, p.games.length])).toEqual([[ID_A, 'ready', 3]]);
  });

  it('keeps a cached player in "No lobby" when Steam fails on restore', async () => {
    await store.addPlayer(ID_A);
    revisit();
    api.ownedGames.mockRejectedValueOnce(new HttpErrorResponse({ status: 502 }));

    expect(await store.restorePlayer(ID_A)).toBe(MESSAGES.steamDown);
    expect(store.players()).toEqual([]);
    expect(store.benched().map((p) => p.status)).toEqual(['cached']);
  });

  it('checks coop status and derives union, common and filtered games', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    await settle();
    store.mode.set('coop');

    expect(store.modeComparison().union.map((g) => g.appid)).toEqual([620, 548430]);
    expect(store.modeComparison().common.map((g) => g.appid)).toEqual([620]);
    expect(store.modeComparison().union.map((g) => g.vs)).toEqual([true, false]);
    expect(store.gameCounts().get(ID_A)).toEqual({ coop: 2, vs: 2 });
    expect(store.gameCounts().get(ID_B)).toEqual({ coop: 1, vs: 1 });

    expect(store.visibleGames()).toHaveLength(2);
    store.filter.set('common');
    expect(store.visibleGames().map((g) => g.appid)).toEqual([620]);
  });

  it('narrows the games to the selected mode, both modes by default', async () => {
    await store.addPlayer(ID_A);
    await store.addPlayer(ID_B);
    await settle();

    expect(store.mode()).toBe('all');
    expect(store.visibleGames().map((g) => g.appid)).toEqual([620, 548430, 99]);
    store.mode.set('vs');
    expect(store.visibleGames().map((g) => g.appid)).toEqual([620, 99]);
    store.filter.set('common');
    expect(store.visibleGames().map((g) => g.appid)).toEqual([620]);
  });

  it('ignores the common filter with fewer than two valid players', async () => {
    await store.addPlayer(ID_A);
    await settle();
    store.filter.set('common');
    expect(store.visibleGames()).toHaveLength(3);
  });
});
