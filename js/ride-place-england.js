/* ride-place-england.js — England (DU.RIDE_PLACE.england): a ride through London, from the little airport where she
   lands with her bike to the gates of the palace. Made with the land kit (ride-land.js); the models are in
   ride-place-england-models.js (DU.rideScene.england.make).

     1 "רחוב לונדוני"  from the airport into a street of terraced houses in brick and pastel with doors in bright colours,
                       red phone boxes (they ring when she rings), post boxes, black lamp posts with baskets of flowers; red
                       buses and black cabs roll slowly towards her in the lane on her right (never in her way); a light
                       drizzle and puddles to hop; umbrellas and cups of tea to collect
     2 "הגשר"          the street opens on the river: she rides over the bridge and through both its towers (2 stars
                       each); boats below, the big wheel on the far bank; the drizzle stops and a rainbow comes out
     3 "הארמון"         the clock tower by the park chimes as she passes; a red avenue under plane trees with flags, deckchairs
                       on the lawns, guards in red coats by their sentry boxes (they salute when she rings), corgis that
                       cross; the forecourt before the palace, where the gates swing open when she arrives

   Everything is the spec below (DU.rideLand.place); build(kit) adds what the kit has no rule for: the rows of houses
   (merged, a few draws per 90 m), the car lane and the pavements, the buses and cabs, the boats, a guard who marches. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, E = DU.rideScene.england;
  const PI = Math.PI;
  const REF = {}; // the things of this ride that do something (filled while the world is built)
  const still = (kind) => (rnd, o) => E.still(kind, { seed: o.seed || 0 }); // a model of ours for the kit's instanced scatter
  const keep = (name, kind, opts) => () => (REF[name] = E.make(kind, opts));

  /* the street: her road (±4.3), on her right a lane for the buses and cabs, then a pavement and the houses; on her left
     a pavement with the lamps, the phone boxes and the post boxes, then the houses */
  const ST = { lane: [4.75, 9.7], carLat: 7.2, paveL: [-9.8, -4.75], paveR: [9.7, 13.9], houseL: -13.8, houseR: 18.1 };
  const PAVE = '#e6ddcd', TARMAC = '#6b7384';

  const spec = {
    seed: 4417,
    heading: 0,
    road: 'asphalt',
    base: { y: -1.5, color: '#a9d98a' },
    land: { ground: ['#a9d98a', '#97cf78'], roll: 0, slope: 0, width: 150 },
    backdrops: [{ kind: 'city', dir: 0, span: 200, h: 46, color: '#c6d0e2', haze: 0.45 }, { kind: 'city', dir: 160, span: 120, h: 38, color: '#cbd3e3', haze: 0.5 }],
    texts: { start: 'רוכבים בלונדון!', arrive: 'הגעת לארמון!', row: 'רכבת בלונדון עד הארמון', arch: 'ברוכה הבאה!', archBack: 'כל הכבוד!' },

    stretches: [
      { id: 'street', name: 'רחוב לונדוני',
        path: [{ go: 64, mark: 'gate' }, { r: 140, turn: 22 }, { go: 70, rise: 2.5, mark: 'shops' }, { r: 120, turn: -30 }, { go: 80, rise: -2.5 }, { r: 160, turn: 18 }, { go: 30 }],
        land: { ground: ['#ddd5c6', '#d4ccbc'], verge: PAVE, width: 90 },
        sky: { base: 'mist', top: '#9db4d2', mid: '#c9d6e6', fog: '#dfe5ec', near: 60, far: 300 },
        fall: { kind: 'snow', colors: ['#d4ebff', '#bcdcff', '#ffffff'], size: 0.11, speed: 7.5, n: 260 },     // a light drizzle
        scatter: [
          { model: still('lamp'), every: 26, lat: -6.3, face: 'road', s: ['gate', 'bridge'] },
          { model: still('lamp'), every: 26, lat: 10.4, face: 'road', s: ['gate+22', 'bridge'], offset: 13 },
          { model: still('postbox'), every: 104, lat: -6.9, face: 'road', s: ['gate+48', 'bridge'] },
          { model: 'broadleaf', opts: { h: 9, trunk: '#b8a890' }, every: 52, lat: -8.4, s: ['gate+36', 'bridge'], offset: 20 },
        ],
        things: [
          { model: () => E.make('airport', { text: 'ברוכה הבאה ללונדון!' }), s: 'start-38', lat: -17.5, face: 'road' },  // she rides out of the little airport
          { model: () => E.make('plane'), s: 'start-62', lat: 34, turn: 200 },
        ],
        actors: [ // red phone boxes: they ring when she rings
          { make: () => E.make('phonebox'), s: 'gate+40', lat: -7.4 }, { make: () => E.make('phonebox'), s: 'shops+30', lat: -7.4 },
          { make: () => E.make('phonebox'), s: 'shops+92', lat: 11.2 }, { make: () => E.make('phonebox'), s: 'shops+150', lat: -7.4 },
        ],
        beats: ['line', 'brollies', 'puddles', 'zig', 'teacups', 'jumpstars', 'brollies', 'bigstar', 'puddle', 'teacups', 'line'] },

      { id: 'bridge', name: 'הגשר',
        // up onto the bridge (the land rises with the way, the river stays low in its valley), over it, and down again
        path: [{ go: 20, mark: 'embankment' }, { r: 90, turn: 40, rise: 4 }, { go: 56, rise: 5 }, { go: 18 }, { go: 144, road: { kind: 'bridge', style: 'stone', rails: false, col: '#7a8292', col2: '#727a8a', h: 1.2 }, mark: 'span' }, { go: 18, mark: 'farbank' }, { go: 56, rise: -9 }, { r: 70, turn: -50 }, { go: 16 }],
        land: { ground: ['#a9d98a', '#97cf78'], verge: '#e6ddcd', width: 150 },
        sky: { base: 'day', fog: '#dcecfb', far: 420 },
        things: [
          { model: () => E.make('bridge', { span: 46, side: 40 }), s: 'span+72', lat: 0, pad: 0 },
          { model: () => E.make('wheel', { d: 56 }), s: 'span+150', lat: 82, face: 'road' },
          { model: keep('rainbow', 'rainbow', { r: 90, shown: false }), s: 'farbank+60', lat: -230, face: 'road', pad: 0 },  // far over the river on her left
        ],
        scatter: [
          { model: still('lamp'), every: 24, lat: [-6.4, 6.4], face: 'road', s: ['embankment', 'span-6'] },
          { model: still('lamp'), every: 24, lat: [-6.4, 6.4], face: 'road', s: ['farbank+6', 'palace'] },
          { model: 'broadleaf', opts: { h: 10, trunk: '#b8a890' }, n: 26, lat: [12, 60], s: ['farbank', 'palace'] },
          { model: 'broadleaf', opts: { h: 10, trunk: '#b8a890' }, n: 30, lat: [11, 70], s: ['embankment', 'span-4'] },
        ],
        beats: ['line', 'teacups', 'zig', 'brollies', 'bigstar', 'line', 'heart', 'teacups'] },

      { id: 'palace', name: 'הארמון',
        path: [{ r: 80, turn: 50, rise: 2, mark: 'park' }, { go: 100, rise: -2, mark: 'mall' }, { r: 220, turn: -14 }, { go: 120, mark: 'guards' }, { go: 46, mark: 'forecourt' }],
        road: { kind: 'asphalt', col: '#cf8473', col2: '#c97c6b', lane: false, dash: false, kerb: '#eadfcc' },     // the avenue to the palace is red
        land: { ground: ['#a9db86', '#99d07a'], verge: '#e8dcc6', roll: 0.6, width: 150 },
        sky: { base: 'meadow', far: 480 },
        things: [
          { model: keep('clock', 'clocktower'), s: 'park+26', lat: -40, face: 'road' },
          { model: () => E.make('palace', { w: 72 }), s: 'end+64', lat: 0, face: 'back' },
          { model: keep('gates', 'gates', { w: 13, wing: 24 }), s: 'end+22', lat: 0, face: 'back', pad: 0 },
        ].concat([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [-1, 1].map((sd) => ({ model: () => E.make('flag', { w: 2.2, pole: false, seed: i * 2 + (sd > 0 ? 1 : 0) }), s: 'mall+' + (i * 30 + 6), lat: sd * 6.9, y: 5.8, face: 'road', pad: 0 })))), // the cloths (their poles are stamped: build)
        actors: [ // the guards salute when she rings; a corgi with a crown waits by the gates and barks hello
          { make: () => E.make('guard', { seed: 0 }), s: 'guards+11.4', lat: -7.4 }, { make: () => E.make('guard', { seed: 1 }), s: 'guards+11.4', lat: 7.4 },
          { make: () => E.make('guard', { seed: 2 }), s: 'guards+71.4', lat: -7.4 }, { make: () => E.make('guard', { seed: 3 }), s: 'guards+71.4', lat: 7.4 },
          { make: () => E.make('guard', { seed: 4 }), s: 'end+12.6', lat: -11, face: 'back' }, { make: () => E.make('guard', { seed: 0 }), s: 'end+12.6', lat: 11, face: 'back' },
          { make: () => E.make('corgi', { seed: 0, crown: true }), s: 'end+5', lat: -6.6, face: -150 },
        ],
        scatter: [
          { model: 'broadleaf', opts: { h: 10, trunk: '#b8a890', cols: ['#6cbf6a', '#58ad5e', '#82cc72'] }, every: 15, lat: [-9.8, 9.8], s: ['park+56', 'forecourt-4'] },
          { model: still('deckchair'), variants: 4, n: 34, lat: [12, 36], face: 'road', s: ['mall', 'forecourt-12'] },
          { model: 'flowers', n: 70, lat: [11, 40], s: ['park', 'forecourt'] },
          { model: 'bench', every: 45, lat: [-11.5, 11.5], face: 'road', s: ['mall+12', 'forecourt-10'] },
          { model: 'broadleaf', opts: { h: 11, trunk: '#b8a890' }, n: 50, lat: [40, 120], s: ['park', 'end+40'] },
        ],
        beats: ['line', 'corgi', 'teacups', 'zig', 'brollies', 'corgi', 'jumpstars', 'bigstar', 'corgis', 'line'] },
    ],
    // the river: its level just above the far ground (−1.5), so it shows; the bridge stands 10 m over it
    water: [{ kind: 'river', pts: [['span+72', -260, -1], ['span+72', 260, -1]], w: 130, depth: 0.4, bank: 6, color: '#6fbfe0', edge: '#a6dcef' }],
    patches: [{ s: ['forecourt', 'end+100'], lat: [-46, 46], colors: ['#e8d8bf', '#dfcfb5'], flat: true },
      { s: ['start-90', 'gate+12'], lat: [-90, -10], colors: ['#a9d98a', '#97cf78'] }, { s: ['start-90', 'gate+12'], lat: [10, 90], colors: ['#a9d98a', '#97cf78'] }], // grass round the airport

    /* the bits this place adds to the level (each takes about 24 m from s on) */
    beats: {
      brollies(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.treasure(E.make('umbrella', { seed: Math.round(s) }), s + 6, a, 'heart'); h.kit.line(s + 9, 3, (a + b) / 2, 2.6); h.treasure(E.make('umbrella', { seed: Math.round(s) + 1 }), s + 19, b, 'heart'); },
      teacups(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 2, l); for (let i = 0; i < 3; i++) h.treasure(E.make('teacup', { seed: i + Math.round(s) }), s + 9 + i * 5, l, i === 2 ? 'heart' : 'star'); },
      puddles(s, h) { const free = h.kit.lane(); h.LANES.forEach((l) => { if (l !== free) { const p = DU.rideModels.make('puddle', { seed: Math.round(s + l) }); h.obstacle(p, s + 11, l, 'puddle'); } }); h.kit.line(s + 3, 4, free); h.hint(s + 1, 'jump'); },
      corgi(s, h) { const sd = h.kit.side(); h.crosser(E.make('corgi', { seed: Math.round(s) % 3, mode: 'sit' }), s + 14, sd, { speed: 1.9, kind: 'corgi', sorry: 'הב! סליחה!', cry: bark(h.api) }); h.kit.line(s + 3, 3, 0); },
      corgis(s, h) { const sd = h.kit.side(); [0, 1, 2].forEach((i) => h.crosser(E.make('corgi', { seed: i, mode: 'sit', size: i === 2 ? 1.0 : 1.3 }), s + 10 + i * 1.8, sd, { speed: 1.7, kind: 'corgi', sorry: 'הב! סליחה!', cry: bark(h.api) })); h.kit.line(s + 18, 3, 0); },
    },

    /* the moments of the way */
    enter: {
      bridge(api) { if (REF.rainbow) REF.rainbow.userData.show(); [784, 988, 1175, 1568].forEach((f, i) => api.tone(f, { at: i * 0.1, dur: 0.4, type: 'sine', vol: 0.06 })); }, // the rain stops: a rainbow
    },
    update(dt, api, R) {
      const g = api.g;
      if (!R.eng) R.eng = { chimed: false, opened: false };
      const S = R.eng;
      if (!S.chimed && g.s > api.data.marks.park + 6 && g.mode === 'ride') { // the clock tower plays its four notes as she passes
        S.chimed = true;
        if (REF.clock) REF.clock.userData.chime(4.2);
        [415.3, 370, 329.6, 246.9].forEach((f, i) => { api.tone(f, { at: i * 0.5, dur: 1.1, type: 'sine', vol: 0.07 }); api.tone(f * 2, { at: i * 0.5, dur: 0.6, type: 'triangle', vol: 0.02 }); });
      }
      if (!S.opened && g.s > api.L - 32) { S.opened = true; if (REF.gates) REF.gates.userData.open(); }
    },

    /* what the kit has no rule for */
    build(kit) {
      const T = kit.T, root = kit.root, pos = kit.pos, flat = (s, lat) => { const q = kit.at(s, lat, 0); q.y = kit.groundAt(q.x, q.z); return q; };
      // the car lane on her right and the pavements, painted on the ground along the street
      const s0 = pos('gate') + 18, s1 = pos('bridge') - 4;
      kit.paint(s0, s1, ST.lane[0], ST.lane[1], TARMAC, 0.05); kit.paint(s0, s1, ST.lane[1], ST.lane[1] + 0.3, '#cfc5b6', 0.09);
      kit.paint(pos('start') - 20, s1, ST.paveL[0], ST.paveL[1], PAVE, 0.05); kit.paint(s0, s1, ST.paveR[0], ST.paveR[1], PAVE, 0.05);
      for (let s = s0; s < s1; s += 9) kit.paint(s, s + 3, ST.carLat - 0.07, ST.carLat + 0.07, '#f7f3ea', 0.07);
      // the rows of houses: terraces of four, side by side along the curve, merged by threes (a few draws each)
      [[ST.houseL, 'gate+26', 'bridge-6', [0, 5, 2, 7, 1, 4, 10, 3, 6, 9, 13, 8, 11]], [ST.houseR, 'gate+34', 'bridge-14', [4, 2, 9, 6, 11, 0, 5, 12, 3, 8, 1, 7]]].forEach(([lat, a, b, seeds]) => {
        let s = pos(a), prev = null, batch = [], bs = s, i = 0;
        const end = pos(b), flush = () => { if (!batch.length) return; const grp = E.merged(batch); kit.add(grp, (bs + s) / 2); batch = []; };
        while (s < end) {
          const q = flat(s, lat);
          if (prev && Math.hypot(q.x - prev.x, q.z - prev.z) < 22.9) { s += 0.5; continue; }
          batch.push({ kind: 'terrace', opts: { n: 4, seed: seeds[i % seeds.length] }, x: q.x, y: q.y, z: q.z, ry: kit.faceOf('road', q, lat) });
          if (batch.length === 1) bs = s;
          prev = q; i++;
          if (batch.length === 3) flush();
          s += 11;
        }
        flush();
      });
      // she rides through both towers of the bridge: each sings and gives two stars
      [-27.5, 27.5].forEach((dz) => kit.gates.push({ s: pos('span') + 72 + dz, obj: null, stars: 2 }));
      // the sentry boxes and the poles of the flags stand still: stamped into the mesh of the way (no draws of their own)
      const box = E.still('sentrybox'), pole = E.still('flag', { h: 7 });
      [['guards+10', -8.6], ['guards+10', 8.6], ['guards+70', -8.6], ['guards+70', 8.6]].forEach(([at, lat]) => kit.stampAt(box, pos(at), lat, 0, lat > 0 ? PI / 2 : -PI / 2));
      [-12.5, 12.5].forEach((lat) => kit.stampAt(box, pos('end') + 14, lat, 0, PI));
      for (let i = 0; i < 8; i++) [-6.9, 6.9].forEach((lat) => kit.stampAt(pole, pos('mall') + i * 30 + 6, lat, 0, 0));
      // buses and cabs roll slowly towards her in their lane, and go round again; the boats sail along the river
      const cars = [['bus', 'gate+130'], ['cab', 'gate+70'], ['cab', 'shops+90'], ['bus', 'shops+180'], ['cab', 'shops+230']].map(([kind, at], i) => {
        const obj = E.make(kind, { seed: i }); root.add(obj);
        return { obj, s: pos(at), v: kind === 'bus' ? 4.2 : 5.2 };
      });
      const parked = E.make('cab', { seed: 9 }); { const q = flat(pos('shops') + 44, ST.carLat + 1.4); parked.position.set(q.x, q.y, q.z); parked.rotation.y = q.ry + PI; kit.add(parked, pos('shops') + 44); }
      const sB = pos('span') + 72, riv = [['boat', { variant: 0 }, -90, 2.4], ['boat', { variant: 1 }, 30, -1.7], ['boat', { variant: 0, seed: 3 }, 120, -2.1]].map(([kind, o, lat, v]) => {
        const obj = E.make(kind, o); root.add(obj); return { obj, lat, v };
      });
      // a guard marches up and down the avenue
      const mg = E.make('guard', { seed: 2, march: true }), mall = [pos('mall') + 8, pos('guards') - 8];
      root.add(mg);
      const M = { s: mall[0] + 20, dir: 1 }, mv = { obj: mg, s: M.s, lat: -7.6, sp: { x: 0, y: 0, z: 0, r: 2 }, actor: true, range: 200, back: 60, hello: true, def: {}, update() {} };
      kit.movers.push(mv); // (so the kit lets him salute when she rings; we move him ourselves)
      const placeCar = (c) => { const q = kit.at(c.s, ST.carLat, 0); c.obj.position.set(q.x, kit.groundAt(q.x, q.z) + 0.02, q.z); c.obj.rotation.y = q.ry + PI; };
      cars.forEach(placeCar);
      return {
        update(dt, t, sNow) {
          cars.forEach((c) => {
            const d = c.s - sNow, on = d < 240 && d > -40;
            c.obj.visible = on;
            if (!on) { if (d <= -40) { c.s = Math.min(s1 - 6, sNow + 230 + c.v * 8); placeCar(c); } return; } // (round again: ahead of her)
            c.s -= c.v * dt;
            if (c.s < s0 + 4) c.s = Math.min(s1 - 6, sNow + 230);
            placeCar(c); c.obj.userData.drive(dt, c.v); c.obj.userData.update(dt, t);
          });
          const near = Math.abs(sNow - sB) < 320;
          riv.forEach((b) => {
            b.obj.visible = near;
            if (!near) return;
            b.lat += b.v * dt; if (b.lat > 135) b.lat = -135; if (b.lat < -135) b.lat = 135;
            const q = kit.at(sB, b.lat, 0), w = kit.waterAt(q.x, q.z);
            b.obj.position.set(q.x, w ? w.level : q.y - 9, q.z); b.obj.rotation.y = q.ry + (b.v > 0 ? -PI / 2 : PI / 2); b.obj.userData.update(dt, t); // (−90°: its front looks to her right)
          });
          // the marching guard
          M.s += M.dir * 1.1 * dt; if (M.s > mall[1]) M.dir = -1; if (M.s < mall[0]) M.dir = 1;
          const q = flat(M.s, -7.6);
          mg.position.set(q.x, q.y, q.z); mg.rotation.y = q.ry + (M.dir > 0 ? 0 : PI);
          mv.s = M.s; mv.sp.x = q.x; mv.sp.y = q.y + 1; mv.sp.z = q.z;
          if (mg.visible) { mg.userData.walk(dt, 1.1); mg.userData.update(dt, t); }
        },
      };
    },

    /* the icon of the progress bar and the end card: a red bus */
    icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
      + '<rect x="5" y="9" width="38" height="29" rx="5" fill="#ff6b6b"/>'
      + '<rect x="9" y="14" width="30" height="7" rx="1.500" fill="#bfe6ff" stroke-width="2"/>'
      + '<rect x="9" y="26" width="19" height="7" rx="1.500" fill="#bfe6ff" stroke-width="2"/><path d="M33 26V38" fill="none" stroke-width="2"/>'
      + '<circle cx="14" cy="39" r="4" fill="#4b3564"/><circle cx="34" cy="39" r="4" fill="#4b3564"/>'
      + '</g></svg>',

    /* arriving: the bells of the clock tower ring their four-note tune twice, then a little fanfare */
    sound(api) {
      const bell = (f, at) => { api.tone(f, { at, dur: 0.9, type: 'sine', vol: 0.1 }); api.tone(f * 2, { at, dur: 0.5, type: 'triangle', vol: 0.03 }); };
      [415.3, 370, 329.6, 246.9, 329.6, 370, 415.3, 329.6].forEach((f, i) => bell(f, i * 0.32 + (i >= 4 ? 0.2 : 0)));
      [523, 659, 784, 1047].forEach((f, i) => api.tone(f, { at: 2.9 + i * 0.09, dur: 0.3, type: 'triangle', vol: 0.09 }));
    },
  };
  /* a corgi's woof when she comes too close (it is not hurt: it hops aside) */
  function bark(api) { return () => { api.tone(520, { dur: 0.09, type: 'square', vol: 0.05, slide: 380 }); api.tone(560, { at: 0.14, dur: 0.09, type: 'square', vol: 0.05, slide: 400 }); }; }

  E.plan = spec; // the plan, as data
  L.place('england', spec);
})();
