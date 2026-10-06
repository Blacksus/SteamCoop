import { Injectable, inject, signal } from '@angular/core';
import { GameCategories } from './models';
import { SteamApiService, httpStatus } from './steam-api.service';

export const COOP_STORAGE_KEY = 'coop-cache-v2';
/** Older formats without the PvP flag, removed on load. */
const LEGACY_STORAGE_KEYS = ['coop-cache-v1'];
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CONCURRENCY = 4;
const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 60_000;
const SAVE_DELAY_MS = 1_000;

/** [isCoop, isVs, checkedAt epoch ms], kept short because the cache can hold thousands of games. */
type StoredEntry = [coop: 0 | 1, vs: 0 | 1, checkedAt: number];
type Stored = Record<string, StoredEntry>;

function loadStored(): Stored {
  try {
    LEGACY_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    const parsed = JSON.parse(localStorage.getItem(COOP_STORAGE_KEY) ?? '{}') as Stored;
    const now = Date.now();
    const fresh: Stored = {};
    for (const [appid, entry] of Object.entries(parsed)) {
      if (Array.isArray(entry) && entry.length === 3 && now - entry[2] < TTL_MS) fresh[appid] = entry;
    }
    return fresh;
  } catch {
    return {};
  }
}

/**
 * Knows which appids are Online Co-op and which are Online PvP. Answers come from localStorage first; unknown
 * appids are checked one per request through a small queue, since Steam has no batch
 * endpoint and rate limits the store API.
 */
@Injectable({ providedIn: 'root' })
export class CoopCache {
  private readonly api = inject(SteamApiService);
  private readonly stored = loadStored();

  private readonly _results = signal<ReadonlyMap<number, GameCategories>>(
    new Map(
      Object.entries(this.stored).map(([appid, [coop, vs]]) => [
        Number(appid),
        { coop: coop === 1, vs: vs === 1 },
      ]),
    ),
  );
  private readonly _failed = signal<ReadonlySet<number>>(new Set());

  /** appid -> categories for every game already checked. */
  readonly results = this._results.asReadonly();
  /** appids given up on after repeated non rate-limit failures (for this session only). */
  readonly failed = this._failed.asReadonly();

  private queue: number[] = [];
  private readonly inFlight = new Set<number>();
  private readonly attempts = new Map<number, number>();
  private pausedUntil = 0;
  private backoffMs = BASE_BACKOFF_MS;
  private resumeTimer?: ReturnType<typeof setTimeout>;
  private saveTimer?: ReturnType<typeof setTimeout>;

  /**
   * Makes the queue hold exactly the unknown appids from `appids`, in that priority order.
   * Appids no longer wanted (e.g. a removed player's games) are dropped.
   */
  sync(appids: readonly number[]): void {
    const results = this._results();
    const failed = this._failed();
    this.queue = [...new Set(appids)].filter(
      (id) => !results.has(id) && !failed.has(id) && !this.inFlight.has(id),
    );
    this.pump();
  }

  private pump(): void {
    if (Date.now() < this.pausedUntil) return;
    while (this.inFlight.size < CONCURRENCY && this.queue.length > 0) {
      const appid = this.queue.shift()!;
      this.inFlight.add(appid);
      void this.check(appid);
    }
  }

  private async check(appid: number): Promise<void> {
    try {
      const categories = await this.api.categories(appid);
      this.backoffMs = BASE_BACKOFF_MS;
      this.save(appid, categories);
    } catch (err) {
      if (httpStatus(err) === 429) {
        // Rate limited: never cache as "not coop", retry after a pause.
        this.queue.unshift(appid);
        this.pause();
      } else {
        const attempts = (this.attempts.get(appid) ?? 0) + 1;
        this.attempts.set(appid, attempts);
        if (attempts >= MAX_ATTEMPTS) {
          this._failed.update((set) => new Set(set).add(appid));
        } else {
          this.queue.push(appid);
        }
      }
    } finally {
      this.inFlight.delete(appid);
      this.pump();
    }
  }

  private pause(): void {
    // Requests already in flight may also hit the limit; escalate only once per pause.
    if (Date.now() < this.pausedUntil) return;
    const delay = this.backoffMs;
    this.pausedUntil = Date.now() + delay;
    this.backoffMs = Math.min(delay * 2, MAX_BACKOFF_MS);
    clearTimeout(this.resumeTimer);
    this.resumeTimer = setTimeout(() => this.pump(), delay);
  }

  private save(appid: number, categories: GameCategories): void {
    this.stored[appid] = [categories.coop ? 1 : 0, categories.vs ? 1 : 0, Date.now()];
    this._results.update((map) => new Map(map).set(appid, categories));
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(COOP_STORAGE_KEY, JSON.stringify(this.stored));
      } catch {
        // Storage full or blocked: the in-memory results still work for this session.
      }
    }, SAVE_DELAY_MS);
  }
}
