// @vitest-environment jsdom
//
// The "book it for me" path in a DOM: what the page offers after a booking, a
// conflict, or an arrival from the availability page.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bookingHtml } from '../src/booking';

const HTML = bookingHtml({
  owner: 'me@example.com', title: 'Intro', flavor: 'office', tz: 'America/New_York', durationMin: '30',
  heading: 'Book', fallbackTz: 'America/New_York', slotsBase: '',
  scheduling: { enabled: true, zoom: false, phone: '+1 555 0100', turnstileSiteKey: '' },
});
const SLOTS = [
  { start: '2026-07-15T16:00:00.000Z', end: '2026-07-15T16:30:00.000Z' },
  { start: '2026-07-15T17:00:00.000Z', end: '2026-07-15T17:30:00.000Z' },
];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const chips = () => [...document.querySelectorAll<HTMLButtonElement>('#times .chip')];
let post: { status: number; body: unknown };

async function boot(query = ''): Promise<void> {
  history.replaceState(null, '', '/book' + query);
  document.body.innerHTML = HTML.match(/<body>([\s\S]*?)<\/body>/)![1].replace(/<script>[\s\S]*?<\/script>/, '');
  const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function(scripts[scripts.length - 1][1])();
  await vi.waitFor(() => expect(document.querySelector('#cal .cal-cell.has')).not.toBeNull());
}
async function send(): Promise<void> {
  (document.querySelector('#cal .cal-cell.has') as HTMLButtonElement).click();
  chips()[0].click();
  $<HTMLInputElement>('r-email').value = 'a@b.com';
  $('r-send').click();
  await vi.waitFor(() => expect($<HTMLButtonElement>('r-send').disabled).toBe(false));
}

beforeEach(() => {
  post = { status: 200, body: { ok: true } };
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? { ok: post.status === 200, status: post.status, json: async () => post.body }
      : { ok: true, status: 200, json: async () => ({ slots: SLOTS }) }));
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:ics', revokeObjectURL: () => {} }));
});

describe('booking flow', () => {
  it('stops offering a time once it is booked', async () => {
    await boot();
    await send();
    expect($('confirmed').hidden).toBe(false);
    expect(chips()).toHaveLength(1);
  });

  it('stops offering a time someone else took', async () => {
    post = { status: 409, body: { error: 'That time is no longer available.' } };
    await boot();
    await send();
    expect($('confirmed').hidden).toBe(true);
    expect($('r-status').textContent).toMatch(/no longer available/);
    expect(chips()).toHaveLength(1);
  });

  it('keeps the phone field visible when Phone is still chosen for the next slot', async () => {
    await boot();
    (document.querySelector('#cal .cal-cell.has') as HTMLButtonElement).click();
    chips()[0].click();
    (document.querySelector('input[name=mtg][value=phone]') as HTMLInputElement).click();
    $('x').click();
    chips()[1].click();
    expect($('r-phone-wrap').hidden).toBe(false);
  });

  it('opens the slot in the zone chosen on the availability page', async () => {
    await boot('?at=' + encodeURIComponent(SLOTS[0].start) + '&tz=Asia%2FTokyo');
    expect($('modal').hidden).toBe(false);
    expect($('mwhen').textContent).toMatch(/July 16 .*1:00.*Asia\/Tokyo/);
    expect(chips()).toHaveLength(2); // 16 July in Tokyo is preselected
  });

  it('opens on the first day with times, without starting a booking', async () => {
    await boot();
    expect(chips()).toHaveLength(2);
    expect($('modal').hidden).toBe(true);
  });

  it('says so when the chosen time is gone', async () => {
    await boot('?at=2026-07-15T18%3A00%3A00.000Z');
    expect($('modal').hidden).toBe(true);
    expect($('status').textContent).toMatch(/no longer available/);
  });
});
