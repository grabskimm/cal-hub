import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HOLD_TTL_MS, HOLDS_KEY, type HoldsBucket, releaseHold, reserveHold } from '../src/holds';
import { bookingSlotParams, loadPublicBusy, localDate, resolveWindow, scheduleConfig } from '../src/schedule-config';
import { type BookingRequest, bookOnCalendar, slotIsBookable } from '../src/scheduling';
import { computeSlots } from '../src/slots';

const NOW = Date.parse('2026-07-01T12:00:00Z');
const SLOT = { start: '2026-07-01T14:00:00.000Z', end: '2026-07-01T14:30:00.000Z' };
const NEXT = { start: '2026-07-01T14:30:00.000Z', end: '2026-07-01T15:00:00.000Z' };

/** In-memory bucket honouring the same conditional puts R2 does. */
function fakeBucket(seed: Record<string, unknown> = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { etag: '0', body: JSON.stringify(v) }]));
  let n = 0;
  const bucket: HoldsBucket = {
    async get(key) {
      const o = store.get(key);
      return o ? { etag: o.etag, json: async <T>() => JSON.parse(o.body) as T } : null;
    },
    async put(key, value, options) {
      const cur = store.get(key);
      const c = options?.onlyIf;
      if (c?.etagMatches && cur?.etag !== c.etagMatches) return null;
      if (c?.etagDoesNotMatch === '*' && cur) return null;
      store.set(key, { etag: String(++n), body: value });
      return {};
    },
  };
  return bucket;
}

describe('holds', () => {
  it('lets one of two simultaneous requests claim a time', async () => {
    const b = fakeBucket();
    const got = await Promise.all([reserveHold(b, SLOT, NOW), reserveHold(b, SLOT, NOW)]);
    expect(got.filter(Boolean)).toHaveLength(1);
  });

  it('keeps both of two simultaneous claims on different times', async () => {
    const b = fakeBucket();
    expect(await Promise.all([reserveHold(b, SLOT, NOW), reserveHold(b, NEXT, NOW)])).toEqual([true, true]);
    expect(await reserveHold(b, SLOT, NOW)).toBe(false);
    expect(await reserveHold(b, NEXT, NOW)).toBe(false);
  });

  it('frees a time on release and after it expires', async () => {
    const b = fakeBucket();
    const later = { start: '2026-07-06T14:00:00.000Z', end: '2026-07-06T14:30:00.000Z' };
    await reserveHold(b, later, NOW);
    expect(await reserveHold(b, later, NOW + HOLD_TTL_MS - 1)).toBe(false);
    expect(await reserveHold(b, later, NOW + HOLD_TTL_MS)).toBe(true);
    await releaseHold(b, later, NOW + HOLD_TTL_MS);
    expect(await reserveHold(b, later, NOW + HOLD_TTL_MS)).toBe(true);
  });

  it('makes a held time busy on every surface that loads the public feed', async () => {
    const b = fakeBucket({ 'public/freebusy.json': [NEXT] });
    await reserveHold(b, SLOT, NOW);
    expect((await loadPublicBusy(b, 'public/freebusy.json', NOW)).busy).toEqual([NEXT, SLOT]);
  });

  it('still fails closed when only holds exist', async () => {
    const b = fakeBucket({ [HOLDS_KEY]: [] });
    expect((await loadPublicBusy(b, 'public/freebusy.json', NOW)).ok).toBe(false);
  });
});

describe('bookOnCalendar', () => {
  const env = { MS_TENANT_ID: 't', MS_CLIENT_ID: 'c', MS_CLIENT_SECRET: 's', MS_MAILBOX: 'me@example.com' };
  const booking: BookingRequest = { ...SLOT, email: 'a@b.com', name: '', subject: 'Chat', meeting: 'none' };
  let created: number;
  let view: () => Response;
  let create: () => Response;

  beforeEach(() => {
    created = 0;
    view = () => Response.json({ value: [] });
    create = () => Response.json({}, { status: 201 });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('login.microsoftonline.com')) return Response.json({ access_token: 'tok' });
      if (url.includes('/calendarView?')) return view();
      created++;
      return create();
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const event = (start: string, end: string, extra = {}) => () =>
    Response.json({ value: [{ start: { dateTime: start }, end: { dateTime: end }, showAs: 'busy', ...extra }] });

  it('creates one event when the same time is booked twice', async () => {
    const b = fakeBucket();
    const results = await Promise.all([bookOnCalendar(env, b, booking, NOW), bookOnCalendar(env, b, booking, NOW)]);
    expect(created).toBe(1);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ reason: 'taken' });
  });

  it('refuses a time the live mailbox shows as busy', async () => {
    view = event('2026-07-01T14:15:00.0000000', '2026-07-01T15:00:00.0000000');
    expect(await bookOnCalendar(env, fakeBucket(), booking, NOW)).toMatchObject({ ok: false, reason: 'taken' });
    expect(created).toBe(0);
  });

  it.each([
    ['touches the slot', event('2026-07-01T14:30:00.0000000', '2026-07-01T15:00:00.0000000')],
    ['is marked free', event('2026-07-01T14:00:00.0000000', '2026-07-01T15:00:00.0000000', { showAs: 'free' })],
    ['is cancelled', event('2026-07-01T14:00:00.0000000', '2026-07-01T15:00:00.0000000', { isCancelled: true })],
  ])('books when the only other event %s', async (_name, v) => {
    view = v;
    expect(await bookOnCalendar(env, fakeBucket(), booking, NOW)).toEqual({ ok: true });
  });

  it('still books when the live check is unavailable', async () => {
    view = () => new Response('', { status: 403 });
    expect(await bookOnCalendar(env, fakeBucket(), booking, NOW)).toEqual({ ok: true });
  });

  it('gives the time back when the event cannot be created', async () => {
    const b = fakeBucket();
    create = () => new Response('', { status: 500 });
    expect(await bookOnCalendar(env, b, booking, NOW)).toMatchObject({ ok: false, reason: 'create' });
    create = () => Response.json({}, { status: 201 });
    expect(await bookOnCalendar(env, b, booking, NOW)).toEqual({ ok: true });
  });
});

describe('dates follow the work timezone', () => {
  const cfg = scheduleConfig({ SCHEDULE_WORK_TZ: 'America/Los_Angeles', SCHEDULE_WORK_START: '08:00', SCHEDULE_WORK_END: '18:00' });

  it('accepts every offered slot, including those after midnight UTC', () => {
    const slots = computeSlots([], bookingSlotParams(cfg, '2026-07-01', '2026-07-01', NOW));
    expect(slots.some((s) => s.start.startsWith('2026-07-02'))).toBe(true);
    for (const s of slots) {
      const day = localDate(Date.parse(s.start), cfg.workTz);
      expect(slotIsBookable([], bookingSlotParams(cfg, day, day, NOW), s.start, s.end)).toBe(true);
    }
  });

  it('still offers today once UTC has moved to tomorrow', () => {
    const evening = Date.parse('2026-07-02T00:10:00Z'); // 5:10 PM on July 1 in Los Angeles
    expect(resolveWindow(cfg, null, null, evening, 7)?.fromDate).toBe('2026-07-01');
  });
});
