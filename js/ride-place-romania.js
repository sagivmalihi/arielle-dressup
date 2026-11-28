/* ride-place-romania.js — Romania, "רומניה", as a place to ride to (DU.RIDE_PLACE.romania), made with the land kit
   (ride-land.js). Needs ride-place-romania-models.js (DU.rideScene.romania.make: the sheep, the village, the castle…)
   and, for the little airport where she lands, ride-place-airport-models.js (the terminal, a parked plane, the flag).

   She has just landed with her bike: the ride starts at the doors of a small airport and runs in three stretches:
     דרך ההרים     a road in the Carpathian mountains with long curves, climbs and dips: spruce woods, a meadow with
                   haystacks and wooden fences, a flock of sheep with its shepherd and his dog, a stream under a little
                   bridge; now and then a sheep crosses the road ("מֶה!")
     כפר השערים    a village of wooden houses with steep shingle roofs and flower boxes; three tall carved wooden gates
                   stand over the road and she rides through them; geese by the road, a hay cart with its horse, wells
     הטירה         the road winds up a green hill to a fairy-tale castle with red-roofed towers and flags flying; she rides
                   in through its gate and arrives in its courtyard
   Her treasures are painted eggs. When she rings her bell, the sheep hop, the dog wags its tail, the geese flap their
   wings, the shepherd and the villager wave and the horse nods (each one who answers the first time is a star). */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, R = DU.rideScene.romania, A = DU.rideScene.airport;
  const PI = Math.PI;
  let KIT = null;

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M24 3V10" fill="none"/><path d="M24 3.500H32V8.500H24" fill="#fcd116" stroke-width="2"/>'
    + '<path d="M13 22L24 9L35 22Z" fill="#ea6352"/><path d="M15 22H33V44H15Z" fill="#fbf3e3"/>'
    + '<path d="M20.500 44V36A3.500 3.500 0 0 1 27.500 36V44" fill="#a8663f"/><rect x="21.500" y="25" width="5" height="6" rx="2.500" fill="#5b78a8" stroke-width="2"/></g></svg>';

  /* their voices (synthesised, like every sound of the game) */
  const baa = (api) => { api.tone(400, { dur: 0.26, type: 'triangle', vol: 0.1, slide: 340 }); api.tone(380, { at: 0.24, dur: 0.34, type: 'triangle', vol: 0.09, slide: 320 }); };
  const honk = (api) => { api.tone(540, { dur: 0.12, type: 'square', vol: 0.05, slide: 450 }); api.tone(540, { at: 0.18, dur: 0.12, type: 'square', vol: 0.05, slide: 450 }); };
  const egg = (s) => R.make('egg', { seed: Math.abs(Math.round(s * 7)) % 5 });
  const spruce = (rnd, o) => R.spruceGeo(o.seed, 9);
  const house = (rnd, o) => R.still('house', { variant: o.seed % 3, seed: o.seed });

  /* the dog trots up and down beside the flock */
  function dogTick(obj, dt, t, rider, mv) {
    if (!KIT) return;
    const st = mv.st || (mv.st = { s0: KIT.pos('meadow+2'), s1: KIT.pos('meadow+38'), s: KIT.pos('meadow+16'), dir: 1, rest: 0 });
    const u = obj.userData;
    if (st.rest > 0) { st.rest -= dt; if (st.rest <= 0) u.mode('walk'); return; }
    u.mode('walk'); u.speed = 1.3;
    st.s += st.dir * 1.3 * dt;
    if (st.s > st.s1 || st.s < st.s0) { st.dir = -st.dir; st.s = Math.max(st.s0, Math.min(st.s1, st.s)); st.rest = 2.5; u.mode('sit'); }
    const q = KIT.at(st.s, -8.6, 0);
    obj.position.set(q.x, KIT.groundAt(q.x, q.z), q.z); obj.rotation.y = q.ry + (st.dir > 0 ? 0 : PI);
  }
  /* the hay cart drives along the edge of the village road; she overtakes it */
  function cartTick(obj, dt, t, rider, mv) {
    if (!KIT) return;
    const st = mv.st || (mv.st = { s: KIT.pos('village+40'), s1: KIT.pos('gate2-14') });
    const go = st.s < st.s1 && rider.s > st.s - 110;
    if (go) st.s += 1.4 * dt;
    obj.userData.drive(dt, go ? 1.4 : 0);
    const q = KIT.at(st.s, 6.3, 0);
    obj.position.set(q.x, KIT.groundAt(q.x, q.z), q.z); obj.rotation.y = q.ry;
    mv.s = st.s; mv.sp.x = q.x; mv.sp.z = q.z;
  }

  L.place('romania', {
    heading: 0,
    seed: 4004,
    road: 'dirt',
    sky: 'meadow',
    land: { ground: ['#9fd57f', '#8ccb6c'], verge: '#b4e28d', roll: 1, width: 150 },
    base: { y: -2, color: '#8cc96e' },
    backdrops: [
      { kind: 'mountains', dir: 0, span: 150, h: 240, color: '#8fa9d6', snow: '#ffffff', n: 9 },
      { kind: 'mountains', dir: 140, span: 120, h: 180, color: '#9cb6dc', snow: '#ffffff' },
      { kind: 'mountains', dir: -120, span: 100, h: 160, color: '#a3bddf', snow: '#ffffff' },
      { kind: 'trees', dir: 60, span: 80, h: 30, color: '#5f9a6a', dist: 900 },
    ],
    stretches: [
      { id: 'mountains', name: 'דרך ההרים', sky: 'meadow', road: { kind: 'asphalt', lane: false, col: '#8d94a0', col2: '#868d99' },
        path: [{ go: 60, mark: 'airport' }, { r: 110, turn: 50, rise: 8 }, { go: 40, mark: 'meadow' }, { go: 16, road: { kind: 'bridge', style: 'wood' }, mark: 'brook' }, { go: 40, rise: -3 }, { r: 100, turn: -75 }, { go: 60, rise: 10, mark: 'woods' }, { r: 140, turn: 35, rise: 4 }],
        land: { roll: 2.2, slope: 0.06, ground: ['#98d27a', '#86c76a'] },
        scatter: [
          { model: spruce, s: ['start', 'meadow-12'], per: 45, lat: [7, 90], scale: [0.8, 1.5] },
          { model: spruce, s: ['meadow-12', 'brook+40'], per: 8, lat: [40, 90], scale: [0.9, 1.4] },
          { model: spruce, s: ['brook+40', 'village'], per: 55, lat: [7, 90], scale: [0.8, 1.6] },
          { model: () => R.still('haystack'), s: ['airport+70', 'brook+40'], n: 7, lat: [14, 40], side: 'right', variants: 1, scale: [0.8, 1.1] },
          { model: () => R.still('haystack', { seed: 1 }), s: ['meadow-20', 'brook+40'], n: 4, lat: [30, 46], side: 'left', variants: 1 },
          { model: () => R.still('fence', { len: 20 }), s: ['meadow-34', 'brook+50'], every: 20, lat: 6.5, face: 'along', variants: 1, clear: 5.5 },
          { model: 'flowers', opts: { cols: ['#ffffff', '#ffd54d', '#c79bff', '#ff8fc0'] }, n: 90, lat: [5.2, 26], clear: 5 },
          { model: 'rock', n: 16, lat: [8, 40] },
        ],
        beats: ['line', 'eggs', 'zig', 'jumpstars', 'sheep', 'bale', 'bigstar', 'eggs', 'sheep', 'heart', 'egg', 'line'], teach: ['line', 'eggs', 'jumpstars'] },
      { id: 'village', name: 'כפר השערים', sky: 'day',
        path: [{ go: 70, mark: 'village' }, { r: 150, turn: -25 }, { go: 110, mark: 'gate2' }, { r: 150, turn: 20 }, { go: 60, mark: 'gate3' }],
        land: { roll: 0.6, slope: 0.02, ground: ['#a6dc84', '#96d276'] },
        fall: { kind: 'petals', n: 60, colors: ['#ffffff', '#ffd9ea', '#ffc1dd'] },
        scatter: [
          // the houses, their doors to the road (written out: in this version of the kit face 'road' turns things away from it)
          { model: house, every: 24, lat: 14.5, side: 'right', face: 'along', turn: 90, jitter: 0.1, variants: 3, gaps: 0.12, s: ['village+4', 'castle-6'] },
          { model: house, every: 24, offset: 12, lat: 14.5, side: 'left', face: 'along', turn: -90, jitter: 0.1, variants: 3, gaps: 0.12, s: ['village+4', 'castle-6'] },
          { model: () => R.still('fence', { len: 3, style: 'picket' }), every: 3.2, lat: 7.9, face: 'along', variants: 1, gaps: 0.22, clear: 5.5, s: ['village+4', 'castle-6'] },
          { model: 'broadleaf', opts: { fruit: '#ff5f6e', h: 5 }, n: 26, lat: [21, 40] },
          { model: 'blossom', n: 14, lat: [20, 40] },
          { model: () => R.still('haystack'), n: 8, lat: [28, 48], variants: 1, scale: [0.7, 0.9] },
          { model: spruce, per: 12, lat: [45, 90], scale: [0.9, 1.4] },
          { model: 'flowers', n: 80, lat: [5.2, 12], clear: 5 },
        ],
        beats: ['eggs', 'line', 'geese', 'zig', 'bale', 'egg', 'jumpstars', 'heart', 'geese', 'gem', 'bales'] },
      { id: 'castle', name: 'הטירה', sky: 'meadow', road: 'cobbles',
        path: [{ go: 40, mark: 'hill' }, { r: 90, turn: 70, rise: 9 }, { r: 80, turn: -90, rise: 10 }, { go: 50, rise: 3 }, { go: 50, mark: 'yard' }],
        land: { roll: 1, slope: 0, left: { slope: 0.1 }, right: { slope: -0.18, reach: 50 }, ground: ['#9ad77a', '#8acd6c'] },
        fall: { kind: 'petals', n: 50, colors: ['#ffffff', '#fff3a0', '#ffc1dd'] },
        scatter: [
          { model: spruce, per: 20, lat: [12, 80], scale: [0.8, 1.4], s: ['castle', 'end-60'] },
          { model: 'flowers', opts: { cols: ['#ffffff', '#ffd54d', '#ff8fc0', '#c79bff'] }, n: 130, lat: [5.2, 30], clear: 5 },
          { model: 'grass', n: 140, lat: [5, 30], clear: 4.9 },
          { model: 'rock', n: 14, lat: [8, 30], s: ['castle', 'end-40'] },
        ],
        beats: ['eggs', 'line', 'zig', 'jumpstars', 'egg', 'bigstar'], fixed: true },
    ],
    patches: [{ s: ['end-22', 'end+32'], lat: [-24, 24], color: '#a2d983', flat: true, edge: 4 }], // the hilltop the castle stands on
    water: [{ kind: 'stream', pts: [['brook-50', 46], ['brook-14', 12], ['brook+8', 0], ['brook+30', -12], ['brook+70', -44]], w: 4 }],
    things: [
      // the little airport where she landed: she rides out of its doors; the plane she came in; the flag of Romania
      { model: () => A.make('terminal', { w: 30, d: 12, text: 'ברוכה הבאה לרומניה!' }), s: -22, face: 'along', pad: 22 },
      { model: () => A.still('airliner', { seed: 2 }), s: -14, lat: -36, face: 'along', turn: -35 },
      { model: () => A.make('flag', { country: 'romania', h: 6 }), s: 10, lat: -7, face: 'back' },
      { model: () => R.make('well'), s: 'meadow-12', lat: 11, face: 90 },
      // the carved gates of the village: she rides through them
      { model: () => R.make('gate', { width: 10 }), s: 'village+12', face: 'back', gate: true, pad: 7 },
      { model: () => R.make('gate', { width: 10, side: false }), s: 'gate2+10', face: 'back', gate: true, pad: 7 },
      { model: () => R.make('gate', { width: 10 }), s: 'gate3+20', face: 'back', gate: true, pad: 7 },
      { model: () => R.make('well'), s: 'village+60', lat: 11, face: 90 },
      { model: () => R.make('well'), s: 'gate2+64', lat: -11, face: -90 },
      // up the hill: a sign, two bales, and the castle at the top
      { model: () => L.signPost('לטירה', { size: 0.55 }), s: 'castle+6', lat: 6.2, face: 'back' },
      { model: () => R.still('bale'), s: 'castle+14', lat: 9, face: 'along', turn: 30 },
      { model: () => R.still('bale'), s: 'castle+17', lat: 10.5, face: 'along', turn: 100 },
      { model: () => R.make('castle'), s: 'end+2', face: 'back', id: 'castle', pad: 34 },
    ],
    actors: [
      // the flock in the meadow, its shepherd and his dog (the rest of the flock is still: build())
      ...[[10, -9.5, 40], [15, -12.5, -70], [20, -10.2, 160], [27, -13.8, 20]].map(([ds, lat, face], i) => ({ make: () => R.make('sheep', { seed: i }), s: 'meadow+' + ds, lat, face, hello: true })),
      { make: () => R.make('dog'), s: 'meadow+16', lat: -8.6, face: 'along', hello: true, tick: dogTick, look: false },
      { make: () => R.make('shepherd'), s: 'meadow+30', lat: -12.5, face: -90, hello: true },
      // geese by the village road, a villager on his porch, the hay cart
      ...[[40, -6.6, -60], [41.5, -7.4, -100], [43, -6.2, -40]].map(([ds, lat, face], i) => ({ make: () => R.make('goose', { seed: i }), s: 'village+' + ds, lat, face, hello: true })),
      ...[[40, 6.6, 80], [42, 7.3, 120]].map(([ds, lat, face], i) => ({ make: () => R.make('goose', { seed: i + 3 }), s: 'gate2+' + ds, lat, face, hello: true })),
      { make: () => R.make('shepherd', { seed: 1 }), s: 'gate2+52', lat: -10, face: -90, hello: true },
      { make: () => R.make('haycart'), s: 'village+40', lat: 6.3, face: 'along', hello: true, tick: cartTick, range: 200, back: 60, look: false },
    ],
    beats: {
      /* four painted eggs in a curve from one lane to the other */
      eggs(s, h) { const sd = h.kit.side(); [-1.75, -0.6, 0.6, 1.75].forEach((l, i) => h.treasure(egg(s + i), s + 4 + i * 3.4, sd * l, 'star')); },
      /* stars up to one egg that is worth five */
      egg(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(egg(s), s + 13, h.kit.other(l), 'gem'); },
      /* a sheep crosses the road ahead of her */
      sheep(s, h) { const sd = h.kit.side(); h.crosser(R.make('sheep', { seed: (s | 0) % 3 }), s + 13, sd, { speed: 1.5, cry: () => baa(h.api), sorry: 'מֶההה!' }); h.kit.line(s + 3, 3, 0); h.hint(s - 4, 'bell'); },
      /* three geese waddle across, one after the other */
      geese(s, h) { const sd = h.kit.side(); for (let i = 0; i < 3; i++) h.crosser(R.make('goose', { seed: i }), s + 11 + i * 2.2, sd, { speed: 1.25, cry: () => honk(h.api), sorry: 'גָּא גָּא!' }); h.kit.line(s + 2, 3, 0); },
      /* a round bale of hay in one lane: hop over it for the stars above it */
      bale(s, h) { const l = h.kit.lane(), b = R.make('bale', { seed: s | 0 }); h.obstacle(b, s + 11, l, 'bale'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
      bales(s, h) { const free = h.kit.lane(); h.LANES.forEach((l) => { if (l !== free) h.obstacle(R.make('bale'), s + 10, l, 'bale'); }); h.kit.line(s + 3, 5, free); },
    },
    build(kit) {
      KIT = kit;
      // the rest of the flock: still sheep, merged into the ground's mesh
      [[6, -14], [8, -18], [12, -21], [17, -16.5], [19, -23], [23, -18.5], [25, -25], [29, -20], [32, -15.5], [34, -22]].forEach(([ds, lat], i) => kit.stampAt(R.still('sheep', { seed: i + 5, t: i * 0.7 }), kit.pos('meadow+' + ds), lat, 0, i * 1.7, 1));
      [[30, -16], [33, -19], [36, -14.5], [70, 18], [73, 21]].forEach(([ds, lat], i) => kit.stampAt(R.still('sheep', { seed: i + 20 }), kit.pos('castle+' + ds), lat, 0, i * 2.3, 1)); // a few on the hillside
      return { dispose() { KIT = null; } };
    },
    texts: { start: 'רוכבים ברומניה!', arrive: 'הגעת לטירה ברומניה!', row: 'הגעת לטירה ברומניה', arch: 'ברוכה הבאה לטירה!', archBack: 'כל הכבוד!' },
    icon,
    /* arriving: a little folk tune on a pipe, and a sheep that says hello */
    sound(api) {
      [880, 988, 1175, 988, 880, 784, 880, 1175].forEach((f, i) => api.tone(f, { at: i * 0.11, dur: 0.16, type: 'triangle', vol: 0.08 }));
      setTimeout(() => { if (!api.dead()) baa(api); }, 1150);
    },
  });
})();
