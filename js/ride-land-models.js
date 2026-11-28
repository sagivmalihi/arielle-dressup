/* ride-land-models.js — the stock of the land kit: the common things many places need, drawn in code.
   Needs THREE + ride-kit.js. The same conventions as ride-models.js: origin on the ground at its centre, y up, metres,
   soft low-poly, every part painted per vertex, so a whole model is ONE geometry on the shared material.

     DU.rideLand.geo(kind, opts) → BufferGeometry        (what scatter and things use when a model is given by name)
     DU.rideLand.make(kind, opts) → THREE.Mesh of it
     DU.rideLand.STOCK[kind] = (o, rnd) => [painted parts]   add a kind of your own here and use it by name

   kind        opts (all optional; seed picks a variant where shapes are random)
   pine        h 10 · bare 0.42 (how much of the trunk is bare) · tiers 4 · wide 1 · cols [greens] · trunk
   fir         h 8: a pine with branches down to the ground
   broadleaf   h 7 · cols · trunk · fruit: a colour (lemons, oranges, apples…)
   birch       h 8 · cols            palm  h 6 · cols            cypress  h 8 · col            poplar  h 11 · col
   blossom     h 5.5 · cols [pinks]
   bush        size 1 · cols         hedge  len 3 · h 1.1 · col   (runs along z)
   flower      col · h 0.4           flowers  cols: a little patch of five
   grass       cols: a tuft          fern  col            reed  col: cat-tails for a water's edge
   rock        size 1 · cols         mushroom  cap · dot · size 1            log  len 2.2 · r 0.3            stump
   fence       len 3 · style 'rail' | 'picket' | 'stone' · col   (one section along z; scatter it with every: len, face: 'along')
   house       w 7 · d 6 · h 3 · roof 'gable' | 'hip' | 'flat' · wall · roofCol · door · trim · windows 2 · chimney
               (its door looks along +z)
   lamp        h 4.2 · col           bench  col   (looks along +z)
   Things with words on them are Object3Ds (the plate is a texture):
     DU.rideLand.signPost(text, { h 2.4, size 0.5, bg, fg, post })      a plate on a post, read from +z
     DU.rideLand.gate({ w 9.6, h 5.2, text, wood, bg, fg })             a wooden gate over the whole road, to ride through:
                                                                        userData.pass() makes it sway and ring
     DU.rideLand.collectible(geometry, { size, y, glow })               a treasure for the level: it floats and turns,
                                                                        and pops when she takes it (userData.collect) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = (DU.rideLand = DU.rideLand || {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, MAT = {};
  function ready() { if (T !== window.THREE) { T = window.THREE; MAT = {}; } K = DU.rideKit; }

  /* ---------- painted primitives (flat-shaded: the facets are the look) ---------- */
  const box = (w, h, d, col, x, y, z, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const cyl = (rt, rb, h, seg, col, x, y, z, rx, ry, rz, open) => K.g(new T.CylinderGeometry(rt, rb, h, seg, 1, !!open), col, x, y, z, rx || 0, ry || 0, rz || 0, 1, 1, 1, true);
  const cone = (r, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.ConeGeometry(r, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0, 1, 1, 1, true);
  const ico = (col, x, y, z, sx, sy, sz, detail, ry) => K.g(new T.IcosahedronGeometry(1, detail || 0), col, x, y, z, 0, ry || 0, 0, sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz, true);
  const ball = (col, x, y, z, rx, ry, rz, ws, hs) => K.g(new T.SphereGeometry(1, ws || 7, hs || 5), col, x, y, z, 0, 0, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  /* a flat leaf or blade seen from both sides: a triangle fan through points [x, y, z], doubled back to front */
  function blade(pts, col) {
    const pos = [];
    for (let i = 1; i + 1 < pts.length; i++) { const a = pts[0], b = pts[i], c = pts[i + 1]; pos.push(...a, ...b, ...c, ...a, ...c, ...b); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return K.paint(g, col);
  }
  const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length];
  L.prim = { box, cyl, cone, ico, ball, blade, tint }; // (a place may draw its own models with the same helpers)

  const GREENS = ['#5cb86b', '#46a45e', '#7ccb6a'], TRUNK = '#8f6d52';
  const S = (L.STOCK = L.STOCK || {});

  /* ---------- trees ---------- */
  S.pine = function (o) {
    const h = o.h || 10, bare = o.bare === undefined ? 0.42 : o.bare, n = o.tiers || 4, cols = o.cols || ['#3f9460', '#4aa56a', '#5ab576'], tw = h * 0.03 + 0.1;
    const y0 = h * bare, ch = h - y0, parts = [cyl(tw * 0.5, tw, y0 + ch * 0.5, 5, o.trunk || '#8c6549', 0, (y0 + ch * 0.5) / 2, 0, 0, 0, 0, true)];
    for (let i = 0; i < n; i++) {
      const k = i / n, r = h * 0.2 * (1 - k * 0.7) * (o.wide || 1), th = (ch / n) * 1.75;
      parts.push(cone(r, th, 7, cols[i % cols.length], 0, y0 + ch * k + th * 0.5, 0, 0, i * 0.5, 0));
    }
    return parts;
  };
  S.fir = (o) => S.pine(Object.assign({ h: 8, bare: 0.1, tiers: 5, wide: 1.25, cols: ['#3a8a5c', '#449a66', '#52a870'] }, o));
  S.broadleaf = function (o, rnd) {
    const h = o.h || 7, cols = o.cols || GREENS, r = h * 0.3, parts = [cyl(h * 0.022 + 0.05, h * 0.035 + 0.08, h * 0.56, 5, o.trunk || TRUNK, 0, h * 0.28, 0, 0, 0, 0, true)];
    parts.push(ico(cols[0], 0, h * 0.74, 0, r, r * 0.86, r, 1, rnd() * 3));
    parts.push(ico(cols[1 % cols.length], r * 0.66, h * 0.6, r * 0.2, r * 0.6, r * 0.52, r * 0.6, 0, rnd() * 3), ico(cols[2 % cols.length], -r * 0.62, h * 0.62, -r * 0.3, r * 0.64, r * 0.55, r * 0.64, 0, rnd() * 3));
    if (o.fruit) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + rnd(), e = 0.5 + rnd() * 1.1; parts.push(K.g(new T.OctahedronGeometry(1), o.fruit, Math.cos(a) * Math.sin(e) * r * 0.98, h * 0.74 + Math.cos(e) * r * 0.82, Math.sin(a) * Math.sin(e) * r * 0.98, 0, 0, 0, h * 0.028, h * 0.032, h * 0.028, true)); }
    return parts;
  };
  S.birch = function (o, rnd) {
    const h = o.h || 8, cols = o.cols || ['#a8d96c', '#bfe37c', '#93cf68'], parts = [cyl(0.07, 0.13, h * 0.8, 5, '#f6f2ea', 0, h * 0.4, 0, 0, 0, 0, true)];
    for (let i = 0; i < 5; i++) { const y = h * (0.1 + i * 0.13 + rnd() * 0.04), a = rnd() * TAU; parts.push(box(0.11, 0.05, 0.03, '#4f4a5e', Math.sin(a) * 0.105, y, Math.cos(a) * 0.105, 0, a, 0)); }
    const r = h * 0.17;
    parts.push(ico(cols[0], 0.1, h * 0.86, 0, r * 0.95, r * 1.25, r * 0.95, 0, rnd() * 3), ico(cols[1], -r * 0.7, h * 0.7, r * 0.3, r * 0.8, r * 1.0, r * 0.8, 0, rnd() * 3), ico(cols[2], r * 0.75, h * 0.66, -r * 0.35, r * 0.78, r * 0.95, r * 0.78, 0, rnd() * 3));
    return parts;
  };
  S.palm = function (o, rnd) {
    const h = o.h || 6, cols = o.cols || ['#6dbb63', '#86cf74'], bend = h * 0.09, parts = [];
    for (let i = 0; i < 4; i++) { const k0 = i / 4, k1 = (i + 1) / 4, x = bend * Math.sin(((k0 + k1) / 2) * PI); parts.push(cyl(0.2 - k1 * 0.06, 0.24 - k0 * 0.06, h / 4 + 0.05, 5, i % 2 ? '#b08d6c' : '#a17f60', x, h * (k0 + k1) / 2, 0, 0, 0, -(bend * Math.cos(((k0 + k1) / 2) * PI) * PI) / h, true)); }
    for (let i = 0; i < 7; i++) {
      const leaf = K.g(new T.SphereGeometry(1, 6, 3), cols[i % cols.length], h * 0.2, -h * 0.045, 0, 0, 0, -0.42, h * 0.235, 0.09, h * 0.07);
      leaf.rotateY((i / 7) * TAU + rnd() * 0.3); leaf.translate(0, h + 0.05, 0);
      parts.push(leaf);
    }
    return parts;
  };
  S.cypress = function (o) {
    const h = o.h || 8, col = o.col || '#3f8a5c';
    return [cyl(0.1, 0.14, h * 0.14, 5, TRUNK, 0, h * 0.07, 0, 0, 0, 0, true), ico(col, 0, h * 0.55, 0, h * 0.085, h * 0.47, h * 0.085, 1), cone(h * 0.06, h * 0.2, 6, tint(col, '#ffffff', 0.08), 0, h * 0.9, 0)];
  };
  S.poplar = (o) => S.cypress(Object.assign({ h: 11, col: '#7cc56c' }, o));
  S.blossom = function (o, rnd) {
    const h = o.h || 5.5, cols = o.cols || ['#ffb7d5', '#ff9fcb', '#ffd9ea'], r = h * 0.3, tr = o.trunk || '#7a5a4a';
    const parts = [cyl(0.1, 0.17, h * 0.5, 5, tr, 0, h * 0.25, 0, 0, 0, 0, true), cyl(0.05, 0.09, h * 0.34, 4, tr, h * 0.1, h * 0.56, 0, 0, 0, -0.6, true), cyl(0.05, 0.09, h * 0.34, 4, tr, -h * 0.1, h * 0.56, 0.04, 0, 0, 0.6, true)];
    parts.push(ico(cols[0], 0, h * 0.8, 0, r, r * 0.7, r, 1, rnd() * 3), ico(cols[1], r * 0.8, h * 0.68, r * 0.15, r * 0.66, r * 0.5, r * 0.66, 0, rnd() * 3), ico(cols[2], -r * 0.78, h * 0.7, -r * 0.2, r * 0.7, r * 0.52, r * 0.7, 0, rnd() * 3), ico(cols[1], 0.1, h * 0.7, -r * 0.75, r * 0.55, r * 0.45, r * 0.55, 0, rnd() * 3));
    return parts;
  };

  /* ---------- low growth ---------- */
  S.bush = function (o, rnd) {
    const s = o.size || 1, cols = o.cols || ['#63b96b', '#7ccb6a', '#4fa862'];
    return [ico(cols[0], 0, 0.5 * s, 0, 0.9 * s, 0.68 * s, 0.9 * s, 0, rnd() * 3), ico(cols[1 % cols.length], 0.7 * s, 0.36 * s, 0.3 * s, 0.6 * s, 0.48 * s, 0.6 * s, 0, rnd() * 3), ico(cols[2 % cols.length], -0.62 * s, 0.36 * s, -0.2 * s, 0.62 * s, 0.5 * s, 0.62 * s, 0, rnd() * 3)];
  };
  S.hedge = function (o) {
    const len = o.len || 3, h = o.h || 1.1, col = o.col || '#5fb56a', parts = [], n = Math.max(2, Math.round(len / 1.1));
    for (let i = 0; i < n; i++) parts.push(ico(i % 2 ? col : tint(col, '#ffffff', 0.12), 0, h * 0.5, -len / 2 + (i + 0.5) * (len / n), 0.55, h * 0.56, (len / n) * 0.62, 0, i));
    return parts;
  };
  const FLOWER_COLS = ['#ff9fcb', '#ffe066', '#ffffff', '#b79cff', '#ff7b8a', '#6fb8ff'];
  const flowerAt = (col, x, z, h) => [
    K.g(new T.ConeGeometry(0.035, h, 3, 1, true), '#6fbf72', x, h / 2, z),
    K.g(new T.OctahedronGeometry(1), col, x, h + 0.02, z, 0, 0, 0, 0.17, 0.1, 0.17, true), K.g(new T.OctahedronGeometry(1), '#ffe066', x, h + 0.09, z, 0, 0, 0, 0.06, 0.05, 0.06, true),
  ];
  S.flower = (o) => flowerAt(o.col || FLOWER_COLS[(o.seed || 0) % FLOWER_COLS.length], 0, 0, o.h || 0.4);
  S.flowers = function (o, rnd) {
    const cols = o.cols || FLOWER_COLS, parts = [];
    for (let i = 0; i < 5; i++) { const a = rnd() * TAU, d = 0.15 + rnd() * 0.55; parts.push(...flowerAt(pick(rnd, cols), Math.cos(a) * d, Math.sin(a) * d, 0.3 + rnd() * 0.22)); }
    return parts;
  };
  S.grass = function (o, rnd) {
    const cols = o.cols || ['#7cc66a', '#93d472', '#6ab85e'], parts = [];
    for (let i = 0; i < 5; i++) { const a = rnd() * TAU, d = rnd() * 0.22, h = 0.34 + rnd() * 0.3, w = 0.07, x = Math.cos(a) * d, z = Math.sin(a) * d, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16; parts.push(blade([[x - Math.sin(a) * w, 0, z + Math.cos(a) * w], [x + Math.sin(a) * w, 0, z - Math.cos(a) * w], [x + lx, h, z + lz]], pick(rnd, cols))); }
    return parts;
  };
  S.fern = function (o, rnd) {
    const col = o.col || '#5fb574', parts = [], n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.4, c = Math.cos(a), s = Math.sin(a), w = 0.17, len = 0.75 + rnd() * 0.3;
      parts.push(blade([[0, 0.05, 0], [c * len * 0.5 - s * w, 0.42, s * len * 0.5 + c * w], [c * len, 0.2, s * len], [c * len * 0.5 + s * w, 0.42, s * len * 0.5 - c * w]], i % 2 ? col : tint(col, '#ffffff', 0.16)));
    }
    return parts;
  };
  S.reed = function (o, rnd) {
    const col = o.col || '#7fbf6a', parts = [];
    for (let i = 0; i < 4; i++) { const x = (rnd() - 0.5) * 0.5, z = (rnd() - 0.5) * 0.5, h = 1.1 + rnd() * 0.7; parts.push(cyl(0.02, 0.03, h, 3, col, x, h / 2, z, 0, 0, 0, true)); if (i < 3) parts.push(ball('#8a6248', x, h + 0.05, z, 0.055, 0.17, 0.055, 5, 4)); }
    return parts;
  };
  S.rock = function (o, rnd) {
    const s = o.size || 1, cols = o.cols || ['#c9c4bb', '#b3aea6'];
    return [ico(cols[0], 0, 0.32 * s, 0, 0.8 * s, 0.5 * s, 0.68 * s, 0, rnd() * 3), ico(cols[1], 0.55 * s, 0.2 * s, 0.25 * s, 0.45 * s, 0.32 * s, 0.45 * s, 0, rnd() * 3)];
  };
  S.mushroom = function (o) {
    const s = o.size || 1, cap = o.cap || '#ff6f6f', dot = o.dot || '#ffffff';
    const parts = [cyl(0.07 * s, 0.1 * s, 0.3 * s, 6, '#fff6e6', 0, 0.15 * s, 0), K.g(new T.SphereGeometry(1, 8, 4, 0, TAU, 0, PI * 0.5), cap, 0, 0.27 * s, 0, 0, 0, 0, 0.27 * s, 0.2 * s, 0.27 * s), cyl(0.265 * s, 0.265 * s, 0.02 * s, 8, '#ffe9d6', 0, 0.27 * s, 0)];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4, e = 0.5 + (i % 2) * 0.45; parts.push(ball(dot, Math.cos(a) * Math.sin(e) * 0.25 * s, (0.27 + Math.cos(e) * 0.185) * s, Math.sin(a) * Math.sin(e) * 0.25 * s, 0.045 * s, 0.025 * s, 0.045 * s, 5, 3)); }
    return parts;
  };
  /* a log lying across (along x): hop over it */
  S.log = function (o) {
    const len = o.len || 2.2, r = o.r || 0.3, col = o.col || '#9a7152';
    return [cyl(r, r, len, 8, col, 0, r, 0, 0, 0, PI / 2), cyl(r * 0.8, r * 0.8, len + 0.02, 8, '#e8c9a0', 0, r, 0, 0, 0, PI / 2), cyl(0.07, 0.09, 0.3, 4, col, len * 0.2, r * 1.9, 0, 0.3, 0, 0.2, true), ball('#6fbf72', -len * 0.25, r * 1.95, 0.05, 0.2, 0.07, 0.16, 6, 3)];
  };
  S.stump = (o) => { const r = (o.size || 1) * 0.42; return [cyl(r * 0.92, r * 1.1, 0.5, 7, '#9a7152', 0, 0.25, 0), cyl(r * 0.78, r * 0.78, 0.02, 7, '#e8c9a0', 0, 0.51, 0), cyl(r * 0.4, r * 0.4, 0.02, 7, '#d6b184', 0, 0.515, 0)]; };

  /* ---------- built things ---------- */
  S.fence = function (o) {
    const len = o.len || 3, st = o.style || 'rail', col = o.col || (st === 'picket' ? '#ffffff' : st === 'stone' ? '#d8d0c2' : '#b98d66');
    if (st === 'stone') return [box(0.5, 0.75, len, col, 0, 0.375, 0), box(0.56, 0.12, len, tint(col, '#ffffff', 0.25), 0, 0.8, 0)];
    const parts = [box(0.14, st === 'picket' ? 1.0 : 1.15, 0.14, col, 0, st === 'picket' ? 0.5 : 0.575, -len / 2)];
    if (st === 'picket') { parts.push(box(0.05, 0.08, len, col, 0, 0.72, 0), box(0.05, 0.08, len, col, 0, 0.32, 0)); for (let i = 0; i < 6; i++) parts.push(box(0.04, 0.9, 0.16, col, 0.05, 0.45, -len / 2 + (i + 0.5) * (len / 6))); }
    else parts.push(box(0.07, 0.11, len, col, 0, 0.95, 0), box(0.07, 0.11, len, tint(col, '#000000', 0.08), 0, 0.55, 0));
    return parts;
  };
  S.house = function (o) {
    const w = o.w || 7, d = o.d || 6, h = o.h || 3, roof = o.roof || 'gable', wall = o.wall || '#fdf6e6', rc = o.roofCol || '#e2705a', door = o.door || '#b0805a', trim = o.trim || '#ffffff';
    const parts = [box(w, h, d, wall, 0, h / 2, 0), box(w + 0.1, 0.3, d + 0.1, tint(wall, '#8a7a66', 0.25), 0, 0.15, 0)];
    const rh = o.roofH || w * 0.32;
    if (roof === 'flat') parts.push(box(w + 0.4, 0.25, d + 0.4, rc, 0, h + 0.125, 0));
    else if (roof === 'hip') parts.push(K.g(new T.ConeGeometry(Math.SQRT1_2, 1, 4), rc, 0, h + rh / 2, 0, 0, PI / 4, 0, w + 0.9, rh, d + 0.9, true));
    else { // a gable: a three-sided prism lying along x
      const g = K.g(new T.CylinderGeometry(1, 1, 1, 3), rc, 0, 0, 0, 0, 0, PI / 2, 1, 1, 1, true); // its axis is x; one edge up
      g.rotateX(-PI / 2); g.scale(w + 0.7, rh / 1.5, (d + 0.9) / 1.732); g.translate(0, h + rh / 3, 0); g.computeVertexNormals();
      parts.push(g);
    }
    // the door and the windows, on the front (+z) and the back
    parts.push(box(0.95, 1.9, 0.08, door, 0, 0.95, d / 2 + 0.03), box(1.15, 0.12, 0.1, trim, 0, 1.96, d / 2 + 0.03), ball('#ffd54d', 0.3, 0.95, d / 2 + 0.09, 0.05, 0.05, 0.05, 5, 4));
    const n = o.windows === undefined ? 2 : o.windows, wy = Math.min(h - 0.9, 1.75), win = (x, z, ry) => [box(0.9, 0.9, 0.07, '#8fc6e4', x, wy, z, 0, ry, 0), box(1.06, 0.1, 0.09, trim, x, wy - 0.5, z, 0, ry, 0), box(1.06, 0.1, 0.09, trim, x, wy + 0.5, z, 0, ry, 0)].concat(o.shutters ? [box(0.3, 0.9, 0.06, o.shutters, x - (ry ? 0 : 0.62), wy, z - (ry ? 0.62 : 0), 0, ry, 0), box(0.3, 0.9, 0.06, o.shutters, x + (ry ? 0 : 0.62), wy, z + (ry ? 0.62 : 0), 0, ry, 0)] : []);
    for (let i = 0; i < n; i++) { const x = (i < n / 2 ? -1 : 1) * (w * 0.5 - 1.25 - Math.floor(i / 2) * 1.5); if (Math.abs(x) > 0.9) { parts.push(...win(x, d / 2 + 0.03, 0), ...win(x, -d / 2 - 0.03, 0)); } }
    parts.push(...win(w / 2 + 0.03, 0, PI / 2), ...win(-w / 2 - 0.03, 0, PI / 2));
    if (o.chimney) parts.push(box(0.6, rh + 0.5, 0.6, tint(wall, '#8a7a66', 0.2), w * 0.26, h + rh * 0.5, -d * 0.16));
    return parts;
  };
  S.lamp = function (o) {
    const h = o.h || 4.2, col = o.col || '#5b6b7c';
    return [cyl(0.06, 0.09, h, 6, col, 0, h / 2, 0), cyl(0.14, 0.18, 0.24, 6, col, 0, 0.12, 0), box(0.34, 0.4, 0.34, '#fff3b8', 0, h + 0.2, 0), cone(0.3, 0.2, 4, col, 0, h + 0.5, 0, 0, PI / 4, 0)];
  };
  S.bench = function (o) {
    const col = o.col || '#b98d66', leg = '#6b7684';
    return [box(1.6, 0.07, 0.45, col, 0, 0.45, 0), box(1.6, 0.42, 0.06, col, 0, 0.78, -0.21, -0.15), box(0.07, 0.45, 0.4, leg, -0.68, 0.225, 0), box(0.07, 0.45, 0.4, leg, 0.68, 0.225, 0)];
  };

  /* ---------- by name ---------- */
  L.geo = function (kind, opts) {
    ready();
    const f = S[kind], o = opts || {};
    if (!f) { console.warn('rideLand: no stock model called', kind); return K.merge([box(0.6, 0.6, 0.6, '#b99cff', 0, 0.3, 0)]); }
    return K.merge(f(o, K.rng((o.seed || 0) * 7919 + 13)));
  };
  L.make = function (kind, opts) { const geo = L.geo(kind, opts), m = new T.Mesh(geo, K.vmat()); m.userData.kind = kind; return m; };

  /* ---------- things with words ---------- */
  L.signPost = function (text, o) {
    ready(); o = o || {};
    const h = o.h || 2.4, g = new T.Group(), sign = K.sign(text, { h: o.size || 0.5, bg: o.bg || '#fff6e0', fg: o.fg || '#7a5a3c', border: o.border || '#b98d66', pad: 0.45, double: !!o.double });
    const wM = sign.userData.w, hM = sign.userData.h;
    g.add(K.mesh([box(0.12, h, 0.12, o.post || '#b98d66', 0, h / 2, -0.07), box(wM + 0.1, hM + 0.1, 0.06, o.post || '#b98d66', 0, h - hM / 2, -0.04)]));
    sign.position.set(0, h - hM / 2, 0.005);
    g.add(sign);
    g.userData.h = h; g.userData.r = 0.4;
    return g;
  };
  /* a wooden gate to ride through: two posts, a beam, a plate with words on both faces */
  L.gate = function (o) {
    ready(); o = o || {};
    const w = o.w || 9.6, h = o.h || 5.2, wood = o.wood || '#b98d66', dark = tint(wood, '#5a3c28', 0.35), g = new T.Group(), swing = new T.Group();
    const parts = [];
    [-1, 1].forEach((sd) => parts.push(cyl(0.22, 0.28, h, 7, wood, sd * w / 2, h / 2, 0), cyl(0.34, 0.38, 0.4, 7, dark, sd * w / 2, 0.2, 0), cyl(0.12, 0.12, 2.4, 5, dark, sd * (w / 2 - 0.75), h - 0.95, 0, 0, 0, sd * 0.78), cone(0.3, 0.4, 7, dark, sd * w / 2, h + 0.2, 0)));
    parts.push(cyl(0.2, 0.2, w + 1.4, 7, wood, 0, h - 0.25, 0, 0, 0, PI / 2), cyl(0.13, 0.13, w + 0.4, 6, dark, 0, h - 0.85, 0, 0, 0, PI / 2));
    g.add(K.mesh(parts));
    if (o.text) {
      const mk = (flip) => { const s = K.sign(o.text, { h: o.size || 0.95, bg: o.bg || '#fff6e0', fg: o.fg || '#7a5a3c', border: o.border || wood, pad: 0.5 }); s.position.set(0, -0.9, flip ? -0.07 : 0.07); s.rotation.y = flip ? PI : 0; return s; };
      const front = mk(true), back = mk(false), wM = front.userData.w, hM = front.userData.h; // (front: read from where she comes, −z)
      swing.add(front, back, K.mesh([box(wM + 0.16, hM + 0.16, 0.1, wood, 0, -0.9, 0), box(0.05, 0.5, 0.05, dark, -wM * 0.36, -0.2, 0), box(0.05, 0.5, 0.05, dark, wM * 0.36, -0.2, 0)]));
      swing.position.set(0, h - 0.85, 0);
      g.add(swing);
    }
    let t0 = -1;
    g.userData.h = h; g.userData.r = w / 2;
    g.userData.pass = function () { t0 = 0; };
    g.userData.update = function (dt) { if (t0 < 0) return; t0 += dt; swing.rotation.x = Math.sin(t0 * 7) * 0.5 * Math.exp(-t0 * 1.6); if (t0 > 4) { t0 = -1; swing.rotation.x = 0; } };
    return g;
  };

  /* ---------- a treasure for the level ----------
     geometry: painted, about 0.5 m, its middle at the origin. It floats at y (0.9), turns, and pops when taken. */
  L.collectible = function (geometry, o) {
    ready(); o = o || {};
    const g = new T.Group(), u = g.userData, inner = new T.Group(), size = o.size || 0.5, y0 = o.y === undefined ? 0.9 : o.y;
    const key = 'glow' + (o.glow || '#ffb347');
    const mat = MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(o.glow || '#ffb347'), emissiveIntensity: o.glowK === undefined ? 0.3 : o.glowK }));
    const mesh = new T.Mesh(geometry, mat);
    inner.position.y = y0; inner.add(mesh); g.add(inner);
    const sh = K.blob(size * 0.5, 0.2); g.add(sh);
    u.r = size * 0.62; u.h = y0 + size * 0.55; u.gone = false;
    const ph = (o.seed || 0) * 1.7;
    let ct = -1;
    u.collect = function () { if (ct < 0 && !u.gone) { ct = 0; mesh.material = mesh.material.clone(); mesh.material.transparent = true; } };
    u.update = function (dt, t) {
      if (u.gone) return;
      if (ct < 0) { mesh.rotation.y = t * 2 + ph; inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07; return; }
      ct += dt;
      const k = Math.min(1, ct / 0.32), e = 1 - (1 - k) * (1 - k);
      mesh.rotation.y += dt * 22; inner.scale.setScalar(1 + 0.35 * e - 0.6 * k * k); inner.position.y = y0 + 0.6 * e; // a little hop up, and gone
      mesh.material.opacity = 1 - k; sh.material.opacity = 0.2 * (1 - k);
      if (k >= 1) { u.gone = true; g.visible = false; mesh.material.dispose(); }
    };
    return g;
  };
})();
