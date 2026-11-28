/* ride-place-japan.js — the ride in Japan (id 'japan'; the contract: top of places.js; the models:
   ride-place-japan-models.js, on the shared tools of ride-east.js).

   She lands at the small airport and rides 1 230 m in three stretches:
     שדרת הדובדבנים  an avenue of cherry trees in full blossom, petals falling, stone lanterns, strings of paper lanterns
                     over the path, a tea house, lucky cats that beckon; origami cranes and dumplings on a stick to collect
     השערים האדומים  a tunnel of red gates up the hill, down into a bamboo grove, over the red bridge of a pond where
                     koi jump, deer beside the path (a fawn runs across)
     ההר             the snow-capped mountain fills the horizon; a pagoda, a castle with curved roofs; she arrives in a
                     garden where carp streamers fly on poles
   When she rings her bell the deer bow and the lucky cats beckon faster (each model's userData.hello()).

   PHASE A (this file now): the plan of the ride, as data in the shape of the spec of the land kit
   (DU.rideLand.place(id, spec), js/ride-land.js), so that phase B is mostly:
       DU.rideLand.place('japan', DU.rideScene.japan.plan());
   plus what the kit leaves to a place (registering the stock below, the far mountain, the arrival). The kit was
   still being written when this plan was: every field used here is one its header describes, except those
   marked "(ours)", which phase B hands over in build(kit) / scenery(api) / update(dt, api, R).

   Positions are metres along the way or names: a stretch id, a `mark` of a path piece, 'start', 'end', ± metres.
   lat = metres to her right of the middle of the way. The road is 8.6 m wide (the kit's HALF 4.3); nothing solid
   stands nearer than 5.6 m to the middle, except what she rides through (gates).

   The numbers of the way (by hand, from the pieces; phase B checks them with DU.rideLand.stats):
     sakura 403 m (climb 4, drop 3) · gates 420 m (climb 16, drop 14; steepest about 11 %) · mountain 407 m
     (climb 14, drop 14) — 1 230 m in all; the tightest bend 75 m (no bend where the game slows her down);
     the first 50 m and the last 70 m straight and level.

   What it costs (triangles from the model sheets; the school ride is about 300 000 triangles and 150 draws):
     the tunnel: about 90 gates × 108 = 9 700 in one instanced draw · the avenue: about 90 cherry trees × 574 (near)
     and 120 × about 200 (far, lite) · the bamboo: 260 clumps × 136 + 300 single stalks × 40 · a lucky cat or a deer
     2 360 in 5–8 draws (still copies when far) · tea house 2 000, pagoda 2 800, castle 1 300, bridge 2 500,
     the mountain 530 · in view at once, by estimate: under 150 000 triangles and under 80 draws. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const J = ((DU.rideScene = DU.rideScene || {}).japan = DU.rideScene.japan || {});
  const PI = Math.PI;

  /* the models of this place that the kit scatters by name (phase B: Object.assign(DU.rideLand.STOCK, J.stock())).
     A stock maker gives painted parts; a model standing still is one geometry, so each is a list of one (ours) */
  J.stock = function () {
    const one = (kind, base) => (o) => [J.still(kind, Object.assign({}, base, o && o.seed !== undefined ? { seed: o.seed } : {})).clone()];
    return {
      'jp-sakura': one('sakura'), 'jp-sakura-lite': one('sakura', { lite: true }),
      'jp-torii': one('torii', { inner: 9.4, size: 1.12 }),        // over the whole road: the tunnel of gates
      'jp-bamboo': one('bamboo'), 'jp-bamboo-lite': one('bamboo', { lite: true }),
      'jp-lantern': one('stonelantern'), 'jp-pine': one('pine'),
    };
  };

  J.plan = function () {
    const M = (kind, opts) => () => J.make(kind, opts);
    /* ---------- what the place adds to the game's bits (each takes about 24 m from s on, like the game's own) ---------- */
    const beats = {
      // three cranes in an arc over a hop, then stars where she lands
      cranes(s, h) { const l = h.kit.lane(); [0, 1, 2].forEach((i) => h.treasure(J.make('crane', { seed: i + Math.round(s) }), s + 6 + i * 3.2, l, 'heart', i === 1 ? 1.1 : 0.3)); h.kit.line(s + 17, 3, l); },
      // a dumpling on a stick, with stars leading to it from the other lane
      dango(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.kit.line(s + 2, 3, b); h.kit.zig(s + 8, 3, 1.2); h.treasure(J.make('dango', { seed: Math.round(s) }), s + 18, a, 'heart'); },
      // a soft heap of petals: hop over it for the stars above it, or ride through it (it bursts into a whirl)
      petals(s, h) { const l = h.kit.lane(); h.obstacle(J.make('petals', { seed: Math.round(s) }), s + 11, l, 'petals'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
      // two heaps side by side: the stars show the way between them
      petals2(s, h) { const free = h.kit.lane(); h.LANES.forEach((l) => { if (l !== free) h.obstacle(J.make('petals', { seed: Math.round(s + l) }), s + 10, l, 'petals'); }); h.kit.line(s + 3, 4, free); },
      // a fawn runs across the path (it hops out of her way if she comes too close)
      fawn(s, h) { h.crosser(J.make('deer', { fawn: true, seed: Math.round(s) }), s + 14, h.kit.side(), { speed: 1.7, sorry: 'סליחה, צבי קטן!' }); h.kit.line(s + 3, 3, 0); },
      // a long row of stars up the middle of the tunnel of gates
      tunnel(s, h) { h.kit.line(s + 2, 8, 0, 2.8); },
    };

    return {
      base: { y: -2.5, color: '#9fd884' },
      texts: { start: 'רוכבים ביפן!', arrive: 'הגעת לגן של יפן!', row: 'רכבת ביפן', arch: 'הגענו!', archBack: 'כל הכבוד!' },
      stretches: [
        /* ---------------- 1. the avenue of cherry trees ---------------- */
        {
          id: 'sakura', name: 'שדרת הדובדבנים',
          path: [{ go: 50, mark: 'airport' }, { go: 30 }, { r: 90, turn: 35 }, { go: 50, rise: 4 }, { r: 110, turn: -45, mark: 'tea' }, { go: 50, rise: -3, mark: 'cats' }, { r: 120, turn: 25 }, { go: 30 }],
          road: 'dirt',                                   // a path of pale gravel, as in a park in Japan
          land: { ground: ['#a8dd86', '#93cf74'], roll: 1.5, width: 90 },
          sky: { base: 'day', fog: '#f3e6f2', far: 260 },  // a spring sky, a little pink in the haze
          fall: { colors: ['#ffc2dc', '#ffe0ee', '#ffffff', '#ffadcf'], n: 170 },
          scatter: [
            { model: 'jp-sakura', every: 9, lat: [7.2, 8.4], both: true },           // the avenue: a row on each side
            { model: 'jp-sakura-lite', n: 120, lat: [13, 60] },                    // and a wood of blossom behind it
            { model: 'jp-lantern', every: 27, lat: 6.0, both: true, face: 'road' }, // stone lanterns between the trees
            { model: 'flowers', n: 80, lat: [5.4, 12], opts: { cols: ['#ff9fcb', '#ffffff', '#ffd35a'] } },
            { model: 'bush', n: 30, lat: [9, 20], opts: { cols: ['#8fd47a', '#a8de8a'] } },
          ],
          beats: ['line', 'cranes', 'zig', 'petals', 'dango', 'jumpstars', 'cranes', 'petals2', 'line', 'bigstar', 'dango', 'zig'],
        },
        /* ---------------- 2. the red gates, the bamboo, the pond ---------------- */
        {
          id: 'gates', name: 'השערים האדומים',
          path: [{ go: 24, mark: 'torii' }, { r: 75, turn: 40, rise: 6 }, { go: 70, rise: 7 }, { r: 80, turn: -45, rise: 3 },
            { go: 40, rise: -5, mark: 'bamboo' }, { r: 100, turn: 30, rise: -7 }, { go: 30, rise: -2, mark: 'pond' },
            { go: 28, road: 'bridge', mark: 'bridge' }, { go: 30, mark: 'deer' }, { r: 90, turn: -20 }],
          road: 'dirt',
          land: { ground: ['#9fd47e', '#8cc66c'], roll: 2.5, slope: 0.12, width: 90 },
          sky: { base: 'day', fog: '#e8f0e4', far: 220 },
          scatter: [
            { model: 'jp-torii', every: 2.3, lat: 0, from: 'torii+12', to: 'bamboo-6' },  // the tunnel: about 90 gates in one draw
            { model: 'jp-bamboo', n: 160, lat: [6.5, 26], from: 'torii', to: 'bamboo' }, // bamboo on the hill outside the tunnel
            { model: 'jp-bamboo', n: 260, lat: [6, 34], from: 'bamboo', to: 'pond' },    // the grove
            { model: 'jp-bamboo-lite', n: 300, lat: [20, 70], from: 'torii', to: 'pond+10' },
            { model: 'jp-sakura', n: 14, lat: [9, 30], from: 'deer', to: 'mountain' },
            { model: 'jp-lantern', every: 18, lat: 6.2, both: true, face: 'road', from: 'pond-4', to: 'deer+20' },
          ],
          beats: ['tunnel', 'zig', 'cranes', 'line', 'dango', 'fawn', 'jumpstars', 'petals', 'line', 'heart'],
        },
        /* ---------------- 3. the mountain, and the garden at the end ---------------- */
        {
          id: 'mountain', name: 'ההר',
          path: [{ go: 40, rise: 6 }, { r: 110, turn: 40, rise: 8, mark: 'pagoda' }, { go: 60, rise: -5 }, { r: 130, turn: -35, mark: 'castle' },
            { go: 50, rise: -9 }, { r: 90, turn: 20 }, { go: 70, mark: 'garden' }],
          road: 'cobbles',                                // a path of stones up the hill and into the garden
          land: { ground: ['#a3d982', '#8dca70'], roll: 3, slope: 0.18, width: 110 },
          sky: { base: 'day', fog: '#e6eefc', far: 320 },
          fall: { colors: ['#ffc2dc', '#ffffff'], n: 60 },
          scatter: [
            { model: 'jp-pine', n: 40, lat: [7, 45] },
            { model: 'jp-sakura', n: 24, lat: [8, 40] },
            { model: 'jp-sakura-lite', n: 60, lat: [30, 90] },
            { model: 'jp-lantern', every: 20, lat: 6.0, both: true, face: 'road', from: 'garden-30', to: 'end-12' },
            { model: 'rock', n: 30, lat: [6, 30], opts: { cols: ['#cfc8ba', '#b9b2a4'] } },
          ],
          beats: ['line', 'cranes', 'jumpstars', 'dango', 'zig', 'petals', 'line', 'bigstar'],
        },
      ],
      beats,

      /* water: the pond of the red bridge (koi live in it) and a small one in the garden at the end */
      water: [{ kind: 'pond', s: 'bridge+14', lat: 0, r: 24 }, { kind: 'pond', s: 'end-26', lat: -15, r: 7 }],
      /* far away: green hills, and the snow-capped mountain itself (ours, see `far` below) */
      backdrops: [{ kind: 'mountains', from: 'gates', to: 'end+200', h: 0.12, color: '#9fc2a0' }, { kind: 'mountains', from: 'mountain-100', to: 'end+400', h: 0.18, color: '#a9bce6' }],

      /* ---------- what stands along the way (things are still; actors move, and answer the bell when hello) ---------- */
      things: [
        { model: M('airport'), s: 8, lat: 0, flip: true, gate: true, stars: 0 },          // she sets off through it; its words face her
        // strings of paper lanterns over the avenue
        ...[60, 120, 175, 235, 300, 360].map((s) => ({ model: M('lanterns', { seed: s, span: 10.2 }), s, lat: 0 })),
        { model: M('teahouse'), s: 'tea+20', lat: -15.5, face: 'road', pad: 8 },
        { model: M('torii', { grand: true, inner: 9.8, size: 1.3 }), s: 'torii+4', lat: 0, gate: true },   // the big gate at the foot of the tunnel (+2 stars)
        { model: M('bridge', { span: 28, w: 9.2, deck: false }), s: 'bridge+14', lat: 0, along: true }, // its rails and posts over the road's own deck; phase B gives it ys = the heights of the way
        { model: M('stonelantern', { size: 1.2 }), s: 'bridge-3', lat: -6.4 }, { model: M('stonelantern', { size: 1.2 }), s: 'bridge-3', lat: 6.4 },
        { model: M('pagoda'), s: 'pagoda+30', lat: -34, face: 'road', pad: 12 },
        { model: M('castle'), s: 'castle+70', lat: 62, face: 'road', pad: 18 },
        // the garden at the end: carp streamers on poles round the arrival, pines, lanterns
        { model: M('koinobori', { seed: 1, h: 9 }), s: 'end-18', lat: -8.5 }, { model: M('koinobori', { seed: 2, h: 10, n: 5 }), s: 'end-4', lat: 9.5 },
        { model: M('koinobori', { seed: 3, h: 8 }), s: 'end+10', lat: -10 }, { model: M('koinobori', { seed: 4, h: 9 }), s: 'end+16', lat: 10.5 },
        { model: M('pine', { seed: 0, size: 1.2 }), s: 'end-34', lat: 9 }, { model: M('pine', { seed: 1 }), s: 'end-30', lat: -10 },
      ],
      actors: [
        // lucky cats beckon from beside the avenue (they beckon faster when she rings)
        { make: M('luckycat', { seed: 0, size: 1.15 }), s: 'tea+8', lat: -6.2, face: 'road', hello: true },
        { make: M('luckycat', { seed: 1, size: 1.15 }), s: 'tea+12', lat: -6.4, face: 'road', hello: true },
        { make: M('luckycat', { seed: 2, size: 1.1 }), s: 'cats+30', lat: 6.2, face: 'road', hello: true },
        { make: M('luckycat', { seed: 3, size: 1.1 }), s: 'cats+70', lat: -6.2, face: 'road', hello: true },
        { make: M('luckycat', { seed: 1, size: 1.3 }), s: 'end-10', lat: 7.5, face: 'road', hello: true },
        // deer beside the path in the grove and by the pond (they bow when she rings), a stag on the far bank
        ...[['bamboo+22', -6.8, 0], ['bamboo+48', 7.0, 1], ['pond-8', -7.2, 4], ['deer+8', 6.8, 3], ['deer+22', -7.0, 6]].map(([s, lat, seed]) => ({ make: M('deer', { seed }), s, lat, face: 'road', hello: true })),
        { make: M('deer', { seed: 2, antlers: true, size: 1.1 }), s: 'bridge+20', lat: -22, face: 'road', hello: true },
        // koi in the pond, round the bridge (they jump by themselves)
        ...[[4, -10], [10, 8], [18, -14], [22, 12], [-4, 15]].map(([ds, lat], i) => ({ make: M('koi', { seed: i, r: 1.6 }), s: 'bridge+' + (14 + ds), lat, water: true })),
        { make: M('koi', { seed: 5, r: 1.1 }), s: 'end-26', lat: -15, water: true },
      ],

      /* (ours) the far things the kit has no field for: phase B puts them in build(kit), at the far end of the way */
      far: [{ model: M('fuji'), s: 'end+1400', lat: -150 }],   // 300 m high, 1.2 km wide: it fills the horizon of the last stretch
      /* (ours) the arrival: the kit's arch and her five friends stand in the last 30 m; the carp streamers fly round
         them; on arriving the lucky cat at the end beckons fast and the koi in the garden jump */
      arrival: { cheer: ['luckycat'], jump: ['koi'] },
    };
  };
})();
