import { describe, expect, it } from 'vitest';

import { availabilityHtml, SHARED_CSS } from '../src/availability-page';

describe('availabilityHtml', () => {
  const html = availabilityHtml({
    title: 'Find a time with Mendel',
    fallbackTz: 'America/Los_Angeles',
    footer: '<footer>© 2026 Mendel Grabski. All rights reserved.</footer>',
  });

  it('shows the personalised title and a month-calendar picker', () => {
    expect(html).toContain('Find a time with Mendel');
    expect(html).toContain('id="cal"');
    expect(html).toContain('id="times"');
    expect(html).toContain('createPicker(');
    expect(html).toContain('/slots.json?');
    expect(html).toContain('/book?at=');
  });

  it('injects the optional footer', () => {
    expect(html).toContain('© 2026 Mendel Grabski. All rights reserved.');
  });

  it('keeps each day circle within its column so days cannot overlap', () => {
    expect(SHARED_CSS).toMatch(/\.cal-cell\s*\{[^}]*width:min\(100%/);
    expect(SHARED_CSS).not.toMatch(/\.cal-cell\s*\{[^}]*min-height/);
  });

  it('puts the times beside the calendar', () => {
    expect(SHARED_CSS).toMatch(/\.booklayout\s*\{[^}]*display:grid/);
  });

  it('has a mobile breakpoint', () => {
    expect(SHARED_CSS).toContain('@media (max-width:620px)');
  });

  it('does not embed a chat widget unless chat config is provided', () => {
    expect(html).not.toContain('id="chatOpen"');
    expect(html).not.toContain('initChatWidget(');
  });

  it('opens the chat from the top bar, so nothing floats over the times', () => {
    const withChat = availabilityHtml({
      title: 'Find a time with Mendel', fallbackTz: 'UTC',
      chat: { heading: 'Chat with Mendel', greeting: 'Hi! When works?', turnstileSiteKey: '0xSITEKEY' },
    });
    const nav = withChat.slice(withChat.indexOf('<nav class="site">'), withChat.indexOf('</nav>'));
    expect(nav).toContain('id="chatOpen"');
    expect(withChat).toContain('id="chatPopup"');
    expect(withChat).toContain('Chat with Mendel');
    expect(withChat).toContain('class="chat-thread"');
    expect(withChat).toContain('initChatWidget(');
    expect(withChat).toContain('Hi! When works?');
    // Turnstile loader + interaction-only widget when a site key is set.
    expect(withChat).toContain('challenges.cloudflare.com/turnstile');
    expect(withChat).toContain('data-appearance="interaction-only"');
  });
});
