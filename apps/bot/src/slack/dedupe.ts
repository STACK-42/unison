// Duplicate protection. Slack sends an event again when it doesn't get "got it" (HTTP 200) in time,
// or after a network blip: right away, after about 1 minute, and after about 5 minutes.
// We remember recent event IDs and skip repeats. IDs only, never message content, and only for a few minutes,
// so this stays within "store nothing".

export const DEDUPE_TTL_MS = 10 * 60_000;
export const DEDUPE_MAX_IDS = 10_000;

export class RecentIds {
  // id → expiry time. A Map keeps insertion order, and every entry lives the same TTL, so the oldest is first.
  private readonly seen = new Map<string, number>();
  private readonly ttlMs: number;
  private readonly maxIds: number;
  private readonly now: () => number;

  constructor(ttlMs = DEDUPE_TTL_MS, maxIds = DEDUPE_MAX_IDS, now: () => number = Date.now) {
    this.ttlMs = ttlMs;
    this.maxIds = maxIds;
    this.now = now;
  }

  /** True the first time an id is seen within the TTL; false for a repeat. */
  firstTime(id: string): boolean {
    const t = this.now();
    for (const [key, expires] of this.seen) {
      if (expires > t) break;
      this.seen.delete(key);
    }
    if (this.seen.has(id)) return false;
    for (const key of this.seen.keys()) {
      if (this.seen.size < this.maxIds) break;
      this.seen.delete(key);
    }
    this.seen.set(id, t + this.ttlMs);
    return true;
  }

  get size(): number {
    return this.seen.size;
  }
}

/** Bolt global middleware: drops an event whose event_id was already seen. */
export function skipRepeatedEvents(recent = new RecentIds(), log: (id: string) => void = (id) => console.info(`[slack] skipped duplicate event ${id}`)) {
  return async ({ body, next }: { body: unknown; next: () => Promise<void> }) => {
    const eventId = (body as { event_id?: unknown }).event_id;
    if (typeof eventId === "string" && !recent.firstTime(eventId)) {
      log(eventId);
      return;
    }
    await next();
  };
}
