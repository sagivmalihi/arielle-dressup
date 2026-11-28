/* ride-place-china.js — the ride in China (id 'china'; the contract: top of places.js; the models:
   ride-place-china-models.js, on the shared tools of ride-east.js).

   She lands at the small airport and rides 1 226 m in three stretches:
     החומה הגדולה  up a stone ramp onto the Great Wall, and along its top between its parapets: big sweeping curves,
                   real climbs and dips, three watchtowers to ride through, the wall winding on over the green
                   mountains ahead of her and behind, mist lying in the valleys, kites over them; red lanterns and
                   steamed buns to collect
     יער הבמבוק    the wall comes down into a bamboo forest: pandas eating bamboo, a panda cub that rolls across the
                   path, strings of red lanterns over it, soft heaps of fallen leaves
     גן הדרקון     through the painted gate of a garden: a pagoda, a lotus pond with a zigzag bridge, a pavilion,
                   willows, a round moon gate to ride through; she arrives where a long, friendly festival dragon
                   dances, and lanterns rise into the sky (no firecrackers)
   When she rings her bell the pandas wave (each model's userData.hello()); the dragon rears up and shakes its head.

   PHASE A (this file now): the plan of the ride, as data in the shape of the spec of the land kit
   (DU.rideLand.place(id, spec), js/ride-land.js), so that phase B is mostly:
       DU.rideLand.place('china', DU.rideScene.china.plan());
   plus what the kit leaves to a place. Every field used here is one the kit's header describes, except those
   marked "(ours)" (see the legend in ride-place-japan.js: flip, along, from / to, both, stars, water, far,
   farWalls, mist, arrival), which phase B hands over in build(kit) / scenery(api) / update(dt, api, R).

   The numbers of the way (by hand, from the pieces; phase B checks them with DU.rideLand.stats):
     wall 513 m (climb 36, drop 28; the steepest about 18 %) · bamboo 364 m (drop 10, climb 3) · garden 349 m
     (level) — 1 226 m in all; the tightest bend 70 m; the first 36 m and the last 60 m straight and level.

   What it costs (triangles from the model sheets; the school ride is about 300 000 triangles and 150 draws):
     a watchtower 2 260 in 4 draws (three of them) · the far wall about 14 a piece of 2 m + 50 a tower, lite ·
     bamboo: 220 clumps × 264 + 420 single stalks × 56, instanced · a panda 2 360 in 6 draws (still copies when far)
     · pagoda 4 200, gate 3 000, moon gate 1 600, pavilion 1 550, zigzag bridge 2 300, a patch of lotus 1 000 ·
     the dragon and its eleven dancers 9 100 in 8 draws (only at the end) · in view at once, by estimate: under
     150 000 triangles and under 90 draws. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const C = ((DU.rideScene = DU.rideScene || {}).china = DU.rideScene.china || {});

  /* the models of this place that the kit scatters by name (phase B: Object.assign(DU.rideLand.STOCK, C.stock())) */
  C.stock = function () {
    const one = (kind, base) => (o) => [C.still(kind, Object.assign({}, base, o && o.seed !== undefined ? { seed: o.seed } : {})).clone()];
    return {
      'cn-bamboo': one('bamboo'), 'cn-bamboo-lite': one('bamboo', { lite: true }),
      'cn-willow': one('willow', { lite: true }), 'cn-lotus': one('lotus'),
    };
  };

  C.plan = function () {
    const M = (kind, opts) => () => C.make(kind, opts);
    const beats = {
      // three red lanterns, from one lane over to another
      lanterns(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.treasure(C.make('lantern', { seed: Math.round(s) }), s + 5, a, 'heart'); h.treasure(C.make('lantern', { seed: Math.round(s) + 1 }), s + 12.5, (a + b) / 2, 'heart'); h.treasure(C.make('lantern', { seed: Math.round(s) + 2 }), s + 20, b, 'heart'); },
      // a steamer of buns at the end of a row of stars
      bao(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 4, l); h.treasure(C.make('bao', { seed: Math.round(s) }), s + 17, l, 'heart'); },
      // a soft heap of fallen leaves: hop over it for the stars above it, or ride through it (it bursts)
      leaves(s, h) { const l = h.kit.lane(); h.obstacle(C.make('leaves', { seed: Math.round(s) }), s + 11, l, 'leaves'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
      // a panda cub rolls across the path like a ball (it hops out of her way if she comes too close)
      cub(s, h) { h.crosser(C.make('panda', { cub: true, size: 1.35, seed: Math.round(s) }), s + 15, h.kit.side(), { speed: 1.5, sorry: 'סליחה, פנדה קטנה!' }); h.kit.line(s + 3, 3, 0); },
      // through a watchtower: a row of stars up the middle of its arch (put the beat 14 m before the tower)
      tower(s, h) { h.kit.line(s + 4, 7, 0, 2.6); },
    };

    return {
      base: { y: -30, color: '#8fcf7a' },                // the valleys lie far below the top of the wall
      texts: { start: 'רוכבים בסין!', arrive: 'הגעת לגן הדרקון!', row: 'רכבת בסין', arch: 'הגענו!', archBack: 'כל הכבוד!' },
      stretches: [
        /* ---------------- 1. along the top of the Great Wall ---------------- */
        {
          id: 'wall', name: 'החומה הגדולה',
          path: [{ go: 36, mark: 'airport', road: 'asphalt' }, { go: 34, rise: 6, road: 'cobbles', mark: 'ramp' },
            { r: 90, turn: 50, rise: 10, mark: 'onwall' }, { go: 50, rise: -8, mark: 'tower1' }, { r: 80, turn: -70, rise: 12 },
            { go: 45, rise: -8, mark: 'tower2' }, { r: 100, turn: 45, rise: -6 }, { go: 50, rise: 8, mark: 'tower3' }, { r: 90, turn: -30, rise: -6, mark: 'wallend' }],
          road: 'wall',                                   // the walk on top of the wall, a parapet with battlements on each side
          land: { ground: ['#8fcf7a', '#7bbf68'], roll: 6, slope: 0.45, width: 160 },   // steep green mountains under the wall
          sky: { base: 'day', fog: '#e4eef6', far: 420 },
          scatter: [
            { model: 'pine', n: 90, lat: [16, 120], opts: { h: 9, cols: ['#4f9f68', '#5fb074'] } }, // forest on the slopes below
            { model: 'broadleaf', n: 70, lat: [18, 140], opts: { cols: ['#6cbf6a', '#86cf78'] } },
          ],
          beats: ['line', 'lanterns', 'zig', 'bao', 'tower', 'jumpstars', 'lanterns', 'line', 'tower', 'bao', 'bigstar', 'tower'],
        },
        /* ---------------- 2. down into the bamboo forest ---------------- */
        {
          id: 'bamboo', name: 'יער הבמבוק',
          path: [{ go: 40, rise: -10, road: 'cobbles' }, { r: 70, turn: 40 }, { go: 60, mark: 'pandas' }, { r: 80, turn: -50 },
            { go: 50, mark: 'cub' }, { r: 90, turn: 35, rise: 3 }, { go: 40 }],
          road: 'dirt',
          land: { ground: ['#9fd27c', '#8cc46a'], roll: 2, width: 100 },
          sky: { base: 'day', fog: '#e2f0d8', far: 160 },  // green light under the bamboo: the forest closes in
          fall: { colors: ['#b5df7e', '#d8c56c', '#8fcf6a'], n: 90 },
          scatter: [
            { model: 'cn-bamboo', n: 220, lat: [5.8, 30] },
            { model: 'cn-bamboo-lite', n: 420, lat: [12, 70] },
            { model: 'fern', n: 60, lat: [5.4, 14] },
          ],
          beats: ['line', 'leaves', 'lanterns', 'cub', 'zig', 'bao', 'jumpstars', 'leaves', 'line', 'heart'],
        },
        /* ---------------- 3. the garden of the dragon ---------------- */
        {
          id: 'garden', name: 'גן הדרקון',
          path: [{ go: 20 }, { r: 90, turn: -30 }, { go: 40, mark: 'pagoda' }, { r: 100, turn: 40, mark: 'pond' },
            { go: 40, road: 'boardwalk', mark: 'shore' }, { go: 20, mark: 'moon' }, { r: 120, turn: -25 }, { go: 60, mark: 'dragon' }],
          road: 'cobbles',
          land: { ground: ['#a6dc86', '#92cf72'], roll: 0.8, width: 100 },
          sky: { base: 'day', fog: '#f6ece2', far: 300 },
          scatter: [
            { model: 'cn-willow', n: 8, lat: [-30, -10], from: 'pond', to: 'moon' },   // willows on the bank of the pond (on her left)
            { model: 'blossom', n: 22, lat: [7, 30], opts: { cols: ['#ffb6d4', '#ffd0e4'] } },
            { model: 'bush', n: 30, lat: [6, 24], opts: { cols: ['#7fcf78', '#a6de8a'] } },
            { model: 'flowers', n: 60, lat: [5.4, 14], opts: { cols: ['#ff8fc0', '#ffd35a', '#ffffff'] } },
            { model: 'rock', n: 16, lat: [6, 22], opts: { cols: ['#c9c3b8', '#b6aea0'] } },
          ],
          beats: ['line', 'lanterns', 'zig', 'bao', 'jumpstars', 'line', 'bigstar'],
        },
      ],
      beats,

      /* water: the lotus pond of the garden, on her left as she rides along its shore */
      water: [{ kind: 'pond', s: 'shore+10', lat: -24, r: 19 }],
      backdrops: [{ kind: 'mountains', from: 'start', to: 'bamboo+80', h: 0.2, color: '#86b98c' }, { kind: 'mountains', from: 'start', to: 'end', h: 0.12, color: '#a9c6d8' }],

      things: [
        { model: M('airport'), s: 8, lat: 0, flip: true, gate: true, stars: 0 },        // she sets off through it; its words face her
        // the watchtowers: she rides through each one (+2 stars, its lanterns swing)
        { model: M('watchtower', { seed: 1 }), s: 'tower1+24', lat: 0, gate: true },
        { model: M('watchtower', { seed: 2 }), s: 'tower2+24', lat: 0, gate: true },
        { model: M('watchtower', { seed: 3 }), s: 'tower3+26', lat: 0, gate: true },
        // red lanterns over the forest path, hung between red poles
        ...['bamboo+50', 'pandas', 'pandas+40', 'cub-10', 'cub+40', 'cub+90'].map((s, i) => ({ model: M('lanterns', { seed: i, span: 10.4, n: 6 }), s, lat: 0 })),
        // the garden: its gate, the pagoda, the zigzag bridge, the pavilion across the water, the moon gate
        { model: M('paifang', { inner: 9.2 }), s: 'garden+8', lat: 0, gate: true },
        { model: M('pagoda'), s: 'pagoda+20', lat: 30, face: 'road', pad: 12 },
        { model: M('zigzag', { legs: 5, leg: 6 }), s: 'shore+8', lat: -22, turn: Math.PI / 2, water: true },  // it crosses the pond, out from her side
        { model: M('pavilion'), s: 'shore+10', lat: -46, face: 'road', pad: 6 },
        ...[[-6, -12], [2, -18], [12, -14], [20, -28], [26, -20], [6, -32]].map(([ds, lat], i) => ({ model: M('lotus', { seed: i, r: 3 + (i % 3) }), s: 'shore+' + (10 + ds), lat, water: true })),
        { model: M('moongate', { len: 22 }), s: 'moon+10', lat: 0, gate: true },
        { model: M('lanterns', { seed: 7, span: 11, n: 7 }), s: 'dragon+14', lat: 0 },
      ],
      actors: [
        // kites over the valleys, held from far below (their strings go down out of sight)
        ...[['onwall', -60, 0], ['tower1+20', 70, 1], ['tower2', -80, 2], ['tower3', 75, 0], ['wallend', -70, 1]].map(([s, lat, seed]) => ({ make: M('kite', { seed, size: 2.2, h: 26 }), s, lat, up: -20, face: 'road' })),
        // pandas eating bamboo beside the path (they wave when she rings); a mother with her cub sitting by her
        ...[['bamboo+30', -6.6, 0], ['pandas+12', 6.8, 1], ['pandas+60', -7.0, 2], ['cub+30', 6.6, 3], ['cub+70', -6.8, 4]].map(([s, lat, seed]) => ({ make: M('panda', { seed, size: 1.25 }), s, lat, face: 'road', hello: true })),
        { make: M('panda', { cub: true, seed: 5, size: 1.3 }), s: 'pandas+62', lat: -5.9, face: 'road', hello: true },
        // at the end: the dragon dances beside the arch, the lanterns rise behind it
        { make: M('dragon', { r: 6, n: 9 }), s: 'end-8', lat: 14.5, hello: true },
        { make: M('skylanterns', { n: 28, h: 70, r: 7 }), s: 'end+8', lat: 12 },
      ],

      /* (ours) the wall goes on beyond the part she rides on, over the mountains behind her and ahead of her: lines of
         [s, lat] in the frame of the way (s may lie before the start: the way goes on straight there), drawn with
         DU.rideScene.china.wallAlong at the height of the ground the kit made there, a tower every 90 m */
      farWalls: [
        { pts: [['onwall', 0], ['onwall-30', -12], ['onwall-80', -48], ['onwall-140', -70], ['onwall-210', -60], ['onwall-280', -95], ['onwall-360', -150]], towers: 90, lite: true },
        { pts: [['wallend', 0], ['wallend+40', 30], ['wallend+90', 85], ['wallend+150', 120], ['wallend+230', 110], ['wallend+320', 160], ['wallend+420', 240]], towers: 90, lite: true },
        { pts: [['tower2', -160], ['tower2+80', -190], ['tower2+180', -170], ['tower2+300', -220]], towers: 120, lite: true }, // a branch on a far ridge
      ],
      /* (ours) mist lying in the valleys beside the wall: [s, lat, how far below the walk, how wide] */
      mist: [['onwall+20', -45, 22, 40], ['tower1', 55, 26, 50], ['tower1+70', -60, 30, 44], ['tower2+30', 50, 24, 46], ['tower3', -55, 28, 50], ['wallend', 60, 25, 40], ['wallend+40', -40, 20, 36]],
      /* (ours) the arrival: when she arrives the dragon cheers (dances higher) and the sky lanterns are released */
      arrival: { cheer: ['dragon'], release: ['skylanterns'] },
    };
  };
})();
