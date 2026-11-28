/* ride-place-japan.js — the ride in Japan (DU.RIDE_PLACE.japan), made with the land kit (ride-land.js); the models are
   in ride-place-japan-models.js (DU.rideScene.japan.make), on the shared tools of ride-east.js.

   She lands at the small airport and rides 1 230 m in three stretches:
     שדרת הדובדבנים  an avenue of cherry trees in full blossom, petals falling, stone lanterns, strings of paper lanterns
                     over the path, a tea house, lucky cats that beckon; origami cranes and dumplings on a stick to collect
     השערים האדומים  a tunnel of red gates up the hill, down into a bamboo grove, over the red bridge of a pond where koi
                     jump, deer beside the path (a fawn runs across)
     ההר             the snow-capped mountain fills the horizon; a pagoda, a castle with curved roofs; she arrives in a
                     garden where carp streamers fly on poles
   When she rings her bell the deer bow and the lucky cats beckon faster (each model's userData.hello()).

   The numbers of the way: sakura 403 m · gates 420 m (climb 16, the steepest about 11 %) · mountain 407 m; the
   tightest bend 75 m (no bend where the game slows her down); the first 80 m straight and level, the last 70 m level.
   What it costs (the model sheets): the tunnel of about 90 gates is one instanced draw per 120 m (108 triangles a
   gate); a lucky cat or a deer about 2 400 triangles in 5–8 draws; the tea house 2 000, the pagoda 2 800, the castle
   1 300. The ride is measured against the school ride in the report of this work. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, J = DU.rideScene.japan;
  const PI = Math.PI;

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M3 9Q24 13 45 9L43 15Q24 18 5 15Z" fill="#3d3548"/><path d="M8 20H40V25H8Z" fill="#f2583a"/>'
    + '<path d="M12 15V44H18V15M30 15V44H36V15" fill="#f2583a"/><path d="M21 14H27V20H21Z" fill="#ffd35a" stroke-width="2"/>'
    + '<circle cx="40" cy="36" r="4.500" fill="#ffc2dc" stroke-width="2"/><circle cx="40" cy="36" r="1.400" fill="#ffd35a" stroke="none"/></g></svg>';

  /* a model of the place for the scatter: one still geometry per variant (its seed) */
  const still = (kind, base) => (rnd, o) => J.still(kind, Object.assign({}, base, { seed: o.seed || 0 }));
  const make = (kind, opts) => () => J.make(kind, opts);

  /* what this ride keeps an eye on (made new by build() for every ride) */
  let R = null;

  /* ---------- the bits of the level that are this place's own (each takes about 24 m from s on) ---------- */
  const beats = {
    // three origami cranes in an arc over a hop, then stars where she lands
    cranes(s, h) { const l = h.kit.lane(); [0, 1, 2].forEach((i) => h.treasure(J.make('crane', { seed: i + Math.round(s) }), s + 6 + i * 3.2, l, 'star', i === 1 ? 1.0 : 0.35)); h.kit.line(s + 17, 3, l); },
    // a dumpling on a stick at the end of a zigzag of stars
    dango(s, h) { const a = h.kit.lane(); h.kit.zig(s + 2, 5, 1.2); h.treasure(J.make('dango', { seed: Math.round(s) }), s + 18, a, 'heart'); },
    // a soft heap of petals: hop over it for the stars above it, or ride through it (it bursts into a whirl)
    petals(s, h) { const l = h.kit.lane(); h.obstacle(J.make('petals', { seed: Math.round(s) }), s + 11, l, 'petals'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
    // two heaps side by side: the stars show the way between them
    petals2(s, h) { const free = h.kit.lane(); h.LANES.forEach((l) => { if (l !== free) h.obstacle(J.make('petals', { seed: Math.round(s + l * 3) }), s + 10, l, 'petals'); }); h.kit.line(s + 3, 4, free); },
    // a fawn runs across the path (it hops out of her way if she comes too close)
    fawn(s, h) { h.crosser(J.make('deer', { fawn: true, seed: Math.round(s) }), s + 14, h.kit.side(), { speed: 1.7, sorry: 'סליחה, צבי קטן!' }); h.kit.line(s + 3, 3, 0); },
    // a long row of stars up the middle of the tunnel of gates
    tunnel(s, h) { h.kit.line(s + 2, 8, 0, 2.8); },
  };

  L.place('japan', {
    seed: 3776,
    heading: 0,
    road: 'dirt',
    base: { y: -2.5, color: '#9fd884' },
    land: { ground: ['#a8dd86', '#93cf74'], verge: '#bfe39a', roll: 1.5, width: 110 },
    stretches: [
      /* ---------------- 1. the avenue of cherry trees ---------------- */
      { id: 'sakura', name: 'שדרת הדובדבנים',
        path: [{ go: 50, mark: 'airport' }, { go: 30 }, { r: 90, turn: 35 }, { go: 50, rise: 4 }, { r: 110, turn: -45, mark: 'tea' }, { go: 50, rise: -3, mark: 'cats' }, { r: 120, turn: 25 }, { go: 30 }],
        road: { kind: 'dirt', col: '#e6cfa8', col2: '#dcc39b', rut: '#d0b48a', fringe: '#c9e2a0' }, // pale gravel, as in a park in Japan
        sky: { base: 'day', fog: '#f1e7f1', hor: '#f6ecf4', far: 300 },                                 // a spring sky, pink in the haze
        fall: { kind: 'petals', n: 170, colors: ['#ffc2dc', '#ffe0ee', '#ffffff', '#ffadcf'] },
        scatter: [
          { model: still('sakura'), every: 9, lat: 7.6, wobble: 1.2, s: ['sakura+30', 'gates-10'] },  // the avenue: a row on each side
          { model: still('sakura', { lite: true }), variants: 2, n: 110, lat: [13, 60], scale: [0.9, 1.25] },         // and a wood of blossom behind it
          { model: still('stonelantern'), variants: 1, every: 27, lat: 6.0, face: 'road', offset: 14, s: ['sakura+40', 'gates-6'] },
          { model: 'flowers', opts: { cols: ['#ff9fcb', '#ffffff', '#ffd35a'] }, n: 70, lat: [5.4, 12], clear: 5.2 },
          { model: 'bush', opts: { cols: ['#8fd47a', '#a8de8a'] }, n: 24, lat: [9, 22] },
        ],
        beats: ['line', 'cranes', 'zig', 'petals', 'dango', 'jumpstars', 'cranes', 'petals2', 'line', 'bigstar', 'dango', 'zig'] },
      /* ---------------- 2. the red gates, the bamboo, the pond ---------------- */
      { id: 'gates', name: 'השערים האדומים',
        path: [{ go: 24, mark: 'torii' }, { r: 75, turn: 40, rise: 6 }, { go: 70, rise: 7 }, { r: 80, turn: -45, rise: 3 },
          { go: 40, rise: -5, mark: 'bamboo' }, { r: 100, turn: 30, rise: -7 }, { go: 30, rise: -2, mark: 'pond' },
          { go: 28, mark: 'bridge', road: { kind: 'bridge', col: '#d9ae82', col2: '#c99d6c', beam: '#e9483c', h: 0.8, rails: false } }, { go: 30, mark: 'deer' }, { r: 90, turn: -20 }],
        land: { ground: ['#9fd47e', '#8cc66c'], roll: 2.5, slope: 0.12 },
        sky: { base: 'forest', fog: '#e2efd8', far: 240 },
        scatter: [
          // the tunnel: a gate every 2.3 m over the whole road (instanced: one draw per 120 m)
          { model: still('torii', { inner: 9.6, size: 1.12 }), variants: 3, every: 2.3, lat: 0, side: 'right', face: 'along', jitter: 0, clear: 0, s: ['torii+14', 'bamboo-8'] },
          { model: still('bamboo'), n: 150, lat: [6.5, 28], s: ['torii', 'bamboo'] },
          { model: still('bamboo'), n: 240, lat: [6, 34], s: ['bamboo', 'pond'] },
          { model: still('bamboo', { lite: true }), n: 300, lat: [20, 75], s: ['torii', 'pond+10'] },
          { model: still('sakura'), n: 14, lat: [10, 30], s: ['deer', 'mountain'] },
          { model: still('stonelantern'), variants: 1, every: 16, lat: 6.2, face: 'road', s: ['deer', 'mountain'] },
        ],
        beats: ['tunnel', 'zig', 'cranes', 'line', 'dango', 'fawn', 'jumpstars', 'petals', 'line', 'heart'] },
      /* ---------------- 3. the mountain, and the garden at the end ---------------- */
      { id: 'mountain', name: 'ההר',
        path: [{ go: 40, rise: 6 }, { r: 110, turn: 40, rise: 8, mark: 'pagoda' }, { go: 60, rise: -5 }, { r: 130, turn: -35, mark: 'castle' },
          { go: 50, rise: -9 }, { r: 90, turn: 20 }, { go: 70, mark: 'garden' }],
        road: 'cobbles',
        land: { ground: ['#a3d982', '#8dca70'], roll: 3, slope: 0.16, width: 130 },
        sky: { base: 'meadow', fog: '#e6eefc', far: 420 },
        fall: { kind: 'petals', n: 60, colors: ['#ffc2dc', '#ffffff'] },
        scatter: [
          { model: still('pine'), n: 36, lat: [7, 45], scale: [0.9, 1.3] },
          { model: still('sakura'), n: 22, lat: [8, 40] },
          { model: still('sakura', { lite: true }), n: 60, lat: [30, 90] },
          { model: still('stonelantern'), variants: 1, every: 18, lat: 6.0, face: 'road', s: ['garden', 'end-14'] },
          { model: 'rock', opts: { cols: ['#cfc8ba', '#b9b2a4'] }, n: 26, lat: [6, 30] },
        ],
        beats: ['line', 'cranes', 'jumpstars', 'dango', 'zig', 'petals', 'line', 'bigstar'] },
    ],
    beats,

    /* the pond of the red bridge (koi live in it), and a small one in the garden at the end */
    water: [{ kind: 'pond', s: 'bridge+14', lat: 0, r: 15, rx: 26, rz: 11, drop: 1.25 }, { kind: 'pond', s: 'end-28', lat: -15, r: 6.5 }],
    /* far away: green hills; the snow-capped mountain fills the horizon of the last stretch, which heads 10–30° to the
       right of the line from start to end (the kit turns a backdrop's dir toward her left: −18 is where she rides) */
    backdrops: [
      { kind: 'hills', dir: 0, span: 150, h: 70, color: '#93c29a' },
      { kind: 'mountains', dir: 45, span: 90, h: 140, color: '#a6b8dc', s: ['gates+200', 'end+100'] },
      { kind: 'peak', dir: -16, span: 66, h: 470, color: '#8d9fdc', snow: '#ffffff', snowAt: 0.62, s: ['gates+260', 'end+100'] },
    ],

    things: [
      { model: make('airport'), s: 8, lat: 0, face: 'back', gate: true, stars: 0 },         // she sets off through it; its words face her
      // strings of paper lanterns over the avenue
      ...[64, 122, 178, 238, 300, 360].map((s, i) => ({ model: make('lanterns', { seed: i, span: 10.4 }), s, lat: 0 })),
      { model: make('teahouse'), s: 'tea+20', lat: -15.5, face: 'road', pad: 9 },
      { model: make('torii', { grand: true, inner: 10.2, size: 1.3 }), s: 'torii+6', lat: 0, gate: true },  // the big gate at the foot of the tunnel (+2 stars)
      { model: make('pagoda'), s: 'pagoda+30', lat: -34, face: 'road', pad: 12 },
      { model: make('castle'), s: 'castle+80', lat: 64, face: 'road', pad: 18 },
      // the garden at the end: carp streamers on poles round the arrival, pines, lanterns
      { model: make('koinobori', { seed: 1, h: 9 }), s: 'end-18', lat: -8.5, face: 'along' }, { model: make('koinobori', { seed: 2, h: 10, n: 5 }), s: 'end-6', lat: 9.5, face: 'along' },
      { model: make('koinobori', { seed: 3, h: 8 }), s: 'end+10', lat: -10, face: 'along' }, { model: make('koinobori', { seed: 4, h: 9 }), s: 'end+18', lat: 10.5, face: 'along' },
      { model: make('pine', { seed: 0, size: 1.2 }), s: 'end-36', lat: 9 }, { model: make('pine', { seed: 1 }), s: 'end-40', lat: -10 },
    ],
    actors: [
      // lucky cats beckon from beside the avenue (faster when she rings)
      { make: make('luckycat', { seed: 0, size: 1.15 }), s: 'tea+6', lat: -6.4, hello: true },
      { make: make('luckycat', { seed: 1, size: 1.15 }), s: 'tea+32', lat: -6.6, hello: true },
      { make: make('luckycat', { seed: 2, size: 1.1 }), s: 'cats+30', lat: 6.4, hello: true },
      { make: make('luckycat', { seed: 3, size: 1.1 }), s: 'cats+70', lat: -6.4, hello: true },
      // deer beside the path in the grove and by the pond (they bow when she rings), a stag on the far bank
      ...[['bamboo+22', -6.9, 0], ['bamboo+48', 7.0, 1], ['pond-6', -7.2, 4], ['deer+8', 6.9, 3], ['deer+22', -7.0, 6]].map(([s, lat, seed]) => ({ make: make('deer', { seed }), s, lat, hello: true })),
      { make: make('deer', { seed: 2, antlers: true, size: 1.1 }), s: 'deer+4', lat: -16, hello: true },
    ],

    /* the place's own: the red bridge round the deck the kit lays over the pond (its rails, posts with bronze tops and
       piles follow the heights of the way), the koi (only where there is water: not on its bank), and the lucky cat
       that welcomes her at the end */
    build(kit) {
      R = { koi: [], endCat: null, arrived: false };
      const b0 = kit.pos('bridge'), mid = kit.roadY(b0 + 14), ys = [];
      for (let i = 0; i <= 14; i++) ys.push(kit.roadY(b0 + i * 2) - mid);
      kit.thing({ model: J.make('bridge', { span: 28, w: 8.9, deck: false, ys }), s: b0 + 14, lat: 0, face: 'along', pad: 4 });
      const koi = (s, lat, seed, r) => {
        const q = kit.at(kit.pos(s), lat, 0), w = kit.waterAt(q.x, q.z);
        if (!w || w.edge > -1.5) return;
        const obj = kit.actor({ make: make('koi', { seed, r }), s, lat, float: true, face: 'along', range: 120 });
        if (obj) R.koi.push(obj);
      };
      [[2, -9], [8, 10], [16, -15], [22, 13], [-6, 17], [12, -21]].forEach(([ds, lat], i) => koi('bridge+' + (14 + ds), lat, i, 1.5));
      [[0, -2], [3, 2]].forEach(([dl, ds], i) => koi('end-' + (28 + ds), -15 + dl, 6 + i, 1.2));
      R.endCat = kit.actor({ make: make('luckycat', { seed: 1, size: 1.3 }), s: 'end-12', lat: 7.4, hello: true });
      return null;
    },
    /* arriving: the lucky cat at the end beckons for joy and the koi of the garden jump */
    update(dt, api) {
      if (!R || R.arrived || api.g.mode !== 'arrive') return;
      R.arrived = true;
      if (R.endCat) R.endCat.userData.wave(8);
      R.koi.forEach((k) => k.userData.jump());
    },

    texts: { start: 'רוכבים ביפן!', arrive: 'הגעת לגן היפני!', row: 'רכבת ביפן', arch: 'ברוכה הבאה לגן!', archBack: 'כל הכבוד!' },
    icon,
    /* arriving: a little tune on the notes of a Japanese scale, plucked like a koto, and a temple bell far away */
    sound(api) {
      [659, 698, 880, 988, 1047, 1319, 1047, 1319].forEach((f, i) => api.tone(f, { at: i * 0.13, dur: 0.32, type: 'triangle', vol: 0.09, slide: f * 0.985 }));
      api.tone(392, { at: 1.15, dur: 1.4, type: 'sine', vol: 0.07 }); api.tone(784, { at: 1.15, dur: 1.1, type: 'sine', vol: 0.035 });
    },
  });
})();
