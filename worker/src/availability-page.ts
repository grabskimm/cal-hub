/**
 * Public availability page served at `/` on the public host. Friendly, branded,
 * read-only: it shows when the owner is FREE (computed from /slots.json), grouped
 * by day, in a timezone the visitor picks from a dropdown (defaults to their
 * local zone). Working hours and slot length are owner-controlled via env, so
 * they are not shown here. Anonymized — no calendar names. Links to /book.
 */
import { FONT_PATH } from './font';

export interface AvailabilityPageCfg {
  title: string; // friendly heading
  fallbackTz: string; // used if the browser can't resolve a local zone
  footer?: string; // optional footer HTML (copyright/link)
  contactHref?: string; // when set, shows a "Contact" link in the top nav
  chat?: { heading: string; greeting: string; turnstileSiteKey: string }; // when set, embeds the chat booker as a pop-up
}

// Light/dark theming, shared across every page. THEME_HEAD goes first in <head>
// so the saved/OS theme is applied before paint (no flash); THEME_BTN is the
// toggle (drop into the top nav); THEME_JS wires the click (include in the page
// script). The dark palette lives in SHARED_CSS / each page's :root[data-theme].
export const THEME_HEAD = `<script>(function(){try{var t=localStorage.getItem('availcal-theme');var d=t||((window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light');document.documentElement.dataset.theme=d;}catch(e){}})();</script>`;
export const THEME_BTN = `<button id="theme-toggle" class="theme-toggle" type="button" aria-label="Toggle dark mode" title="Toggle light/dark"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor"/></svg></button>`;
export const THEME_JS = `(function(){var b=document.getElementById('theme-toggle');if(!b)return;b.addEventListener('click',function(){var d=document.documentElement;var n=(d.dataset.theme==='dark')?'light':'dark';d.dataset.theme=n;try{localStorage.setItem('availcal-theme',n);}catch(e){}});})();`;

// Shared look-and-feel for every page: white, one flat blue, regular and medium
// weights. The dark palette is the same idea at night.
export const SHARED_CSS = `
  @font-face { font-family:Figtree; src:url(${FONT_PATH}) format("woff2"); font-weight:300 900; font-display:swap; }
  :root {
    color-scheme:light;
    --bg:#fff; --card:#fff; --hover:#f3f5f8; --off:#767d88;
    --ink:#10151d; --muted:#48505c; --line:#dfe2e7; --edge:#8b929d;
    --brand:#1557d6; --onbrand:#fff; --band:#1557d6; --chip:#c9dcff; --chipink:#0b3a99;
    --ok:#1b7a43; --err:#b3261e; --ring:rgba(21,87,214,.3); --veil:rgba(20,24,31,.45);
    --radius:10px;
  }
  :root[data-theme="dark"] {
    color-scheme:dark;
    --bg:#111418; --card:#181c22; --hover:#222831; --off:#858e9b;
    --ink:#eef1f5; --muted:#a0a8b4; --line:#2c323b; --edge:#68717e;
    --brand:#7aa7ff; --onbrand:#0b1730; --band:#173f96; --chip:#24407a; --chipink:#dbe7ff;
    --ok:#6fd394; --err:#ff9a91; --ring:rgba(122,167,255,.4); --veil:rgba(0,0,0,.6);
  }
  * { box-sizing:border-box; }
  [hidden] { display:none !important; }
  /* Always show the scrollbar track, so short and long pages center identically and
     the band still reaches both edges; clip stray horizontal overflow. */
  html { -webkit-text-size-adjust:100%; overflow-y:scroll; }
  body { margin:0; overflow-x:clip; color:var(--ink); background:var(--bg);
    font:16px/1.5 Figtree, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  button, input, select, textarea { font:inherit; color:inherit; }
  a { color:var(--brand); }
  :focus-visible { outline:2px solid var(--brand); outline-offset:2px; }
  /* The top bar and heading sit on one solid band that reaches both screen edges. */
  .band { background:var(--band); color:#fff; margin-bottom:1.75rem; }
  .band :focus-visible { outline-color:#fff; }
  .site, .intro, .wrap { max-width:880px; margin:0 auto; padding-inline:1.25rem; }
  .site { display:flex; flex-wrap:wrap; align-items:center; gap:.25rem; min-height:3.75rem; }
  .site a, .site button { display:inline-flex; align-items:center; min-height:2.75rem; padding:0 .6rem; border:0;
    border-radius:var(--radius); background:none; color:#fff; font-size:.95rem; font-weight:500; text-decoration:none;
    white-space:nowrap; cursor:pointer; }
  .site .brand { margin-right:auto; padding-left:0; font-weight:600; }
  .site a:hover { text-decoration:underline; }
  .site button:hover { background:rgba(255,255,255,.16); }
  .site .theme-toggle { width:2.75rem; justify-content:center; margin-right:-.6rem; font-size:1.05rem; }
  .intro { padding-block:.75rem 1.75rem; }
  .intro h1 { margin:0; font-size:clamp(1.6rem, 5vw, 2.1rem); line-height:1.15; font-weight:600; letter-spacing:-.015em; }
  .intro p { margin:.35rem 0 0; }
  .wrap { padding-bottom:3rem; }
  .controls { display:flex; flex-wrap:wrap; gap:1rem; align-items:flex-end; }
  .field { display:flex; flex-direction:column; gap:.3rem; }
  .field label { font-size:.9rem; color:var(--muted); }
  input[type=text], input[type=email], input[type=tel], textarea, select { width:100%; min-height:2.75rem; padding:.5rem .75rem;
    background:var(--card); border:1px solid var(--edge); border-radius:var(--radius); }
  input:focus, textarea:focus, select:focus { outline:none; border-color:var(--brand); box-shadow:0 0 0 3px var(--ring); }
  /* A real <select> (native list + type-ahead) with a custom chevron. */
  .field.tzfield { width:18rem; max-width:100%; }
  .field.tzfield select { appearance:none; -webkit-appearance:none; padding-right:2.2rem; cursor:pointer; text-overflow:ellipsis;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23808893' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    background-repeat:no-repeat; background-position:right .7rem center; }
  .btn { display:inline-flex; align-items:center; justify-content:center; gap:.45rem; min-height:2.75rem; padding:0 1rem;
    border:1px solid var(--edge); border-radius:var(--radius); background:var(--card); color:var(--ink); font-weight:500;
    text-decoration:none; cursor:pointer; }
  .btn:hover { background:var(--hover); }
  .btn-primary { background:var(--brand); border-color:var(--brand); color:var(--onbrand); font-weight:600; }
  .btn-primary:hover { background:var(--brand); filter:brightness(1.08); }
  .btn:disabled { opacity:.6; cursor:default; }
  .btn.full { width:100%; min-height:3rem; }
  #status { color:var(--muted); font-size:.95rem; margin-top:1rem; }
  footer { color:var(--muted); font-size:.875rem; margin-top:2.5rem; padding-top:1.25rem; border-top:1px solid var(--line); }

  /* ---- month calendar + times ---- */
  .booklayout { display:grid; grid-template-columns:minmax(0,26rem) minmax(0,1fr); gap:3rem; margin-top:1.5rem; }
  .calhead { display:flex; align-items:center; margin-bottom:.4rem; }
  .calhead .ml { font-weight:600; font-size:1.05rem; margin-right:auto; }
  .calhead button { width:2.75rem; height:2.75rem; border:0; border-radius:50%; background:none; font-size:1.4rem; line-height:1; cursor:pointer; }
  .calhead button:hover:not(:disabled) { background:var(--hover); }
  .calhead button:disabled { color:var(--off); opacity:.5; cursor:default; }
  .cal { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); row-gap:.25rem; justify-items:center; }
  .cal-dow { font-size:.875rem; color:var(--muted); padding:.25rem 0; }
  /* Circles sized to the column, never wider than it, so days cannot overlap. */
  .cal-cell { width:min(100%,2.75rem); aspect-ratio:1; padding:0; border:0; border-radius:50%; background:none; color:var(--off);
    display:grid; place-items:center; }
  .cal-cell.has { background:var(--chip); color:var(--chipink); font-weight:600; cursor:pointer; }
  .cal-cell.has:hover { box-shadow:inset 0 0 0 1.5px var(--brand); }
  .cal-cell.today { text-decoration:underline; text-underline-offset:.25em; text-decoration-thickness:2px; }
  .cal-cell.sel { background:var(--brand); color:var(--onbrand); }
  .picked { margin:0; font-weight:600; font-size:1.05rem; min-height:2.75rem; display:flex; align-items:center; }
  .part { margin:.75rem 0 .5rem; font-size:.95rem; font-weight:400; color:var(--muted); }
  .times { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.5rem; }
  .chip { min-height:2.75rem; padding:0 .25rem; border:1.5px solid var(--brand); border-radius:var(--radius); background:var(--card);
    color:var(--brand); font-weight:600; white-space:nowrap; cursor:pointer; }
  .chip:hover { background:var(--brand); border-color:var(--brand); color:var(--onbrand); }
  .timecard .empty { color:var(--muted); padding-top:.6rem; }

  /* ---- modal ---- */
  .modal { position:fixed; inset:0; z-index:50; display:flex; align-items:center; justify-content:center; padding:1rem; background:var(--veil); }
  /* The content scrolls inside the sheet so a tall form is reachable on a phone;
     the close button stays pinned. */
  .sheet { position:relative; display:flex; flex-direction:column; width:100%; max-width:27rem; overflow:hidden;
    max-height:calc(100vh - 2rem); max-height:calc(100dvh - 2rem); background:var(--bg); border-radius:16px; }
  .sheet-scroll { overflow-y:auto; overscroll-behavior:contain; padding:1.25rem; }
  body.modal-open { overflow:hidden; }
  .sheet .x { position:absolute; top:.6rem; right:.6rem; z-index:3; width:2.75rem; height:2.75rem; border:0; border-radius:50%;
    background:var(--bg); color:var(--muted); font-size:1.5rem; line-height:1; cursor:pointer; }
  .sheet .x:hover { color:var(--ink); }
  .sheet h3 { margin:0 2.75rem .9rem 0; font-size:1.4rem; line-height:1.2; font-weight:600; letter-spacing:-.01em; }
  .mwhen { margin:0 0 1rem; padding:.75rem .9rem; border-radius:var(--radius); background:var(--chip); color:var(--chipink); font-weight:500; }
  .msub { margin:0 0 1rem; color:var(--muted); font-size:.95rem; overflow-wrap:anywhere; }
  .cal-row { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.5rem; }
  .cal-row .btn { padding:0 .4rem; font-size:.95rem; }
  .cal-row .ico { display:inline-flex; }

  @media (max-width:760px){
    .booklayout { grid-template-columns:minmax(0,1fr); gap:1.25rem; }
    .field.tzfield { width:100%; }
  }
  @media (max-width:620px){
    .modal { align-items:flex-end; padding:0; }
    .sheet { max-width:none; max-height:92vh; max-height:92dvh; border-radius:16px 16px 0 0; }
  }
`;

/** Top bar plus page heading, shared by every page. Callers pass escaped HTML. */
export function siteHeader(o: { homeHref?: string; links?: string; title: string; sub: string }): string {
  const brand = o.homeHref ? `<a class="brand" href="${o.homeHref}">my-calendly</a>` : '<span class="brand">my-calendly</span>';
  return `<div class="band"><nav class="site">
    ${brand}
    ${o.links ?? ''}
    ${THEME_BTN}
  </nav>
  <header class="intro">
    <h1>${o.title}</h1>
    <p>${o.sub}</p>
  </header></div>`;
}

// Populates a <select id=tz> with the browser's IANA zones (grouped by region
// for easy scanning) and selects the local one (or a fallback). Embedded into
// pages that need the timezone picker.
export const TZ_PICKER_JS = `
function buildTzPicker(selectEl, fallbackTz) {
  let zones = [];
  try { zones = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []; } catch (e) {}
  if (!zones.length) zones = ['America/Los_Angeles','America/Denver','America/Chicago',
    'America/New_York','UTC','Europe/London','Europe/Paris','Asia/Kolkata','Asia/Singapore',
    'Asia/Tokyo','Australia/Sydney'];
  let local = fallbackTz;
  try { local = Intl.DateTimeFormat().resolvedOptions().timeZone || fallbackTz; } catch (e) {}
  if (!zones.includes(local)) zones = [local, ...zones];

  selectEl.innerHTML = '';
  // Put the detected local zone first under a "Detected" group for one-tap use.
  const detected = document.createElement('optgroup'); detected.label = 'Detected';
  const d = document.createElement('option'); d.value = local; d.textContent = local.replace(/_/g,' ');
  d.selected = true; detected.appendChild(d); selectEl.appendChild(detected);
  // Then every zone, grouped by region (Africa, America, Asia, …) for scanning.
  const groups = {};
  for (const z of zones) {
    const region = z.includes('/') ? z.slice(0, z.indexOf('/')) : 'Other';
    (groups[region] = groups[region] || []).push(z);
  }
  for (const region of Object.keys(groups).sort()) {
    const og = document.createElement('optgroup'); og.label = region;
    for (const z of groups[region]) {
      const o = document.createElement('option');
      o.value = z; o.textContent = z.replace(/_/g,' ');
      og.appendChild(o);
    }
    selectEl.appendChild(og);
  }
  return local;
}
`;

// A reusable mini month-calendar picker: pick a date with openings -> times for
// that date -> onTime(slot, tz). Shared by the availability and booking pages.
// opts: { calEl, timesEl, monthLabelEl, prevEl, nextEl, getTz, getSlots, onTime }.
// Returns { refresh } to call after slots load or the timezone changes.
export const CALENDAR_PICKER_JS = `
function createPicker(opts) {
  var view=null, selKey=null;
  var dkey=(iso,tz)=>new Date(iso).toLocaleDateString('en-CA',{timeZone:tz});
  var ym=(y,m)=>y+'-'+String(m+1).padStart(2,'0');
  function group(tz){ var m=new Map(); var ss=opts.getSlots()||[];
    for(var i=0;i<ss.length;i++){ var k=dkey(ss[i].start,tz); if(!m.has(k))m.set(k,[]); m.get(k).push(ss[i]); } return m; }
  function el(t,c,x){ var e=document.createElement(t); if(c)e.className=c; if(x!=null)e.textContent=x; return e; }
  function renderMonth(tz, groups){
    opts.monthLabelEl.textContent = new Date(view.y, view.m, 1).toLocaleDateString([], {month:'long', year:'numeric'});
    var now=new Date(); // nothing before this month can be booked
    opts.prevEl.disabled = view.y*12+view.m <= now.getFullYear()*12+now.getMonth();
    var cal=opts.calEl; cal.innerHTML='';
    ['S','M','T','W','T','F','S'].forEach(d=>cal.appendChild(el('div','cal-dow',d)));
    var first=new Date(view.y, view.m, 1).getDay();
    var dim=new Date(view.y, view.m+1, 0).getDate();
    for(var i=0;i<first;i++) cal.appendChild(el('div'));
    var todayK=new Date().toLocaleDateString('en-CA',{timeZone:tz});
    for(var day=1; day<=dim; day++){
      var key=ym(view.y,view.m)+'-'+String(day).padStart(2,'0');
      var cell=el('button','cal-cell',String(day)); cell.type='button';
      if(key===todayK) cell.classList.add('today');
      if(groups.has(key)){ cell.classList.add('has'); if(key===selKey) cell.classList.add('sel');
        cell.addEventListener('click', (function(k){return function(){ selKey=k; renderMonth(tz,groups); renderTimes(tz,groups); };})(key));
      } else { cell.classList.add('off'); cell.disabled=true; }
      cal.appendChild(cell);
    }
  }
  function renderTimes(tz, groups){
    var t=opts.timesEl; t.innerHTML='';
    if(!selKey || !groups.has(selKey)){ t.appendChild(el('div','empty','Pick a date to see open times.')); return; }
    var slots=groups.get(selKey);
    t.appendChild(el('div','picked', new Date(slots[0].start).toLocaleDateString([], {weekday:'long', month:'long', day:'numeric', timeZone:tz})));
    // Group by part of the day in the shown zone, so a long day is easy to scan.
    var hourOf=(iso)=>+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:tz}).format(new Date(iso));
    var wrap, part='';
    for(var i=0;i<slots.length;i++){ (function(s){
      var b=el('button','chip', new Date(s.start).toLocaleTimeString([], {hour:'numeric', minute:'2-digit', timeZone:tz}));
      b.type='button'; b.addEventListener('click', ()=>opts.onTime(s, tz));
      var h=hourOf(s.start), p=h<12?'Morning':h<17?'Afternoon':'Evening';
      if(p!==part){ part=p; t.appendChild(el('h2','part',p)); wrap=el('div','times'); t.appendChild(wrap); }
      wrap.appendChild(b);
    })(slots[i]); }
  }
  var didInit=false;
  function refresh(){
    // On first load, open on initialDate (e.g. ?at=) or else the first open day, so
    // times show straight away and a nearly finished month does not look empty.
    var tz=opts.getTz(); var groups=group(tz); var keys=[...groups.keys()].sort();
    if(selKey && !groups.has(selKey)) selKey=null;
    if(!selKey && !didInit) selKey = groups.has(opts.initialDate) ? opts.initialDate : (keys[0] || null);
    didInit=true;
    var base = selKey || keys[0] || new Date().toLocaleDateString('en-CA',{timeZone:tz});
    var bp=base.split('-'); if(!view) view={y:+bp[0], m:+bp[1]-1};
    renderMonth(tz, groups); renderTimes(tz, groups);
  }
  opts.prevEl.addEventListener('click', ()=>{ view={y: view.m===0?view.y-1:view.y, m:(view.m+11)%12}; renderMonth(opts.getTz(), group(opts.getTz())); });
  opts.nextEl.addEventListener('click', ()=>{ view={y: view.m===11?view.y+1:view.y, m:(view.m+1)%12}; renderMonth(opts.getTz(), group(opts.getTz())); });
  return { refresh: refresh };
}
`;

// ---- Shared chat-booker widget ----------------------------------------------
// A small message thread + composer that POSTs to /chat and renders {reply,
// proposed?, booked?}. Used both standalone (the /chat page) and embedded inline
// on the availability page. All CSS is scoped under .chatbox and the JS finds its
// elements within a root node (by class, not global id) so multiple/embedded
// instances never collide with the host page.
export const CHAT_WIDGET_CSS = `
  .chatbox { display:flex; flex-direction:column; }
  .chatbox .chat-thread { display:flex; flex-direction:column; gap:.6rem; min-height:11rem; max-height:46vh; overflow-y:auto; }
  .chatbox .chat-msg { padding:.6rem .85rem; border-radius:14px; max-width:85%; white-space:pre-wrap; overflow-wrap:anywhere; line-height:1.45; }
  .chatbox .chat-msg.user { align-self:flex-end; background:var(--brand); color:var(--onbrand); }
  .chatbox .chat-msg.bot { align-self:flex-start; background:var(--hover); }
  .chatbox .chat-msg.typing { color:var(--muted); }
  .chatbox .chat-composer { display:flex; gap:.5rem; margin-top:.8rem; }
  .chatbox .chat-input { flex:1; min-width:0; }
  .chatbox .chat-send { min-height:2.75rem; padding:0 1.1rem; border:0; border-radius:var(--radius); background:var(--brand); color:var(--onbrand);
    font-weight:600; cursor:pointer; }
  .chatbox .chat-send:disabled { opacity:.6; cursor:default; }
  .chatbox .cf-turnstile { display:flex; justify-content:center; margin:.5rem 0 0; min-height:0; }
  .chatbox .cf-turnstile:empty { margin:0; }
  .chatbox .chat-hint { color:var(--muted); font-size:.875rem; margin:.6rem 0 0; }
`;

// The Turnstile loader <script>, included in <head> only when a site key is set.
export const TURNSTILE_HEAD = `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`;

/** Inner markup for a chat widget (caller wraps it in an element with class "chatbox"). */
export function chatWidgetMarkup(turnstileSiteKey: string): string {
  return `<div class="chat-thread"></div>
      <div class="chat-composer">
        <input class="chat-input" type="text" autocomplete="off" placeholder="e.g. 30 min next week, afternoons…" />
        <button class="chat-send" type="button">Send</button>
      </div>
      ${turnstileSiteKey ? `<div class="cf-turnstile" data-sitekey="${escapeHtml(turnstileSiteKey)}" data-appearance="interaction-only" data-size="flexible"></div>` : ''}
      <p class="chat-hint">Bookings create a real calendar invite. Be specific about the day and time of day.</p>`;
}

// initChatWidget({ root, greeting, turnstile, endpoint? }) — wires one widget.
export const CHAT_WIDGET_JS = `
function initChatWidget(opts) {
  var root = opts.root; if (!root) return;
  var endpoint = opts.endpoint || '/chat';
  var useTurnstile = !!opts.turnstile;
  var thread = root.querySelector('.chat-thread');
  var input = root.querySelector('.chat-input');
  var sendBtn = root.querySelector('.chat-send');
  var messages = [], proposed = [], seen = [], busy = false;
  function add(role, text) {
    var d = document.createElement('div');
    d.className = 'chat-msg ' + (role === 'user' ? 'user' : 'bot');
    d.textContent = text; thread.appendChild(d); thread.scrollTop = thread.scrollHeight; return d;
  }
  if (opts.greeting) add('bot', opts.greeting);
  async function send() {
    var text = input.value.trim(); if (!text || busy) return;
    var turnstile = '';
    if (useTurnstile) {
      var t = root.querySelector('[name=cf-turnstile-response]') || document.querySelector('[name=cf-turnstile-response]');
      turnstile = (t && t.value) || '';
      if (!turnstile) { add('bot', "Just a sec — finishing a quick security check. Please resend in a moment (complete the check below if one appears)."); return; }
    }
    input.value = ''; add('user', text); messages.push({ role: 'user', content: text });
    busy = true; sendBtn.disabled = true;
    var typing = add('bot', '…'); typing.classList.add('typing');
    try {
      var res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messages, proposed: proposed, seen: seen, turnstile: turnstile }) });
      var data = await res.json().catch(function(){ return {}; });
      typing.remove();
      var reply = (data && data.reply) || (data && data.error) || 'Sorry, something went wrong.';
      add('bot', reply); messages.push({ role: 'assistant', content: reply });
      if (Array.isArray(data.proposed)) {
        proposed = data.proposed;
        // Remember everything we've shown so "more times" never repeats a slot.
        for (var i = 0; i < proposed.length; i++) { if (seen.indexOf(proposed[i].start) < 0) seen.push(proposed[i].start); }
      }
      if (data.booked) { input.disabled = true; sendBtn.disabled = true; }
      if (window.turnstile && useTurnstile) { try { window.turnstile.reset(); } catch (e) {} }
    } catch (e) { typing.remove(); add('bot', 'Network error — please try again.'); }
    finally { busy = false; if (!input.disabled) sendBtn.disabled = false; input.focus(); }
  }
  sendBtn.addEventListener('click', send);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
}
`;

// ---- Chat launcher (a top-bar button that opens a docked panel) --------------
// The button lives in the top bar so that it never covers the times. The inner
// chatbox is the same shared widget; this adds the panel and an open/close toggle.
export const CHAT_POPUP_CSS = `
  .chat-popup { position:fixed; right:1rem; bottom:1rem; z-index:61; width:24rem; max-width:calc(100vw - 2rem);
    height:min(35rem, calc(100vh - 2rem)); height:min(35rem, calc(100dvh - 2rem)); display:flex; flex-direction:column;
    background:var(--bg); border:1px solid var(--line); border-radius:16px; box-shadow:0 12px 40px rgba(0,0,0,.2); overflow:hidden; }
  .chat-popup-head { display:flex; align-items:center; justify-content:space-between; padding:.4rem .5rem .4rem 1.1rem;
    border-bottom:1px solid var(--line); font-weight:600; }
  .chat-popup-x { width:2.75rem; height:2.75rem; border:0; background:none; color:var(--muted); font-size:1.5rem; line-height:1; cursor:pointer; }
  .chat-popup .chatbox { flex:1; min-height:0; padding:1rem 1.1rem; }
  .chat-popup .chat-thread { flex:1; min-height:0; max-height:none; }
  @media (max-width:620px){
    .chat-popup { right:0; left:0; bottom:0; width:auto; max-width:none; height:86vh; height:86dvh; border-radius:16px 16px 0 0; }
  }
`;

export const CHAT_OPEN_BTN = '<button id="chatOpen" type="button" aria-haspopup="dialog">Chat</button>';

/** Wrap the inner chat widget markup in the docked panel. */
export function chatPopupMarkup(innerMarkup: string, label: string): string {
  return `<div class="chat-popup" id="chatPopup" role="dialog" aria-label="${escapeHtml(label)}" hidden>
    <div class="chat-popup-head"><span>${escapeHtml(label)}</span>
      <button class="chat-popup-x" id="chatPopupX" type="button" aria-label="Close chat">×</button></div>
    <div class="chatbox">
      ${innerMarkup}
    </div>
  </div>`;
}

// Toggle for the panel. The widget itself is wired separately (initChatWidget).
export const CHAT_POPUP_JS = `
(function(){
  var btn=document.getElementById('chatOpen'), pop=document.getElementById('chatPopup'), x=document.getElementById('chatPopupX');
  if(!btn||!pop) return;
  function open(){ pop.hidden=false; var i=pop.querySelector('.chat-input'); if(i) try{ i.focus(); }catch(e){} }
  function close(){ pop.hidden=true; btn.focus(); }
  btn.addEventListener('click', open);
  if(x) x.addEventListener('click', close);
  document.addEventListener('keydown', function(e){ if(e.key==='Escape' && !pop.hidden) close(); });
})();
`;

export function availabilityHtml(cfg: AvailabilityPageCfg): string {
  const cfgJson = JSON.stringify(cfg);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
${THEME_HEAD}
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(cfg.title)}</title>
<style>${SHARED_CSS}${cfg.chat ? CHAT_WIDGET_CSS + CHAT_POPUP_CSS : ''}</style>
${cfg.chat && cfg.chat.turnstileSiteKey ? TURNSTILE_HEAD : ''}
</head>
<body>
  ${siteHeader({
    homeHref: '/',
    links: (cfg.chat ? CHAT_OPEN_BTN : '') + (cfg.contactHref ? `<a href="${escapeHtml(cfg.contactHref)}">Contact</a>` : ''),
    title: escapeHtml(cfg.title),
    sub: 'Choose a day, then a time.',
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
  ${cfg.chat ? chatPopupMarkup(chatWidgetMarkup(cfg.chat.turnstileSiteKey), cfg.chat.heading) : ''}

<script>
${THEME_JS}
const CFG = ${cfgJson};
${TZ_PICKER_JS}
${CALENDAR_PICKER_JS}
const $ = (id) => document.getElementById(id);
const tzSel=$('tz'), statusEl=$('status');
let cache = [];
buildTzPicker(tzSel, CFG.fallbackTz);

const picker = createPicker({
  calEl:$('cal'), timesEl:$('times'), monthLabelEl:$('ml'), prevEl:$('prev'), nextEl:$('next'),
  getTz: ()=>tzSel.value, getSlots: ()=>cache,
  onTime: (s)=>{ location.href = '/book?at=' + encodeURIComponent(s.start) + '&tz=' + encodeURIComponent(tzSel.value); },
});

async function load() {
  statusEl.textContent = 'Loading…';
  try {
    // No "from": the server starts at today on the owner's calendar.
    const q = new URLSearchParams({ to: new Date(Date.now()+60*864e5).toISOString().slice(0,10) });
    const res = await fetch('/slots.json?' + q.toString());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    cache = (await res.json()).slots || [];
    statusEl.textContent = cache.length ? '' : 'No open times right now. Check back soon.';
    picker.refresh();
  } catch (e) { statusEl.textContent = 'Could not load availability: ' + e.message; }
}
tzSel.addEventListener('change', ()=>picker.refresh());
load();
${cfg.chat ? `${CHAT_WIDGET_JS}${CHAT_POPUP_JS}
initChatWidget({ root: document.querySelector('.chatbox'), greeting: CFG.chat.greeting, turnstile: ${cfg.chat.turnstileSiteKey ? 'true' : 'false'} });` : ''}
</script>
</body>
</html>`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
}
