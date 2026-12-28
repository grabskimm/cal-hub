/**
 * Short-lived holds on just-booked times.
 *
 * A booking lands on the owner's calendar at once, but AvailCal only learns about
 * it when a later merge re-reads that calendar's feed, and providers can lag by
 * hours. Until then the slot looked free, so a second visitor could book it too.
 * A hold bridges that gap: it is written before the event is created, and every
 * slot surface treats it as busy.
 *
 * Holds carry only {start, end, until}, never who booked. They expire after
 * HOLD_TTL_MS so a meeting the owner cancels does not block its slot for good.
 */
import type { Busy } from './slots';

export const HOLDS_KEY = 'bookings/holds.json';
export const HOLD_TTL_MS = 24 * 3600_000;
const MAX_ATTEMPTS = 5;

export interface Hold extends Busy {
  until: string; // UTC ISO; ignored after this instant
}

/** The R2 subset used here, so tests can pass an in-memory bucket. */
export interface HoldsBucket {
  get(key: string): Promise<{ etag: string; json<T>(): Promise<T> } | null>;
  put(
    key: string,
    value: string,
    options?: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } },
  ): Promise<unknown | null>;
}

function overlaps(a: Busy, b: Busy): boolean {
  return Date.parse(a.start) < Date.parse(b.end) && Date.parse(a.end) > Date.parse(b.start);
}

export function activeHolds(holds: Hold[], nowMs: number): Hold[] {
  return holds.filter((h) => Date.parse(h.until) > nowMs && Date.parse(h.end) > nowMs);
}

/** Read-modify-write that retries when another request changed the object first. */
async function updateHolds(
  bucket: HoldsBucket,
  nowMs: number,
  change: (holds: Hold[]) => Hold[] | null,
): Promise<'saved' | 'rejected' | 'contended'> {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const obj = await bucket.get(HOLDS_KEY);
    const next = change(activeHolds(obj ? await obj.json<Hold[]>() : [], nowMs));
    if (!next) return 'rejected';
    const saved = await bucket.put(HOLDS_KEY, JSON.stringify(next), {
      onlyIf: obj ? { etagMatches: obj.etag } : { etagDoesNotMatch: '*' },
    });
    if (saved) return 'saved';
  }
  return 'contended';
}

/** Claim a time. False when someone else holds any part of it. */
export async function reserveHold(bucket: HoldsBucket, slot: Busy, nowMs: number): Promise<boolean> {
  const hold: Hold = { start: slot.start, end: slot.end, until: new Date(nowMs + HOLD_TTL_MS).toISOString() };
  const result = await updateHolds(bucket, nowMs, (holds) =>
    holds.some((h) => overlaps(h, slot)) ? null : [...holds, hold],
  );
  return result === 'saved';
}

/** Give a time back after the calendar event could not be created. */
export async function releaseHold(bucket: HoldsBucket, slot: Busy, nowMs: number): Promise<void> {
  await updateHolds(bucket, nowMs, (holds) => holds.filter((h) => h.start !== slot.start || h.end !== slot.end));
}
