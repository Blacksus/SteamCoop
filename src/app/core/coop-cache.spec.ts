import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { COOP_STORAGE_KEY, CoopCache } from './coop-cache';
import { SteamApiService } from './steam-api.service';

const DAY = 24 * 60 * 60 * 1000;

describe('CoopCache', () => {
  let coop: ReturnType<typeof vi.fn<(appid: number) => Promise<boolean>>>;

  function create(): CoopCache {
    TestBed.configureTestingModule({
      providers: [{ provide: SteamApiService, useValue: { coop } }],
    });
    return TestBed.inject(CoopCache);
  }

  beforeEach(() => {
    localStorage.clear();
    coop = vi.fn<(appid: number) => Promise<boolean>>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads fresh entries from localStorage and drops expired ones', () => {
    localStorage.setItem(
      COOP_STORAGE_KEY,
      JSON.stringify({ 10: [1, Date.now() - DAY], 20: [0, Date.now()], 30: [1, Date.now() - 40 * DAY] }),
    );
    const cache = create();
    expect([...cache.results()]).toEqual([
      [10, true],
      [20, false],
    ]);
  });

  it('only requests appids that are not cached yet', async () => {
    localStorage.setItem(COOP_STORAGE_KEY, JSON.stringify({ 10: [1, Date.now()] }));
    coop.mockResolvedValue(true);
    const cache = create();

    cache.sync([10, 20]);
    await vi.waitFor(() => expect(cache.results().get(20)).toBe(true));
    expect(coop).toHaveBeenCalledTimes(1);
    expect(coop).toHaveBeenCalledWith(20);
  });

  it('runs at most 4 requests at a time, in the given order', () => {
    coop.mockReturnValue(new Promise(() => {}));
    const cache = create();

    cache.sync([1, 2, 3, 4, 5, 6]);
    expect(coop.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4]);
  });

  it('drops queued appids that are no longer wanted', async () => {
    const pending: ((v: boolean) => void)[] = [];
    coop.mockImplementation(() => new Promise((resolve) => pending.push(resolve)));
    const cache = create();

    cache.sync([1, 2, 3, 4, 5, 6]);
    cache.sync([1, 2, 3, 4, 6]);
    pending.forEach((resolve) => resolve(true));
    await vi.waitFor(() => expect(coop).toHaveBeenCalledTimes(5));
    expect(coop.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4, 6]);
  });

  it('pauses and retries on rate limit, never caching it as not coop', async () => {
    vi.useFakeTimers();
    coop.mockRejectedValueOnce(new HttpErrorResponse({ status: 429 })).mockResolvedValue(true);
    const cache = create();

    cache.sync([1]);
    await vi.advanceTimersByTimeAsync(0);
    expect(cache.results().has(1)).toBe(false);
    expect(coop).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(coop).toHaveBeenCalledTimes(2);
    expect(cache.results().get(1)).toBe(true);
  });

  it('gives up after 3 failures and marks the appid as failed', async () => {
    coop.mockRejectedValue(new HttpErrorResponse({ status: 502 }));
    const cache = create();

    cache.sync([1]);
    await vi.waitFor(() => expect(cache.failed().has(1)).toBe(true));
    expect(coop).toHaveBeenCalledTimes(3);
    expect(cache.results().has(1)).toBe(false);
  });

  it('persists results to localStorage', async () => {
    vi.useFakeTimers();
    coop.mockResolvedValue(false);
    const cache = create();

    cache.sync([7]);
    await vi.advanceTimersByTimeAsync(1_000);
    const stored = JSON.parse(localStorage.getItem(COOP_STORAGE_KEY)!);
    expect(stored[7][0]).toBe(0);
    expect(cache.results().get(7)).toBe(false);
  });
});
