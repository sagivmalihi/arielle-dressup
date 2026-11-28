/* ride-place-japan-models.js — what stands, grows and lives along the ride in Japan.
   Needs THREE + ride-kit.js (both loaded only when a ride starts). ride-place-japan.js is the ride itself.

     const deer = DU.rideScene.japan.make('deer', { seed: 2 });   // a THREE.Group
     scene.add(deer); … every frame: deer.userData.update(dt, t);

   The same conventions as ride-models.js and ride-sky-models.js: origin on the ground at its centre, front = +Z,
   y up, metres. group.userData = { kind, r (the radius it takes), h (height), update(dt, t), …actions }; r and h
   are already multiplied by opts.size. Geometry is cached per kind + variant, so many copies are cheap.
   A model never moves its own group. Everyone is round and smiling; the buildings are landmarks, nothing more.

     DU.rideScene.japan.still(kind, opts) → one BufferGeometry of the model standing still: for crowds, and for
                                            the kinds that are drawn hundreds of times by instancing (torii, bamboo)
   See the table at the bottom for the kinds, their sizes and what they can do. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const J = ((DU.rideScene = DU.rideScene || {}).japan = DU.rideScene.japan || {});
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  /* the shared tools of the two eastern places (ride-east.js), taken apart once THREE is there */
  let X = null, T, K, KINDS, geo, tint, gbox, gcyl, gcone, gs, gico, tube, sweep, paintWhere, speckle, soup, roof, rect, ngon, eye, cheek, smileOn, shadow, glowMat, farMat, part, sizeOf, flutter, blown, alive, treasure, UPV, DOWNV;
  function ready() {
    if (X && T === window.THREE) return;
    X = DU.rideEast.tools();
    ({ T, K, geo, tint, gbox, gcyl, gcone, gs, gico, tube, sweep, paintWhere, speckle, soup, roof, rect, ngon, eye, cheek, smileOn, shadow, glowMat, farMat, part, sizeOf, flutter, blown, alive, treasure, UPV, DOWNV } = X);
    KINDS = X.kinds('japan', MAKERS);
  }
  J.resetModels = function () { X = null; };

  /* ---------- colours of the place ---------- */
  const INK = '#3b3560', BLUSH = '#ffb1c9', CREAM = '#fff6dc', GOLD = '#ffd35a', WHITE = '#ffffff';
  const VERMILION = ['#f2583a', '#ee6c3a', '#e9483c'], SOOT = '#3d3548';
  const STONE = '#d3cdbf', STONE_D = '#b7b1a3', MOSS = '#9ccf7a';
  const WOOD = '#b9855a', WOOD_D = '#8a5d3c', WOOD_L = '#d9ae82', PLASTER = '#fdf8ee', PAPER = '#fff3d6';
  const TILE = '#5d6b86', TILE_L = '#74829c', TILE_D = '#4c5973';
  const BAMBOO = [['#8fd06c', '#79bf5c', '#b9e68a'], ['#9ed67a', '#86c768', '#c6ec98'], ['#7fc56a', '#6bb45c', '#a9de84']];
  const BLOSSOM = [['#ffc2dc', '#ffd9ea', '#ffadcf'], ['#ffd0e4', '#ffe8f2', '#ffbad6'], ['#ffb6d4', '#ffd0e3', '#ff9fc6']];
  const BARK = '#7d5d52', BARK_D = '#664a42';
  const PAPERS = [['#ff5f8f', '#ffc0d6'], ['#3fa9f5', '#a8dcff'], ['#ffc21a', '#fff0a0'], ['#9a6cff', '#d8c8ff'], ['#ff6a4a', '#ffc4b4'], ['#2fc27a', '#b8f0cf']]; // origami paper is bright

  const MAKERS = {};

  /* =====================================================================================
     the red gates, the bamboo, the cherry trees: one cheap geometry each, because there are hundreds of them
     ===================================================================================== */
  /* one gate, about 110 triangles. She rides through along z: 7 m between the pillars, 4.5 m under the beam.
     grand: the big one that stands alone at the entrance, with a plate of gold */
  function toriiGeo(v, grand) {
    const red = VERMILION[v % 3], seg = grand ? 8 : 5, PX = 3.8, S = soup(), parts = [];
    [-1, 1].forEach((s) => parts.push(
      K.g(new T.CylinderGeometry(0.25, 0.31, 5.5, seg, 1, true), red, s * (PX - 0.08), 2.75, 0, 0, 0, s * 0.03),
      K.g(new T.CylinderGeometry(0.37, 0.42, 0.7, seg, 1, true), SOOT, s * PX, 0.35, 0)));
    parts.push(gbox(red, 0, 4.72, 0, 8.7, 0.36, 0.3));
    // the lintel: a red beam with a black one on it, both turning up at their ends
    const N = grand ? 8 : 4, d = 0.26, Y = [[5.34, 0.1, 4.5], [5.62, 0.2, 4.72], [5.88, 0.36, 4.95]]; // [height in the middle, rise at the ends, half length]
    const P = (f, l, z) => [f * Y[l][2], Y[l][0] + Y[l][1] * f * f, z];
    for (let i = 0; i < N; i++) {
      const f0 = (i / N) * 2 - 1, f1 = ((i + 1) / N) * 2 - 1;
      [-d, d].forEach((z) => { S.quad(P(f0, 0, z), P(f1, 0, z), P(f1, 1, z), P(f0, 1, z), red, [0, 0, z]); S.quad(P(f0, 1, z), P(f1, 1, z), P(f1, 2, z), P(f0, 2, z), SOOT, [0, 0, z]); });
      S.quad(P(f0, 0, -d), P(f1, 0, -d), P(f1, 0, d), P(f0, 0, d), red, DOWNV); S.quad(P(f0, 2, -d), P(f1, 2, -d), P(f1, 2, d), P(f0, 2, d), SOOT, UPV);
    }
    [-1, 1].forEach((f) => { S.quad(P(f, 0, -d), P(f, 0, d), P(f, 1, d), P(f, 1, -d), red, [f, 0, 0]); S.quad(P(f, 1, -d), P(f, 1, d), P(f, 2, d), P(f, 2, -d), SOOT, [f, 0, 0]); });
    parts.push(S.geo());
    if (grand) {
      parts.push(gbox(red, 0, 5.1, 0, 0.5, 0.44, 0.3));
      [-1, 1].forEach((s) => parts.push(gbox(GOLD, 0, 5.08, s * 0.2, 0.86, 1.06, 0.07), gbox('#4a3f66', 0, 5.08, s * 0.225, 0.68, 0.88, 0.04), gbox(GOLD, 0, 5.08, s * 0.25, 0.2, 0.5, 0.02),
        gbox(SOOT, s * 3.36, 4.72, 0, 0.14, 0.46, 0.42), gbox(SOOT, s * 4.12, 4.72, 0, 0.14, 0.46, 0.42)));
    }
    return K.merge(parts);
  }
  /* opts.inner: how far apart its pillars stand (7 m; give the width of the road and a little, and the gate
     stands over the whole road: only its width changes) */
  MAKERS.torii = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o), grand = !!o.grand, sx = o.inner ? o.inner / (7 * sc) : 1;
    const m = new T.Mesh(geo('torii' + v + (grand ? 'g' : ''), () => toriiGeo(v, grand)), K.vmat());
    m.scale.set(sc * sx, sc, sc); grp.add(m);
    u.r = 3.5 * sc * sx; u.h = 6.3 * sc; u.inner = 7 * sc * sx; u.clear = 4.5 * sc; u.gate = true; u.size = sc;
    if (!grand) return;
    // the big gate rings as she rides through it: a flash of gold over its plate
    const glow = X.halo('#fff3b0', 1, 0.85);
    glow.position.set(0, 5.08 * sc, 0.3); glow.visible = false; grp.add(glow);
    let pt = -1;
    u.pass = function () { pt = 0; glow.visible = true; };
    u.update = function (dt) {
      if (pt < 0) return;
      pt += dt;
      const k = pt / 0.9;
      if (k >= 1) { pt = -1; glow.visible = false; return; }
      glow.scale.setScalar(sc * (1.2 + Math.sin(k * PI) * 3.2));
    };
  };

  /* one stalk of bamboo, h tall, bending a little towards dir; its leaves hang from the upper half */
  function culm(parts, c, x, z, h, bend, dir, r, segs, sprays, rnd) {
    const at = (f) => [x + Math.cos(dir) * bend * f * f, h * f, z + Math.sin(dir) * bend * f * f];
    for (let k = 0; k < segs; k++) parts.push(tube(at(k / segs), at((k + 1) / segs), r * (1 - (k / segs) * 0.6), c[k % 2], 4, r * (1 - ((k + 1) / segs) * 0.6), true));
    for (let k = 0; k < sprays; k++) {
      const f = 0.52 + (0.46 * (k + rnd() * 0.6)) / sprays, p = at(f), a = dir + (k / sprays) * TAU + rnd() * 1.4, len = (0.95 + rnd() * 0.55) * (1.3 - f * 0.45), droop = 0.25 + rnd() * 0.4, cd = Math.cos(droop) * len * 0.92;
      parts.push(K.g(new T.OctahedronGeometry(1), c[k % 2 ? 0 : 2], p[0] + Math.cos(a) * cd, p[1] - Math.sin(droop) * len * 0.92, p[2] - Math.sin(a) * cd, 0, a, -droop, len, 0.085, 0.36, true));
    }
  }
  MAKERS.bamboo = function (grp, u, o, rnd, seed) {
    const v = seed % 6, lite = !!o.lite, sc = sizeOf(o);
    const m = new T.Mesh(geo('bamboo' + v + (lite ? 'l' : ''), () => {
      const r = K.rng(4100 + v * 13), c = BAMBOO[v % 3], parts = [], n = lite ? 1 : 3;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 1.5, d = n === 1 ? 0 : 0.34 + r() * 0.3; culm(parts, c, Math.cos(a) * d, Math.sin(a) * d, 7.6 + r() * 3 - i * 0.8, 0.7 + r() * 1.0, a + (r() - 0.5), 0.15 + r() * 0.04, i ? 2 : 3, lite || i ? 3 : 4, r); }
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    u.r = (lite ? 0.3 : 0.8) * sc; u.h = 10 * sc; u.size = sc;
  };

  /* a cherry tree in full blossom: 7 m tall, its crown 4.5 m to each side (userData.crown), the lowest blossom
     2.7 m above the ground (userData.under). opts.lite: the same tree with a third of the triangles, for the far ones */
  MAKERS.sakura = function (grp, u, o, rnd, seed) {
    const v = seed % 6, lite = !!o.lite, sc = sizeOf(o);
    const m = new T.Mesh(geo('sakura' + v + (lite ? 'l' : ''), () => {
      const r = K.rng(990 + v * 29), c = BLOSSOM[v % 3], parts = [], rr = (a, b) => a + (b - a) * r();
      const fork = [rr(-0.35, 0.35), rr(2.0, 2.5), rr(-0.35, 0.35)], top = [fork[0] * 1.4, 4.5, fork[2] * 1.4];
      const puff = (col, x, y, z, sx, sy, det) => speckle(gico(col, x, y, z, sx, sy, sx, det, r() * 3), c[1], 0.3, r);
      parts.push(tube([0, 0, 0], fork, 0.36, BARK, 6, 0.25, true), gcyl(BARK_D, 0, 0.12, 0, 0.42, 0.54, 0.24, 6, 0, 0, 0, true));
      const limbs = lite ? 3 : 4, a0 = r() * TAU;
      for (let i = 0; i < limbs; i++) {
        const a = a0 + (i / limbs) * TAU + rr(-0.3, 0.3), out = rr(2.1, 2.9), end = [fork[0] + Math.cos(a) * out, rr(3.7, 4.5), fork[2] + Math.sin(a) * out], s = rr(1.6, 1.95);
        parts.push(tube(fork, end, 0.19, i % 2 ? BARK : BARK_D, 5, 0.09, true), puff(c[i % 2 ? 0 : 2], end[0], end[1] + s * 0.25, end[2], s * 1.12, s * 0.74, lite ? 0 : 1));
        if (!lite) parts.push(puff(c[1], end[0] + Math.cos(a + 0.9) * s * 0.75, end[1] + s * 0.6, end[2] + Math.sin(a + 0.9) * s * 0.75, s * 0.52, s * 0.4, 0));
      }
      parts.push(tube(fork, top, 0.2, BARK, 5, 0.1, true), puff(c[0], top[0], 5.35, top[2], 2.3, 1.45, lite ? 0 : 1), puff(c[1], top[0] + 0.6, 6.3, top[2] - 0.3, 1.1, 0.7, 0));
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    u.r = 0.55 * sc; u.h = 7 * sc; u.crown = 4.5 * sc; u.under = 2.7 * sc; u.size = sc;
  };

  /* =====================================================================================
     lanterns
     ===================================================================================== */
  /* a stone lantern, 2.4 m tall (a little bigger than life, so it reads from the bike); its windows are warm */
  MAKERS.stonelantern = function (grp, u, o) {
    const sc = sizeOf(o);
    const m = new T.Mesh(geo('toro', () => {
      const S = soup(), parts = [
        gcyl(STONE_D, 0, 0.11, 0, 0.5, 0.58, 0.22, 6), gcyl(STONE, 0, 0.3, 0, 0.3, 0.42, 0.16, 6),
        gcyl(STONE, 0, 0.84, 0, 0.16, 0.2, 0.95, 6), gcyl(STONE_D, 0, 1.37, 0, 0.44, 0.26, 0.14, 6),
        gbox(STONE, 0, 1.68, 0, 0.5, 0.48, 0.5),
        gcyl(STONE_D, 0, 2.26, 0, 0.07, 0.13, 0.1, 6), gs(STONE, 0, 2.39, 0, 0.1, 0.13, 0.1, 6, 4),
        gico(MOSS, 0.3, 0.2, 0.28, 0.2, 0.07, 0.16), gico(MOSS, -0.25, 0.36, -0.1, 0.14, 0.05, 0.14),
      ];
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([x, z]) => parts.push(gbox('#ffe9a6', x * 0.255, 1.68, z * 0.255, x ? 0.02 : 0.3, 0.3, z ? 0.02 : 0.3)));
      roof(S, ngon(6, 0.8, PI / 6), 1.94, 0.3, [0.12, 0.12], { col: STONE_D, edge: STONE, under: STONE, wall: [0.3, 0.3], lift: 0.16, div: 2, rows: 2, thick: 0.08, cap: STONE_D });
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 0.75 * sc, 0.75 * sc, 0.2);
    u.r = 0.6 * sc; u.h = 2.5 * sc; u.size = sc;
  };

  const CHOCHIN = [['#ff7272', '#ee5c5c'], ['#fff6e0', '#f6e6c4'], ['#ffb6d2', '#f79fc0']];
  /* a paper lantern, 0.75 m tall, hanging from (x, y, z): ribbed, a black ring above and below */
  function chochin(parts, x, y, z, c) {
    const cy = y - 0.45;
    parts.push(paintWhere(gs(c[0], x, cy, z, 0.3, 0.36, 0.3, 8, 6), (fx, fy) => (Math.floor((fy - cy + 2) / 0.12) % 2 ? c[1] : null)),
      gcyl(SOOT, x, cy + 0.35, z, 0.13, 0.17, 0.07, 6, 0, 0, 0, true), gcyl(SOOT, x, cy - 0.35, z, 0.17, 0.13, 0.07, 6, 0, 0, 0, true), gcyl('#f3ead8', x, y - 0.03, z, 0.012, 0.012, 0.1, 3, 0, 0, 0, true));
  }
  /* paper lanterns on a string between two bamboo poles. The string runs along x, so the model stands across the
     way and she rides under it (userData.clear = the height under the lowest lantern); turned by a quarter it
     runs beside the way. opts.span (9.4), opts.n lanterns (7), opts.h (the height of the pole tops, 4.9),
     opts.sag, opts.poles: false = hung from something else. The string swings a little in the wind */
  MAKERS.lanterns = function (grp, u, o, rnd, seed) {
    const span = o.span || 9.4, n = o.n || 7, h = o.h || 4.9, sag = o.sag === undefined ? 0.55 : o.sag;
    if (o.poles !== false) grp.add(new T.Mesh(geo('lanternPoles' + span + '|' + h, () => K.merge([-1, 1].flatMap((s) => [
      gcyl('#cdb67c', s * span / 2, (h + 0.25) / 2, 0, 0.07, 0.1, h + 0.25, 5), gcyl('#a9925c', s * span / 2, h * 0.33, 0, 0.1, 0.1, 0.06, 5), gcyl('#a9925c', s * span / 2, h * 0.66, 0, 0.09, 0.09, 0.06, 5),
      gs(VERMILION[0], s * span / 2, h + 0.3, 0, 0.12, 0.12, 0.12, 6, 4)]))), K.vmat()));
    const str = new T.Mesh(geo('lanternStr' + [span, n, sag, seed % 3].join('|'), () => {
      const parts = [], yAt = (x) => -sag * (1 - (2 * x / span) * (2 * x / span)), pts = [];
      for (let i = 0; i <= 8; i++) { const x = -span / 2 + (i / 8) * span; pts.push([x, yAt(x), 0]); }
      for (let i = 0; i < 8; i++) parts.push(tube(pts[i], pts[i + 1], 0.016, '#f3ead8', 3, 0.016, true));
      for (let i = 0; i < n; i++) { const x = -span / 2 + ((i + 0.5) / n) * span; chochin(parts, x, yAt(x), 0, CHOCHIN[(i + seed) % 3]); }
      return K.merge(parts);
    }), glowMat('paper', '#ff8a4a', 0.2));
    str.position.y = h; grp.add(str);
    u.r = span / 2; u.h = h + 0.45; u.span = span; u.clear = h - sag - 0.85;
    const ph = seed * 1.3;
    u.update = function (dt, t) { str.rotation.x = Math.sin(t * 1.25 + ph) * 0.07 + Math.sin(t * 2.9 + ph) * 0.02; };
  };

  /* =====================================================================================
     the treasures: origami cranes and sweet dumplings on a stick; and a heap of petals, which is soft
     ===================================================================================== */
  function craneGeo(c) {
    const S = soup(), A = c[0], B = c[1], D = tint(c[0], '#8a5aa8', 0.2);
    const nose = [0, 0.02, 0.17], rear = [0, 0.02, -0.17], keel = [0, -0.14, 0], head = [0, 0.42, 0.38], beak = [0, 0.3, 0.54], tail = [0, 0.48, -0.42];
    [-1, 1].forEach((s) => {
      const hip = [s * 0.1, 0.06, 0], tip = [s * 0.66, 0.4, -0.05]; // (the wings rise in a V, so they show from the front too)
      S.tri(nose, keel, hip, s > 0 ? A : D, 2).tri(rear, keel, hip, s > 0 ? D : A, 2);   // the body: a folded diamond
      S.tri(nose, hip, tip, B, 2).tri(rear, hip, tip, s > 0 ? A : D, 2);                  // a wing, with its fold
      S.tri(nose, [s * 0.055, -0.02, 0.1], head, s > 0 ? A : D, 2);                        // the neck
      S.tri(rear, [s * 0.055, -0.02, -0.1], tail, s > 0 ? D : A, 2);                       // the tail
    });
    S.tri(head, [0, 0.35, 0.37], beak, B, 2);
    return S.geo();
  }
  /* an origami crane of bright paper, its wings 1.6 m across (paper is thin: a big one reads from the bike): it
     floats and turns like a star. collect() / reset(); userData.gone */
  MAKERS.crane = function (grp, u, o, rnd, seed) {
    const v = seed % PAPERS.length, m = new T.Mesh(geo('crane' + v, () => craneGeo(PAPERS[v])), glowMat('fold' + v, PAPERS[v][0], 0.4));
    m.scale.setScalar(1.25);
    treasure(grp, u, o, m, '#ffd0e8', 0.8, seed, 1.5);
    u.value = 3;
    u.tick = function (dt, t) { m.rotation.z = Math.sin(t * 2.3 + seed) * 0.16; m.rotation.x = Math.sin(t * 1.7 + seed) * 0.1; }; // it rocks on the air
  };
  /* three dumplings on a stick (pink, white, green), 0.9 m long. collect() / reset(); userData.gone */
  MAKERS.dango = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('dango', () => K.merge([
      gs('#ffb3cf', 0, 0.26, 0, 0.135, 0.13, 0.135, 10, 7), gs('#fffaf0', 0, 0.01, 0, 0.135, 0.13, 0.135, 10, 7), gs('#b9e08a', 0, -0.24, 0, 0.135, 0.13, 0.135, 10, 7),
      gcyl('#e6c58a', 0, -0.1, 0, 0.016, 0.016, 0.98, 4),
      ...[0.26, 0.01, -0.24].map((y) => gs(WHITE, 0.05, y + 0.06, 0.1, 0.035, 0.04, 0.025, 5, 3)),
    ]).rotateZ(0.5).scale(1.3, 1.3, 1.3)), glowMat('sweet', '#ff9a8a', 0.24)); // (bigger than life: pastel on a pale path must still be seen)
    treasure(grp, u, o, m, '#ffe0b8', 0.74, seed, 2.2);
    u.value = 3;
  };
  const petal = (col, x, y, z, ry, rz, s) => K.g(new T.OctahedronGeometry(1), col, x, y, z, 0, ry, rz, 0.1 * s, 0.014 * s, 0.065 * s, true);
  /* a heap of fallen petals on the path, half a metre high: soft (userData.soft). bump(): it bursts into a whirl
     of petals and comes to rest again */
  MAKERS.petals = function (grp, u, o, rnd, seed) {
    const v = seed % 3;
    X.softHeap(grp, u, o, 'petals' + v, BLOSSOM[v], petal, sizeOf(o));
  };

  /* =====================================================================================
     who lives here: lucky cats, deer, koi
     ===================================================================================== */
  const NEKO = [
    { c: '#ffffff', p1: '#ffab5e', p2: '#5d5670', ear: '#ffb3c1', band: '#f2583a', line: INK },   // white, with a patch of ginger and one of black
    { c: '#ffd76a', p1: '#ffe9a0', p2: '#ffe9a0', ear: '#ffb3c1', band: '#f2583a', line: INK },   // gold
    { c: '#ffc4dc', p1: '#ffe3ee', p2: '#ffe3ee', ear: '#ff8fb8', band: '#7fd6e6', line: INK },   // pink
    { c: '#4f4a68', p1: '#4f4a68', p2: '#4f4a68', ear: '#ffb3c1', band: '#f2583a', line: '#ffffff' }, // black
  ];
  /* a lucky cat on its red cushion, 1.95 m to the tips of its ears: a round head, a collar with a golden bell, a
     coin in one paw; the other paw beckons, always. wave(secs): it beckons fast and wiggles, for joy. look() */
  MAKERS.luckycat = function (grp, u, o, rnd, seed) {
    const v = seed % NEKO.length, c = NEKO[v], k = 'neko' + v, sc = sizeOf(o);
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    part(all, k + 'B', () => [
      // its cushion: square and plump, a golden tassel at each corner
      gbox('#e9483c', 0, 0.1, 0, 1.3, 0.2, 1.16), gbox('#f2583a', 0, 0.2, 0, 1.18, 0.06, 1.04), gs('#f2583a', 0, 0.2, 0, 0.52, 0.1, 0.46, 8, 4),
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => gs(GOLD, a * 0.67, 0.1, b * 0.6, 0.07, 0.07, 0.07, 5, 4)),
      paintWhere(gs(c.c, 0, 0.7, 0, 0.43, 0.48, 0.39, 10, 8), (x, y, z) => (z < -0.12 && x > -0.05 && y > 0.62 ? c.p1 : z < -0.05 && x < 0 && y < 0.66 ? c.p2 : null)),
      gs(c.c, 0.25, 0.35, 0.27, 0.16, 0.12, 0.22, 7, 5), gs(c.c, -0.25, 0.35, 0.27, 0.16, 0.12, 0.22, 7, 5),
      ...[-1, 1].flatMap((s) => [-0.07, 0, 0.07].map((dx) => gs('#ffb3c1', s * 0.25 + dx, 0.36, 0.475, 0.026, 0.03, 0.02, 5, 3))),
      K.g(new T.TorusGeometry(0.31, 0.06, 6, 14), c.band, 0, 1.04, 0.03, PI / 2, 0, 0),
      gs(GOLD, 0, 0.95, 0.34, 0.095, 0.095, 0.095, 8, 6), gbox(INK, 0, 0.915, 0.43, 0.075, 0.016, 0.02), gs(INK, 0, 0.94, 0.43, 0.02, 0.02, 0.014, 5, 3),
      sweep([[-0.37, 0.94, 0.1], [-0.44, 0.72, 0.27], [-0.27, 0.62, 0.37]], [0.11, 0.1, 0.105], c.c, 6, 3),
      // the coin: an oval of gold with three lines on it
      K.g(new T.CylinderGeometry(1, 1, 0.05, 12), GOLD, -0.1, 0.62, 0.43, PI / 2 - 0.12, 0, 0.1, 0.17, 1, 0.25),
      ...[-0.1, 0, 0.1].map((dy) => gbox('#f2a93b', -0.1, 0.62 + dy, 0.462 - dy * 0.12, 0.17, 0.022, 0.012, -0.12, 0, 0.1)),
      gs(v ? c.c : c.p1, 0, 0.44, -0.41, 0.13, 0.13, 0.13, 7, 5),
    ]);
    const head = part(all, k + 'H', () => [
      paintWhere(gs(c.c, 0, 1.38, 0.03, 0.47, 0.41, 0.41, 12, 9), (x, y, z) => (y > 1.56 && x > 0.08 ? c.p1 : y > 1.58 && x < -0.12 ? c.p2 : null)),
      gcone(c.p1, 0.3, 1.8, 0, 0.17, 0.3, 4, 0, PI / 4, -0.32), gcone(c.p2, -0.3, 1.8, 0, 0.17, 0.3, 4, 0, PI / 4, 0.32),
      gcone(c.ear, 0.295, 1.775, 0.045, 0.1, 0.2, 4, 0, PI / 4, -0.32), gcone(c.ear, -0.295, 1.775, 0.045, 0.1, 0.2, 4, 0, PI / 4, 0.32),
      gs(v === 3 ? '#fff6ea' : WHITE, 0.08, 1.27, 0.4, 0.1, 0.075, 0.07, 7, 5), gs(v === 3 ? '#fff6ea' : WHITE, -0.08, 1.27, 0.4, 0.1, 0.075, 0.07, 7, 5),
      gs('#ff8fa8', 0, 1.325, 0.445, 0.04, 0.03, 0.028, 5, 3),
      sweep([[0, 1.295, 0.465], [0.055, 1.235, 0.475], [0.12, 1.265, 0.45]], [0.01, 0.013, 0.008], INK, 4, 3), sweep([[0, 1.295, 0.465], [-0.055, 1.235, 0.475], [-0.12, 1.265, 0.45]], [0.01, 0.013, 0.008], INK, 4, 3),
      cheek(0.31, 1.26, 0.3, 0.085, 0.8), cheek(-0.31, 1.26, 0.3, 0.085, -0.8),
      ...[-1, 1].flatMap((s) => [-1, 1].map((i) => tube([s * 0.27, 1.285 + i * 0.025, 0.38], [s * 0.5, 1.295 + i * 0.07, 0.31], 0.006, c.line, 3))),
    ], [0, 1.04, 0]);
    const eyes = part(head, k + 'E', () => [...eye(0.19, 1.44, 0.325, 0.1, 0.3), ...eye(-0.19, 1.44, 0.325, 0.1, -0.3)], [0, 1.44, 0.325]);
    // the paw that beckons: raised beside its head, its pink pads towards whoever comes
    const arm = part(all, k + 'A', () => [
      sweep([[0.37, 0.96, 0.06], [0.54, 1.3, 0.1], [0.53, 1.62, 0.16]], [0.12, 0.105, 0.12], c.c, 7, 3),
      gs(c.c, 0.53, 1.67, 0.19, 0.135, 0.135, 0.115, 8, 6),
      gs('#ffb3c1', 0.53, 1.645, 0.3, 0.055, 0.05, 0.02, 6, 4), ...[-1, 0, 1].map((i) => gs('#ffb3c1', 0.53 + i * 0.068, 1.745 - Math.abs(i) * 0.022, 0.285, 0.028, 0.03, 0.02, 5, 3)),
    ], [0.38, 1.0, 0.06]);
    shadow(grp, 0.74 * sc, 0.66 * sc);
    u.r = 0.68 * sc; u.h = 1.95 * sc; u.size = sc;
    const live = alive(grp, u, { head, eyes, headYaw: 0.5 }, seed), ph = seed * 1.3;
    let wp = ph, fast = 0, fastK = 0;
    u.wave = function (secs) { fast = secs || 3; };
    u.hello = function () { u.wave(3); }; // her bell: it beckons faster
    u.update = function (dt, t) {
      fast = Math.max(0, fast - dt); fastK = damp(fastK, fast > 0 ? 1 : 0, 6, dt);
      wp += dt * (3.2 + fastK * 10);
      live(dt, t);
      arm.rotation.x = 0.06 + (0.5 + 0.5 * Math.sin(wp)) * (0.44 + fastK * 0.14);
      head.rotation.z += fastK * Math.sin(t * 9 + ph) * 0.08;
      all.position.y = fastK * Math.abs(Math.sin(t * 7 + ph)) * 0.07 * sc;
    };
  };

  const DEER = [{ c: '#dfa56e', d: '#c48a54', b: '#fff1dc' }, { c: '#e6b07c', d: '#cc965e', b: '#fff5e4' }, { c: '#d39862', d: '#b97e4a', b: '#ffefd8' }];
  /* a deer with white spots, 1.9 m to the tips of its ears (a stag has two small round antlers). It watches her
     (look()), and bow(): it bows twice, eyes closed, as the deer of Nara do.
     opts.fawn: a little one, 1.1 m, with a big head; it can cross the way like the game's cat:
     mode('walk' | 'sit') + userData.speed, turn(rad), bump() (it hops, it is not hurt) */
  MAKERS.deer = function (grp, u, o, rnd, seed) {
    const v = seed % DEER.length, c = DEER[v], fawn = !!o.fawn, stag = !fawn && (o.antlers === undefined ? seed % 3 === 2 : !!o.antlers), k = 'deer' + v + (stag ? 's' : ''), sc = sizeOf(o) * (fawn ? 0.6 : 1);
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const B = [0, 0.92, -0.06, 0.27, 0.3, 0.54]; // the barrel of its body: centre and radii
    const body = part(all, k + 'B', () => [
      paintWhere(gs(c.c, B[0], B[1], B[2], B[3], B[4], B[5], 10, 8), (x, y) => (y < 0.79 ? c.b : null)),
      gs(c.c, 0, 0.96, 0.3, 0.235, 0.275, 0.27, 9, 7), gs(c.b, 0, 0.86, 0.4, 0.17, 0.2, 0.17, 7, 5),
      gs(CREAM, 0, 0.97, -0.55, 0.2, 0.21, 0.09, 8, 5),
      // the spots: little white caps let into its back, the same on both sides
      ...[[0.75, 0.62], [1.35, 0.5], [1.95, 0.58], [2.5, 0.72], [1.05, 0.95], [1.65, 0.9], [2.25, 1.02], [0.45, 0.85]].flatMap(([az, el], i) => [-1, 1].map((s) => {
        const r = 0.05 + (i % 3) * 0.008, f = 1 - (0.62 * r) / 0.3;
        return gs(CREAM, B[0] + s * B[3] * Math.sin(el) * Math.sin(az) * f, B[1] + B[4] * Math.cos(el) * f, B[2] + B[5] * Math.sin(el) * Math.cos(az) * f, r, r, r, 6, 4);
      })),
    ]);
    const tail = part(all, k + 'T', () => [gs(c.d, 0, 1.04, -0.64, 0.075, 0.11, 0.06, 6, 4, 0.5), gs(WHITE, 0, 0.99, -0.67, 0.065, 0.1, 0.045, 6, 4, 0.5)], [0, 1.08, -0.58]);
    const leg = (x, z) => [gcyl(c.c, x, 0.56, z, 0.095, 0.055, 0.56, 6), gcyl(c.d, x, 0.2, z, 0.05, 0.042, 0.26, 5), gcyl('#6b5560', x, 0.045, z + 0.012, 0.05, 0.058, 0.09, 6)];
    const legsA = part(all, k + 'LA', () => [...leg(0.15, 0.3), ...leg(-0.15, -0.42)]), legsB = part(all, k + 'LB', () => [...leg(-0.15, 0.3), ...leg(0.15, -0.42)]);
    const neck = part(all, k + 'N', () => [sweep([[0, 1.0, 0.36], [0, 1.27, 0.5], [0, 1.5, 0.6]], [0.21, 0.155, 0.135], (uu, a) => (Math.sin(a) < -0.5 ? c.b : c.c), 8, 3)], [0, 1.0, 0.36]);
    const head = part(neck, k + 'H', () => {
      const parts = [
        gs(c.c, 0, 1.62, 0.66, 0.185, 0.18, 0.21, 10, 8),
        gs(c.b, 0, 1.545, 0.845, 0.115, 0.1, 0.135, 8, 6),
        gs(INK, 0, 1.585, 0.965, 0.048, 0.036, 0.032, 6, 4),
        smileOn(0, 1.545, 0.845, 0.115, 0.1, 0.135, 0.85, 0.5, 0.012),
        cheek(0.165, 1.54, 0.77, 0.055, 1.05), cheek(-0.165, 1.54, 0.77, 0.055, -1.05),
        ...[-1, 1].flatMap((s) => [gs(c.c, s * 0.225, 1.77, 0.56, 0.07, 0.15, 0.04, 6, 5, -0.25, s * -0.85), gs('#ffd9dc', s * 0.232, 1.772, 0.582, 0.04, 0.105, 0.02, 5, 4, -0.25, s * -0.85)]),
      ];
      if (stag) [-1, 1].forEach((s) => parts.push(
        sweep([[s * 0.09, 1.76, 0.6], [s * 0.15, 1.95, 0.56], [s * 0.24, 2.1, 0.58]], [0.03, 0.026, 0.024], '#f1dfbc', 5, 3), gs('#f1dfbc', s * 0.25, 2.115, 0.582, 0.032, 0.032, 0.032, 5, 4),
        sweep([[s * 0.14, 1.92, 0.565], [s * 0.12, 2.02, 0.66]], [0.024, 0.022], '#f1dfbc', 5, 2), gs('#f1dfbc', s * 0.118, 2.03, 0.668, 0.028, 0.028, 0.028, 5, 4)));
      return parts;
    }, [0, 1.5, 0.6]);
    const eyes = part(head, k + 'E', () => [...eye(0.122, 1.655, 0.765, 0.07, 0.75), ...eye(-0.122, 1.655, 0.765, 0.07, -0.75)], [0, 1.655, 0.765]);
    if (fawn) head.scale.setScalar(1.28); // a little one has a big head
    shadow(grp, 0.42 * sc, 0.85 * sc);
    u.r = 0.5 * sc; u.h = (stag ? 2.15 : 1.92) * sc * (fawn ? 1.12 : 1); u.size = sc; u.speed = 1.9;
    const live = alive(grp, u, { head, eyes, headYaw: 0.9, at: [0, 1.6, 0.6] }, seed), ph = seed * 1.9;
    let bt = -1, md = 'sit', wph = ph, amp = 0, hopT = 0;
    u.bow = function () { if (bt < 0) bt = 0; };
    u.hello = u.bow; // her bell: it bows to her
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.turn = function (rad) { all.rotation.y = rad; };
    u.bump = function () { hopT = 0.8; u.bumped = true; };
    u.hop = function () { hopT = 0.8; }; // (the land kit: a crossing animal hops out of her way)
    u.update = function (dt, t) {
      let bow = 0;
      if (bt >= 0) { bt += dt; const kk = bt / 2.3; if (kk >= 1) bt = -1; else bow = Math.pow(Math.sin(kk * TAU), 2) * (kk < 0.5 ? 1 : 0.8); }
      live(dt, t, -bow * 0.45, bow > 0.35);
      neck.rotation.x = bow * 0.95 + Math.sin(t * 0.8 + ph) * 0.03;
      body.rotation.x = bow * 0.05;
      tail.rotation.z = Math.sin(t * 9 + ph) * ((t * 0.21 + ph) % 1 > 0.7 ? 0.5 : 0.04); // now and then it flicks its tail
      amp = damp(amp, md === 'walk' ? 1 : 0, 8, dt);
      if (md === 'walk') wph += dt * u.speed * 6.5;
      const a = Math.sin(wph) * amp, b = Math.cos(wph) * amp;
      legsA.position.set(0, Math.max(0, b) * 0.06, a * 0.12); legsB.position.set(0, Math.max(0, -b) * 0.06, -a * 0.12);
      hopT = Math.max(0, hopT - dt);
      all.position.y = (Math.abs(a) * 0.02 + Math.abs(Math.sin(hopT * 9)) * hopT * 0.5) * sc;
    };
  };

  const KOI = [
    { c: '#ffffff', p: ['#ff7f3f', '#ff9a4d'], f: '#ffe1cc' },   // white and orange
    { c: '#ffc23f', p: ['#ffd76a', '#ffb02e'], f: '#ffe9a6' },   // gold
    { c: '#ffffff', p: ['#ff5f57', '#3d3548'], f: '#ffd9d6' },   // white, red and black
    { c: '#ff8a4d', p: ['#ffffff', '#ffb27a'], f: '#ffe1cc' },   // orange and white
  ];
  /* a koi, 1.1 m long (a big one, so that she sees it). The origin is on the water: it swims a small round just
     under the surface and jumps by itself now and then; jump(): it jumps now. opts.r = how wide its round is (1.2) */
  MAKERS.koi = function (grp, u, o, rnd, seed) {
    const v = seed % KOI.length, c = KOI[v], sc = sizeOf(o), R = o.r === undefined ? 1.2 : o.r;
    const swim = new T.Group(), fish = new T.Group();
    fish.scale.setScalar(sc); swim.add(fish); grp.add(swim);
    fish.userData.pivot = [0, 0, 0];
    const patch = (uu, a) => { const n = Math.sin(uu * 9 + v * 2.1) + Math.sin(a * 2 + uu * 5 + v) * 0.8; return uu < 0.1 ? c.c : n > 0.75 ? c.p[0] : n < -1.0 ? c.p[1] : c.c; };
    const body = part(fish, 'koi' + v, () => {
      const g = sweep([[0, 0, 0.55], [0, 0.01, 0.36], [0, 0.02, 0.1], [0, 0.01, -0.2], [0, 0, -0.42]], [0.07, 0.15, 0.17, 0.12, 0.05], patch, 8, 3);
      g.scale(0.72, 1, 1); // a fish is taller than it is wide
      const S = soup();
      S.tri([0, 0.17, 0.2], [0, 0.26, -0.02], [0, 0.13, -0.2], c.f, 2);                                             // the fin on its back
      [-1, 1].forEach((s) => S.tri([s * 0.1, -0.04, 0.28], [s * 0.34, -0.1, 0.12], [s * 0.1, -0.06, 0.12], c.f, 2));   // the two at its sides
      return [g, S.geo(), ...[-1, 1].flatMap((s) => [gs(WHITE, s * 0.085, 0.045, 0.43, 0.036, 0.04, 0.036, 6, 4), gs(INK, s * 0.105, 0.048, 0.44, 0.022, 0.026, 0.024, 5, 4), gs(BLUSH, s * 0.09, -0.02, 0.4, 0.03, 0.022, 0.03, 5, 3)]),
        sweep([[-0.035, -0.035, 0.585], [0, -0.05, 0.6], [0.035, -0.035, 0.585]], [0.008, 0.01, 0.008], INK, 4, 2)];
    });
    const tailFin = part(fish, 'koiT' + v, () => { const S = soup(); S.tri([0, 0, -0.4], [0, 0.22, -0.72], [0, 0.02, -0.6], c.f, 2).tri([0, 0, -0.4], [0, -0.2, -0.7], [0, 0.02, -0.6], c.f, 2); return [S.geo()]; }, [0, 0, -0.4]);
    const ring = new T.Mesh(geo('ripple', () => new T.RingGeometry(0.5, 0.58, 18)), new T.MeshBasicMaterial({ color: '#f0fbff', transparent: true, opacity: 0.55, depthWrite: false }));
    ring.rotation.x = -PI / 2; ring.position.y = 0.04; ring.renderOrder = 1; ring.visible = false; grp.add(ring);
    const drops = new T.Mesh(geo('koiDrops', () => { const parts = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; parts.push(gs(i % 2 ? '#d6f3ff' : WHITE, Math.cos(a) * 0.3, (i % 3) * 0.1, Math.sin(a) * 0.3, 0.035, 0.05, 0.035, 5, 3)); } return K.merge(parts); }), K.vmat());
    drops.visible = false; grp.add(drops);
    u.r = (R + 0.6) * sc; u.h = 1.4 * sc; u.size = sc;
    const ph = seed * 2.3, every = 4.5 + (seed % 4) * 1.1;
    let jt = -1, ang = ph, next = 1 + (seed % 5) * 0.9, rt = -1, wet = 0;
    u.jump = function () { if (jt < 0) { jt = 0; wet = 0; } };
    u.update = function (dt, t) {
      next -= dt;
      if (next <= 0) { next = every; u.jump(); }
      const air = jt >= 0;
      ang += dt * (air ? 1.5 : 0.55);
      const x = Math.cos(ang) * R, z = -Math.sin(ang) * R;
      swim.position.set(x, 0, z); swim.rotation.y = ang + PI; // it swims along the tangent of its round
      if (air) {
        jt += dt;
        const kk = jt / 1.0, y = Math.sin(Math.min(1, kk) * PI) * 0.95 - 0.08;
        fish.position.y = y * sc; fish.rotation.x = -Math.cos(Math.min(1, kk) * PI) * 1.05;
        if (wet < (kk >= 0.92 ? 2 : 1)) { wet++; rt = 0; ring.position.x = x; ring.position.z = z; drops.position.set(x, 0, z); } // a splash where it leaves the water, and one where it lands
        if (kk >= 1) { jt = -1; fish.rotation.x = 0; }
      } else fish.position.y = (-0.1 + Math.sin(t * 1.3 + ph) * 0.03) * sc;
      body.rotation.y = Math.sin(t * (air ? 16 : 7) + ph) * 0.1; tailFin.rotation.y = Math.sin(t * (air ? 16 : 7) + ph - 1) * 0.6;
      if (rt >= 0) {
        rt += dt;
        const q = rt / 0.8;
        ring.visible = drops.visible = q < 1;
        ring.scale.setScalar((0.5 + q * 1.4) * sc); ring.material.opacity = 0.55 * (1 - q);
        drops.scale.setScalar((0.6 + q * 1.3) * sc); drops.position.y = 4 * q * (1 - q) * 0.5 * sc;
        if (q >= 1) rt = -1;
      }
    };
  };

  /* =====================================================================================
     the landmarks: each one a single merged mesh that stands still
     ===================================================================================== */
  /* a tea house, 11 m wide and 6.6 m high: a wooden floor with a veranda, paper screens, a thatched roof with deep
     eaves; in front of it a red parasol over a bench with tea and dumplings. The door looks along +Z */
  MAKERS.teahouse = function (grp, u, o) {
    const sc = sizeOf(o);
    const m = new T.Mesh(geo('teahouse', () => {
      const S = soup(), parts = [gbox(WOOD_D, 0, 0.5, 0, 9.0, 0.14, 6.0), gbox(WOOD, 0, 0.63, 0, 9.3, 0.14, 6.3), gbox(PLASTER, 0, 2.05, -0.75, 7.0, 2.7, 4.3), gbox(WOOD_D, 0, 3.3, 1.42, 7.3, 0.22, 0.22)];
      [-4.2, -1.4, 1.4, 4.2].forEach((x) => [-2.7, 0, 2.7].forEach((z) => parts.push(gbox(STONE_D, x, 0.22, z, 0.5, 0.44, 0.5))));
      for (let i = 0; i < 6; i++) parts.push(gbox(i % 2 ? WOOD_L : '#cfa274', -3.85 + i * 1.54, 0.705, 2.28, 1.5, 0.014, 1.6)); // the boards of the veranda
      [[-3.5, 1.4], [3.5, 1.4], [-3.5, -2.9], [3.5, -2.9], [-1.17, 1.4], [1.17, 1.4]].forEach(([x, z]) => parts.push(gbox(WOOD_D, x, 2.05, z, 0.24, 2.7, 0.24)));
      [-4.4, -1.5, 1.5, 4.4].forEach((x) => parts.push(gbox(WOOD_D, x, 2.05, 2.92, 0.18, 2.7, 0.18)));
      // paper screens with their wooden lattice on both sides of the door; the door is open, a short blue curtain hangs in it
      [-1, 1].forEach((s) => {
        const x = s * 2.33;
        parts.push(gbox(PAPER, x, 1.95, 1.42, 2.1, 2.3, 0.05));
        for (let j = -1; j <= 1; j++) parts.push(gbox(WOOD, x + j * 0.525, 1.95, 1.455, 0.045, 2.3, 0.03));
        for (let j = 0; j < 5; j++) parts.push(gbox(WOOD, x, 0.9 + j * 0.52, 1.455, 2.1, 0.04, 0.03));
      });
      parts.push(gbox('#9a7560', 0, 1.95, 1.4, 2.12, 2.3, 0.05), gbox('#f3e2bd', 0, 0.82, 1.2, 1.9, 0.05, 0.5));
      [-0.7, 0, 0.7].forEach((x) => parts.push(gbox('#4f72c4', x, 2.72, 1.5, 0.66, 0.8, 0.03), K.g(new T.CircleGeometry(0.17, 10), WHITE, x, 2.72, 1.52)));
      // a round window in each side wall
      [-1, 1].forEach((s) => parts.push(K.g(new T.CircleGeometry(0.8, 14), PAPER, s * 3.52, 2.1, -0.9, 0, s * PI / 2, 0), K.g(new T.TorusGeometry(0.8, 0.07, 4, 14), WOOD_D, s * 3.52, 2.1, -0.9, 0, PI / 2, 0),
        gbox(WOOD, s * 3.54, 2.1, -0.9, 0.03, 1.55, 0.05), gbox(WOOD, s * 3.54, 2.3, -0.9, 0.03, 0.05, 1.5), gbox(WOOD, s * 3.54, 1.8, -0.9, 0.03, 0.05, 1.4)));
      roof(S, rect(5.5, 4.2, 0, 0.1), 3.45, 2.6, [0.5, 0.05], { cols: ['#c7a45e', '#d6b672', '#e2c686'], edge: '#ad8a4a', under: WOOD_L, wall: [0.66, 0.5], lift: 0.6, thick: 0.3, cz: 0.1 });
      parts.push(gbox(WOOD_D, 0, 6.06, 0.1, 6.0, 0.28, 0.55));
      for (let i = 0; i < 5; i++) parts.push(gbox(WOOD, -2.4 + i * 1.2, 6.2, 0.1, 0.24, 0.2, 1.1));
      // outside: the parasol, the bench with its red cloth, a tray with a bowl of green tea and a plate of dumplings
      const px = 2.9, pz = 5.1;
      parts.push(gcyl(WOOD_D, px, 1.55, pz, 0.05, 0.05, 3.1, 5), K.g(new T.ConeGeometry(2.0, 0.62, 12, 1, true), '#e9483c', px, 3.05, pz), K.g(new T.ConeGeometry(2.0, 0.62, 12, 1, true), '#f6705c', px, 3.03, pz, 0, 0, 0, 0.99, -1, 0.99),
        K.g(new T.TorusGeometry(2.0, 0.035, 3, 12), CREAM, px, 2.74, pz, PI / 2, 0, 0), gs(GOLD, px, 3.4, pz, 0.07, 0.1, 0.07, 5, 4),
        gbox('#e9483c', px - 0.5, 0.5, pz - 0.6, 2.3, 0.1, 0.95), gbox('#f6705c', px - 0.5, 0.56, pz - 0.6, 2.1, 0.03, 0.8),
        gbox(WOOD_D, px - 0.5, 0.63, pz - 0.6, 0.7, 0.04, 0.46), gcyl('#f7f2e6', px - 0.68, 0.71, pz - 0.6, 0.1, 0.075, 0.12, 8), gcyl('#9ccf7a', px - 0.68, 0.765, pz - 0.6, 0.085, 0.085, 0.012, 8),
        gcyl('#f7f2e6', px - 0.34, 0.66, pz - 0.6, 0.15, 0.12, 0.03, 8), gs('#ffb3cf', px - 0.4, 0.72, pz - 0.6, 0.045), gs('#fffaf0', px - 0.33, 0.72, pz - 0.57, 0.045), gs('#b9e08a', px - 0.27, 0.72, pz - 0.62, 0.045));
      [[-1.5, -1], [-1.5, 1], [0.5, -1], [0.5, 1]].forEach(([dx, dz]) => parts.push(gbox(WOOD_D, px + dx, 0.24, pz - 0.6 + dz * 0.36, 0.1, 0.48, 0.1)));
      parts.push(gcyl(STONE, 0, 0.14, 3.7, 0.8, 0.9, 0.28, 7), gcyl(STONE_D, 0.3, 0.1, 5.0, 0.6, 0.68, 0.2, 7));
      chochin(parts, -1.42, 3.22, 1.75, CHOCHIN[0]);
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 6.4 * sc, 5 * sc, 0.2);
    u.r = 6 * sc; u.h = 6.6 * sc; u.size = sc;
  };

  /* a five-storey pagoda, 24 m to the tip of its spire: red posts and white walls, five grey roofs that turn up
     at the corners, nine golden rings on top. opts.floors (5) */
  MAKERS.pagoda = function (grp, u, o) {
    const sc = sizeOf(o), floors = o.floors || 5;
    let top = 0;
    const m = new T.Mesh(geo('pagoda' + floors, () => {
      const S = soup(), red = VERMILION[0], parts = [gbox(STONE_D, 0, 0.25, 0, 10, 0.5, 10), gbox(STONE, 0, 0.7, 0, 8.6, 0.4, 8.6), gbox(STONE, 0, 0.35, 5.2, 2.6, 0.7, 1.2)];
      let y = 0.9;
      for (let i = 0; i < floors; i++) {
        const b = 2.7 - i * 0.3, hgt = i ? 2.0 : 2.9, e = b + 2.5 - i * 0.14, last = i + 1 === floors, k = last ? 0.03 : (b + 0.75) / e;
        parts.push(gbox(PLASTER, 0, y + hgt / 2, 0, b * 2, hgt, b * 2));
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c]) => parts.push(gbox(red, a * b, y + hgt / 2, c * b, 0.32, hgt, 0.32)));
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([a, c]) => {
          const w = b * 2 + 0.3;
          parts.push(gbox(red, a * b, y + hgt - 0.16, c * b, a ? 0.24 : w, 0.32, a ? w : 0.24), gbox(red, a * b, y + 0.13, c * b, a ? 0.24 : w, 0.26, a ? w : 0.24));
          // a red door with golden studs at the bottom, green lattice windows above
          const dw = i ? b * 0.74 : 1.6, dh = i ? hgt * 0.42 : 2.1, dy = y + (i ? hgt * 0.5 : 1.3);
          parts.push(gbox(i ? '#7fb89c' : '#c24a34', a * (b + 0.03), dy, c * (b + 0.03), a ? 0.06 : dw, dh, a ? dw : 0.06));
          if (!i) [-0.4, 0.4].forEach((d) => parts.push(gs(GOLD, a ? a * (b + 0.08) : d, dy, c ? c * (b + 0.08) : d, 0.09, 0.09, 0.09, 5, 3)));
          if (i) parts.push(gbox(red, a * (b + 0.62), y + 0.6, c * (b + 0.62), a ? 0.09 : (b + 0.62) * 2, 0.09, a ? (b + 0.62) * 2 : 0.09), gbox(red, a * (b + 0.62), y + 0.3, c * (b + 0.62), a ? 0.06 : (b + 0.62) * 2, 0.06, a ? (b + 0.62) * 2 : 0.06)); // the rail of the gallery
        });
        roof(S, rect(e, e), y + hgt - 0.02, last ? 2.7 : 1.07, [k, k], { cols: [TILE_L, TILE, TILE_D], edge: CREAM, under: '#dd5a40', wall: [b / e, b / e], lift: 0.8 - i * 0.06, thick: 0.2 });
        y += hgt + 1.05;
      }
      const ys = y + 1.6; // the top of the last roof
      parts.push(gcyl(TILE_D, 0, ys + 0.2, 0, 0.3, 0.55, 0.6, 8), gcyl(GOLD, 0, ys + 2.5, 0, 0.05, 0.08, 4.4, 5), gs(GOLD, 0, ys + 4.8, 0, 0.2, 0.28, 0.2, 7, 5), gs(GOLD, 0, ys + 4.3, 0, 0.3, 0.14, 0.3, 7, 4));
      for (let j = 0; j < 7; j++) parts.push(gcyl(GOLD, 0, ys + 0.95 + j * 0.44, 0, 0.4 - j * 0.04, 0.4 - j * 0.04, 0.1, 8));
      parts.push(S.geo());
      top = ys + 5.1;
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 6 * sc, 6 * sc, 0.2);
    u.r = 5.4 * sc; u.h = (0.9 + 3.95 + (floors - 1) * 3.05 + 6.7) * sc; u.size = sc;
  };

  /* a castle: white walls on a base of big stones, four storeys of curved grey roofs with little gables, two
     golden fish on the ridge. 22 m wide, 26 m high. Its front looks along +Z */
  MAKERS.castle = function (grp, u, o) {
    const sc = sizeOf(o);
    const m = new T.Mesh(geo('castle', () => {
      const S = soup(), parts = [], r = K.rng(1603), stones = ['#cbc4b6', '#bfb8aa', '#d5cfc1', '#b5afa1', '#c6beb0'];
      // the base: its walls lean in and curve; every block a shade of its own
      const BASE = [[11, 9.2, 0], [9.9, 8.1, 2.4], [9.3, 7.5, 4.6], [9.0, 7.2, 6.4]];
      for (let j = 0; j + 1 < BASE.length; j++) {
        const A = rect(BASE[j][0], BASE[j][1]), Bq = rect(BASE[j + 1][0], BASE[j + 1][1]), y0 = BASE[j][2], y1 = BASE[j + 1][2];
        for (let s = 0; s < 4; s++) for (let q = 0; q < 6; q++) {
          const at = (Pp, t) => [Pp[s][0] + (Pp[(s + 1) % 4][0] - Pp[s][0]) * t, Pp[s][1] + (Pp[(s + 1) % 4][1] - Pp[s][1]) * t], t0 = (q + (j % 2) * 0.5) / 6, t1 = Math.min(1, (q + 1 + (j % 2) * 0.5) / 6);
          const a = at(A, Math.min(1, t0)), b = at(A, t1), c = at(Bq, t1), d = at(Bq, Math.min(1, t0));
          S.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], stones[Math.floor(r() * 5)], [a[0] + b[0], 0.4, a[1] + b[1]]);
          if (q === 0 && j % 2) { const a0 = at(A, 0), d0 = at(Bq, 0); S.quad([a0[0], y0, a0[1]], [a[0], y0, a[1]], [d[0], y1, d[1]], [d0[0], y1, d0[1]], stones[Math.floor(r() * 5)], [a[0] + a0[0], 0.4, a[1] + a0[1]]); }
        }
      }
      S.quad([-9, 6.4, -7.2], [9, 6.4, -7.2], [9, 6.4, 7.2], [-9, 6.4, 7.2], STONE, UPV);
      // a dormer with a little roof of its own, sitting on a slope: w wide, h high, looking along dz or dx
      const gable = (cx, y0, cz, dx, dz, w, h, deep) => {
        const side = (t, up, back) => [cx + (dz ? t * w / 2 : -dx * back), y0 + up, cz + (dx ? t * w / 2 : -dz * back)];
        const L = side(-1, 0, 0), R = side(1, 0, 0), A = side(0, h, 0), Lb = side(-1, 0, deep), Rb = side(1, 0, deep), Ab = side(0, h, deep);
        S.tri(side(-0.78, 0.06, -0.05), side(0.78, 0.06, -0.05), side(0, h * 0.74, -0.05), PLASTER, [dx, 0, dz]);
        S.tri(L, R, A, WHITE, [dx, 0, dz]).quad(L, A, Ab, Lb, TILE, UPV).quad(R, A, Ab, Rb, TILE_L, UPV);
      };
      const TIERS = [[8.0, 6.3, 3.4, 1.9, 1.5], [6.6, 5.0, 3.0, 1.7, 1.4], [5.2, 3.8, 2.8, 1.6, 1.3], [3.9, 2.8, 2.6, 1.6, 3.0]]; // half width, half depth, the height of the wall, how far the eave stands out, how high the roof rises
      let y = 6.4;
      TIERS.forEach(([hx, hz, wh, out, rise], i) => {
        const nxt = TIERS[i + 1];
        parts.push(gbox(PLASTER, 0, y + wh / 2, 0, hx * 2, wh, hz * 2), gbox('#e6dfcf', 0, y + 0.22, 0, hx * 2 + 0.12, 0.44, hz * 2 + 0.12));
        const win = (x, z, ax) => { const hw = 0.3, a = [x - (ax ? 0 : hw), y + wh * 0.42, z - (ax ? hw : 0)], b = [x + (ax ? 0 : hw), y + wh * 0.42, z + (ax ? hw : 0)]; S.quad(a, b, [b[0], y + wh * 0.72, b[2]], [a[0], y + wh * 0.72, a[2]], TILE_D, [ax ? x : 0, 0, ax ? 0 : z]); };
        for (let q = 0, n = Math.round(hx * 0.9); q < n; q++) { const x = (q + 0.5 - n / 2) * (hx * 1.7 / n); win(x, hz + 0.03, false); win(x, -hz - 0.03, false); }
        for (let q = 0, n = Math.round(hz * 0.9); q < n; q++) { const z = (q + 0.5 - n / 2) * (hz * 1.7 / n); win(hx + 0.03, z, true); win(-hx - 0.03, z, true); }
        if (nxt) {
          roof(S, rect(hx + out, hz + out), y + wh, rise, [(nxt[0] + 0.12) / (hx + out), (nxt[1] + 0.12) / (hz + out)], { cols: [TILE_L, TILE, TILE_D], edge: WHITE, under: PLASTER, wall: [hx / (hx + out), hz / (hz + out)], lift: 0.75, thick: 0.24 });
          if (i === 0) [-1, 1].forEach((s) => { gable(-3.2, y + wh + 0.2, s * (hz + out - 0.5), 0, s, 3.4, 1.9, 2.0); gable(3.2, y + wh + 0.2, s * (hz + out - 0.5), 0, s, 3.4, 1.9, 2.0); });
          if (i === 1) [-1, 1].forEach((s) => { gable(0, y + wh + 0.2, s * (hz + out - 0.5), 0, s, 4.4, 2.2, 2.0); gable(s * (hx + out - 0.5), y + wh + 0.2, 0, s, 0, 3.4, 1.9, 2.0); });
          if (i === 2) [-1, 1].forEach((s) => gable(s * (hx + out - 0.45), y + wh + 0.2, 0, s, 0, 3.0, 1.7, 1.8));
        } else {
          roof(S, rect(hx + out, hz + out), y + wh, rise, [0.5, 0.03], { cols: [TILE_L, TILE, TILE_D], edge: WHITE, under: PLASTER, wall: [hx / (hx + out), hz / (hz + out)], lift: 0.85, thick: 0.24 });
          parts.push(gbox(TILE_D, 0, y + wh + rise + 0.1, 0, (hx + out) + 0.3, 0.3, 0.4));
          [-1, 1].forEach((s) => parts.push(sweep([[s * 2.7, y + wh + rise + 0.2, 0], [s * 2.95, y + wh + rise + 0.75, 0], [s * 2.55, y + wh + rise + 1.25, 0]], [0.24, 0.17, 0.05], GOLD, 6, 3), gs(GOLD, s * 2.4, y + wh + rise + 1.3, 0, 0.16, 0.07, 0.2, 5, 3)));
        }
        y += wh + rise;
      });
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 12 * sc, 10 * sc, 0.2);
    u.r = 11 * sc; u.h = 26.6 * sc; u.size = sc;
  };

  /* the red bridge with its high back: she rides over it along z. Its deck follows opts.ys (heights along the span,
     from one end to the other: give it the heights of the way itself) or a round arch of opts.rise (1.8).
     opts.span (28), opts.w (6.8 between the rails), opts.deck: false = only rails, posts and piles.
     userData.deckY(z) = how high the planks are at z */
  MAKERS.bridge = function (grp, u, o) {
    const span = o.span || 28, w = o.w || 6.8, rise = o.rise === undefined ? 1.8 : o.rise, N = Math.max(6, Math.round(span / 2.3)), L = span / N, ys = o.ys || null;
    const yAt = (z) => { const f = clamp(z / span + 0.5, 0, 1); if (!ys) return rise * 4 * f * (1 - f); const q = f * (ys.length - 1), i = Math.min(ys.length - 2, Math.floor(q)); return ys[i] + (ys[i + 1] - ys[i]) * (q - i); };
    const red = VERMILION[0], bronze = '#7a6e8c', parts = [];
    const beam = (x, ya, yb, z, bw, bh, col) => gbox(col, x, (ya + yb) / 2, z + L / 2, bw, bh, Math.hypot(L, yb - ya) + 0.02, -Math.atan2(yb - ya, L), 0, 0); // from one post to the next
    for (let i = 0; i < N; i++) {
      const z0 = -span / 2 + i * L, y0 = yAt(z0), y1 = yAt(z0 + L);
      if (o.deck !== false) parts.push(beam(0, y0 - 0.07, y1 - 0.07, z0, w, 0.1, i % 2 ? WOOD_L : '#cfa274'));
      [-1, 1].forEach((s) => parts.push(beam(s * (w / 2 + 0.04), y0 - 0.24, y1 - 0.24, z0, 0.22, 0.46, red), beam(s * w / 2, y0 + 1.14, y1 + 1.14, z0, 0.17, 0.15, red), beam(s * w / 2, y0 + 0.6, y1 + 0.6, z0, 0.08, 0.09, red)));
    }
    for (let i = 0; i <= N; i++) {
      const z = -span / 2 + i * L, y = yAt(z), big = i === 0 || i === N;
      [-1, 1].forEach((s) => {
        const x = s * w / 2, h = big ? 1.55 : 1.24, t = big ? 0.32 : 0.19;
        parts.push(gbox(red, x, y + h / 2 - 0.1, z, t, h + 0.2, t));
        if (big || i % 2 === 0) parts.push(gcyl(SOOT, x, y + h + 0.05, z, t * 0.55, t * 0.75, 0.1, 6), gs(bronze, x, y + h + 0.26, z, t * 0.6, t * 0.62, t * 0.6, 6, 4), gcone(bronze, x, y + h + 0.5, z, t * 0.24, t * 0.6, 5)); // the onion on the post
      });
    }
    const piers = Math.max(1, Math.round(span / 9) - 1); // pairs of piles standing in the water, a beam across each pair
    for (let i = 1; i <= piers; i++) {
      const z = -span / 2 + (i * span) / (piers + 1), y = yAt(z);
      [-1, 1].forEach((s) => parts.push(gcyl(red, s * (w / 2 - 0.5), (y - 0.3 - 2.2) / 2, z, 0.2, 0.22, y - 0.3 + 2.2, 6, 0, 0, 0, true)));
      parts.push(gbox(red, 0, y - 0.55, z, w + 0.5, 0.24, 0.26));
    }
    [-1, 1].forEach((s) => parts.push(gbox(STONE, 0, yAt(s * span / 2) - 0.85, s * (span / 2 + 0.35), w + 1.4, 1.6, 1.3))); // a stone footing at each end
    grp.add(new T.Mesh(K.merge(parts), K.vmat()));
    u.r = span / 2; u.h = Math.max(yAt(0), 0) + 2.2; u.span = span; u.w = w; u.deckY = yAt;
  };

  /* a post of a red bridge with a bronze onion on top (giboshi), 1.75 m: for the corners of a bridge the land kit draws */
  MAKERS.giboshi = function (grp, u, o) {
    grp.add(new T.Mesh(geo('giboshi', () => K.merge([
      gbox(VERMILION[0], 0, 0.75, 0, 0.32, 1.5, 0.32), gcyl(SOOT, 0, 1.53, 0, 0.17, 0.22, 0.1, 6),
      gs('#7a6e8c', 0, 1.66, 0, 0.19, 0.2, 0.19, 7, 5), gcone('#7a6e8c', 0, 1.84, 0, 0.08, 0.2, 6), gs(GOLD, 0, 1.95, 0, 0.04, 0.04, 0.04, 4, 3),
    ])), K.vmat()));
    u.r = 0.25; u.h = 1.98;
  };

  /* the mountain with its cap of snow, for the horizon: 1 240 m across and 300 m high unless opts.r / opts.h say
     otherwise. It is not dimmed by the mist of the place (it would vanish), its foot is already the colour of haze */
  MAKERS.fuji = function (grp, u, o) {
    const R = o.r || 620, H = o.h || 300;
    const m = new T.Mesh(geo('fuji', () => {
      const S = soup(), SEG = 28, PROF = [[1, 0], [0.8, 0.07], [0.6, 0.18], [0.44, 0.31], [0.31, 0.46], [0.21, 0.62], [0.14, 0.78], [0.1, 0.9], [0.08, 1], [0.045, 0.95]];
      const q = K.rng(3776), jag = [], c = new T.Color(), lo = new T.Color('#c3d2f2'), hi = new T.Color('#7e8fd6');
      for (let i = 0; i < SEG; i++) jag.push(0.55 + 0.16 * q() + 0.05 * Math.sin(i * 0.9));
      const pt = (i, j) => { const a = ((i % SEG) / SEG) * TAU, p = PROF[j], w = 1 + (j > 0 && j < 8 ? 0.045 * Math.sin((i % SEG) * 2.4 + j * 1.3) : 0); return [Math.cos(a) * p[0] * w, p[1] + (j === 8 ? 0.014 * Math.sin((i % SEG) * 1.8) : 0), Math.sin(a) * p[0] * w]; };
      for (let j = 0; j + 1 < PROF.length; j++) for (let i = 0; i < SEG; i++) {
        const a = pt(i, j), b = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1), out = j === 8 ? UPV : [a[0] + b[0], 0.6, a[2] + b[2]];
        const rock = '#' + c.copy(lo).lerp(hi, clamp(((PROF[j][1] + PROF[j + 1][1]) / 2) / 0.55, 0, 1)).getHexString(), white = (i + j) % 2 ? '#ffffff' : '#f1f5ff';
        // the edge of the snow is a row of teeth: where it crosses a band, only the upper triangle is white
        S.tri(a, b, d, PROF[j][1] >= jag[i] ? white : rock, out).tri(a, d, e, PROF[j + 1][1] > jag[i] ? white : rock, out);
      }
      for (let i = 0; i < SEG; i++) S.tri([0, 0.95, 0], pt(i, 9), pt(i + 1, 9), '#e6ecfb', UPV);
      return S.geo();
    }), farMat());
    m.scale.set(R, H, R); grp.add(m);
    u.r = R; u.h = H;
  };

  const CARP = [['#45416a', '#625e8c'], ['#f2583a', '#ff8d70'], ['#4f8fe0', '#82b6f2'], ['#ff8fc0', '#ffbddb'], ['#63c98a', '#98e0b2']];
  /* one carp of cloth blowing out along +x from (x0, y, 0): a tube with scales, a round eye, a forked tail */
  function carp(S, parts, x0, y, len, c) {
    const NS = 6, SEG = 8, rad = (f) => len * (0.115 - 0.06 * f), cy = (f) => y - len * 0.13 * f * f;
    const P = (j, i) => { const f = j / NS, a = (i / SEG) * TAU; return [x0 + f * len, cy(f) + Math.cos(a) * rad(f), Math.sin(a) * rad(f) * 0.8]; };
    for (let j = 0; j < NS; j++) for (let i = 0; i < SEG; i++) {
      const belly = i >= 3 && i <= 4, col = j === 0 ? WHITE : belly ? tint(c[1], '#ffffff', 0.55) : (i + j) % 2 ? c[0] : c[1];
      S.quad(P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i), col, [0, Math.cos(((i + 0.5) / SEG) * TAU), Math.sin(((i + 0.5) / SEG) * TAU)]);
    }
    const xe = x0 + len, ye = cy(1), re = rad(1);
    S.tri([xe, ye + re, 0], [xe + len * 0.2, ye + re * 2.6, 0], [xe + len * 0.07, ye, 0], c[0], 2).tri([xe, ye - re, 0], [xe + len * 0.2, ye - re * 2.6, 0], [xe + len * 0.07, ye, 0], c[0], 2);
    parts.push(K.g(new T.CircleGeometry(rad(0), 8), '#e2647c', x0 + 0.01, y, 0, 0, -PI / 2, 0, 0.8, 1, 1), K.g(new T.TorusGeometry(rad(0), len * 0.012, 4, 8), WHITE, x0, y, 0, 0, PI / 2, 0, 1, 1, 0.8));
    [-1, 1].forEach((s) => parts.push(K.g(new T.CircleGeometry(rad(0.1) * 0.5, 9), WHITE, x0 + len * 0.1, cy(0.1) + rad(0.1) * 0.25, s * (rad(0.1) * 0.8 + 0.012), 0, s > 0 ? 0 : PI, 0),
      K.g(new T.CircleGeometry(rad(0.1) * 0.28, 8), INK, x0 + len * 0.1 - 0.01, cy(0.1) + rad(0.1) * 0.25, s * (rad(0.1) * 0.8 + 0.024), 0, s > 0 ? 0 : PI, 0)));
  }
  /* carp streamers on a pole, 9 m tall (opts.h): ribbons of five colours on top, then opts.n carp (4), the biggest
     highest. They blow out along +x and ripple; the wheel on top spins. One draw for all the cloth */
  MAKERS.koinobori = function (grp, u, o, rnd, seed) {
    const H = o.h || 9, n = o.n || 4, sc = sizeOf(o), all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const cloth = new T.Mesh(geo('koinobori' + [H, n, seed % CARP.length].join('|'), () => {
      const S = soup(), parts = [gcyl(WHITE, 0, H / 2, 0, 0.07, 0.11, H, 6), gcyl(STONE_D, 0, 0.2, 0, 0.3, 0.38, 0.4, 7), gs(GOLD, 0, H + 0.12, 0, 0.17, 0.17, 0.17, 7, 5)];
      ['#f2583a', '#ffd35a', '#63c98a', '#4f8fe0', '#ffffff'].forEach((col, i) => { const y = H - 0.55 - i * 0.07, dy = (i - 2) * 0.22; for (let q = 0; q < 4; q++) S.quad([0.12 + q * 0.6, y + dy * q / 4 + 0.08, 0], [0.12 + q * 0.6, y + dy * q / 4 - 0.08, 0], [0.72 + q * 0.6, y + dy * (q + 1) / 4 - 0.08, 0], [0.72 + q * 0.6, y + dy * (q + 1) / 4 + 0.08, 0], col, 2); });
      for (let i = 0; i < n; i++) carp(S, parts, 0.22, H - 1.75 - i * 1.3 + i * i * 0.07, 3.2 - i * 0.48, CARP[(i + (i ? seed : 0)) % CARP.length]);
      parts.push(S.geo());
      return flutter(K.merge(parts), (x, y) => { const d = Math.max(0, x - 0.25), A = d * 0.12 + d * d * 0.012; return [0, A * 0.4, A, x * 2.3 + y * 1.9]; });
    }), K.vmat());
    all.add(cloth);
    const wheel = new T.Mesh(geo('koiWheel', () => K.merge([0, 1, 2, 3, 4, 5].flatMap((i) => [gbox(i % 2 ? GOLD : '#f2583a', 0, 0.26, 0, 0.04, 0.4, 0.16, (i / 6) * TAU, 0, 0)]).concat([gcyl(GOLD, 0, 0, 0, 0.07, 0.07, 0.12, 6, 0, 0, PI / 2)]))), K.vmat());
    wheel.position.set(-0.16, H - 0.12, 0); all.add(wheel);
    shadow(grp, 0.6 * sc, 0.6 * sc, 0.18);
    u.r = 0.5 * sc; u.h = (H + 0.4) * sc; u.size = sc; u.reach = 3.9 * sc; // how far the cloth blows out
    const ph = seed * 1.7;
    u.update = function (dt, t) { blown(cloth, t * 5.2 + ph); wheel.rotation.x = t * 7 + ph; };
    u.update(0, 0);
  };

  /* a garden pine, cut into clouds: a trunk that leans and turns, flat cushions of dark green. 5.5 m tall */
  MAKERS.pine = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o);
    const m = new T.Mesh(geo('pine' + v, () => {
      const r = K.rng(700 + v * 41), G = ['#4f9f68', '#5fb074', '#448f5e'], lean = (v - 1) * 0.9 + 0.3, wood = '#8d6c58';
      const trunk = [[0, 0, 0], [lean * 0.55, 1.4, 0.25], [lean * 0.15, 2.8, -0.2], [lean * 0.9, 4.2, 0]];
      const parts = [sweep(trunk, [0.32, 0.25, 0.19, 0.1], wood, 6, 3)];
      [[trunk[3], 4.6, 0, 1.55, 3], [trunk[1], 2.5, 0.6, 1.2, 1, 1.7], [trunk[2], 3.4, -0.6, 1.25, 2, -1.8], [trunk[2], 3.7, -1.5, 1.0, 2, 0.5], [trunk[1], 2.0, 1.5, 0.95, 1, -0.6]].forEach(([from, y, z, s, , dx], i) => {
        const x = from[0] + (dx || 0);
        parts.push(tube(from, [x, y - 0.1, z], 0.11, wood, 4, 0.06, true), gico(G[i % 3], x, y, z, s, s * 0.36, s * 0.85, 1, r() * 3), gico(G[(i + 1) % 3], x + 0.2, y + s * 0.26, z - 0.1, s * 0.6, s * 0.24, s * 0.52, 0, r() * 3));
      });
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 2.4 * sc, 2.2 * sc, 0.2);
    u.r = 0.5 * sc; u.h = 5.4 * sc; u.crown = 2.8 * sc; u.size = sc;
  };

  /* the little airport she has just landed at (ride-east.js draws it): a gate over the way, 8.4 m between its posts,
     4.9 m under its beam, with the words of welcome; the flag of Japan, a terminal, the tower, the aeroplane.
     The words read from the +Z side. opts.text, opts.back (the words on the far side) */
  MAKERS.airport = function (grp, u, o, rnd, seed) {
    X.airport(grp, u, o, seed, {
      red: VERMILION[0], tiles: [TILE_L, TILE, TILE_D], text: 'ברוכה הבאה ליפן!', fg: '#e9483c',
      flag(S, W, H) { // white, the red sun in its middle (a disc a hair in front of the cloth on each side)
        for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) S.quad([i * W / 6, j * H / 2, 0], [(i + 1) * W / 6, j * H / 2, 0], [(i + 1) * W / 6, (j + 1) * H / 2, 0], [i * W / 6, (j + 1) * H / 2, 0], WHITE, 2);
        for (let i = 0; i < 16; i++) {
          const a0 = (i / 16) * TAU, a1 = ((i + 1) / 16) * TAU, r = H * 0.3, c = [W / 2, H / 2];
          [-1, 1].forEach((s) => S.tri([c[0], c[1], s * 0.012], [c[0] + Math.cos(a0) * r, c[1] + Math.sin(a0) * r, s * 0.012], [c[0] + Math.cos(a1) * r, c[1] + Math.sin(a1) * r, s * 0.012], '#e9483c', [0, 0, s]));
        }
      },
    });
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant (colours, shapes); opts.size: 's' | 'm' | 'l' | 'xl' | a number
     ---------------------------------------------------------------------------------
     torii          a red gate to ride through (userData.inner 7 m, userData.clear 4.5 m); opts.grand = the big one
                    with the golden plate, pass() (it rings: the plate flashes). ~110 triangles: made for instancing
                    (J.still('torii', { seed }))
     bamboo         a clump of three stalks, 10 m; opts.lite = one stalk (~40 triangles). For instancing
     sakura         a cherry tree in blossom; opts.lite; userData.crown, userData.under
     stonelantern   2.4 m
     lanterns       paper lanterns on a string across the way; opts.span, opts.n, opts.h, opts.sag, opts.poles; userData.clear
     crane · dango  treasures: collect(), reset(); userData.gone when the pop is over; userData.value 3
     petals         a soft heap on the path: bump(), reset(); userData.soft
     luckycat       wave(secs) (it beckons fast), hello() (= wave), look(x, y, z)
     deer           bow(), hello() (= bow), look(x, y, z); opts.antlers; opts.fawn: it crosses the way like the game's cat
                    (mode('walk' | 'sit'), userData.speed, hop() (= bump()), turn(rad))
     koi            jump(); it also jumps by itself; opts.r (the round it swims); origin on the water
     teahouse · pagoda · castle     landmarks (opts.floors for the pagoda)
     bridge         opts.span, opts.w, opts.rise | opts.ys, opts.deck; userData.deckY(z)
     fuji           the mountain on the horizon; opts.r, opts.h
     koinobori      carp streamers on a pole; opts.h, opts.n; they blow along +x (userData.reach)
     pine           a garden pine; userData.crown
     airport        the gate she sets off from; opts.text, opts.back; userData.inner, userData.clear
     ===================================================================================== */
  J.make = function (kind, opts) { ready(); return KINDS.make(kind, opts); };
  /* the model standing still, as one geometry (ride-east.js): for crowds and instancing */
  J.still = function (kind, opts) { ready(); return KINDS.still(kind, opts); };
  J.KINDS = Object.keys(MAKERS);
})();
