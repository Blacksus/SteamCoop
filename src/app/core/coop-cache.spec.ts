import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { COOP_STORAGE_KEY, CoopCache } from './coop-cache';
import { GameCategories } from './models';
import { SteamApiService } from './steam-api.service';

const DAY = 24 * 60 * 60 * 1000;
const COOP: GameCategories = { coop: true, vs: false };
const SOLO: GameCategories = { coop: false, vs: false };

describe('CoopCache', () => {
  let categories: ReturnType<typeof vi.fn<(appid: number) => Promise<GameCategories>>>;

  function create(): CoopCache {
    TestBed.configureTestingModule({
      providers: [{ provide: SteamApiService, useValue: { categories } }],
    });
    return TestBed.inject(CoopCache);
  }

  beforeEach(() => {
    localStorage.clear();
    categories = vi.fn<(appid: number) => Promise<GameCategories>>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads fresh entries from localStorage and drops expired ones', () => {
    localStorage.setItem(
      COOP_STORAGE_KEY,
      JSON.stringify({
        10: [1, 1, Date.now() - DAY],
        20: [0, 0, Date.now()],
        30: [1, 0, Date.now() - 40 * DAY],
      }),
    );
    const cache = create();
    expect([...cache.results()]).toEqual([
      [10, { coop: true, vs: true }],
      [20, SOLO],
    ]);
  });

  it('discards the old cache format, which has no PvP flag', () => {
    localStorage.setItem('coop-cache-v1', JSON.stringify({ 10: [1, Date.now()] }));
    localStorage.setItem(COOP_STORAGE_KEY, JSON.stringify({ 20: [1, Date.now()] }));
    const cache = create();
    expect(cache.results().size).toBe(0);
    expect(localStorage.getItem('coop-cache-v1')).toBeNull();
  });

  it('only requests appids that are not cached yet', async () => {
    localStorage.setItem(COOP_STORAGE_KEY, JSON.stringify({ 10: [1, 0, Date.now()] }));
    categories.mockResolvedValue(COOP);
    const cache = create();

    cache.sync([10, 20]);
    await vi.waitFor(() => expect(cache.results().get(20)).toEqual(COOP));
    expect(categories).toHaveBeenCalledTimes(1);
    expect(categories).toHaveBeenCalledWith(20);
  });

  it('runs at most 4 requests at a time, in the given order', () => {
    categories.mockReturnValue(new Promise(() => {}));
    const cache = create();

    cache.sync([1, 2, 3, 4, 5, 6]);
    expect(categories.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4]);
  });

  it('drops queued appids that are no longer wanted', async () => {
    const pending: ((v: GameCategories) => void)[] = [];
    categories.mockImplementation(() => new Promise((resolve) => pending.push(resolve)));
    const cache = create();

    cache.sync([1, 2, 3, 4, 5, 6]);
    cache.sync([1, 2, 3, 4, 6]);
    pending.forEach((resolve) => resolve(COOP));
    await vi.waitFor(() => expect(categories).toHaveBeenCalledTimes(5));
    expect(categories.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4, 6]);
  });

  it('pauses and retries on rate limit, never caching it as not coop', async () => {
    vi.useFakeTimers();
    categories
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 429 }))
      .mockResolvedValue(COOP);
    const cache = create();

    cache.sync([1]);
    await vi.advanceTimersByTimeAsync(0);
    expect(cache.results().has(1)).toBe(false);
    expect(categories).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(categories).toHaveBeenCalledTimes(2);
    expect(cache.results().get(1)).toEqual(COOP);
  });

  it('gives up after 3 failures and marks the appid as failed', async () => {
    categories.mockRejectedValue(new HttpErrorResponse({ status: 502 }));
    const cache = create();

    cache.sync([1]);
    await vi.waitFor(() => expect(cache.failed().has(1)).toBe(true));
    expect(categories).toHaveBeenCalledTimes(3);
    expect(cache.results().has(1)).toBe(false);
  });

  it('persists results to localStorage', async () => {
    vi.useFakeTimers();
    categories.mockResolvedValue({ coop: false, vs: true });
    const cache = create();

    cache.sync([7]);
    await vi.advanceTimersByTimeAsync(1_000);
    const stored = JSON.parse(localStorage.getItem(COOP_STORAGE_KEY)!);
    expect(stored[7].slice(0, 2)).toEqual([0, 1]);
    expect(cache.results().get(7)).toEqual({ coop: false, vs: true });
  });
});
