// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { calendarHtml } from '../src/calendar-view';

const HTML = calendarHtml({ title: 'My calendar', fallbackTz: 'UTC' });

async function boot(events: unknown[], narrow: boolean): Promise<void> {
  vi.stubGlobal('matchMedia', () => ({ matches: narrow }));
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({
    ok: true, status: 200, json: async () => (url.startsWith('/busy') ? events : []),
  })));
  document.body.innerHTML = HTML.match(/<body>([\s\S]*?)<\/body>/)![1].replace(/<script>[\s\S]*?<\/script>/, '');
  const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function(scripts[scripts.length - 1][1])();
  await vi.waitFor(() => expect(document.querySelector('.ev')).not.toBeNull());
}

describe('calendar view (DOM runtime)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval'], now: Date.parse('2026-06-24T12:00:00Z') });
  });

  // Tuesday noon to Thursday noon UTC, in a week whose Wednesday is today.
  const trip = { start: '2026-06-23T12:00:00Z', end: '2026-06-25T12:00:00Z', source: 'Work', status: 'busy' };

  it('shows an event on every day it covers, not only the first', async () => {
    await boot([trip], false);
    expect(document.querySelectorAll('.colbody')).toHaveLength(7);
    expect(document.querySelectorAll('.ev')).toHaveLength(3);
    document.getElementById('v-month')!.click();
    expect(document.querySelectorAll('.mev')).toHaveLength(3);
  });

  it('shows three days on a phone and opens one from its header', async () => {
    await boot([trip], true);
    expect(document.getElementById('v-week')!.textContent).toBe('3 days');
    expect(document.querySelectorAll('.colbody')).toHaveLength(3);
    (document.querySelector('.head.open') as HTMLElement).click();
    expect(document.querySelectorAll('.colbody')).toHaveLength(1);
  });
});
