/**
 * Provider-agnostic booking page served at `/book` on the public host. Reads
 * my-calendly's /slots.json (owner working hours, only free times). Selecting a slot
 * opens a modal that adds the time to the visitor's calendar: Google / Outlook
 * calendar, or a universal .ics download. No write credential, no backend —
 * my-calendly stays read-only. Times show in a tz the visitor picks.
 */
import { CALENDAR_PICKER_JS, escapeHtml, SHARED_CSS, siteHeader, THEME_HEAD, THEME_JS, TZ_PICKER_JS } from './availability-page';
import { googleCalendarUrl, icsContent, outlookComposeUrl } from './calendar-links';

export interface BookingPageCfg {
  owner: string; // owner email (invitee/guest + email recipient)
  title: string; // default event subject
  flavor: string; // 'office' | 'live'
  tz: string;
  durationMin: string;
  heading: string; // hero heading, e.g. "Book a time with Mendel"
  footer?: string; // optional footer HTML (copyright/link)
  homeHref?: string; // "Home" link target (defaults to '/')
  contactHref?: string; // when set, shows a "Contact" link in the top nav
  fallbackTz?: string;
  slotsBase?: string; // origin for /slots.json ('' = same origin)
  // "Book it for me" path (create the event on the owner's calendar). When
  // enabled is false the modal only shows the add-to-your-own-calendar links.
  scheduling?: {
    enabled: boolean;
    zoom: boolean; // offer the Zoom option (a personal link is configured)
    phone: string; // owner's phone for the "Phone" option ('' = option hidden)
    turnstileSiteKey: string; // '' disables the Turnstile widget
  };
}

const SUBJECT_FIELD =
  '<label class="fl"><span>Subject</span><input id="m-subject" type="text" placeholder="Meeting" /></label>';

export function bookingHtml(cfg: BookingPageCfg): string {
  const cfgJson = JSON.stringify(cfg);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
${THEME_HEAD}
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Book a time</title>
<style>${SHARED_CSS}
  .fl { display:block; margin:0 0 .9rem; }
  .fl > span { display:block; margin-bottom:.3rem; font-size:.95rem; }
  .mtg { border:0; margin:0 0 1.1rem; padding:0; }
  .mtg legend { padding:0; margin-bottom:.3rem; font-size:.95rem; }
  .mtg > div { display:grid; grid-template-columns:repeat(auto-fit,minmax(5rem,1fr)); gap:.5rem; }
  .mtg label { position:relative; display:grid; place-items:center; min-height:2.75rem; border:1px solid var(--edge);
    border-radius:var(--radius); background:var(--card); font-weight:500; cursor:pointer; }
  .mtg input { position:absolute; opacity:0; pointer-events:none; }
  .mtg label:has(:checked) { background:var(--brand); border-color:var(--brand); color:var(--onbrand); }
  .mtg label:has(:focus-visible) { outline:2px solid var(--brand); outline-offset:2px; }
  .rphone-note { margin:-.4rem 0 1.1rem; font-size:.9rem; color:var(--muted); }
  .hp { position:absolute; left:-9999px; }
  .rstatus { margin:.7rem 0 0; font-size:.95rem; }
  .rstatus:empty { display:none; }
  .rstatus.err { color:var(--err); }
  .cf-turnstile { margin:0 0 .9rem; }
  #confirmed h3 { color:var(--ok); outline:none; }
  #c-done { margin-top:1.25rem; }
</style>
${cfg.scheduling?.enabled && cfg.scheduling.turnstileSiteKey
  ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>'
  : ''}
</head>
<body>
  ${siteHeader({
    homeHref: escapeHtml(cfg.homeHref ?? '/'),
    links: cfg.contactHref ? `<a href="${escapeHtml(cfg.contactHref)}">Contact</a>` : '',
    title: escapeHtml(cfg.heading),
    sub: `${escapeHtml(cfg.durationMin)} minutes. Choose a day, then a time.`,
  })}
  <main class="wrap">
    <div class="controls">
      <div class="field tzfield">
        <label for="tz">Time zone</label>
        <select id="tz"></select>
      </div>
    </div>
    <div class="booklayout">
      <section class="calcard">
        <div class="calhead"><span class="ml" id="ml" aria-live="polite"></span><button id="prev" type="button" aria-label="Previous month">‹</button><button id="next" type="button" aria-label="Next month">›</button></div>
        <div class="cal" id="cal"></div>
      </section>
      <section class="timecard" id="times"></section>
    </div>
    <div id="status"></div>
    ${cfg.footer ?? ''}
  </main>

  <div id="modal" class="modal" hidden>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mtitle">
      <button class="x" id="x" type="button" aria-label="Close">×</button>
      <div class="sheet-scroll">
      <div id="book-body">
        <h3 id="mtitle">${cfg.scheduling?.enabled ? 'Your details' : 'Add it to your calendar'}</h3>
        <p class="mwhen" id="mwhen"></p>
        ${cfg.scheduling?.enabled ? `
        <div id="req">
          <label class="fl"><span>Your email</span><input type="email" id="r-email" autocomplete="email" placeholder="you@example.com" /></label>
          <label class="fl"><span>Your name (optional)</span><input type="text" id="r-name" autocomplete="name" /></label>
          ${SUBJECT_FIELD}
          <fieldset class="mtg"><legend>How should we meet?</legend><div>
            <label><input type="radio" name="mtg" value="teams" checked /> Teams</label>
            ${cfg.scheduling.zoom ? '<label><input type="radio" name="mtg" value="zoom" /> Zoom</label>' : ''}
            ${cfg.scheduling.phone ? '<label><input type="radio" name="mtg" value="phone" /> Phone</label>' : ''}
            <label><input type="radio" name="mtg" value="none" /> No link</label>
          </div></fieldset>
          ${cfg.scheduling.phone ? `
          <div id="r-phone-wrap" hidden>
            <label class="fl"><span>Your phone (optional)</span><input type="tel" id="r-phone" autocomplete="tel" placeholder="+1 555 123 4567" /></label>
            <p class="rphone-note">I'll call the number you give, or you can call me at <span style="white-space:nowrap">${escapeHtml(cfg.scheduling.phone)}</span>.</p>
          </div>` : ''}
          <input class="hp" type="text" id="r-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />
          ${cfg.scheduling.turnstileSiteKey
            ? `<div class="cf-turnstile" data-sitekey="${escapeHtml(cfg.scheduling.turnstileSiteKey)}"></div>`
            : ''}
          <button class="btn btn-primary full" id="r-send" type="button">Book this time</button>
          <p class="rstatus" id="r-status" role="status"></p>
        </div>` : `
        ${SUBJECT_FIELD}
        <div class="cal-row" id="cal-row"></div>
        <p class="msub" style="margin:1rem 0 0">Save the event in your calendar app to send the invitation.</p>`}
      </div>
      ${cfg.scheduling?.enabled ? `
      <div id="confirmed" hidden>
        <h3 id="c-title" tabindex="-1">You're booked!</h3>
        <p class="mwhen" id="c-when"></p>
        <p class="msub">We emailed an invite to <b id="c-email"></b>. You can also add it to your calendar:</p>
        <div class="cal-row" id="cal-row"></div>
        <button class="btn btn-primary full" id="c-done" type="button">Done</button>
      </div>` : ''}
      </div>
    </div>
  </div>

<script>
${THEME_JS}
const CFG = ${cfgJson};
${TZ_PICKER_JS}
${CALENDAR_PICKER_JS}
// esbuild builds the Worker with keepNames, which wraps inner helper functions
// with __name(...) calls and defines __name at the top of the WORKER bundle.
// The functions below are embedded via .toString() into this BROWSER page, so
// their source carries __name(...) calls with no __name in scope. Define a no-op
// shim so the embedded copies run. (Without this, icsContent() throws
// "__name is not defined" on click and the booking modal never opens.)
var __name = function (f) { return f; };
// Embedded verbatim (single source of truth) from calendar-links.ts.
const googleCalendarUrl = ${googleCalendarUrl.toString()};
const outlookComposeUrl = ${outlookComposeUrl.toString()};
const icsContent = ${icsContent.toString()};

const $ = (id) => document.getElementById(id);
const tzSel=$('tz'), statusEl=$('status'), modal=$('modal');
const schedules = !!(CFG.scheduling && CFG.scheduling.enabled);
let cache=[], icsUrl=null, currentSlot=null;

// Surface any uncaught error on the page itself, so a silent failure becomes
// visible ("nothing happens" -> a readable message) without needing DevTools.
function showErr(msg){ if (statusEl){ statusEl.style.color='var(--err)'; statusEl.textContent=msg; } }
window.addEventListener('error', (e)=> showErr((e && e.message) || 'Unexpected error'));
window.addEventListener('unhandledrejection', (e)=> showErr((e && e.reason && e.reason.message) || 'Unexpected error'));

buildTzPicker(tzSel, CFG.fallbackTz);
// Keep the zone chosen on the availability page, so the time does not appear to change.
const params = new URLSearchParams(location.search);
const tzParam = params.get('tz');
if (tzParam && [...tzSel.options].some((o)=>o.value===tzParam)) tzSel.value = tzParam;
$('m-subject').value = CFG.title || 'Meeting';
// Without "book it for me", editing the subject re-targets the calendar links live.
if (!schedules) $('m-subject').addEventListener('input', ()=>renderCalRow(currentSlot, CFG.owner));

const fmtTime = (s, tz) => new Date(s).toLocaleTimeString([], { hour:'numeric', minute:'2-digit', timeZone: tz });
const fmtDayLabel = (s, tz) => new Date(s).toLocaleDateString([], { weekday:'long', month:'long', day:'numeric', timeZone: tz });

function linkBtn(text, href, opts) {
  const a=document.createElement('a'); a.className='btn'; a.href=href;
  if (opts.icon) { const i=document.createElement('span'); i.className='ico'; i.innerHTML=opts.icon; a.appendChild(i); }
  a.appendChild(document.createTextNode(text));
  if (opts.download) a.download='booking.ics'; else { a.target='_blank'; a.rel='noopener'; }
  return a;
}
// Simple brand-ish glyphs for the calendar choices (kept inline; no external assets).
const ICON_GOOGLE = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22 12.2c0-.7-.06-1.4-.18-2.06H12v3.9h5.6a4.8 4.8 0 0 1-2.08 3.15v2.6h3.36C20.84 18 22 15.4 22 12.2z"/><path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.36-2.6c-.93.62-2.12.98-3.27.98-2.52 0-4.65-1.7-5.42-3.98H3.1v2.5A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.58 13.37a6 6 0 0 1 0-3.83v-2.5H3.1a10 10 0 0 0 0 8.83l3.48-2.5z"/><path fill="#EA4335" d="M12 6.06c1.47 0 2.78.5 3.82 1.5l2.86-2.86A10 10 0 0 0 3.1 7.04l3.48 2.5C7.35 7.27 9.48 6.06 12 6.06z"/></svg>';
const ICON_OUTLOOK = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#0A66C2" d="M14 4.5h6.2c.44 0 .8.36.8.8v13.4c0 .44-.36.8-.8.8H14V4.5z"/><path fill="#0A66C2" opacity=".5" d="M14 7.8l7 4v-.7l-7-4z"/><path fill="#1A73E8" d="M2 6.2 12.5 4.3c.3-.05.5.16.5.46v14.48c0 .3-.2.51-.5.46L2 17.8V6.2z"/><path fill="#fff" d="M7.3 9.1c-1.7 0-2.7 1.3-2.7 3 0 1.7 1 2.95 2.66 2.95 1.7 0 2.7-1.27 2.7-3.02C9.96 10.3 8.98 9.1 7.3 9.1zm-.02 1.3c.83 0 1.3.7 1.3 1.68 0 1-.47 1.68-1.3 1.68-.8 0-1.3-.7-1.3-1.7 0-.97.5-1.66 1.3-1.66z"/></svg>';
const ICON_ICS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';

function subject() { return $('m-subject').value.trim() || CFG.title || 'Meeting'; }

// Build (or rebuild) the three calendar links. guest is the owner when the
// visitor's own event is the invitation, and '' after a booking, when the owner
// already has the event and a second invitation would duplicate it.
function renderCalRow(slot, guest) {
  if (!slot) return;
  const cfg = { owner: guest, title: subject() };
  if (icsUrl) URL.revokeObjectURL(icsUrl);
  icsUrl = URL.createObjectURL(new Blob([icsContent(slot, cfg)], { type:'text/calendar;charset=utf-8' }));
  const cr = $('cal-row'); cr.innerHTML='';
  cr.appendChild(linkBtn('Google', googleCalendarUrl(slot, cfg), { icon: ICON_GOOGLE }));
  cr.appendChild(linkBtn('Outlook', outlookComposeUrl(slot, cfg, CFG.flavor), { icon: ICON_OUTLOOK }));
  cr.appendChild(linkBtn('Apple', icsUrl, { download:true, icon: ICON_ICS }));
}

// Show the booker's phone field only while "Phone" is chosen.
function syncPhoneField() {
  const m = document.querySelector('input[name=mtg]:checked'), pw = $('r-phone-wrap');
  if (pw) pw.hidden = !(m && m.value === 'phone');
}

function openModal(s, tz) {
 try {
  currentSlot = s;
  $('mwhen').textContent = fmtDayLabel(s.start, tz) + ' · ' + fmtTime(s.start, tz) + '–' + fmtTime(s.end, tz) + ' (' + tz.replace(/_/g,' ') + ')';
  if (!schedules) renderCalRow(s, CFG.owner);

  // Force visibility explicitly — don't rely solely on the [hidden] attribute /
  // CSS, which is the kind of thing that can silently no-op in some setups.
  modal.hidden = false;
  modal.style.display = 'flex';
  document.body.classList.add('modal-open'); // lock background scroll (mobile)
  const sc = modal.querySelector('.sheet-scroll'); if (sc) sc.scrollTop = 0;
  statusEl.textContent = '';
  // Reset the "book it for me" form + a fresh Turnstile token for each slot.
  if (schedules) {
    const rs = $('r-status'); if (rs) rs.textContent = '';
    const bb = $('book-body'), cf = $('confirmed'); if (bb) bb.hidden = false; if (cf) cf.hidden = true;
    syncPhoneField(); // the meeting choice carries over between slots
    if (window.turnstile && CFG.scheduling.turnstileSiteKey) { try { window.turnstile.reset(); } catch(e){} }
  }
 } catch (err) { showErr('Could not open booking options: ' + (err && err.message ? err.message : err)); }
}
function closeModal(){ modal.hidden = true; modal.style.display = 'none'; document.body.classList.remove('modal-open'); }
$('x').addEventListener('click', closeModal);
modal.addEventListener('click', (e)=>{ if (e.target===modal) closeModal(); });

// "Book it for me" → POST /book (the server creates the event + emails the invite).
if (schedules) {
  const sendBtn = $('r-send');
  document.querySelectorAll('input[name=mtg]').forEach((r)=> r.addEventListener('change', syncPhoneField));
  sendBtn.addEventListener('click', async ()=>{
    const st = $('r-status');
    if (!currentSlot) { st.className='rstatus err'; st.textContent='Pick a time first.'; return; }
    const email = ($('r-email').value||'').trim();
    if (!email) { st.className='rstatus err'; st.textContent='Please enter your email.'; return; }
    const meetingEl = document.querySelector('input[name=mtg]:checked');
    const meeting = meetingEl ? meetingEl.value : 'none';
    let turnstile = '';
    if (CFG.scheduling.turnstileSiteKey) {
      const tIn = document.querySelector('[name=cf-turnstile-response]');
      turnstile = (tIn && tIn.value) || '';
      if (!turnstile) { st.className='rstatus err'; st.textContent='Please complete the verification.'; return; }
    }
    const slot = currentSlot, when = $('mwhen').textContent; // the modal may show another slot by the time this returns
    sendBtn.disabled=true; st.className='rstatus'; st.textContent='Sending…';
    try {
      const res = await fetch((CFG.slotsBase||'') + '/book', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          start: slot.start, end: slot.end, email,
          name: ($('r-name').value||'').trim(),
          subject: subject(),
          meeting, phone: ($('r-phone') ? $('r-phone').value.trim() : ''),
          company: ($('r-hp').value||''), turnstile,
        }),
      });
      const data = await res.json().catch(()=>({}));
      if (res.ok) {
        // Swap the modal to a confirmation screen.
        $('c-when').textContent = when;
        $('c-email').textContent = email;
        $('book-body').hidden = true;
        $('confirmed').hidden = false;
        renderCalRow(slot, '');
        $('c-title').focus();
        dropSlot(slot);
      } else {
        st.className='rstatus err'; st.textContent=(data && data.error) || 'Could not book. Try again.';
        if (res.status === 409) dropSlot(slot); // someone else took it; stop offering it
        if (window.turnstile) { try { window.turnstile.reset(); } catch(e){} }
      }
    } catch (e) { st.className='rstatus err'; st.textContent='Network error — please try again.'; }
    finally { sendBtn.disabled=false; }
  });
  const done = $('c-done'); if (done) done.addEventListener('click', closeModal);
}
document.addEventListener('keydown', (e)=>{ if (e.key==='Escape') closeModal(); });

// Stop offering a time that was just booked, without waiting for a reload.
function dropSlot(slot) {
  cache = cache.filter((s)=>s.start !== slot.start);
  picker.refresh();
}

// Arriving from the home page with ?at=ISO, preselect that day in the shown zone
// so its times appear straight away. ?from=YYYY-MM-DD still works for old links.
const atParam = params.get('at');
const fromParam = atParam && !isNaN(Date.parse(atParam))
  ? new Date(atParam).toLocaleDateString('en-CA', { timeZone: tzSel.value })
  : (params.get('from') || '').slice(0, 10);
const picker = createPicker({
  calEl:$('cal'), timesEl:$('times'), monthLabelEl:$('ml'), prevEl:$('prev'), nextEl:$('next'),
  getTz: ()=>tzSel.value, getSlots: ()=>cache,
  onTime: (s, tz)=>{ statusEl.style.color=''; openModal(s, tz); },
  initialDate: fromParam,
});

async function load() {
  statusEl.textContent='Loading…';
  try {
    // No "from": the server starts at today on the owner's calendar.
    const q = new URLSearchParams({ to: new Date(Date.now()+60*864e5).toISOString().slice(0,10) });
    const res = await fetch((CFG.slotsBase||'') + '/slots.json?' + q.toString());
    if (!res.ok) throw new Error('HTTP '+res.status);
    cache = (await res.json()).slots || [];
    statusEl.textContent = cache.length ? '' : 'No open times right now. Check back soon.';
    picker.refresh();
    // Came from the availability page with a specific slot (?at=ISO)? Open its
    // booking options straight away — no need to pick the same time twice.
    if (atParam) {
      const slot = cache.find((x)=>x.start===atParam);
      if (slot) openModal(slot, tzSel.value);
      else if (cache.length) statusEl.textContent = 'That time is no longer available. Please pick another.';
    }
  } catch (e) { statusEl.textContent='Could not load: '+e.message; }
}

tzSel.addEventListener('change', ()=>picker.refresh());
load();
</script>
</body>
</html>`;
}
