/* fly.js — "לאן טסים?": the departures hall of the airport, and the flight to another country.
   She gets here from the end card of the ride to the airport (and from a country: "ארץ אחרת"); app.js opens it
   with DU.app.showFly(state).
   The hall: a big departures board with the seven countries (their postcards and flags are drawn in places.js),
   each one "לטוס!" (hers), a price in stars (she buys it here, like a place) or "בקרוב" (its ride is not built yet).
   Under the board lies her passport: a row of seven stamps, each inked once she has ridden in that country
   (DU.places.stamped). She stands in the hall with her suitcase.
   The flight: she waves from the window of the plane, her bike flies in the hold, and on a little map the plane
   crosses from Israel (her house on the shore) to the country along a dotted line. A tap anywhere lands at once. Then the ride of the
   country starts (the caller's onLand), through the usual loading card.

     DU.fly.open({ host, state, bike, buy(place, onBought), toast(text), onExit(), onLand(id) }) → DU.fly.live
                                  the hall is put into host; state = her character, bike = her bike (bike.js);
                                  buy = the dialog that sells a place (app.js: buyPlace)
     DU.fly.close()               stops everything (timers, tweens, listeners) without calling onExit
     DU.fly.live                  → { root, dispose(), debug: { phase: 'board' | 'flight' | 'landed', skip(), fit() } } or null
     DU.fly.stamp(place)          → the stamp of a country in her passport: an <svg> string (viewBox 0 0 100 100)
     DU.fly.ICON.plane            a little plane, drawn like the icons of icons.js

   The map is a picture, not an atlas: home in one corner, the country towards the other (west of us to the left,
   east of us to the right, north up), an island where the country is one. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const ico = (name) => (DU.icon ? DU.icon(name) : '');
  const n = (v) => Math.round(v * 10) / 10;
  const FONT = `font-family="Fredoka, 'Arial Hebrew', system-ui, sans-serif"`;
  const K = '#4b3878'; // the outline of the icon set

  const FLIGHT_MS = 5400; // the whole flight, when she does not tap (the brief: at most about 6 seconds)
  const ICON = {
    plane: `<svg class="du-ico" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><g transform="rotate(45 24 24)" stroke="${K}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><path d="M21 17L3 28V33L21 28ZM27 17L45 28V33L27 28ZM21 37L14 42.500V46L21 44ZM27 37L34 42.500V46L27 44Z" fill="#ff9ec4"/><path d="M24 2C27.500 2 28.500 7 28.500 11V38C28.500 42 26.500 46 24 46C21.500 46 19.500 42 19.500 38V11C19.500 7 20.500 2 24 2Z" fill="#fff"/><path d="M21.600 11Q24 8 26.400 11" fill="none" stroke="#5aa9ff"/></g></svg>`,
  };

  /* ---------- sounds (synthesised, like everywhere in the game) ---------- */
  const tone = (f, o) => { try { if (DU.sound && DU.sound.tone) DU.sound.tone(f, o); } catch (e) { /* never break the hall */ } };
  const play = (name) => { try { if (DU.sound) DU.sound.play(name); } catch (e) { /* ignore */ } };
  const SFX = {
    chime: () => [392, 523, 659].forEach((f, i) => tone(f, { at: i * 0.26, dur: 0.5, vol: 0.11 })), // the hall's "ding dong ding"
    flap: (i) => tone(1250 + (i % 3) * 90, { type: 'triangle', at: i * 0.07, dur: 0.035, vol: 0.05 }),
    takeoff: () => { tone(120, { type: 'triangle', dur: 1.7, slide: 430, vol: 0.07 }); tone(84, { dur: 1.9, slide: 210, vol: 0.06 }); },
    ding: () => tone(988, { dur: 0.22, vol: 0.1 }),
    land: () => { tone(784, { dur: 0.2, vol: 0.12 }); tone(1047, { at: 0.16, dur: 0.36, vol: 0.12 }); },
    stamp: () => { tone(150, { type: 'triangle', dur: 0.13, vol: 0.22 }); tone(1568, { at: 0.09, dur: 0.12, vol: 0.08 }); },
  };

  /* ---------- the stamps of her passport ----------
     ink = the colour of the stamp · frame = its outline · glyph = the little picture in it (drawn around 50, 42) */
  const STAMPS = {
    cyprus: { ink: '#e8862e', frame: 'ring', rot: -8, glyph: (c) => `<ellipse cx="50" cy="45" rx="16" ry="11.500" fill="${c}" transform="rotate(-24 50 45)"/><path d="M61 35q9 -7 15 -1q-8 6 -15 1Z" fill="${c}"/><path d="M40 43q3 -6 9 -7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>` },
    england: { ink: '#d8405a', frame: 'box', rot: 6, glyph: (c) => `<rect x="29" y="27" width="42" height="33" rx="7" fill="${c}"/><g fill="#fff"><rect x="34" y="32" width="8" height="8" rx="2"/><rect x="46" y="32" width="8" height="8" rx="2"/><rect x="58" y="32" width="8" height="8" rx="2"/><rect x="34" y="45" width="8" height="8" rx="2"/><rect x="46" y="45" width="8" height="8" rx="2"/><rect x="58" y="45" width="8" height="13" rx="2"/></g><circle cx="39" cy="61" r="5" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="61" cy="61" r="5" fill="#fff" stroke="${c}" stroke-width="3"/>` },
    france: { ink: '#3b6fd6', frame: 'ring2', rot: -5, glyph: (c) => `<path d="M50 19C49.500 38 45 52 35 66H42.500C45 60 47 57.500 50 57.500C53 57.500 55 60 57.500 66H65C55 52 50.500 38 50 19Z" fill="${c}"/><path d="M43 50.500H57M45.500 40H54.500" fill="none" stroke="#fff" stroke-width="2.600"/>` },
    japan: { ink: '#e0457f', frame: 'bloom', rot: 9, glyph: (c) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="50" cy="31" rx="7.500" ry="10.500" fill="${c}" transform="rotate(${a} 50 44)"/>`).join('') + `<circle cx="50" cy="44" r="5" fill="#fff"/>` },
    china: { ink: '#2e9d74', frame: 'ring', rot: -4, glyph: (c) => `<circle cx="36" cy="30" r="7.500" fill="${c}"/><circle cx="64" cy="30" r="7.500" fill="${c}"/><circle cx="50" cy="45" r="19" fill="#fff" stroke="${c}" stroke-width="3.400"/><ellipse cx="42.500" cy="43" rx="5" ry="6.500" fill="${c}" transform="rotate(18 42.500 43)"/><ellipse cx="57.500" cy="43" rx="5" ry="6.500" fill="${c}" transform="rotate(-18 57.500 43)"/><ellipse cx="50" cy="51" rx="3" ry="2.200" fill="${c}"/><path d="M46 55.500q4 3 8 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>` },
    ukraine: { ink: '#2f7fe0', frame: 'box', rot: 7, glyph: (c) => Array.from({ length: 12 }, (_, i) => `<ellipse cx="50" cy="26.500" rx="4.400" ry="8.500" fill="${c}" transform="rotate(${i * 30} 50 44)"/>`).join('') + `<circle cx="50" cy="44" r="9.500" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="50" cy="44" r="3.600" fill="${c}"/>` },
    romania: { ink: '#8b6cf0', frame: 'ring2', rot: -7, glyph: (c) => `<path d="M30 64V40L37 24L44 40V46H56V40L63 24L70 40V64Z" fill="${c}"/><path d="M45 46V32L50 20L55 32V46Z" fill="${c}"/><path d="M46 64V56a4 4 0 0 1 8 0V64Z" fill="#fff"/><rect x="35" y="44" width="4" height="7" rx="2" fill="#fff"/><rect x="61" y="44" width="4" height="7" rx="2" fill="#fff"/>` },
  };
  const FRAMES = {
    ring: (c) => `<circle cx="50" cy="50" r="45" fill="none" stroke="${c}" stroke-width="4.200"/><circle cx="50" cy="50" r="38.500" fill="none" stroke="${c}" stroke-width="1.600" stroke-dasharray="2.600 3.200"/>`,
    ring2: (c) => `<circle cx="50" cy="50" r="45.500" fill="none" stroke="${c}" stroke-width="2.400"/><circle cx="50" cy="50" r="40.500" fill="none" stroke="${c}" stroke-width="2.400"/>`,
    box: (c) => `<rect x="5" y="7" width="90" height="86" rx="15" fill="none" stroke="${c}" stroke-width="4.200"/><rect x="11.500" y="13.500" width="77" height="73" rx="10" fill="none" stroke="${c}" stroke-width="1.600" stroke-dasharray="2.600 3.200"/>`,
    bloom: (c) => { let d = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, m = (a + b) / 2; d += `${i ? '' : `M${n(50 + Math.cos(a) * 41)} ${n(50 + Math.sin(a) * 41)}`}Q${n(50 + Math.cos(m) * 52)} ${n(50 + Math.sin(m) * 52)} ${n(50 + Math.cos(b) * 41)} ${n(50 + Math.sin(b) * 41)}`; } return `<path d="${d}Z" fill="none" stroke="${c}" stroke-width="3.600" stroke-linejoin="round"/>`; },
  };
  function stampSvg(p) {
    const s = STAMPS[p.id] || STAMPS.cyprus, c = s.ink;
    const size = p.name.length > 6 ? 13.5 : 15.5;
    return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="rotate(${s.rot} 50 50)">${FRAMES[s.frame](c)}${s.glyph(c)}<text x="50" y="${s.frame === 'box' ? 84.5 : 83}" text-anchor="middle" direction="rtl" ${FONT} font-weight="700" font-size="${size}" fill="${c}">${esc(p.name)}</text></g></svg>`;
  }

  /* ---------- the hall behind the board: a wall of glass with the sky and a plane outside, a shining floor ---------- */
  function hallSvg(u) {
    let s = `<defs><linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd3ff"/><stop offset="1" stop-color="#e8f6ff"/></linearGradient><linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4effb"/><stop offset="1" stop-color="#dcd2ee"/></linearGradient></defs>`;
    s += `<rect width="400" height="300" fill="url(#${u}w)"/>`;
    [[52, 40, 1], [330, 64, 0.8], [196, 24, 0.7], [18, 150, 0.9], [384, 170, 1]].forEach(([x, y, k]) => (s += `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" fill-opacity=".85"><ellipse cx="0" cy="0" rx="26" ry="8"/><circle cx="-10" cy="-5" r="9"/><circle cx="3" cy="-9" r="12"/><circle cx="15" cy="-3" r="8"/></g>`));
    for (let x = 0; x <= 400; x += 50) s += `<rect x="${x - 1.5}" y="0" width="3" height="232" fill="#fff" fill-opacity=".75"/>`;
    s += `<rect x="0" y="116" width="400" height="2.500" fill="#fff" fill-opacity=".6"/>`;
    s += `<rect x="0" y="230" width="400" height="70" fill="url(#${u}f)"/><rect x="0" y="229" width="400" height="3.500" fill="#fff"/>`;
    let lines = '';
    for (let i = -7; i <= 7; i++) lines += `M${200 + i * 34} 232L${200 + i * 86} 300`;
    s += `<path d="${lines}M0 246H400M0 268H400" fill="none" stroke="#fff" stroke-width="1.400" stroke-opacity=".7"/>`;
    return `<svg class="fl-hall" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">${s}</svg>`;
  }
  /* her suitcase, with the stickers of a traveller */
  const caseSvg = () => `<svg viewBox="0 0 60 80" aria-hidden="true" focusable="false"><g stroke="${K}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><path d="M22 20V7H38V20" fill="none"/><rect x="6" y="20" width="48" height="50" rx="9" fill="#ff8fc0"/><path d="M18 21V69M42 21V69" fill="none" stroke="#e0457f" stroke-width="2"/><circle cx="16" cy="74" r="4" fill="#fff"/><circle cx="44" cy="74" r="4" fill="#fff"/></g><path d="${DU.starD(30, 36, 7)}" fill="#ffd54d"/><path d="${DU.heartD(30, 55, 5.5)}" fill="#fff"/></svg>`;
  /* the cover of her passport */
  const bookSvg = `<svg viewBox="0 0 60 78" aria-hidden="true" focusable="false"><rect x="4" y="3" width="52" height="72" rx="8" fill="#6a4fd0" stroke="${K}" stroke-width="2.600"/><rect x="9" y="8" width="42" height="62" rx="5" fill="none" stroke="#ffd24d" stroke-width="1.400" stroke-opacity=".7"/><circle cx="30" cy="34" r="12.500" fill="none" stroke="#ffd24d" stroke-width="2.200"/><path d="M17.500 34H42.500M30 21.500V46.500M30 21.500Q21 34 30 46.500M30 21.500Q39 34 30 46.500" fill="none" stroke="#ffd24d" stroke-width="1.600"/><rect x="18" y="55" width="24" height="4" rx="2" fill="#ffd24d"/><rect x="22" y="62" width="16" height="3" rx="1.500" fill="#ffd24d" fill-opacity=".7"/></svg>`;

  /* ---------- the plane of the flight (viewBox 400×230, flying to the left) ----------
     Two holes are left for HTML laid over it (the places are in fly.css): her big window (x 128–208, y 64–134)
     and the open hold at the back with her bike in it (x 250–334, y 100–164). */
  function planeSvg(u) {
    let s = `<defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".62" stop-color="#ffffff"/><stop offset="1" stop-color="#e3ecf8"/></linearGradient></defs>`;
    s += `<path d="M196 70L250 14H284L246 70Z" fill="#dbe6f5" stroke="${K}" stroke-width="3.400" stroke-linejoin="round"/>`; // the far wing
    s += `<path d="M304 62L344 8H384L364 66Z" fill="#ff8fc0" stroke="${K}" stroke-width="3.400" stroke-linejoin="round"/><path d="${DU.heartD(356, 34, 9)}" fill="#fff"/>`; // the tail, with a heart
    s += `<path d="M340 92L396 74V92L352 106Z" fill="#dbe6f5" stroke="${K}" stroke-width="3.400" stroke-linejoin="round"/>`;
    s += `<path d="M14 118C14 82 52 56 110 56H300C338 56 366 50 388 34C392 70 386 112 366 140C350 162 322 176 292 176H104C52 176 14 152 14 118Z" fill="url(#${u}b)" stroke="${K}" stroke-width="3.800" stroke-linejoin="round"/>`;
    s += `<path d="M22 140Q130 162 248 154M338 146Q356 140 370 132" fill="none" stroke="#ff8fc0" stroke-width="7" stroke-linecap="round"/><path d="M30 150Q130 170 248 163M336 156Q352 150 362 144" fill="none" stroke="#b99cff" stroke-width="3.400" stroke-linecap="round"/>`;
    s += `<path d="M30 104Q40 78 78 72L82 100Q54 100 30 104Z" fill="#8fd3ff" stroke="${K}" stroke-width="3.200" stroke-linejoin="round"/><path d="M42 94Q50 82 66 79" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
    [104, 226].forEach((x) => (s += `<rect x="${x - 8}" y="80" width="16" height="22" rx="8" fill="#8fd3ff" stroke="${K}" stroke-width="2.800"/><path d="M${x - 3} 86v6" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>`));
    // the frame of her window, and the open door of the hold
    s += `<rect x="124" y="60" width="88" height="78" rx="30" fill="#ffd9ea" stroke="${K}" stroke-width="3.400"/>`;
    s += `<rect x="246" y="96" width="92" height="72" rx="14" fill="#ffe7a8" stroke="${K}" stroke-width="3.400"/>`;
    s += `<path d="M168 150L236 222H286L246 150Z" fill="#f3f7fc" stroke="${K}" stroke-width="3.600" stroke-linejoin="round"/><path d="M168 150L236 222H250L190 150Z" fill="#dbe6f5"/><path d="M270 222H286L279 209Z" fill="#ff8fc0"/>`; // the near wing
    s += `<rect x="176" y="168" width="56" height="26" rx="13" fill="#b99cff" stroke="${K}" stroke-width="3.200"/><ellipse cx="180" cy="181" rx="5" ry="9" fill="#4b3878"/>`; // the engine
    return `<svg class="fl-plane-art" viewBox="0 0 400 230" aria-hidden="true" focusable="false">${s}</svg>`;
  }

  /* ---------- the little map of the flight (viewBox 300×150; north is up) ----------
     at = where the country is on it · east = it lies east of us, so home is in the left corner · isle = an island */
  const MAP = {
    cyprus: { at: [176, 74], isle: 1 },
    england: { at: [52, 50], isle: 1 },
    france: { at: [62, 46] },
    ukraine: { at: [196, 30] },
    romania: { at: [138, 40] },
    china: { at: [222, 44], east: 1 },
    japan: { at: [250, 70], east: 1, isle: 1 },
  };
  const HOME_W = [246, 112], HOME_E = [54, 112]; // home on the map: for a flight to the west, to the east
  const DOTS = 22; // the dotted way
  function routeOf(id) {
    const m = MAP[id] || MAP.cyprus, a = m.east ? HOME_E : HOME_W, b = m.at;
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), lift = Math.min(46, 14 + d * 0.22);
    const c = [(a[0] + b[0]) / 2 + (dy / d) * lift * (m.east ? 1 : -1) * 0.4, Math.max(8, (a[1] + b[1]) / 2 - lift)]; // the way bends to the north
    const at = (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; };
    const dir = (t) => { const u = 1 - t; return (Math.atan2(2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1]), 2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0])) * 180) / Math.PI; };
    return { m, a, b, c, at, dir };
  }
  function mapSvg(id, u) {
    const R = routeOf(id), m = R.m, flip = m.east ? 'transform="translate(300 0) scale(-1 1)"' : '';
    let s = `<defs><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd6f2"/><stop offset="1" stop-color="#6cc4ea"/></linearGradient></defs><rect width="300" height="150" fill="url(#${u}s)"/>`;
    s += `<path d="M24 96q8 -3 16 0M92 118q9 -3 18 0M150 100q8 -3 16 0M200 132q9 -3 18 0M118 78q7 -2.500 14 0M40 134q8 -3 16 0M176 112q7 -2.500 14 0" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" stroke-opacity=".7"/>`;
    // the land in the north, and our own shore in the corner (drawn for a flight to the west, mirrored for the east)
    let land = `<path d="M0 0H300V34Q282 50 256 42Q236 30 214 46Q196 58 172 48Q150 36 128 54Q104 70 82 62Q60 52 38 66Q16 76 0 64Z" fill="#bfe6b0"/><path d="M0 0H300V20Q270 32 240 26Q200 16 160 30Q120 44 80 40Q40 34 0 46Z" fill="#a8dc9a"/>`;
    land += `<path d="M300 150V84Q278 78 258 88Q236 98 228 122Q224 138 232 150Z" fill="#f6e3b4"/><path d="M300 150V100Q284 96 270 104Q254 114 250 132Q248 142 252 150Z" fill="#c9eab0"/>`;
    s += `<g ${flip}>${land}</g>`;
    [[70, 22], [150, 16], [232, 14], [110, 30], [264, 28], [22, 26]].forEach(([x, y], i) => (s += i % 2 ? `<path d="M${x - 9} ${y + 5}L${x} ${y - 7}L${x + 9} ${y + 5}Z" fill="#8fcf9a"/><path d="M${x - 3} ${y - 3}L${x} ${y - 7}L${x + 3} ${y - 3}Z" fill="#fff"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="#8fcf9a"/><circle cx="${x + 6}" cy="${y + 2}" r="4" fill="#8fcf9a"/>`));
    if (m.isle) s += `<ellipse cx="${m.at[0]}" cy="${m.at[1] + 3}" rx="27" ry="13" fill="#fff" fill-opacity=".5"/><path d="M${m.at[0] - 22} ${m.at[1] + 4}q4 -14 20 -12q8 -6 18 -1q9 5 5 13q-6 9 -22 8q-17 1 -21 -8Z" fill="#bfe6b0"/>`;
    // the way: dots from home to the country (they turn pink behind the little plane), the two ends, the little plane
    let dots = '';
    for (let i = 1; i < DOTS; i++) { const q = R.at(i / DOTS); dots += `<circle class="fl-way" data-t="${(i / DOTS).toFixed(3)}" cx="${n(q[0])}" cy="${n(q[1])}" r="1.900" fill="#fff"/>`; }
    s += dots + `<circle cx="${R.a[0]}" cy="${R.a[1]}" r="5.500" fill="#fff" stroke="${K}" stroke-width="2"/><circle class="fl-goal" cx="${R.b[0]}" cy="${R.b[1]}" r="5.500" fill="#ffd24d" stroke="${K}" stroke-width="2"/>`;
    s += `<g class="fl-dot" transform="translate(${R.a[0]} ${R.a[1]}) rotate(${n(R.dir(0))})"><g stroke="${K}" stroke-width="1.700" stroke-linejoin="round"><path d="M-2 -3L-7 -13H-2L5 -3ZM-2 3L-7 13H-2L5 3ZM-10 -2L-13 -7H-10L-7 -2ZM-10 2L-13 7H-10L-7 2Z" fill="#ff9ec4"/><path d="M-13 0C-13 -2.600 -10 -3.400 -6 -3.400H7C11 -3.400 14 -1.600 14 0C14 1.600 11 3.400 7 3.400H-6C-10 3.400 -13 2.600 -13 0Z" fill="#fff"/></g></g>`;
    return `<svg class="fl-map-art" viewBox="0 0 300 150" aria-hidden="true" focusable="false">${s}</svg>`;
  }

  /* ================= the screen ================= */
  let seenStamps = null; // the stamps the board has already shown since the game was opened: a newer one lands with a thump

  function make(o) {
    const host = o.host, hero = o.state || DU.defaultState(), M = DU.motion, S = DU.store || null, PLC = DU.places;
    const u = DU.uid('fl'), reduced = M.reduced();
    const title = 'לאן טסים?';
    const root = el(`<div class="fly" dir="rtl" role="group" aria-label="${title}">
      ${hallSvg(u)}
      <div class="fl-board">
        <div class="fl-head">
          <button class="round-btn" data-fl="home" aria-label="הביתה">${ico('home')}</button>
          <button class="round-btn" data-act="mute" aria-label="צליל">${ico(S && S.data.mute ? 'mute' : 'sound')}</button>
          <h2 class="fl-title" aria-label="${title}">${ICON.plane}<span class="fl-flaps" aria-hidden="true">${title.split(' ').map((w) => `<span class="fl-word">${[...w].map((ch) => `<i>${esc(ch)}</i>`).join('')}</span>`).join('')}</span></h2>
          <div class="stars-pill">${ico('star')} <span>${S ? S.data.points : 0}</span></div>
        </div>
        <div class="fl-grid"><div class="fl-cards"></div></div>
      </div>
      <div class="fl-floor">
        <div class="fl-pass"><div class="fl-book">${bookSvg}<b>הדרכון שלי</b></div><div class="fl-stamps"></div></div>
      </div>
      <div class="fl-me" hidden><div class="fl-case">${caseSvg()}</div><div class="fl-me-fig">${DU.renderCard(hero, { rig: true, noBg: true })}</div></div>
      <div class="fl-flight" hidden></div>
    </div>`);
    host.innerHTML = '';
    host.appendChild(root);
    const $ = (sel, e = root) => e.querySelector(sel);
    const grid = $('.fl-grid'), cards = $('.fl-cards'), stampsEl = $('.fl-stamps'), me = $('.fl-me'), meFig = $('.fl-me-fig'), scene = $('.fl-flight'), pass = $('.fl-pass');

    /* ---------- time: everything that waits is kept here, so leaving stops all of it ---------- */
    let dead = false, phase = 'board', tween = null;
    const timers = new Set();
    const alive = () => !dead && root.isConnected;
    const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (alive()) fn(); else if (!dead) dispose(); }, ms); timers.add(t); return t; }; // the screen was replaced: stop everything
    function dispose() {
      if (dead) return;
      dead = true;
      timers.forEach((t) => clearTimeout(t)); timers.clear();
      if (tween) { tween.cancel(); tween = null; }
      [meFig, $('.fl-win-in')].forEach((f) => { if (f && f._poseTween) f._poseTween.cancel(); });
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    }
    const leave = () => { dispose(); if (FL.live === api) FL.live = null; if (o.onExit) { try { o.onExit(); } catch (e) { console.error(e); } } };

    /* ---------- the board ---------- */
    const list = PLC.abroad();
    const card = (p, i, fresh) => {
      const own = PLC.owns(p.id), kind = !p.ready ? 'soon' : own ? 'open' : 'locked';
      const tag = kind === 'soon' ? `<span class="pl-tag soon">${ico('sparkle')} בקרוב</span>`
        : kind === 'open' ? `<span class="pl-tag go">${ICON.plane} לטוס!</span>`
        : `<span class="pl-tag price" dir="ltr">${ico('star')}<b>${p.price}</b></span>`;
      return `<button class="pl-card fl-card ${kind}${fresh === p.id ? ' fresh' : ''}" data-fl="pick" data-id="${p.id}" style="--i:${i}" aria-label="${esc(p.name)}${kind === 'soon' ? ' (בקרוב)' : ''}"><span class="pl-pic">${PLC.card(p.id)}</span><span class="pl-cap"><span class="fl-name">${PLC.flag(p.id)}<b>${esc(p.name)}</b></span>${tag}</span></button>`;
    };
    const drawCards = (fresh) => { cards.innerHTML = list.map((p, i) => card(p, i, fresh)).join(''); };
    function drawStamps() {
      const now = list.filter((p) => PLC.stamped(p.id)).map((p) => p.id);
      const fresh = seenStamps ? now.filter((id) => !seenStamps.includes(id)) : [];
      seenStamps = now;
      stampsEl.innerHTML = list.map((p) => `<span class="fl-stamp${now.includes(p.id) ? ' on' : ''}${fresh.includes(p.id) ? ' new' : ''}" role="img" aria-label="${esc(p.name)}${now.includes(p.id) ? ': יש חותמת' : ''}">${stampSvg(p)}</span>`).join('');
      return fresh;
    }

    /* The sizes. The board shows its countries in rows (4 + 3 on a wide screen, 3 + 3 + 1 on a tall one, all seven in
       one row on a low one); --cw = the width of a card, as big as lets every row fit. She stands in the corner
       that the last, shorter row leaves free (--me = how tall, --me-x = where her middle is, --me-y = her feet). */
    function fit() {
      const W = root.clientWidth, H = root.clientHeight;
      if (!W || !H) return;
      const low = W > H && H <= 640, tall = !low && H > W;
      const cols = low ? 7 : tall ? 3 : 4, rows = low ? 1 : tall ? 3 : 2;
      root.classList.toggle('fl-low', low); root.classList.toggle('fl-tall', tall);
      root.style.setProperty('--cols', cols);
      root.style.setProperty('--cw', '40px'); // measured with small cards, so the cards do not push the board
      const cs = getComputedStyle(grid), ccs = getComputedStyle(cards);
      const gx = parseFloat(ccs.columnGap) || 0, gy = parseFloat(ccs.rowGap) || 0;
      const gw = grid.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gh = grid.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const cap = parseFloat(cs.getPropertyValue('--cap')) || 64, ar = parseFloat(cs.getPropertyValue('--ar')) || 1.3333;
      const cw = Math.max(60, Math.floor(Math.min((gw - (cols - 1) * gx) / cols, ((gh - (rows - 1) * gy) / rows - cap) * ar)));
      root.style.setProperty('--cw', cw + 'px');
      // her corner: the free space at the left end of the last row (in RTL the rows fill from the right), down to the floor
      const lastCard = cards.lastElementChild, box = root.getBoundingClientRect();
      let meH = 0;
      if (!low && lastCard) {
        const g = grid.getBoundingClientRect(), c = lastCard.getBoundingClientRect(), p = pass.getBoundingClientRect();
        const freeW = c.left - g.left - gx, x = (g.left + c.left) / 2 - box.left;
        // she stands on the floor; where the passport is under her, on the floor just above it
        let feet = box.bottom - Math.max(10, H * 0.025);
        const half = Math.min(freeW / 2, 0.29 * (feet - c.top + 8));
        if (x + half > p.left - box.left && x - half < p.right - box.left) feet = p.top - 4;
        meH = Math.max(0, Math.min((feet - c.top + 8) / 0.9, (freeW - 8) / 0.58, H * 0.62));
        root.style.setProperty('--me-x', x.toFixed(1) + 'px');
        root.style.setProperty('--me-y', (box.bottom - feet).toFixed(1) + 'px');
      }
      root.style.setProperty('--me', meH.toFixed(1) + 'px');
      me.hidden = meH < 110;
      if (phase === 'flight') fitFlight();
    }
    const onResize = () => { if (root.isConnected) fit(); else dispose(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    drawCards();
    const fresh = drawStamps();
    fit();
    root.classList.add('fl-in'); // the letters and the cards flap in, one after the other
    later(1600, () => root.classList.remove('fl-in'));
    if (!reduced) list.forEach((p, i) => SFX.flap(i));
    later(reduced ? 0 : 620, SFX.chime);
    /* she waves hello, then waits; now and then she blinks */
    const meFace = (eyes, mouth) => { DU.setEyes(meFig, eyes); DU.setMouth(meFig, mouth); };
    const cheer = (pose, ms) => {
      if (me.hidden) return;
      DU.pose(meFig, DU.freePose(hero, pose), 300); meFace('happy', 'big');
      if (!reduced) M.hop(meFig, 16, 420);
      later(ms, () => { if (phase === 'board') { DU.pose(meFig, 'rest', 300); meFace(); } });
    };
    later(500, () => cheer('hello', 1500));
    (function blinker() { later(2400 + Math.random() * 2200, () => { if (phase === 'board' && !reduced && !me.hidden) M.blink(meFig); blinker(); }); })();
    if (fresh.length) later(reduced ? 200 : 900, () => { SFX.stamp(); cheer('cheer', 1500); });

    function pick(b) {
      const p = PLC.get(b.dataset.id);
      if (!p || !p.via || phase !== 'board') return;
      if (!p.ready) { // not built yet: a friendly "soon", nothing to buy
        play('tab'); if (o.toast) o.toast('הארץ הזאת עוד בבנייה… בקרוב!');
        b.classList.remove('nod'); void b.offsetWidth; b.classList.add('nod');
        return;
      }
      if (!PLC.owns(p.id)) {
        if (o.buy) o.buy(p, () => { if (!alive()) return; drawCards(p.id); fit(); const pill = $('.fl-head .stars-pill span'); if (pill && S) pill.textContent = S.data.points; cheer('cheer', 1400); });
        return;
      }
      if (!PLC.open(p.id)) return; // (hers, but the airport is not: nobody gets here that way)
      play('pick');
      flight(p);
    }

    /* ---------- the flight ---------- */
    let landed = false, flyId = null, t0 = 0;
    function land() {
      if (landed || !alive() || !flyId) return;
      landed = true; phase = 'landed';
      dispose(); if (FL.live === api) FL.live = null;
      if (o.onLand) { try { o.onLand(flyId); } catch (e) { console.error(e); if (o.onExit) o.onExit(); } } else if (o.onExit) o.onExit();
    }
    /* the plane as big as the screen lets it be, the map under it, or beside it on a low wide screen */
    function fitFlight() {
      const W = root.clientWidth, H = root.clientHeight, side = W > H * 1.55;
      scene.classList.toggle('side', side);
      const head = Math.max(56, Math.min(H * 0.15, 104)); // the title
      let pw, mw;
      if (side) { pw = Math.min(W * 0.56, (H - head - 24) / 0.575); mw = Math.min(W - pw - 48, (H - head - 40) * 2, pw * 0.8); }
      else { pw = Math.min(W * 0.9, (H - head - 40) * 0.6 / 0.575, 820); mw = Math.min(W * 0.84, (H - head - 40 - pw * 0.575) * 2, pw * 0.78); }
      scene.style.setProperty('--head', head.toFixed(1) + 'px');
      scene.style.setProperty('--pw', pw.toFixed(1) + 'px');
      scene.style.setProperty('--mw', Math.max(120, mw).toFixed(1) + 'px');
    }
    function flight(p) {
      phase = 'flight'; flyId = p.id; t0 = performance.now();
      const R = routeOf(p.id), east = !!R.m.east, hy = DU.headCenterY(hero);
      const pct = (v, of) => (v / of * 100).toFixed(2) + '%';
      scene.className = 'fl-flight' + (east ? ' east' : '');
      scene.innerHTML = `
        <div class="fl-sky">${[[8, 16, 1.1, 0], [58, 10, 0.8, -3], [30, 52, 1.4, -6], [78, 40, 1, -1.5], [12, 78, 0.9, -4.5], [64, 72, 1.2, -7.5]].map(([x, y, k, d]) => `<i class="fl-cloud" style="left:${x}%;top:${y}%;--k:${k};animation-delay:${d}s"></i>`).join('')}</div>
        <h2 class="fl-to">${ICON.plane}<span>טסים ל${esc(p.name)}!</span></h2>
        <div class="fl-stage">
          <div class="fl-plane">
            <i class="fl-trail"></i>
            ${planeSvg(u)}
            <div class="fl-win"><div class="fl-win-in" style="top:${((0.52 - hy * 2.7) * 100).toFixed(1)}%">${DU.renderCard(hero, { rig: true, noBg: true })}</div></div>
            <div class="fl-hold">${DU.bike ? DU.bike.sideSvg(o.bike || DU.bike.cur(), 'fl-bike') : ''}</div>
          </div>
          <div class="fl-bubble"><span>גם האופניים טסים!</span></div>
        </div>
        <div class="fl-map">${mapSvg(p.id, u)}
          <span class="fl-pin from" style="left:${pct(R.a[0], 300)};top:${pct(R.a[1], 150)}">${ico('home')}<b>ישראל</b></span>
          <span class="fl-pin dest" style="left:${pct(R.b[0], 300)};top:${pct(R.b[1], 150)}">${PLC.flag(p.id)}<b>${esc(p.name)}</b></span>
        </div>
        <button class="round-btn fl-quit" data-fl="home" aria-label="הביתה">${ico('home')}</button>
        <div class="fl-skip">נוגעים במסך כדי לנחות</div>`;
      scene.hidden = false;
      root.classList.add('fl-flying');
      if (me._poseTween) me._poseTween.cancel();
      fitFlight();
      // she waves from her window
      const fig = $('.fl-win-in', scene), hi = DU.freePose(hero, 'hello'), lo = Object.assign({}, hi);
      ['armL', 'armR'].forEach((k) => { if (hi[k] && hi[k][0] > 45) lo[k] = [hi[k][0] - 10, hi[k][1] - 36]; });
      DU.pose(fig, hi, 0); DU.setEyes(fig, 'happy'); DU.setMouth(fig, 'big');
      let w = 0;
      const wave = () => later(320, () => { if (phase !== 'flight') return; DU.pose(fig, ++w % 2 ? lo : hi, 280, M.ease.inOut); wave(); });
      if (!reduced) wave();
      SFX.takeoff();
      later(reduced ? 0 : 900, () => { $('.fl-bubble', scene).classList.add('on'); SFX.ding(); });
      // the little plane crosses the map; the dots behind it turn pink
      const dot = $('.fl-dot', scene), dots = [...scene.querySelectorAll('.fl-way')];
      const put = (t) => {
        const q = R.at(t);
        dot.setAttribute('transform', `translate(${n(q[0])} ${n(q[1])}) rotate(${n(R.dir(Math.min(t, 0.999)))})`);
        dots.forEach((d) => d.setAttribute('fill', +d.dataset.t <= t + 0.001 ? '#ff5fa2' : '#fff'));
      };
      const arrive = () => { const d = $('.fl-pin.dest', scene); if (d) d.classList.add('on'); SFX.land(); };
      if (reduced) { put(1); arrive(); later(FLIGHT_MS * 0.5, land); return; } // nothing moves: time to read, then the ride
      put(0);
      later(700, () => {
        tween = M.tween(FLIGHT_MS - 1900, (k) => put(k), M.ease.inOut);
        tween.done.then(() => { if (!alive() || phase !== 'flight') return; arrive(); later(1100, land); });
      });
    }

    root.addEventListener('click', (e) => {
      if (dead || e.target.closest('[data-act]')) return; // the sound button belongs to app.js
      const b = e.target.closest('[data-fl]');
      if (b && b.dataset.fl === 'home') { play('tap'); return leave(); }
      if (phase === 'flight') { if (performance.now() - t0 > 350) { play('tap'); land(); } return; } // a tap anywhere: she lands at once (not the tap that chose the country)
      if (b && b.dataset.fl === 'pick') pick(b);
    });

    const api = { root, dispose, debug: { get phase() { return phase; }, skip: () => { if (phase === 'flight') land(); }, fit } };
    return api;
  }

  const FL = (DU.fly = { live: null, ICON, stamp: stampSvg });
  FL.open = function (o) { FL.close(); FL.live = make(o || {}); return FL.live; };
  FL.close = function () { const l = FL.live; FL.live = null; if (l) l.dispose(); };
})();
