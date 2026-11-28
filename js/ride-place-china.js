/* ride-place-china.js — the ride in China (DU.RIDE_PLACE.china), made with the land kit (ride-land.js); the models are
   in ride-place-china-models.js (DU.rideScene.china.make), on the shared tools of ride-east.js.

   She lands at the small airport and rides about 1 300 m in three stretches:
     החומה הגדולה  up a stone ramp onto the Great Wall, and along its top between its parapets: big sweeping curves,
                   real climbs and dips, three watchtowers to ride through, the wall winding on over the green mountains
                   ahead of her and behind, mist lying in the valleys, kites over them; red lanterns and steamed buns
     יער הבמבוק    the wall comes down into a bamboo forest: pandas eating bamboo, a panda cub that rolls across the
                   path, strings of red lanterns over it, soft heaps of fallen leaves
     גן הדרקון     through the painted gate of a garden: a pagoda, a lotus pond with a zigzag bridge, a pavilion,
                   willows, a round moon gate to ride through; she arrives where a long, friendly festival dragon dances,
                   and lanterns rise into the sky (no firecrackers)
   When she rings her bell the pandas wave (each model's userData.hello()); the dragon rears up and shakes its head.

   The numbers of the way: wall 581 m (the towers stand on level pieces) · bamboo 368 m · garden 351 m; the tightest
   bend 70 m (no bend where the game slows her down); the first 60 m straight and level, the last 54 m level.
   What it costs (the model sheets): a watchtower 2 300 triangles in 4 draws; bamboo 264 a clump and 56 a lone stalk,
   instanced; a panda 2 400 in 6 draws; the dragon and its eleven dancers 9 100 in 8 draws (only at the end).
   The ride is measured against the school ride in the report of this work. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, C = DU.rideScene.china;

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<circle cx="11" cy="12" r="6" fill="#3d3852"/><circle cx="37" cy="12" r="6" fill="#3d3852"/>'
    + '<path d="M24 8C35 8 42 15 42 25C42 36 34 43 24 43C14 43 6 36 6 25C6 15 13 8 24 8Z" fill="#ffffff"/>'
    + '<path d="M13 22Q17 17 21 22Q21 29 15 29Q11 28 13 22ZM35 22Q31 17 27 22Q27 29 33 29Q37 28 35 22Z" fill="#3d3852" stroke="none"/>'
    + '<circle cx="17.500" cy="23.500" r="2.200" fill="#fff" stroke="none"/><circle cx="30.500" cy="23.500" r="2.200" fill="#fff" stroke="none"/>'
    + '<path d="M21.500 31H26.500L24 33.500Z" fill="#3d3852" stroke-width="1.6"/><path d="M20 36Q24 39 28 36" fill="none" stroke-width="2.2"/>'
    + '<circle cx="12" cy="33" r="2.600" fill="#ffb1c9" stroke="none"/><circle cx="36" cy="33" r="2.600" fill="#ffb1c9" stroke="none"/></g></svg>';

  const still = (kind, base) => (rnd, o) => C.still(kind, Object.assign({}, base, { seed: o.seed || 0 }));
  const make = (kind, opts) => () => C.make(kind, opts);
  let R = null; // what this ride keeps an eye on (made new by build() for every ride)

  /* ---------- the bits of the level that are this place's own (each takes about 24 m from s on) ---------- */
  const beats = {
    // three red lanterns, from one lane over to another
    lanterns(s, h) { const a = h.kit.lane(), b = h.kit.other(a); [[5, a], [12.5, (a + b) / 2], [20, b]].forEach(([d, l], i) => h.treasure(C.make('lantern', { seed: Math.round(s) + i }), s + d, l, 'star')); },
    // a steamer of buns at the end of a row of stars
    bao(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 4, l); h.treasure(C.make('bao', { seed: Math.round(s) }), s + 17, l, 'heart'); },
    // a soft heap of fallen leaves: hop over it for the stars above it, or ride through it (it bursts)
    leaves(s, h) { const l = h.kit.lane(); h.obstacle(C.make('leaves', { seed: Math.round(s) }), s + 11, l, 'leaves'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
    // a panda cub rolls across the path like a ball (it hops out of her way if she comes too close)
    cub(s, h) { h.crosser(C.make('panda', { cub: true, size: 1.35, seed: Math.round(s) }), s + 15, h.kit.side(), { speed: 1.5, sorry: 'סליחה, פנדה קטנה!' }); h.kit.line(s + 3, 3, 0); },
  };
  /* stars up the middle of each watchtower's arch (the level of the wall is made by hand round the towers) */
  function level(api, h) {
    const kit = h.kit, P = (n) => h.pos(n);
    kit.line(10, 6, 0, 3.2);
    kit.zone({ a: P('ramp') + 4, b: P('tower1') - 12, list: ['line', 'lanterns', 'zig', 'bao'], fixed: true });
    ['tower1', 'tower2', 'tower3'].forEach((t) => kit.line(P(t) + 3, 7, 0, 2.4));
    kit.zone({ a: P('tower1') + 26, b: P('tower2') - 12, list: ['jumpstars', 'lanterns', 'line', 'bao', 'zig'] });
    kit.zone({ a: P('tower2') + 26, b: P('tower3') - 12, list: ['lanterns', 'zig', 'bigstar', 'line'] });
    kit.zone({ a: P('tower3') + 26, b: P('bamboo') + 40, list: ['line', 'heart'], fixed: true });
    kit.zone({ a: P('bamboo') + 44, b: P('garden') - 6, list: ['leaves', 'lanterns', 'cub', 'zig', 'bao', 'jumpstars', 'leaves', 'line', 'gem'] });
    kit.zone({ a: P('garden') + 16, b: h.L - 52, list: ['line', 'lanterns', 'zig', 'bao', 'jumpstars', 'bigstar'] });
    kit.line(h.L - 44, 10, 0, 3.2);
    return kit.items;
  }

  L.place('china', {
    seed: 1987,
    heading: 0,
    road: 'dirt',
    base: { y: -30, color: '#86c672' },
    land: { ground: ['#9fd27c', '#8cc46a'], roll: 2, width: 120 },
    stretches: [
      /* ---------------- 1. along the top of the Great Wall ---------------- */
      { id: 'wall', name: 'החומה הגדולה',
        path: [{ go: 60, mark: 'airport', road: 'asphalt' }, { go: 36, rise: 6, road: 'cobbles', mark: 'ramp' },
          { r: 90, turn: 50, rise: 9, mark: 'onwall' }, { go: 26, mark: 'tower1' }, { go: 40, rise: -7 }, { r: 80, turn: -70, rise: 11 },
          { go: 26, mark: 'tower2' }, { go: 34, rise: -8 }, { r: 100, turn: 45, rise: -5 }, { go: 30, rise: 7 }, { go: 26, mark: 'tower3' },
          { r: 90, turn: -30, rise: -5, mark: 'wallend' }],
        road: { kind: 'wall', drop: 5, deep: 18 },        // the walk on top of the wall, a parapet with battlements on each side
        land: { ground: ['#8fcf7a', '#7bbf68'], earth: '#b9a27e', roll: 5, slope: -0.3, reach: 70, width: 170 }, // green mountains falling away under it
        sky: { base: 'mist', fog: '#e4edf2', far: 420, near: 90 },
        scatter: [
          { model: 'pine', opts: { h: 9, cols: ['#4f9f68', '#5fb074', '#448f5e'] }, n: 110, lat: [14, 130], scale: [0.8, 1.3] }, // forest on the slopes below
          { model: 'broadleaf', opts: { cols: ['#6cbf6a', '#86cf78', '#5aa860'] }, n: 80, lat: [16, 140], scale: [0.9, 1.4] },
        ] },
      /* ---------------- 2. down into the bamboo forest ---------------- */
      { id: 'bamboo', name: 'יער הבמבוק',
        path: [{ go: 50, rise: -9, road: 'cobbles' }, { r: 70, turn: 40 }, { go: 60, mark: 'pandas' }, { r: 80, turn: -50 },
          { go: 50, mark: 'cub' }, { r: 90, turn: 35, rise: 3 }, { go: 34 }],
        land: { ground: ['#9fd27c', '#8cc46a'], roll: 2 },
        sky: { base: 'forest', fog: '#dcefd4', far: 170, near: 30 },  // green light under the bamboo: the forest closes in
        fall: { kind: 'leaves', n: 90, colors: ['#b5df7e', '#d8c56c', '#8fcf6a'] },
        scatter: [
          { model: still('bamboo'), n: 230, lat: [5.8, 30], near: true },
          { model: still('bamboo', { lite: true }), n: 420, lat: [12, 75] },
          { model: 'fern', n: 50, lat: [5.4, 14], clear: 5.2 },
        ] },
      /* ---------------- 3. the garden of the dragon ---------------- */
      { id: 'garden', name: 'גן הדרקון',
        path: [{ go: 24, mark: 'gate' }, { r: 90, turn: -30 }, { go: 40, mark: 'pagoda' }, { r: 100, turn: 40, mark: 'pond' },
          { go: 40, mark: 'shore' }, { go: 24, mark: 'moon' }, { r: 120, turn: -25 }, { go: 54, mark: 'dragon' }],
        road: 'cobbles',
        land: { ground: ['#a6dc86', '#92cf72'], roll: 0.8 },
        sky: { base: 'day', fog: '#f4ece4', far: 330 },
        scatter: [
          { model: still('willow', { lite: true }), n: 5, lat: [8, 28], side: 'left', s: ['pond', 'moon+10'] },   // willows on the bank of the pond
          { model: 'blossom', opts: { cols: ['#ffb6d4', '#ffd0e4', '#ff9fc6'] }, n: 20, lat: [8, 30] },
          { model: 'bush', opts: { cols: ['#7fcf78', '#a6de8a', '#6cbf6a'] }, n: 26, lat: [6, 24] },
          { model: 'flowers', opts: { cols: ['#ff8fc0', '#ffd35a', '#ffffff'] }, n: 50, lat: [5.4, 14], clear: 5.2 },
          { model: 'rock', opts: { cols: ['#c9c3b8', '#b6aea0'] }, n: 14, lat: [6, 22] },
        ] },
    ],
    beats,
    level,

    /* the lotus pond of the garden, on her left as she rides along its shore */
    water: [{ kind: 'pond', s: 'shore+12', lat: -25, r: 16, rx: 16, rz: 26 }],
    backdrops: [
      { kind: 'mountains', dir: -30, span: 150, h: 230, color: '#7fb48e', n: 9, s: ['start', 'bamboo+120'] },
      { kind: 'mountains', dir: 40, span: 140, h: 180, color: '#93bfa6', n: 8, s: ['start', 'bamboo+120'] },
      { kind: 'hills', dir: 0, span: 160, h: 90, color: '#a9c9b2', s: ['bamboo', 'end+100'] },
    ],

    things: [
      { model: make('airport'), s: 8, lat: 0, face: 'back', gate: true, stars: 0 },          // she sets off through it; its words face her
      // the watchtowers: she rides through each one (+2 stars, its lanterns swing)
      ...['tower1', 'tower2', 'tower3'].map((t, i) => ({ model: make('watchtower', { seed: i + 1, inner: 9.8, foot: 18 }), s: t + '+13', lat: 0, gate: true, pad: 10 })),
      // red lanterns over the forest path, hung between red poles
      ...['bamboo+60', 'pandas+10', 'pandas+50', 'cub-6', 'cub+44', 'cub+96'].map((s, i) => ({ model: make('lanterns', { seed: i, span: 10.4, n: 6 }), s, lat: 0 })),
      // the garden: its gate, the pagoda, the zigzag bridge on the water, the pavilion across it, lotus, the moon gate
      { model: make('paifang', { inner: 9.2 }), s: 'gate+8', lat: 0, gate: true },
      { model: make('pagoda'), s: 'pagoda+22', lat: 30, face: 'road', pad: 12 },
      { model: make('zigzag', { legs: 5, leg: 6 }), s: 'shore+12', lat: -22, face: 90, float: true, bob: 0 },
      { model: make('pavilion'), s: 'shore+12', lat: -49, face: 'road', pad: 6 },
      ...[[-8, -12], [2, -16], [14, -13], [22, -30], [28, -20], [6, -36], [-12, -30]].map(([ds, lat], i) => ({ model: make('lotus', { seed: i, r: 3 + (i % 3) }), s: 'shore+' + (12 + ds), lat, float: true, bob: 0.02 })),
      { model: make('moongate', { len: 22 }), s: 'moon+10', lat: 0, gate: true },
      { model: make('lanterns', { seed: 7, span: 11, n: 7 }), s: 'dragon+10', lat: 0 },
    ],
    actors: [
      // pandas eating bamboo beside the path (they wave when she rings), and a cub sitting by its mother
      ...[['bamboo+34', -6.6, 0], ['pandas+16', 6.8, 1], ['pandas+64', -7.0, 2], ['cub+34', 6.6, 3], ['cub+76', -6.8, 4]].map(([s, lat, seed]) => ({ make: make('panda', { seed, size: 1.25 }), s, lat, hello: true })),
      { make: make('panda', { cub: true, seed: 5, size: 1.3 }), s: 'pandas+67', lat: -6.0, hello: true },
    ],

    /* the place's own: the wall going on over the mountains beyond the part she rides on, mist in the valleys, kites,
       and at the end the dragon and the lanterns that rise */
    build(kit) {
      R = { dragon: null, sky: null, released: false, cheered: false };
      const T = kit.T, K = kit.K;
      // the wall beyond both ends of the part she rides on, and a branch on a far ridge: [s, lat] in the frame of the way
      // (each one leaves her wall just outside its parapet, at the height of its walk, so nothing of it lies across her way)
      const walls = [
        [['onwall+6', -8.6], ['onwall-16', -24], ['onwall-56', -50], ['onwall-106', -80], ['onwall-170', -90], ['onwall-240', -120], ['onwall-320', -175]],
        [['wallend-6', 8.6], ['wallend+24', 30], ['wallend+70', 74], ['wallend+130', 106], ['wallend+200', 104], ['wallend+280', 150], ['wallend+360', 220]],
        [['tower2-60', -150], ['tower2+20', -175], ['tower2+120', -160], ['tower2+230', -205], ['tower2+320', -260]],
      ];
      walls.forEach((list, i) => {
        const pts = [];
        list.forEach(([s, lat], k) => {
          const s0 = kit.pos(s), q = kit.at(s0, lat, 0);
          if (k) { // between two points, every 4 m, on the ground there
            const p = pts[pts.length - 1], n = Math.max(1, Math.round(Math.hypot(q.x - p[0], q.z - p[2]) / 4));
            for (let j = 1; j <= n; j++) { const x = p[0] + ((q.x - p[0]) * j) / n, z = p[2] + ((q.z - p[2]) * j) / n; pts.push([x, kit.groundAt(x, z), z]); }
          } else pts.push([q.x, i === 2 ? kit.groundAt(q.x, q.z) : kit.roadY(s0) - 6, q.z]); // (its walk level with hers where it leaves it)
        });
        const m = new T.Mesh(kit.ownG(C.wallAlong(pts, { h: 6, w: 7, foot: 6, lite: true, towers: 90 })), K.vmat());
        m.name = 'china-far-wall';
        kit.add(m, kit.pos(list[0][0]));
      });
      // mist lying in the valleys beside the wall: [where, lat, how wide]
      [['onwall+20', -50, 46], ['tower1', 60, 54], ['tower1+70', -64, 50], ['tower2+30', 56, 52], ['tower3', -60, 54], ['wallend', 64, 46], ['wallend+40', -46, 40]].forEach(([s, lat, r], i) => {
        const q = kit.at(kit.pos(s), lat, 0), m = C.make('mist', { r, seed: i });
        m.position.set(q.x, kit.groundAt(q.x, q.z) + 4, q.z);
        kit.add(m, kit.pos(s));
      });
      // kites over the valleys, held from far below (their strings go down out of sight)
      [['onwall', -62, 0], ['tower1+20', 70, 1], ['tower2', -80, 2], ['tower3', 74, 0], ['wallend', -70, 1]].forEach(([s, lat, seed]) => kit.actor({ make: make('kite', { seed, size: 2.2, h: 28, back: 6 }), s, lat, look: false }));
      // at the end: the dragon dances behind the arch, where the camera that turns to her sees it, and the lanterns rise beyond it
      R.dragon = kit.actor({ make: make('dragon', { r: 6, n: 9 }), s: 'end-36', lat: -9.5, hello: true, range: 220 });
      R.sky = kit.actor({ make: make('skylanterns', { n: 28, h: 70, r: 7 }), s: 'end-52', lat: 8, range: 260, back: 120, look: false });
      return null;
    },
    /* the lanterns are let go as she comes into the last metres, the dragon dances higher when she arrives */
    update(dt, api) {
      if (!R) return;
      const g = api.g;
      if (!R.released && R.sky && g.s > api.L - 110) { R.released = true; R.sky.userData.release(); }
      if (!R.cheered && R.dragon && g.mode === 'arrive') { R.cheered = true; R.dragon.userData.cheer(true); R.dragon.userData.hello(); }
    },

    texts: { start: 'רוכבים בסין!', arrive: 'הגעת לגן הדרקון!', row: 'רכבת בסין', arch: 'ברוכה הבאה לגן!', archBack: 'כל הכבוד!' },
    icon,
    /* arriving: a little tune on the five notes of a Chinese scale, and a soft low gong */
    sound(api) {
      [523, 587, 659, 784, 880, 1047, 880, 1047].forEach((f, i) => api.tone(f, { at: i * 0.12, dur: 0.28, type: 'triangle', vol: 0.09 }));
      api.tone(147, { at: 1.05, dur: 1.8, type: 'sine', vol: 0.09, slide: 140 }); api.tone(294, { at: 1.05, dur: 1.2, type: 'sine', vol: 0.04 });
    },
  });
})();
