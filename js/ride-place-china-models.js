/* ride-place-china-models.js — what stands, grows and lives along the ride in China: the Great Wall with its
   watchtowers, kites and mist over the valleys; the bamboo forest with its pandas and strings of red lanterns; the
   garden of the dragon with its gate, pagoda, moon gate, pavilion, lotus pond and zigzag bridge; and at the end the
   festival dragon that dances while lanterns rise into the sky.
   Needs THREE + ride-kit.js + ride-east.js (all loaded only when a ride starts). ride-place-china.js is the ride.

     const panda = DU.rideScene.china.make('panda', { seed: 2 });   // a THREE.Group
     scene.add(panda); … every frame: panda.userData.update(dt, t);

   The conventions of ride-models.js and ride-sky-models.js: origin on the ground at its centre, front = +Z, y up,
   metres; group.userData = { kind, r (the radius it takes), h (height), update(dt, t), …actions }; r and h are
   already multiplied by opts.size. A model never moves its own group (the dragon dances inside its own).
   Everyone is round and smiling; the buildings are landmarks, nothing more.

     DU.rideScene.china.still(kind, opts)     → one BufferGeometry of the model standing still (crowds, instancing)
     DU.rideScene.china.wallAlong(pts, opts)  → one BufferGeometry: the Great Wall along a line over the hills
   See the table at the bottom for the kinds, their sizes and what they can do. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const C = ((DU.rideScene = DU.rideScene || {}).china = DU.rideScene.china || {});
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  /* the shared tools of the two eastern places (ride-east.js), taken apart once THREE is there */
  let X = null, T, K, KINDS, geo, tint, gbox, gcyl, gcone, gs, gico, tube, sweep, paintWhere, speckle, soup, roof, rect, ngon, eye, cheek, smileOn, shadow, glowMat, twoSided, part, sizeOf, flutter, blown, alive, treasure, UPV, DOWNV;
  function ready() {
    if (X && T === window.THREE) return;
    X = DU.rideEast.tools();
    ({ T, K, geo, tint, gbox, gcyl, gcone, gs, gico, tube, sweep, paintWhere, speckle, soup, roof, rect, ngon, eye, cheek, smileOn, shadow, glowMat, twoSided, part, sizeOf, flutter, blown, alive, treasure, UPV, DOWNV } = X);
    KINDS = X.kinds('china', MAKERS);
  }
  C.resetModels = function () { X = null; };

  /* ---------- colours of the place ---------- */
  const INK = '#3b3560', CREAM = '#fff6dc', GOLD = '#ffd35a', GOLD_D = '#efb43c', WHITE = '#ffffff';
  const RED = '#e5493b', RED_D = '#c93a30', RED_L = '#ff6f5a';
  const BRICK = ['#bfb29c', '#b3a68f', '#c9bea9'], BRICK_D = '#9d917b', BRICK_L = '#d7cdb9', PAVE = '#dcd2bd', DARK = '#4a4256';
  const GREEN_T = ['#5bbb8e', '#47a77a', '#389368'], YELLOW_T = ['#f8d25a', '#efbe3c', '#dfa92e'], GREY_T = ['#8f98aa', '#7d879c', '#6b768c'];
  const BLUE = '#4a80c4', JADE = '#3fae8c', PLASTER = '#fcf7ee', STONE = '#ddd6c8', STONE_D = '#c3bbab', WOOD = '#b9855a', WOOD_D = '#8a5d3c';
  const PANDA_B = '#3d3852', PANDA_W = '#fbfaf5', PAD = '#ffb3c1';
  const BAMBOO = [['#a8d46e', '#93c45e', '#d6eda4'], ['#b4da78', '#9dcb66', '#dff0ac'], ['#9ccd68', '#88bc58', '#cfe89a']];
  const LEAF = ['#8fcf6a', '#b5df7e', '#73b95a'], FALLEN = ['#d8c56c', '#a9d06e', '#e6b85c'];

  /* ---------- small helpers of this place ---------- */
  /* a flat shape in the x/y plane at depth z, seen from +z (out 1), from −z (out −1) or from both sides (2):
     a fan from its first corner, so the corners must go round a shape that is convex enough */
  function flat(S, pts, col, z, out) {
    const o = out === 2 ? 2 : [0, 0, out || 1];
    for (let i = 1; i + 1 < pts.length; i++) S.tri([pts[0][0], pts[0][1], z], [pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], col, o);
  }
  /* the same shape on both faces of something thin, d in front of it and d behind */
  const both = (S, pts, col, d) => { flat(S, pts, col, d, 1); flat(S, pts, col, -d, -1); };
  const oval = (cx, cy, rx, ry, n, rot) => { const q = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; q.push([cx + x * c - y * s, cy + x * s + y * c]); } return q; };
  /* a five-pointed star as a fan from its middle */
  const starPts = (cx, cy, r, rot) => { const q = [[cx, cy]]; for (let i = 0; i <= 10; i++) { const a = (rot || 0) + PI / 2 + (i * PI) / 5, rr = i % 2 ? r * 0.382 : r; q.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return q; };
  const mirror = (pts) => pts.map((p) => [-p[0], p[1]]).reverse();
  /* a wall W wide and H high with an opening w wide in it: straight up to y1, then a flat round top that rises
     `rise` more (a Shape in x/y, its foot at y = 0) */
  function archShape(W, H, w, y1, rise, n) {
    const s = new T.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(-w / 2, 0); s.lineTo(-w / 2, y1);
    for (let i = 1; i < n; i++) { const a = PI - (i / n) * PI; s.lineTo(Math.cos(a) * w / 2, y1 + Math.sin(a) * rise); }
    s.lineTo(w / 2, y1); s.lineTo(w / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
    return s;
  }
  const extrude = (shape, depth, col, x, y, z, ry) => { const e = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }); e.translate(0, 0, -depth / 2); return K.g(e, col, x, y, z, 0, ry || 0, 0); };
  /* a petal or a leaf: an ellipsoid len long standing on its base, tilted out by `tilt`, turned by `yaw`, at x, y, z */
  function petalAt(col, x, y, z, len, wid, thick, tilt, yaw, ws, hs) {
    const g = new T.SphereGeometry(1, ws || 5, hs || 4);
    g.scale(wid, len / 2, thick); g.translate(0, len / 2, 0); g.rotateX(tilt); g.rotateY(yaw);
    return K.g(g, col, x, y, z);
  }

  /* a round red lantern hanging from (x, y, z), s = how big (1: 1 m from its hook to the end of its tassel):
     ribs of two reds, gold caps, a tassel */
  function lamp(parts, x, y, z, s) {
    const cy = y - 0.38 * s;
    parts.push(
      tube([x, y, z], [x, y - 0.1 * s, z], 0.012 * s, GOLD_D, 3),
      gcyl(GOLD, x, y - 0.12 * s, z, 0.13 * s, 0.16 * s, 0.07 * s, 7),
      paintWhere(gs(RED, x, cy, z, 0.31 * s, 0.26 * s, 0.31 * s, 10, 6), (fx, fy, fz) => (Math.floor(((Math.atan2(fx - x, fz - z) + PI) / TAU) * 10) % 2 ? RED_D : null)),
      gcyl(GOLD, x, cy - 0.25 * s, z, 0.16 * s, 0.13 * s, 0.07 * s, 7),
      gs(GOLD, x, cy - 0.32 * s, z, 0.045 * s, 0.045 * s, 0.045 * s, 4, 3),
      gcone(RED, x, cy - 0.5 * s, z, 0.08 * s, 0.3 * s, 5));
  }

  const MAKERS = {};

  /* =====================================================================================
     the Great Wall
     ===================================================================================== */
  /* a watchtower of the wall, to ride through: a square tower of grey stone with an arched way through it along z
     (opts.inner 9 m wide, 3.6 m straight up and 5.1 m under the top of the arch), battlements, a small hut on top
     with a curved roof and two pennants, red lanterns beside the arch on both faces. 13.6 m wide, 9 m deep, 11.7 m
     high; opts.foot: metres it goes on down below its floor (on top of a wall). pass(): the lanterns swing */
  MAKERS.watchtower = function (grp, u, o, rnd, seed) {
    const w = o.inner || 9, Y1 = 3.6, RISE = 1.5, W = w + 4.6, D = 9, H = 7.6, F = 1.2, z0 = D / 2 - F, foot = o.foot || 0;
    grp.add(new T.Mesh(geo('tower' + w + '|' + foot, () => {
      const S = soup(), parts = [];
      // opts.foot: on top of a wall it is wider than the wall, so it goes on down to the ground below
      if (foot) parts.push(gbox(BRICK[1], 0, -foot / 2, 0, W - 0.1, foot, D - 0.1), gbox(BRICK_D, 0, -foot + 0.6, 0, W + 0.3, 1.2, D + 0.3));
      // the two faces with the arch, the two sides, the stone over the way, the floor on top
      [-1, 1].forEach((s) => parts.push(extrude(archShape(W, H, w, Y1, RISE, 12), F, BRICK[0], 0, 0, s * (D / 2 - F / 2))));
      [-1, 1].forEach((s) => parts.push(gbox(BRICK[1], s * (W / 2 - F / 2), H / 2, 0, F, H, D - 2 * F)));
      S.quad([-W / 2 + F, H, -z0], [W / 2 - F, H, -z0], [W / 2 - F, H, z0], [-W / 2 + F, H, z0], PAVE, UPV);
      // inside the arch: its walls and its vault, lit a little darker
      [-1, 1].forEach((s) => S.quad([s * w / 2, 0, -z0], [s * w / 2, Y1, -z0], [s * w / 2, Y1, z0], [s * w / 2, 0, z0], BRICK_D, [-s, 0, 0]));
      const N = 12, arc = (i) => { const a = PI - (i / N) * PI; return [Math.cos(a) * w / 2, Y1 + Math.sin(a) * RISE]; };
      for (let i = 0; i < N; i++) { const a = arc(i), b = arc(i + 1); S.quad([a[0], a[1], -z0], [b[0], b[1], -z0], [b[0], b[1], z0], [a[0], a[1], z0], i % 2 ? BRICK_D : '#a89c86', [-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2 + Y1 - 0.1, 0]); }
      [-1, 1].forEach((s) => {
        const z = s * (D / 2 + 0.05);
        // a ring of light stones round the arch
        for (let i = 0; i <= N + 1; i++) {
          const p = (k, e) => (k < 0 ? [-(w / 2 + e), 0] : k > N ? [w / 2 + e, 0] : [Math.cos(PI - (k / N) * PI) * (w / 2 + e), Y1 + Math.sin(PI - (k / N) * PI) * (RISE + e)]);
          const a0 = p(i - 1, 0), a1 = p(i, 0), b0 = p(i - 1, 0.5), b1 = p(i, 0.5);
          S.quad([a0[0], a0[1], z], [a1[0], a1[1], z], [b1[0], b1[1], z], [b0[0], b0[1], z], i % 2 ? BRICK_L : '#e2d9c6', [0, 0, s]);
        }
        // the plinth, the band under the battlements, two arrow windows
        [-1, 1].forEach((q) => parts.push(gbox(BRICK_D, q * (w / 2 + (W - w) / 4), 0.45, s * (D / 2 + 0.06), (W - w) / 2, 0.9, 0.12)));
        parts.push(gbox(BRICK_L, 0, H - 0.2, s * (D / 2 + 0.08), W + 0.3, 0.3, 0.16));
        [-1, 1].forEach((q) => parts.push(gbox(DARK, q * (w / 2 + 1.15), 5.6, z, 0.5, 0.8, 0.06), K.g(new T.CircleGeometry(0.25, 8, 0, PI), DARK, q * (w / 2 + 1.15), 6.0, z + s * 0.035, 0, s > 0 ? 0 : PI, 0)));
        // the iron arms the lanterns hang from
        [-1, 1].forEach((q) => parts.push(tube([q * (w / 2 + 0.9), 5.05, s * (D / 2 + 0.05)], [q * (w / 2 + 0.9), 5.05, s * (D / 2 + 0.5)], 0.035, DARK, 4)));
      });
      [-1, 1].forEach((s) => {
        parts.push(gbox(BRICK_D, s * (W / 2 + 0.06), 0.45, 0, 0.12, 0.9, D + 0.24), gbox(BRICK_L, s * (W / 2 + 0.08), H - 0.2, 0, 0.16, 0.3, D + 0.3));
        [-2.4, 0, 2.4].forEach((z) => parts.push(gbox(DARK, s * (W / 2 + 0.03), 4.8, z, 0.06, 0.8, 0.5), K.g(new T.CircleGeometry(0.25, 8, 0, PI), DARK, s * (W / 2 + 0.065), 5.2, z, 0, s * PI / 2, 0)));
      });
      // battlements all round the top
      [-1, 1].forEach((s) => {
        parts.push(gbox(BRICK[2], 0, H + 0.3, s * (D / 2 - 0.25), W, 0.6, 0.5), gbox(BRICK[2], s * (W / 2 - 0.25), H + 0.3, 0, 0.5, 0.6, D - 1));
        const nx = Math.round(W / 1.5), nz = Math.round(D / 1.5);
        for (let k = 0; k < nx; k++) parts.push(gbox(BRICK[k % 2], -W / 2 + 0.4 + (k * (W - 0.8)) / (nx - 1), H + 1.0, s * (D / 2 - 0.25), 0.8, 0.8, 0.5));
        for (let k = 1; k < nz - 1; k++) parts.push(gbox(BRICK[k % 2], s * (W / 2 - 0.25), H + 1.0, -D / 2 + 0.4 + (k * (D - 0.8)) / (nz - 1), 0.5, 0.8, 0.8));
      });
      // the hut on top: light stone, a red door and red windows on both faces, a grey roof that turns up
      const hz = -0.6;
      parts.push(gbox(BRICK_L, 0, H + 1.3, hz, 5.6, 2.6, 4.2));
      [-1, 1].forEach((s) => parts.push(gbox(RED, 0, H + 1.0, hz + s * 2.12, 1.1, 2.0, 0.06), gs(GOLD, 0.3, H + 1.0, hz + s * 2.16, 0.06, 0.06, 0.04, 5, 3), gbox(RED, -1.8, H + 1.5, hz + s * 2.12, 0.9, 0.9, 0.06), gbox(RED, 1.8, H + 1.5, hz + s * 2.12, 0.9, 0.9, 0.06),
        gbox('#ffe3a0', -1.8, H + 1.5, hz + s * 2.14, 0.6, 0.6, 0.04), gbox('#ffe3a0', 1.8, H + 1.5, hz + s * 2.14, 0.6, 0.6, 0.04)));
      roof(S, rect(3.6, 2.9, 0, hz), H + 2.6, 1.5, [0.72, 0.04], { cols: GREY_T, edge: '#5b6478', under: RED_D, wall: [2.8 / 3.6, 2.1 / 2.9], lift: 0.55, thick: 0.18, cz: hz });
      parts.push(gbox('#5b6478', 0, H + 4.15, hz, 5.4, 0.2, 0.26), gs('#5b6478', 2.75, H + 4.35, hz, 0.16, 0.26, 0.1, 5, 3), gs('#5b6478', -2.75, H + 4.35, hz, 0.16, 0.26, 0.1, 5, 3));
      [-1, 1].forEach((s) => parts.push(gcyl(WOOD_D, s * (W / 2 - 0.6), H + 2.2, s * (D / 2 - 0.6), 0.04, 0.05, 3.2, 4), gs(GOLD, s * (W / 2 - 0.6), H + 3.85, s * (D / 2 - 0.6), 0.08, 0.08, 0.08, 5, 3)));
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat()));
    // two pennants on poles at the corners, in the wind
    const flags = new T.Mesh(geo('towerFlags' + w, () => {
      const S = soup();
      [-1, 1].forEach((s) => {
        const x = s * (W / 2 - 0.6), z = s * (D / 2 - 0.6), y = H + 3.7, col = s > 0 ? RED : GOLD;
        S.tri([x, y, z], [x, y - 0.9, z], [x + 1.5, y - 0.45, z], col, 2);
        S.tri([x, y - 0.9, z], [x + 0.8, y - 0.7, z], [x, y - 1.05, z], s > 0 ? GOLD : RED, 2);
      });
      return flutter(S.geo(), (x) => { const d = Math.max(0, Math.abs(x) - W / 2 + 0.6); return [0, 0, d * 0.22, d * 3]; });
    }), K.vmat());
    grp.add(flags);
    // the lanterns, one mesh on each face (they swing about the arms they hang from)
    const lamps = [-1, 1].map((s) => {
      const m = new T.Mesh(geo('towerLamps', () => { const parts = []; [-1, 1].forEach((q) => lamp(parts, q * (w / 2 + 0.9), 0, 0, 0.95)); return K.merge(parts); }), glowMat('cnLamp', '#ff5a2a', 0.3));
      m.position.set(0, 5.05, s * (D / 2 + 0.45)); grp.add(m);
      return m;
    });
    u.r = W / 2; u.h = 11.7; u.inner = w; u.clear = Y1; u.top = Y1 + RISE; u.depth = D; u.gate = true;
    const ph = seed * 1.3;
    let pt = -1;
    u.pass = function () { pt = 0; };
    u.update = function (dt, t) {
      blown(flags, t * 4.2 + ph);
      let swing = Math.sin(t * 1.3 + ph) * 0.05;
      if (pt >= 0) { pt += dt; const k = Math.exp(-1.6 * pt); swing += Math.sin(pt * 6.5) * 0.45 * k; if (k < 0.02) pt = -1; }
      lamps[0].rotation.x = swing; lamps[1].rotation.x = -swing;
    };
    u.update(0, 0);
  };

  /* the Great Wall along a line over the hills: pts = [[x, y, z], …] the middle of its foot, y = the ground there.
     opts: h (6, from the ground to the walk on top), w (6, its width), foot (4, how far it goes on down into the
     hill), lite (no teeth on the battlements: for the far parts), towers (every so many metres a tower; 0 = none),
     from (where along the line the first tower stands, half of `towers`). → one BufferGeometry (about 14 triangles
     a piece of wall, 10 more for each tooth, 50 a tower) */
  C.wallAlong = function (pts, opts) {
    ready();
    const o = opts || {}, h = o.h || 6, w = o.w || 6, foot = o.foot === undefined ? 4 : o.foot, teeth = !o.lite, every = o.towers || 0, S = soup(), parts = [], n = pts.length;
    if (n < 2) return new T.BufferGeometry();
    // the way to the right at each point: the mean of the two pieces that meet there, so the corners close
    const side = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dz === 0 && dx === 0 ? 0 : dx / l];
    });
    const at = (i, off, y) => [pts[i][0] + side[i][0] * off, y, pts[i][2] + side[i][1] * off];
    let run = 0, next = every ? (o.from === undefined ? every / 2 : o.from) : Infinity, tooth = 1; // (metres along the wall: the next tower, the next tooth)
    for (let i = 0; i + 1 < n; i++) {
      const a = pts[i], b = pts[i + 1], ta = a[1] + h, tb = b[1] + h, sh = BRICK[i % 3], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      S.quad(at(i, -w / 2 + 0.45, ta), at(i, w / 2 - 0.45, ta), at(i + 1, w / 2 - 0.45, tb), at(i + 1, -w / 2 + 0.45, tb), PAVE, UPV);
      [-1, 1].forEach((s) => {
        const e = (s * w) / 2, ei = s * (w / 2 - 0.45), dir = [side[i][0] * s, 0, side[i][1] * s];
        S.quad(at(i, e, a[1] - foot), at(i + 1, e, b[1] - foot), at(i + 1, e, tb + 1), at(i, e, ta + 1), sh, dir);              // its side, up to the top of the parapet
        S.quad(at(i, e, ta + 1), at(i + 1, e, tb + 1), at(i + 1, ei, tb + 1), at(i, ei, ta + 1), BRICK_L, UPV);                // the top of the parapet
        S.quad(at(i, ei, ta + 1), at(i + 1, ei, tb + 1), at(i + 1, ei, tb), at(i, ei, ta), BRICK[(i + 1) % 3], [-dir[0], 0, -dir[2]]); // and its inner face
      });
      if (teeth) for (; tooth < run + len; tooth += 2.2) {
        const f = (tooth - run) / (len || 1), y = ta + (tb - ta) * f + 1, cx = a[0] + (b[0] - a[0]) * f, cz = a[2] + (b[2] - a[2]) * f, ry = Math.atan2(b[0] - a[0], b[2] - a[2]);
        [-1, 1].forEach((s) => parts.push(K.g(new T.BoxGeometry(0.42, 0.7, 0.9), BRICK[s > 0 ? 0 : 2], cx + side[i][0] * s * (w / 2 - 0.22), y + 0.35, cz + side[i][1] * s * (w / 2 - 0.22), 0, ry, 0)));
      }
      run += len;
      while (run >= next) {
        const f = 1 - (run - next) / (len || 1), cx = a[0] + (b[0] - a[0]) * f, cz = a[2] + (b[2] - a[2]) * f, y = a[1] + (b[1] - a[1]) * f, ry = Math.atan2(b[0] - a[0], b[2] - a[2]);
        parts.push(K.g(new T.BoxGeometry(w + 3, h + foot + 3.4, w + 2), BRICK[1], cx, y - foot + (h + foot + 3.4) / 2, cz, 0, ry, 0), K.g(new T.BoxGeometry(w + 3.3, 0.35, w + 2.3), BRICK_L, cx, y + h + 2.6, cz, 0, ry, 0),
          K.g(new T.BoxGeometry(w + 1.2, 0.8, w + 0.4), BRICK[2], cx, y + h + 3.8, cz, 0, ry, 0), K.g(new T.BoxGeometry(w * 0.5, 1.9, 0.12), DARK, cx, y + 1.2, cz, 0, ry + PI / 2, 0));
        next += every;
      }
    }
    parts.push(S.geo());
    return K.merge(parts);
  };
  /* a straight piece of the wall (opts.len, 30 m along z) with a tower in its middle: for the model sheet, and for
     whoever wants one piece of it to stand somewhere */
  MAKERS.wall = function (grp, u, o) {
    const len = o.len || 30, pts = [];
    for (let z = -len / 2; z <= len / 2 + 0.01; z += 2) pts.push([0, 0, z]);
    grp.add(new T.Mesh(geo('wall' + len + (o.lite ? 'l' : ''), () => C.wallAlong(pts, { foot: 0, towers: o.towers === undefined ? len : o.towers, lite: o.lite })), K.vmat()));
    u.r = len / 2; u.h = 7;
  };

  /* mist lying in a valley: soft white layers opts.r across (30), drifting slowly. See-through, so it is drawn after
     the solid things (it is not merged into anything else) */
  MAKERS.mist = function (grp, u, o, rnd, seed) {
    const r = o.r || 30, n = o.n || 6;
    const m = new T.Mesh(geo('mist' + r + '|' + n + '|' + (seed % 4), () => {
      const q = K.rng(300 + (seed % 4)), parts = [];
      for (let i = 0; i < n; i++) { const a = q() * TAU, d = q() * r * 0.45, sx = r * (0.55 + q() * 0.5), sz = r * (0.4 + q() * 0.35); parts.push(K.g(new T.PlaneGeometry(1, 1), WHITE, Math.cos(a) * d, i * 0.35, Math.sin(a) * d, -PI / 2, 0, q() * PI, sx, sz, 1)); }
      return K.merge(parts);
    }), X.MAT.mist || (X.MAT.mist = new T.MeshBasicMaterial({ map: X.puffTex(), transparent: true, opacity: 0.75, depthWrite: false, side: T.DoubleSide })));
    m.renderOrder = 2; grp.add(m);
    u.r = r; u.h = 3;
    const ph = seed * 2.1;
    u.update = function (dt, t) { m.position.x = Math.sin(t * 0.05 + ph) * r * 0.06; m.position.z = Math.cos(t * 0.04 + ph) * r * 0.05; m.rotation.y = Math.sin(t * 0.02 + ph) * 0.2; };
  };

  /* a kite of China on its string. The origin is where the string is held; the kite flies opts.h above it (12)
     and wanders in a slow figure of eight (inside the group). opts.shape: 'swallow' | 'butterfly' | 'fish'
     (by seed); opts.size (1 = 1.7 m across; festival kites are big, and 2 reads well 30 m away).
     The kite faces +Z: turn the group so +Z looks at the road */
  MAKERS.kite = function (grp, u, o, rnd, seed) {
    const shapes = ['swallow', 'butterfly', 'fish'], shape = shapes.indexOf(o.shape) >= 0 ? o.shape : shapes[seed % 3], h = o.h || 12, back = o.back === undefined ? h * 0.55 : o.back, sc = sizeOf(o);
    const kite = new T.Group();
    kite.scale.setScalar(sc);
    kite.add(new T.Mesh(geo('kite' + shape, () => {
      const S = soup(), face = (cx, cy, r) => { // big eyes and a smile, on both faces
        [-1, 1].forEach((sx) => { both(S, oval(cx + sx * r * 0.42, cy + r * 0.1, r * 0.3, r * 0.34, 9), WHITE, 0.03); both(S, oval(cx + sx * r * 0.42, cy + r * 0.08, r * 0.17, r * 0.2, 8), INK, 0.04); both(S, oval(cx + sx * r * 0.36, cy + r * 0.18, r * 0.06, r * 0.06, 5), WHITE, 0.05); both(S, oval(cx + sx * r * 0.7, cy - r * 0.25, r * 0.13, r * 0.09, 6), PAD, 0.03); });
        both(S, [[cx - r * 0.16, cy - r * 0.32], [cx + r * 0.16, cy - r * 0.32], [cx, cy - r * 0.46]], RED_D, 0.03);
      };
      if (shape === 'swallow') { // the swallow of Beijing: blue wings with red and gold, a white body, a forked tail
        const wing = [[-0.08, 0.32], [-0.5, 0.44], [-0.88, 0.38], [-0.82, 0.18], [-0.5, 0.05], [-0.08, 0.02]];
        flat(S, wing, BLUE, 0, 2); flat(S, mirror(wing), BLUE, 0, 2);
        const band = [[-0.12, 0.26], [-0.45, 0.34], [-0.66, 0.28], [-0.46, 0.13], [-0.12, 0.08]];
        both(S, band, RED, 0.01); both(S, mirror(band), RED, 0.01);
        both(S, [[-0.88, 0.38], [-0.72, 0.34], [-0.8, 0.2]], GOLD, 0.01); both(S, [[0.88, 0.38], [0.8, 0.2], [0.72, 0.34]], GOLD, 0.01);
        const tail = [[-0.04, -0.22], [-0.32, -0.82], [-0.17, -0.78], [0.0, -0.36]];
        flat(S, tail, RED, 0, 2); flat(S, mirror(tail), RED, 0, 2);
        both(S, [[-0.32, -0.82], [-0.24, -0.66], [-0.17, -0.78]], GOLD, 0.01); both(S, [[0.32, -0.82], [0.17, -0.78], [0.24, -0.66]], GOLD, 0.01);
        both(S, [[0, 0.36], [-0.15, 0.1], [0, -0.32], [0.15, 0.1]], WHITE, 0.02);
        both(S, [[0, 0.05], [-0.1, -0.05], [0, -0.22], [0.1, -0.05]], RED, 0.025);
        both(S, oval(0, 0.44, 0.17, 0.16, 12), '#2f3a6b', 0.025);
        face(0, 0.45, 0.15);
      } else if (shape === 'butterfly') { // a butterfly: pink and lilac wings with eyes on them
        [-1, 1].forEach((s) => {
          flat(S, oval(s * 0.42, 0.24, 0.46, 0.32, 12, s * 0.35), '#ff8fc0', 0, 2); flat(S, oval(s * 0.3, -0.24, 0.3, 0.24, 10, -s * 0.3), '#b99cff', 0, 2);
          both(S, oval(s * 0.5, 0.3, 0.16, 0.13, 9), GOLD, 0.01); both(S, oval(s * 0.5, 0.3, 0.08, 0.07, 7), WHITE, 0.015);
          both(S, oval(s * 0.3, -0.26, 0.1, 0.08, 8), '#7de3e0', 0.01);
        });
        both(S, oval(0, 0.0, 0.07, 0.36, 8), INK, 0.02);
        both(S, oval(0, 0.42, 0.14, 0.13, 10), INK, 0.02); face(0, 0.42, 0.12);
        [-1, 1].forEach((s) => both(S, [[s * 0.03, 0.52], [s * 0.2, 0.78], [s * 0.17, 0.79], [s * 0.01, 0.54]], INK, 0.02));
      } else { // a goldfish: round, orange, a tail like a fan
        flat(S, oval(0, 0.1, 0.36, 0.46, 14), '#ff8a3d', 0, 2);
        [[-0.3, '#ffb347'], [0, '#ffd35a'], [0.3, '#ffb347']].forEach(([x, col]) => flat(S, [[0, -0.28], [x - 0.2, -0.85], [x + 0.2, -0.85]], col, 0, 2));
        [-1, 1].forEach((s) => both(S, [[s * 0.3, 0.0], [s * 0.6, -0.12], [s * 0.34, -0.2]], '#ffd35a', 0.01));
        both(S, oval(0, -0.05, 0.2, 0.22, 10), '#ffd35a', 0.01);
        face(0, 0.3, 0.26);
      }
      return S.geo();
    }), K.vmat()));
    grp.add(kite);
    // the string: one line from the hand to the kite, drawn again as the kite moves
    const lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
    const line = new T.Line(lg, X.MAT.line || (X.MAT.line = new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 })));
    line.frustumCulled = false; grp.add(line);
    u.r = 0.3; u.h = h + 1; u.fly = kite; u.shape = shape;
    const ph = seed * 1.9, amp = Math.min(2.4, h * 0.2);
    u.update = function (dt, t) {
      const a = t * 0.5 + ph, x = Math.sin(a) * amp, y = h + Math.sin(a * 2) * amp * 0.35, z = -back + Math.cos(a * 0.7) * amp * 0.4;
      kite.position.set(x, y, z);
      kite.rotation.set(-0.35 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.22, -Math.cos(a) * 0.25 + Math.sin(t * 3.1 + ph) * 0.04);
      const p = lg.attributes.position.array; p[3] = x; p[4] = y - 0.35 * sc; p[5] = z; lg.attributes.position.needsUpdate = true;
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     the treasures: red lanterns and steamed buns; a heap of bamboo leaves, which is soft
     ===================================================================================== */
  /* a round red lantern with gold caps and a tassel, 1 m tall: it floats, turns and glows. collect() / reset() */
  MAKERS.lantern = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('lantern', () => { const parts = []; lamp(parts, 0, 0.5, 0, 1); parts.push(K.g(new T.TorusGeometry(0.07, 0.016, 4, 10), GOLD_D, 0, 0.55, 0)); return K.merge(parts); }), glowMat('cnLantern', '#ff6a2a', 0.36));
    treasure(grp, u, o, m, '#ffd9a8', 0.72, seed, 1.3);
    u.tick = function (dt, t) { m.rotation.z = Math.sin(t * 2.1 + seed) * 0.08; }; // it swings a little on the air
  };
  /* a bamboo steamer with three steamed buns, one of them a pink peach bun: 0.85 m across. collect() / reset() */
  MAKERS.bao = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('bao', () => {
      const parts = [ // (a warm wooden steamer with a red rim: white buns alone would vanish on a pale path)
        gcyl('#d9a35c', 0, -0.13, 0, 0.42, 0.4, 0.2, 14, 0, 0, 0, true), gcyl('#f0d7a4', 0, -0.2, 0, 0.405, 0.405, 0.04, 14),
        K.g(new T.TorusGeometry(0.42, 0.035, 4, 16), RED, 0, -0.03, 0, PI / 2, 0, 0), K.g(new T.TorusGeometry(0.4, 0.03, 4, 16), '#b07a3e', 0, -0.22, 0, PI / 2, 0, 0),
      ];
      [[0.17, 0.09], [-0.17, 0.1]].forEach(([x, z]) => parts.push(gs('#ffffff', x, -0.02, z, 0.17, 0.13, 0.17, 10, 6), gs('#f1e4cc', x, 0.1, z, 0.05, 0.03, 0.05, 6, 3), gs(RED_L, x, 0.125, z, 0.025, 0.012, 0.025, 5, 3)));
      // the peach bun: a little pointed, pink at its tip, two green leaves
      parts.push(gs('#fff3ec', 0, 0.0, -0.17, 0.17, 0.15, 0.17, 10, 7), gcone('#fff3ec', 0, 0.15, -0.17, 0.08, 0.1, 8), gs('#ff9fbf', 0, 0.16, -0.14, 0.07, 0.06, 0.06, 6, 4),
        petalAt('#7fcf6a', 0.06, -0.02, -0.03, 0.16, 0.06, 0.02, 1.2, 0.5), petalAt('#63b95a', -0.06, -0.02, -0.03, 0.15, 0.06, 0.02, 1.2, -0.5));
      return K.merge(parts).rotateX(0.32);
    }), glowMat('bao', '#ffb070', 0.16));
    treasure(grp, u, o, m, '#ffd9a0', 0.76, seed, 1.6);
  };
  const leaf = (col, x, y, z, ry, rz, s) => K.g(new T.OctahedronGeometry(1), col, x, y, z, 0, ry, rz, 0.16 * s, 0.014 * s, 0.045 * s, true);
  /* a heap of fallen bamboo leaves on the path, half a metre high: soft (userData.soft). bump(): it bursts into a
     whirl of leaves and comes to rest again */
  MAKERS.leaves = function (grp, u, o, rnd, seed) { X.softHeap(grp, u, o, 'leaves', FALLEN, leaf, sizeOf(o)); }; // (dry leaves are golden, the new ones still green)

  /* a string of red lanterns between two red poles. The string runs along x, so the model stands across the way
     and she rides under it (userData.clear = the height under the lowest lantern); turned by a quarter it runs
     beside the way. opts.span (9.4), opts.n lanterns (6), opts.h (the height of the pole tops, 5.2), opts.sag,
     opts.poles: false = hung between something else (two stalks of bamboo). It swings a little in the wind */
  MAKERS.lanterns = function (grp, u, o, rnd, seed) {
    const span = o.span || 9.4, n = o.n || 6, h = o.h || 5.2, sag = o.sag === undefined ? 0.5 : o.sag;
    if (o.poles !== false) grp.add(new T.Mesh(geo('lampPoles' + span + '|' + h, () => K.merge([-1, 1].flatMap((s) => [
      gcyl(RED, s * span / 2, (h + 0.3) / 2, 0, 0.09, 0.12, h + 0.3, 6), gcyl(STONE_D, s * span / 2, 0.2, 0, 0.22, 0.27, 0.4, 6),
      gbox(GOLD, s * span / 2, h * 0.62, 0, 0.27, 0.08, 0.27), gs(GOLD, s * span / 2, h + 0.42, 0, 0.14, 0.14, 0.14, 6, 4)]))), K.vmat()));
    const str = new T.Mesh(geo('lampStr' + [span, n, sag].join('|'), () => {
      const parts = [], yAt = (x) => -sag * (1 - (2 * x / span) * (2 * x / span)), pts = [];
      for (let i = 0; i <= 8; i++) { const x = -span / 2 + (i / 8) * span; pts.push([x, yAt(x), 0]); }
      for (let i = 0; i < 8; i++) parts.push(tube(pts[i], pts[i + 1], 0.018, GOLD_D, 3, 0.018, true));
      for (let i = 0; i < n; i++) { const x = -span / 2 + ((i + 0.5) / n) * span; lamp(parts, x, yAt(x), 0, 0.8); }
      return K.merge(parts);
    }), glowMat('cnLamp', '#ff5a2a', 0.3));
    str.position.y = h; grp.add(str);
    u.r = span / 2; u.h = h + 0.55; u.span = span; u.clear = h - sag - 0.85;
    const ph = seed * 1.3;
    u.update = function (dt, t) { str.rotation.x = Math.sin(t * 1.2 + ph) * 0.07 + Math.sin(t * 2.7 + ph) * 0.02; };
  };

  /* =====================================================================================
     the bamboo forest and its pandas
     ===================================================================================== */
  /* one tall stalk of bamboo: pale segments with light rings at the joints, leaves high up in feathery sprays */
  function stalk(parts, c, x, z, h, bend, dir, r, segs, sprays, rnd, rings) {
    const at = (f) => [x + Math.cos(dir) * bend * f * f, h * f, z + Math.sin(dir) * bend * f * f];
    for (let k = 0; k < segs; k++) {
      const ra = r * (1 - (k / segs) * 0.5), rb = r * (1 - ((k + 1) / segs) * 0.5);
      parts.push(tube(at(k / segs), at((k + 1) / segs), ra, c[k % 2], 4, rb, true));
      if (rings && k) { const p = at(k / segs); parts.push(gcyl(c[2], p[0], p[1], p[2], ra * 1.12, ra * 1.12, 0.07, 4, 0, 0, 0, true)); }
    }
    for (let k = 0; k < sprays; k++) {
      const f = 0.62 + (0.36 * (k + rnd() * 0.7)) / sprays, p = at(f), a = dir + (k / sprays) * TAU * 1.3 + rnd() * 1.2, len = 1.0 + rnd() * 0.6, droop = 0.2 + rnd() * 0.45, cd = Math.cos(droop) * len * 0.92;
      parts.push(K.g(new T.OctahedronGeometry(1), LEAF[k % 3], p[0] + Math.cos(a) * cd, p[1] - Math.sin(droop) * len * 0.92, p[2] - Math.sin(a) * cd, 0, a, -droop, len, 0.07, 0.42, true));
    }
  }
  /* a clump of four tall stalks of bamboo, 13 m, for a forest of hundreds (about 170 triangles; opts.lite: one
     stalk, about 50). For instancing: DU.rideScene.china.still('bamboo', { seed }) */
  MAKERS.bamboo = function (grp, u, o, rnd, seed) {
    const v = seed % 6, lite = !!o.lite, sc = sizeOf(o);
    grp.add(new T.Mesh(geo('bamboo' + v + (lite ? 'l' : ''), () => {
      const r = K.rng(5100 + v * 17), c = BAMBOO[v % 3], parts = [], n = lite ? 1 : 4;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 1.2, d = n === 1 ? 0 : 0.4 + r() * 0.5; stalk(parts, c, Math.cos(a) * d, Math.sin(a) * d, 11 + r() * 4 - i * 0.9, 0.9 + r() * 1.4, a + (r() - 0.5), 0.17 + r() * 0.05, 3, lite ? 4 : i ? 4 : 5, r, !lite && i < 2); }
      return K.merge(parts);
    }), K.vmat()));
    u.r = (lite ? 0.3 : 1) * sc; u.h = 14 * sc; u.size = sc;
    if (sc !== 1) grp.children[0].scale.setScalar(sc);
  };

  /* a giant panda sitting with a stalk of bamboo in its paws, 1.6 m to the tips of its ears. It munches, now and
     then lifts the stalk for a bite, and watches her (look()). wave(secs) / hello(): it lets go with one paw and
     waves to her. opts.cub: a little one, 0.85 m, with a bigger head and no bamboo, that rolls across the way like
     a ball: mode('walk' | 'sit') + userData.speed, hop() (it hops out of her way), bump() */
  MAKERS.panda = function (grp, u, o, rnd, seed) {
    const cub = !!o.cub, k = 'panda' + (cub ? 'c' : ''), sc = sizeOf(o) * (cub ? 0.56 : 1), P = 0.95;
    const roll = new T.Group(), all = new T.Group();
    roll.position.y = P * sc; all.position.y = -P * sc; all.scale.setScalar(sc);
    roll.add(all); grp.add(roll);
    const body = part(all, k + 'B', () => [
      // the black band over its shoulders, round its white chest
      paintWhere(gs(PANDA_W, 0, 0.55, -0.02, 0.44, 0.5, 0.4, 12, 9), (x, y, z) => (y > 0.7 + (z > 0 ? 0.24 * Math.cos(Math.min(1, Math.abs(x) / 0.3) * PI / 2) : 0) ? PANDA_B : null)),
      ...[-1, 1].flatMap((s) => [
        gs(PANDA_B, s * 0.24, 0.16, 0.22, 0.17, 0.16, 0.3, 9, 6),
        gs(PAD, s * 0.24, 0.16, 0.505, 0.1, 0.09, 0.035, 7, 4), ...[-1, 0, 1].map((i) => gs(PAD, s * 0.24 + i * 0.075, 0.27 - Math.abs(i) * 0.02, 0.48, 0.035, 0.035, 0.025, 5, 3)),
      ]),
      gs(PANDA_W, 0, 0.2, -0.42, 0.09, 0.08, 0.07, 6, 4),
    ]);
    const head = part(all, k + 'H', () => [
      gs(PANDA_W, 0, 1.22, 0.06, 0.36, 0.32, 0.32, 12, 9),
      gs(PANDA_W, 0, 1.1, 0.3, 0.17, 0.12, 0.12, 9, 6),
      gs(PANDA_B, 0, 1.16, 0.41, 0.06, 0.045, 0.04, 6, 4),
      smileOn(0, 1.1, 0.3, 0.17, 0.12, 0.12, 0.7, 0.45, 0.012),
      ...[-1, 1].flatMap((s) => [
        gs(PANDA_B, s * 0.25, 1.47, 0.0, 0.12, 0.12, 0.08, 8, 6),
        gs(PANDA_B, s * 0.13, 1.24, 0.33, 0.095, 0.125, 0.06, 8, 6, 0, s * 0.5),
        cheek(s * 0.22, 1.1, 0.29, 0.06, s * 0.9),
      ]),
    ], [0, 0.98, 0.04]);
    const eyes = part(head, k + 'E', () => [...eye(0.13, 1.25, 0.37, 0.055, 0.35), ...eye(-0.13, 1.25, 0.37, 0.055, -0.35)], [0, 1.25, 0.37]);
    if (cub) head.scale.setScalar(1.22); // a little one has a big head
    // the arms: the one on its right waves; the one on its left holds the bamboo (a grown-up's)
    const arm = (s, withStalk) => part(all, k + 'A' + s, () => {
      const parts = [sweep([[s * 0.36, 0.86, 0.04], [s * 0.4, 0.66, 0.26], [s * 0.16, 0.72, 0.44]], [0.13, 0.11, 0.1], PANDA_B, 7, 3), gs(PANDA_B, s * 0.14, 0.73, 0.46, 0.1, 0.09, 0.09, 7, 5), gs(PAD, s * 0.14, 0.645, 0.46, 0.05, 0.02, 0.05, 6, 3)];
      if (withStalk) {
        const A = [0.0, 0.56, 0.52], B = [0.78, 1.7, 0.2], at = (f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]; // (it leans out past its cheek, so her face stays clear)
        for (let i = 0; i < 4; i++) parts.push(tube(at(i / 4), at((i + 1) / 4), 0.045, BAMBOO[0][i % 2], 5), gcyl(BAMBOO[0][2], ...at((i + 1) / 4), 0.052, 0.052, 0.04, 5));
        [[0.2, 1.6, 0], [0.9, 1.3, 1.2], [2.4, 1.5, 2.6], [3.6, 1.2, 4]].forEach(([a, len, d]) => parts.push(K.g(new T.OctahedronGeometry(1), LEAF[d % 3 | 0], B[0] + Math.cos(a) * 0.2, B[1] + 0.02, B[2] + Math.sin(a) * 0.2, 0, a, -0.5, 0.28 * len, 0.02, 0.08, true)));
        parts.push(K.g(new T.OctahedronGeometry(1), LEAF[1], at(0.5)[0] + 0.15, at(0.5)[1], at(0.5)[2], 0, -0.4, -0.3, 0.26, 0.02, 0.07, true));
      }
      return parts;
    }, [s * 0.36, 0.86, 0.04]);
    const armR = arm(-1, false), armL = arm(1, !cub);
    armR.rotation.order = 'ZYX'; // (it lifts first, then swings out to the side)
    const sh = shadow(grp, 0.55 * sc, 0.6 * sc);
    u.r = 0.55 * sc; u.h = 1.6 * sc; u.size = sc; u.speed = 1.4;
    const live = alive(grp, u, { body, head, eyes, headYaw: 0.8, at: [0, 1.2, 0.2] }, seed), ph = seed * 1.7;
    let waveT = 0, waveK = 0, md = 'sit', spin = 0, hopT = 0;
    u.wave = function (secs) { waveT = secs || 2.6; };
    u.hello = function () { u.wave(2.8); }; // her bell: it waves
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.hop = function () { hopT = 0.7; };
    u.bump = function () { hopT = 0.7; u.bumped = true; };
    u.update = function (dt, t) {
      waveT = Math.max(0, waveT - dt); waveK = damp(waveK, waveT > 0 ? 1 : 0, 7, dt);
      // a bite every few seconds (a grown-up with its bamboo); a cub plays with its feet
      const cyc = (t * 0.27 + ph) % 1, bite = cub ? 0 : (cyc < 0.25 ? Math.sin((cyc / 0.25) * PI) : 0) * (1 - waveK), chew = cub ? 0 : Math.max(0, Math.sin(t * 9)) * 0.05 * (cyc < 0.6 ? 1 : 0.3);
      live(dt, t, bite * 0.14 + chew, false, waveK * Math.sin(t * 4) * 0.08);
      armL.rotation.set(-bite * 0.3 - (cub ? Math.max(0, Math.sin(t * 2 + ph)) * 0.2 : 0), 0, bite * 0.12);
      armR.rotation.set(-bite * 0.3 - waveK * 1.65, 0, -bite * 0.12 + waveK * (0.85 + Math.sin(t * 10) * 0.3)); // up and out past its head, waving
      // a cub rolls like a ball while it crosses, and sits up again when it gets there
      if (md === 'walk') spin += (dt * u.speed) / (P * sc);
      else { const rest = Math.round(spin / TAU) * TAU; spin = damp(spin, rest, 6, dt); }
      roll.rotation.x = spin;
      hopT = Math.max(0, hopT - dt);
      roll.position.y = P * sc + (Math.abs(Math.sin(hopT * 9)) * hopT * 0.6 + (md === 'walk' ? Math.abs(Math.sin(spin)) * 0.05 : 0)) * sc;
      sh.scale.set(0.55 * sc, 0.6 * sc, 1);
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     the garden of the dragon
     ===================================================================================== */
  /* a pagoda of China: eight-sided, seven storeys (opts.floors), 33 m to its golden tip; white walls with red
     pillars and doors, green glazed roofs with gold edges that turn up, a little bell at every corner */
  MAKERS.pagoda = function (grp, u, o) {
    const sc = sizeOf(o), floors = o.floors || 7, RISE = 0.95, LAST = 2.6;
    let top = 0.9;
    for (let i = 0; i < floors; i++) top += (i ? 2.4 : 3.4) + (i + 1 === floors ? 0 : RISE);
    const m = new T.Mesh(geo('pagoda' + floors, () => {
      const S = soup(), parts = [gcyl(STONE_D, 0, 0.3, 0, 6.8, 7.2, 0.6, 8, 0, PI / 8, 0), gcyl(STONE, 0, 0.75, 0, 6.2, 6.4, 0.3, 8, 0, PI / 8, 0), gbox(STONE, 0, 0.35, 7.0, 3, 0.7, 1.8)];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (Math.abs(Math.sin(a / 2)) < 0.08) continue; parts.push(gcyl(WHITE, Math.sin(a) * 6.25, 1.1, Math.cos(a) * 6.25, 0.07, 0.07, 0.5, 4)); } // the rail of the terrace (open at its steps)
      let y = 0.9;
      for (let i = 0; i < floors; i++) {
        const b = 3.6 - i * 0.3, hgt = i ? 2.4 : 3.4, e = b + 1.9 - i * 0.08, last = i + 1 === floors, kk = last ? 0.03 : (b - 0.22) / e;
        parts.push(gcyl(PLASTER, 0, y + hgt / 2, 0, b, b, hgt, 8, 0, PI / 8, 0), gcyl(RED, 0, y + hgt - 0.2, 0, b + 0.03, b + 0.03, 0.4, 8, 0, PI / 8, 0), gcyl(BLUE, 0, y + hgt + 0.05, 0, b + 0.3, b + 0.06, 0.22, 8, 0, PI / 8, 0));
        for (let c = 0; c < 8; c++) { const a = PI / 8 + (c * PI) / 4; parts.push(gcyl(RED, Math.sin(a) * b, y + hgt / 2, Math.cos(a) * b, 0.17, 0.17, hgt, 4, 0, 0, 0, true)); }
        // a red door with a gold line down its middle on four faces, a green window on the other four
        for (let c = 0; c < 8; c++) {
          const a = (c * PI) / 4, d = b * Math.cos(PI / 8) + 0.03, x = Math.sin(a) * d, z = Math.cos(a) * d;
          if (c % 2 === 0) parts.push(K.g(new T.PlaneGeometry(i ? 0.9 : 1.4, i ? 1.3 : 2.2), i ? RED : '#c9473a', x, y + (i ? hgt * 0.45 : 1.25), z, 0, a, 0), K.g(new T.PlaneGeometry(0.07, i ? 1.1 : 1.9), GOLD, x + Math.sin(a) * 0.015, y + (i ? hgt * 0.45 : 1.25), z + Math.cos(a) * 0.015, 0, a, 0));
          else parts.push(K.g(new T.PlaneGeometry(0.8, 0.8), JADE, x, y + hgt * 0.5, z, 0, a, 0), K.g(new T.PlaneGeometry(0.5, 0.5), '#ffe9b0', x + Math.sin(a) * 0.015, y + hgt * 0.5, z + Math.cos(a) * 0.015, 0, a, 0));
        }
        if (i) parts.push(gcyl(RED, 0, y + 0.55, 0, b + 0.62, b + 0.62, 0.12, 8, 0, PI / 8, 0, true));
        const lift = 0.85 - i * 0.04;
        roof(S, ngon(8, e, PI / 8), y + hgt + 0.15, last ? LAST : RISE, [kk, kk], { cols: GREEN_T, edge: GOLD, under: '#3f7fa8', wall: [(b + 0.3) / e, (b + 0.3) / e], lift, thick: 0.2, rows: last ? 3 : 2, div: 3 });
        for (let c = 0; c < 8; c++) { const a = PI / 8 + (c * PI) / 4; parts.push(gcone(GOLD, Math.cos(a) * e, y + hgt + 0.15 + lift - 0.42, Math.sin(a) * e, 0.1, 0.24, 4)); } // a little bell at every corner
        y += hgt + (last ? 0 : RISE);
      }
      const ys = y + 0.15 + LAST;
      parts.push(gcyl(GOLD_D, 0, ys + 0.2, 0, 0.3, 0.5, 0.5, 8), gs(GOLD, 0, ys + 0.85, 0, 0.42, 0.42, 0.42, 9, 6), gs(GOLD, 0, ys + 1.6, 0, 0.28, 0.32, 0.28, 8, 5), gcyl(GOLD, 0, ys + 2.6, 0, 0.05, 0.08, 1.8, 5), gs(GOLD, 0, ys + 3.55, 0, 0.16, 0.22, 0.16, 6, 4));
      for (let j = 0; j < 4; j++) parts.push(gcyl(GOLD_D, 0, ys + 2.0 + j * 0.3, 0, 0.22 - j * 0.03, 0.22 - j * 0.03, 0.07, 8));
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 7 * sc, 7 * sc, 0.2);
    u.r = 6.8 * sc; u.h = (top + 0.15 + LAST + 3.8) * sc; u.size = sc;
  };

  /* the gate of the garden (a paifang), to ride through along z: four red pillars on white stones, painted beams of
     blue, green and gold, three roofs of yellow tiles, and the name of the garden on a red plate in the middle
     (opts.text 'גן הדרקון', read from +Z; opts.back on the far side). 8.9 m between its middle pillars, 6 m under
     the beam, 17.6 m wide, 9.4 m high. pass(): its plate flashes */
  MAKERS.paifang = function (grp, u, o, rnd, seed) {
    const w = o.inner || 8.9, xi = w / 2 + 0.38, xo = xi + 3.6;
    grp.add(new T.Mesh(geo('paifang' + w, () => {
      const S = soup(), parts = [];
      [[xi, 7.4], [xo, 5.7]].forEach(([x, hh]) => [-1, 1].forEach((s) => parts.push(
        gcyl(RED, s * x, hh / 2, 0, 0.34, 0.36, hh, 10), gcyl(STONE, s * x, 0.45, 0, 0.6, 0.66, 0.9, 8), gcyl(STONE_D, s * x, 0.95, 0, 0.42, 0.55, 0.14, 8),
        gbox(STONE, s * x, 0.7, 0.75, 0.42, 1.4, 0.8, -0.35, 0, 0), gbox(STONE, s * x, 0.7, -0.75, 0.42, 1.4, 0.8, 0.35, 0, 0))));
      // painted beams: a blue one and a green one over each opening, gold patterns, little brackets of every colour under the roofs
      const beams = (x0, x1, y) => {
        const cx = (x0 + x1) / 2, L = x1 - x0;
        parts.push(gbox(BLUE, cx, y, 0, L, 0.55, 0.5), gbox(JADE, cx, y + 0.62, 0, L, 0.5, 0.46), gbox(RED, cx, y - 0.4, 0, L, 0.22, 0.4));
        [-1, 1].forEach((s) => {
          for (let i = 0; i < Math.round(L / 0.8); i++) { const x = x0 + 0.4 + i * 0.8; parts.push(gbox(i % 2 ? GOLD : WHITE, x, y, s * 0.26, 0.24, 0.24, 0.02, 0, 0, PI / 4)); }
          parts.push(gbox(GOLD, cx, y + 0.62, s * 0.24, L - 0.6, 0.08, 0.02));
          for (let i = 0; i < Math.round(L / 0.55); i++) parts.push(gbox([GOLD, JADE, BLUE, RED][i % 4], x0 + 0.27 + i * 0.55, y + 1.0, s * 0.22, 0.3, 0.26, 0.3));
        });
      };
      beams(-xi, xi, 6.3); beams(-xo, -xi, 4.6); beams(xi, xo, 4.6);
      const rf = (cx, y, hw) => { roof(S, rect(hw, 1.35, cx, 0), y, 1.3, [0.78, 0.04], { cols: YELLOW_T, edge: GOLD_D, under: BLUE, wall: [(hw - 0.9) / hw, 0.3], lift: 0.55, thick: 0.18, cx }); parts.push(gbox(GOLD_D, cx, y + 1.38, 0, hw * 1.55, 0.24, 0.32)); [-1, 1].forEach((s) => parts.push(sweep([[cx + s * hw * 0.78, y + 1.45, 0], [cx + s * (hw * 0.78 + 0.25), y + 1.95, 0], [cx + s * (hw * 0.78 - 0.1), y + 2.3, 0]], [0.16, 0.12, 0.05], GOLD, 6, 3))); };
      rf(0, 7.5, xi + 1.1); rf(-(xi + xo) / 2, 5.8, 2.6); rf((xi + xo) / 2, 5.8, 2.6);
      // the plate: a red board with a gold frame (the words are a sign of their own)
      [-1, 1].forEach((s) => parts.push(gbox(GOLD, 0, 6.95, s * 0.27, 3.5, 1.05, 0.06), gbox(RED_D, 0, 6.95, s * 0.3, 3.3, 0.88, 0.04)));
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat()));
    const text = o.text === undefined ? 'גן הדרקון' : o.text;
    const plate = (txt, s) => { const b = K.sign(txt, { h: 0.66, bg: RED_D, fg: GOLD, pad: 0.35, radius: 0.1 }); if (b.userData.w > 3.1) b.scale.setScalar(3.1 / b.userData.w); b.position.set(0, 6.95, s * 0.33); if (s < 0) b.rotation.y = PI; grp.add(b); };
    if (text) plate(text, 1);
    if (o.back || text) plate(o.back || text, -1);
    const glow = X.halo('#fff3b0', 1, 0.85);
    glow.position.set(0, 6.95, 0.4); glow.visible = false; grp.add(glow);
    u.r = xo + 0.6; u.h = 9.4; u.inner = w; u.clear = 5.7; u.gate = true;
    let pt = -1;
    u.pass = function () { pt = 0; glow.visible = true; };
    u.update = function (dt) {
      if (pt < 0) return;
      pt += dt;
      const k = pt / 0.9;
      if (k >= 1) { pt = -1; glow.visible = false; return; }
      glow.scale.setScalar(1.5 + Math.sin(k * PI) * 4);
    };
  };

  /* a moon gate: a white garden wall with a round way through it (she rides through along z), a ring of grey stone
     round it, a little roof of grey tiles along the top, a lattice window on each side and red lanterns at the gate.
     opts.len (18 m of wall). The round way is 6.1 m wide at the ground, 7.6 m at the height of her head, 6.3 m high.
     pass(): the lanterns swing */
  MAKERS.moongate = function (grp, u, o, rnd, seed) {
    const len = o.len || 18, R = 3.9, CY = 2.4, H = 7.3, Dp = 0.7, xg = Math.sqrt(R * R - CY * CY), aL = PI + Math.asin(CY / R), aR = -Math.asin(CY / R), N = 28;
    const circ = (a, r) => [Math.cos(a) * r, CY + Math.sin(a) * r];
    grp.add(new T.Mesh(geo('moongate' + len, () => {
      const S = soup(), parts = [], s = new T.Shape();
      s.moveTo(-len / 2, 0); s.lineTo(-xg, 0);
      for (let i = 1; i < N; i++) { const p = circ(aL + ((aR - aL) * i) / N, R); s.lineTo(p[0], p[1]); }
      s.lineTo(xg, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, H); s.lineTo(-len / 2, H); s.closePath();
      parts.push(extrude(s, Dp, PLASTER, 0, 0, 0));
      // the ring of stone round the way, on both faces, and a grey band along the foot of the wall
      [-1, 1].forEach((f) => {
        const z = f * (Dp / 2 + 0.04);
        for (let i = 0; i < N; i++) { const a0 = aL + ((aR - aL) * i) / N, a1 = aL + ((aR - aL) * (i + 1)) / N, p = circ(a0, R), q = circ(a1, R), P2 = circ(a0, R + 0.5), Q2 = circ(a1, R + 0.5); S.quad([p[0], p[1], z], [q[0], q[1], z], [Q2[0], Q2[1], z], [P2[0], P2[1], z], i % 2 ? STONE_D : '#cfc7b8', [0, 0, f]); }
        [-1, 1].forEach((q) => parts.push(gbox('#a9b0b8', q * (len / 2 + xg) / 2, 0.3, f * (Dp / 2 + 0.03), len / 2 - xg - 0.4, 0.6, 0.06)));
        // a hexagonal window with a lattice of green
        [-1, 1].forEach((q) => {
          const cx = q * (len / 2 + xg + 0.5) / 2, cy = 3.6;
          flat(S, ngon(6, 1.05, PI / 6).map(([x, y]) => [cx + x, cy + y]), STONE_D, z, f);
          flat(S, ngon(6, 0.85, PI / 6).map(([x, y]) => [cx + x, cy + y]), '#d9efe6', z + f * 0.01, f);
          for (let k = -1; k <= 1; k++) { parts.push(gbox(JADE, cx + k * 0.32, cy, z + f * 0.03, 0.07, 1.5, 0.04), gbox(JADE, cx, cy + k * 0.32, z + f * 0.03, 1.5, 0.07, 0.04)); }
        });
        [-1, 1].forEach((q) => parts.push(tube([q * (xg + 1.0), 5.0, z], [q * (xg + 1.0), 5.0, z + f * 0.5], 0.03, DARK, 4)));
      });
      roof(S, rect(len / 2 + 0.4, 0.75), H, 0.6, [0.985, 0.05], { cols: GREY_T, edge: '#5b6478', under: '#d9d3c6', wall: [len / (len + 0.8), 0.45], lift: 0.35, thick: 0.14, rows: 2 });
      parts.push(gbox('#5b6478', 0, H + 0.65, 0, len + 0.4, 0.18, 0.22));
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat()));
    const lamps = [-1, 1].map((f) => {
      const m = new T.Mesh(geo('moonLamps', () => { const parts = []; [-1, 1].forEach((q) => lamp(parts, q * (xg + 1.0), 0, 0, 0.85)); return K.merge(parts); }), glowMat('cnLamp', '#ff5a2a', 0.3));
      m.position.set(0, 5.0, f * (Dp / 2 + 0.48)); grp.add(m);
      return m;
    });
    u.r = len / 2; u.h = H + 0.8; u.inner = xg * 2; u.clear = CY + R - 0.6; u.gate = true;
    const ph = seed * 1.7;
    let pt = -1;
    u.pass = function () { pt = 0; };
    u.update = function (dt, t) {
      let swing = Math.sin(t * 1.4 + ph) * 0.05;
      if (pt >= 0) { pt += dt; const k = Math.exp(-1.6 * pt); swing += Math.sin(pt * 6.5) * 0.45 * k; if (k < 0.02) pt = -1; }
      lamps[0].rotation.x = swing; lamps[1].rotation.x = -swing;
    };
  };

  /* a pavilion by the water: six red pillars on a stone floor, benches between them, a roof of green tiles that
     sweeps up at its six corners, a golden top. 8.8 m across under its roof, 7.4 m high */
  MAKERS.pavilion = function (grp, u, o) {
    const sc = sizeOf(o);
    const m = new T.Mesh(geo('pavilion', () => {
      const S = soup(), parts = [gcyl(STONE_D, 0, 0.25, 0, 3.6, 3.8, 0.5, 6), gcyl(STONE, 0, 0.56, 0, 3.4, 3.5, 0.12, 6), gbox(STONE, 0, 0.2, 3.9, 2.0, 0.4, 0.9)];
      for (let c = 0; c < 6; c++) {
        const a = (c * PI) / 3, x = Math.sin(a) * 2.9, z = Math.cos(a) * 2.9;
        parts.push(gcyl(RED, x, 2.2, z, 0.17, 0.19, 3.3, 8), gcyl(STONE_D, x, 0.7, z, 0.26, 0.28, 0.2, 8));
        const b = ((c + 0.5) * PI) / 3, bx = Math.sin(b) * 2.5, bz = Math.cos(b) * 2.5;
        if (c !== 0 && c !== 5) parts.push(gbox(WOOD, bx, 1.05, bz, 2.4, 0.1, 0.5, 0, b, 0), gbox(WOOD_D, bx, 0.85, bz, 2.3, 0.3, 0.08, 0, b, 0)); // benches (the side she sees from the way is open)
        parts.push(gbox(RED_D, Math.sin(b) * 2.55, 3.45, Math.cos(b) * 2.55, 2.75, 0.1, 0.1, 0, b, 0), gbox(RED_D, Math.sin(b) * 2.55, 3.15, Math.cos(b) * 2.55, 2.75, 0.06, 0.06, 0, b, 0));
        for (let k = -2; k <= 2; k++) parts.push(gbox(RED_D, Math.sin(b) * 2.55 + Math.cos(b) * k * 0.5, 3.3, Math.cos(b) * 2.55 - Math.sin(b) * k * 0.5, 0.05, 0.3, 0.05, 0, b, 0));
      }
      parts.push(gcyl(BLUE, 0, 3.75, 0, 3.15, 3.0, 0.3, 6), gcyl(JADE, 0, 4.0, 0, 3.3, 3.15, 0.2, 6));
      roof(S, ngon(6, 4.4, PI / 6), 4.1, 2.4, [0.06, 0.06], { cols: GREEN_T, edge: GOLD, under: '#3f7fa8', wall: [0.72, 0.72], lift: 1.15, thick: 0.2 });
      parts.push(gcyl(GOLD_D, 0, 6.6, 0, 0.14, 0.3, 0.4, 6), gs(GOLD, 0, 6.95, 0, 0.26, 0.26, 0.26, 8, 5), gs(GOLD, 0, 7.3, 0, 0.13, 0.17, 0.13, 6, 4));
      for (let c = 0; c < 6; c++) { const a = PI / 6 + (c * PI) / 3; parts.push(gcone(GOLD, Math.cos(a) * 4.4, 4.1 + 1.15 - 0.4, Math.sin(a) * 4.4, 0.09, 0.22, 5)); }
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 4.4 * sc, 4.4 * sc, 0.2);
    u.r = 4.4 * sc; u.h = 7.4 * sc; u.size = sc;
  };

  /* a zigzag bridge of grey stone with red rails, low over the water (people walk on it; she rides past it).
     opts.legs (5), opts.leg (6 m each), opts.w (2.4), opts.ang (how far each leg turns, 0.55 rad), opts.y (the deck
     over the water, 0.7). It runs along z, its middle at the origin. userData.pts: its middle line, [[x, z], …] */
  MAKERS.zigzag = function (grp, u, o) {
    const legs = o.legs || 5, L = o.leg || 6, w = o.w || 2.4, ang = o.ang === undefined ? 0.55 : o.ang, y = o.y || 0.7, pts = [[0, 0]];
    for (let i = 0; i < legs; i++) { const d = i % 2 ? -ang : ang, p = pts[i]; pts.push([p[0] + Math.sin(d) * L, p[1] + Math.cos(d) * L]); }
    const mx = (pts[0][0] + pts[legs][0]) / 2, mz = (pts[0][1] + pts[legs][1]) / 2;
    pts.forEach((p) => { p[0] -= mx; p[1] -= mz; });
    grp.add(new T.Mesh(geo('zigzag' + [legs, L, w, ang, y].join('|'), () => {
      const parts = [];
      for (let i = 0; i < legs; i++) {
        const a = pts[i], b = pts[i + 1], d = Math.atan2(b[0] - a[0], b[1] - a[1]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, sx = Math.cos(d), sz = -Math.sin(d);
        parts.push(K.g(new T.BoxGeometry(w, 0.26, L + w * 0.5), STONE, cx, y, cz, 0, d, 0));
        [-1, 1].forEach((s) => {
          parts.push(K.g(new T.BoxGeometry(0.09, 0.09, L), RED, cx + sx * s * (w / 2 - 0.08), y + 0.95, cz + sz * s * (w / 2 - 0.08), 0, d, 0), K.g(new T.BoxGeometry(0.06, 0.06, L), RED, cx + sx * s * (w / 2 - 0.08), y + 0.5, cz + sz * s * (w / 2 - 0.08), 0, d, 0));
          for (let k = 0; k <= 3; k++) { const f = k / 3 - 0.5, px = cx + Math.sin(d) * f * L + sx * s * (w / 2 - 0.08), pz = cz + Math.cos(d) * f * L + sz * s * (w / 2 - 0.08); parts.push(gbox(STONE_D, px, y + 0.55, pz, 0.16, 0.95, 0.16), gs(STONE, px, y + 1.08, pz, 0.11, 0.1, 0.11, 6, 4)); }
        });
      }
      pts.forEach((p) => parts.push(gbox(STONE_D, p[0], y - 0.9, p[1], w * 0.8, 1.6, w * 0.8)));
      return K.merge(parts);
    }), K.vmat()));
    u.r = Math.hypot(pts[0][0], pts[0][1]) + w; u.h = y + 1.2; u.pts = pts;
  };

  /* lotus on a pond: round leaves lying on the water and a few standing up on their stems, pink flowers open and in
     bud. opts.r (3 m across). The origin is on the water. One geometry (about 600 triangles): many patches are cheap */
  MAKERS.lotus = function (grp, u, o, rnd, seed) {
    const v = seed % 3, r = o.r || 3;
    grp.add(new T.Mesh(geo('lotus' + v + '|' + r, () => {
      const q = K.rng(810 + v * 7), S = soup(), parts = [], G = ['#5fb46a', '#72c172', '#4fa35e'];
      const pad = (x, y, z, rr, cup, col) => { // a round leaf with a notch, cup = how far its rim rises
        const n0 = q() * TAU, N = 11;
        for (let i = 0; i < N; i++) { const a0 = n0 + 0.3 + (i / N) * (TAU - 0.6), a1 = n0 + 0.3 + ((i + 1) / N) * (TAU - 0.6); S.tri([x, y, z], [x + Math.cos(a1) * rr, y + cup, z + Math.sin(a1) * rr], [x + Math.cos(a0) * rr, y + cup, z + Math.sin(a0) * rr], i % 3 ? col : tint(col, '#d7f0a8', 0.35), cup ? 2 : UPV); }
      };
      const n = Math.round(r * 3.2);
      for (let i = 0; i < n; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * 0.5; pad(Math.cos(a) * d, 0.04 + i * 0.003, Math.sin(a) * d, 0.35 + q() * 0.3, 0, G[i % 3]); }
      for (let i = 0; i < Math.round(r * 0.8); i++) { const a = q() * TAU, d = q() * r * 0.4, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = 0.5 + q() * 0.5; parts.push(tube([x, -0.2, z], [x, hh, z], 0.025, '#5f9f52', 4)); pad(x, hh, z, 0.42, 0.14, G[i % 3]); }
      for (let i = 0; i < Math.round(r * 1.0); i++) {
        const a = q() * TAU, d = q() * r * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = 0.6 + q() * 0.5;
        parts.push(tube([x, -0.2, z], [x, hh, z], 0.022, '#5f9f52', 4));
        if (i % 3 === 2) { parts.push(petalAt('#ff9fc6', x, hh, z, 0.3, 0.09, 0.09, 0, 0, 6, 5), gcone('#ffc2dc', x, hh + 0.33, z, 0.05, 0.1, 5)); continue; } // a bud
        for (let k = 0; k < 6; k++) parts.push(petalAt(k % 2 ? '#ff8fbf' : '#ffa8cf', x, hh, z, 0.32, 0.11, 0.035, 0.75, (k / 6) * TAU));
        for (let k = 0; k < 5; k++) parts.push(petalAt('#ffd0e4', x, hh, z, 0.25, 0.09, 0.03, 0.35, (k / 5) * TAU + 0.6));
        parts.push(gcyl('#ffe066', x, hh + 0.08, z, 0.07, 0.05, 0.06, 7));
      }
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat()));
    u.r = r / 2; u.h = 1.2;
  };

  /* a weeping willow by the water: a leaning trunk, a soft crown and long strands that hang down. 8 m tall,
     its crown 3.4 m to each side (userData.crown). opts.lite: fewer strands */
  MAKERS.willow = function (grp, u, o, rnd, seed) {
    const v = seed % 3, lite = !!o.lite, sc = sizeOf(o);
    const m = new T.Mesh(geo('willow' + v + (lite ? 'l' : ''), () => {
      const q = K.rng(620 + v * 11), bark = '#8b7766', G = ['#a9d97a', '#93cc68', '#c2e693'], lean = (v - 1) * 0.5;
      const parts = [sweep([[0, 0, 0], [lean * 0.4, 1.6, 0.1], [lean, 3.0, -0.1]], [0.42, 0.3, 0.24], bark, 6, 3)];
      const fork = [lean, 3.0, -0.1], ends = [];
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + v, end = [fork[0] + Math.cos(a) * 1.7, 5.0 + q() * 0.7, fork[2] + Math.sin(a) * 1.7]; ends.push(end); parts.push(tube(fork, end, 0.17, bark, 5, 0.07, true)); }
      // the crown: a low dome, and round its edge a curtain of strands that hang almost to the ground (two rings of
      // them, so the inside is not empty), each one bending out a little and ending at its own length
      parts.push(speckle(gico(G[0], fork[0], 5.6, fork[2], 2.9, 1.7, 2.9, 1), G[2], 0.3, q), speckle(gico(G[1], fork[0] + 0.8, 6.6, fork[2] - 0.5, 1.6, 1.0, 1.6, 0), G[2], 0.3, q));
      const S = soup(), ring = (n, r0, y0, l0, l1, k) => {
        for (let i = 0; i < n; i++) {
          const a0 = ((i + q() * 0.3) / n) * TAU, a1 = a0 + (TAU / n) * 0.8, len = l0 + q() * (l1 - l0), col = G[(i + k) % 3], r = r0 * (0.9 + q() * 0.2), y = y0 + (q() - 0.5) * 0.6;
          const p = (a, rr, yy) => [fork[0] + Math.cos(a) * rr, yy, fork[2] + Math.sin(a) * rr];
          const mid = y - len * 0.4, bot = y - len, out = 0.55 + q() * 0.4;
          S.quad(p(a0, r, y), p(a1, r, y), p(a1, r + out, mid), p(a0, r + out, mid), col, 2);
          S.quad(p(a0, r + out, mid), p(a1, r + out, mid), p((a0 + a1) / 2 + 0.03, r + out + 0.15, bot), p((a0 + a1) / 2 - 0.03, r + out + 0.15, bot), tint(col, '#5a9a4a', 0.12), 2); // narrowing to a point
        }
      };
      ring(lite ? 16 : 26, 2.4, 5.3, 2.4, 4.6, 0);
      if (!lite) ring(14, 1.4, 5.6, 1.8, 3.4, 1);
      parts.push(S.geo());
      return K.merge(parts);
    }), K.vmat());
    m.scale.setScalar(sc); grp.add(m);
    shadow(grp, 3.2 * sc, 3.2 * sc, 0.18);
    u.r = 0.5 * sc; u.h = 7.6 * sc; u.crown = 3.4 * sc; u.size = sc;
  };

  /* ---------- the festival dragon ---------- */
  const SKIN = ['#f6cba3', '#e8b48a', '#f3d2b4', '#d9a27a'];
  /* someone who dances under the dragon: 1.65 m, a yellow tunic with a red sash, red trousers, a red band in the
     hair, both hands on the pole in front of them (the pole is part of the figure, up to y = 2.1) */
  function dancerGeo(v) {
    const sk = SKIN[v % SKIN.length], parts = [
      tube([0.1, 0.85, 0], [0.1, 0.08, 0.18], 0.075, RED, 5, 0.065), tube([-0.1, 0.85, 0], [-0.1, 0.08, -0.16], 0.075, RED, 5, 0.065),
      gs(INK, 0.1, 0.06, 0.24, 0.07, 0.06, 0.12, 5, 3), gs(INK, -0.1, 0.06, -0.1, 0.07, 0.06, 0.12, 5, 3),
      gcyl(GOLD, 0, 1.12, 0, 0.17, 0.23, 0.6, 7), gcyl(RED, 0, 0.9, 0, 0.225, 0.225, 0.12, 7),
      gs(sk, 0, 1.6, 0.01, 0.15, 0.16, 0.15, 7, 5), K.g(new T.SphereGeometry(0.162, 7, 3, 0, TAU, 0, PI * 0.5), '#3a3040', 0, 1.62, -0.01, -0.35, 0, 0),
      K.g(new T.TorusGeometry(0.155, 0.028, 3, 9), RED, 0, 1.66, 0, PI / 2 + 0.3, 0, 0),
      gs(INK, 0.055, 1.62, 0.135, 0.024, 0.03, 0.015, 4, 3), gs(INK, -0.055, 1.62, 0.135, 0.024, 0.03, 0.015, 4, 3),
      tube([-0.2, 1.38, 0.0], [-0.04, 1.26, 0.27], 0.055, GOLD, 4, 0.045), tube([0.2, 1.38, 0.0], [0.15, 1.5, 0.2], 0.055, GOLD, 4), tube([0.15, 1.5, 0.2], [0.04, 1.66, 0.27], 0.05, GOLD, 4, 0.045),
      gs(sk, -0.03, 1.25, 0.28, 0.045, 0.045, 0.045, 4, 3), gs(sk, 0.03, 1.66, 0.28, 0.045, 0.045, 0.045, 4, 3),
      tube([0, 0.95, 0.28], [0, 2.1, 0.28], 0.03, '#c9a06a', 4),
    ];
    return K.merge(parts);
  }
  /* one piece of its body, 1.75 m of cloth round hoops, along z: red with gold scales, a gold back with green fins,
     a white fringe along its belly */
  function bodyGeo(tail) {
    const len = 1.75, r = 0.5, parts = [];
    const g = K.g(new T.CylinderGeometry(tail ? 0.2 : r, r, len, 12, 3, true), RED, 0, 0, 0, PI / 2, 0, 0);
    paintWhere(g, (x, y, z) => { const rr = Math.hypot(x, y) || 1; return y > rr * 0.72 ? GOLD : y < -rr * 0.6 ? CREAM : (Math.floor((z + len) * 2.4) + (Math.floor((Math.atan2(y, x) + PI) * 1.9))) % 2 ? RED_L : null; });
    parts.push(g);
    for (let i = 0; i < 3; i++) { const z = -0.55 + i * 0.55, rr = tail ? r - (r - 0.2) * (0.5 - z / len) : r; parts.push(K.g(new T.ConeGeometry(0.12, 0.34, 4), i % 2 ? '#7fd68a' : '#5cc276', 0, rr + 0.1, z, -0.4, 0, 0, 0.5, 1, 1.6)); }
    for (let i = 0; i < 5; i++) { const z = -0.7 + i * 0.35, rr = tail ? r - (r - 0.2) * (0.5 - z / len) : r; parts.push(gbox(i % 2 ? WHITE : GOLD, 0, -rr - 0.06, z, rr * 1.2, 0.16, 0.18)); }
    if (tail) [[0, 0.15, '#fff3b0'], [0.15, 0, '#7fd68a'], [-0.15, 0, GOLD], [0, -0.12, WHITE]].forEach(([x, y, col]) => parts.push(gs(col, x, y, -1.0, 0.16, 0.16, 0.22, 6, 4)));
    return K.merge(parts);
  }
  /* the head: big round eyes that shine, golden horns that end in balls, a gold nose, long curling whiskers, a
     fluffy mane, a smile with a pink tongue (no sharp teeth). It looks along +Z; the jaw is a part of its own */
  function dragonHead(all, k) {
    const DR = '#ff5a48', DL = '#ff7d5e', MANE = ['#fff3b0', '#7fd68a', GOLD, WHITE, '#9fe3b0'];
    const head = part(all, k + 'H', () => {
      const parts = [
        gs(DR, 0, 0.1, 0.05, 0.5, 0.45, 0.55, 12, 9), gs(GOLD, 0, 0.4, 0.36, 0.4, 0.12, 0.22, 9, 5),
        gs(DL, 0, 0.0, 0.6, 0.4, 0.26, 0.44, 10, 7), gs(GOLD, 0, 0.15, 0.96, 0.17, 0.12, 0.1, 8, 5),
        gs(INK, 0.075, 0.17, 1.04, 0.03, 0.025, 0.02, 5, 3), gs(INK, -0.075, 0.17, 1.04, 0.03, 0.025, 0.02, 5, 3),
        gs('#c2405a', 0, -0.13, 0.62, 0.3, 0.08, 0.36, 8, 4),
        gs(GOLD, 0, 0.58, 0.22, 0.1, 0.1, 0.1, 6, 4), gs('#ff8fc0', 0, 0.62, 0.15, 0.12, 0.12, 0.12, 7, 5),
        cheek(0.42, -0.02, 0.45, 0.12, 0.9), cheek(-0.42, -0.02, 0.45, 0.12, -0.9),
        // the cloth of its neck: the body begins here
        K.g(new T.CylinderGeometry(0.5, 0.46, 0.9, 12, 1, true), RED, 0, 0.0, -0.55, PI / 2, 0, 0),
      ];
      [-1, 1].forEach((s) => {
        parts.push(sweep([[s * 0.2, 0.45, 0.02], [s * 0.32, 0.8, -0.16], [s * 0.44, 1.05, -0.46]], [0.07, 0.06, 0.04], GOLD, 6, 3), gs(GOLD, s * 0.44, 1.06, -0.48, 0.075, 0.075, 0.075, 6, 4),
          sweep([[s * 0.3, 0.78, -0.12], [s * 0.5, 0.86, -0.08]], [0.04, 0.03], GOLD, 5, 2), gs(GOLD, s * 0.52, 0.86, -0.07, 0.05, 0.05, 0.05, 5, 3),
          sweep([[s * 0.28, 0.02, 0.9], [s * 0.6, 0.1, 0.98], [s * 0.92, 0.0, 0.82], [s * 1.02, -0.18, 0.62]], [0.035, 0.03, 0.022, 0.018], GOLD, 5, 3),
          sweep([[s * 0.4, 0.42, 0.42], [s * 0.26, 0.52, 0.56], [s * 0.1, 0.5, 0.58]], [0.03, 0.04, 0.03], GOLD_D, 5, 2));
        for (let i = 0; i < 7; i++) { const a = -0.3 + (i / 6) * 2.2, rr = 0.15 + (i % 3) * 0.025; parts.push(gs(MANE[i % MANE.length], s * (0.46 + Math.sin(a) * 0.06), 0.1 + Math.sin(a) * 0.35, 0.15 - Math.cos(a) * 0.45 - 0.1, rr, rr, rr, 6, 4)); }
      });
      return parts;
    }, [0, 0, 0]);
    const jaw = part(head, k + 'J', () => [gs(DR, 0, -0.28, 0.5, 0.34, 0.12, 0.4, 9, 5), gs('#ff8fb0', 0, -0.19, 0.58, 0.19, 0.05, 0.26, 7, 4), gs(WHITE, 0.17, -0.17, 0.82, 0.04, 0.05, 0.04, 5, 3), gs(WHITE, -0.17, -0.17, 0.82, 0.04, 0.05, 0.04, 5, 3), gs(GOLD, 0, -0.44, 0.36, 0.2, 0.12, 0.16, 7, 4), gs(WHITE, 0, -0.5, 0.22, 0.14, 0.1, 0.12, 6, 4)], [0, -0.12, 0.2]);
    const eyes = part(head, k + 'E', () => [...eye(0.24, 0.3, 0.5, 0.17, 0.4), ...eye(-0.24, 0.3, 0.5, 0.17, -0.4)], [0, 0.3, 0.5]);
    return { head, jaw, eyes };
  }
  /* the festival dragon and the eleven who dance it: a pearl on a pole leads, the head chases it, and the body
     follows on nine poles, rising and falling in waves. It dances round a figure of eight inside its own group
     (opts.r, 6 m to each side, opts.n pieces of body, 9). cheer(on): it dances higher and faster; hello(): it rears
     up and shakes its head. look(x, y, z): its eyes follow her as it goes. About 7 000 triangles in 7 draws */
  MAKERS.dragon = function (grp, u, o, rnd, seed) {
    const R = o.r || 6, n = o.n || 9, GAP = 1.45, k = 'dragon';
    // the way it dances: a figure of eight, measured once so the pieces keep their distance
    const NP = 200, pts = [], cum = [0];
    for (let i = 0; i <= NP; i++) { const a = (i / NP) * TAU; pts.push([Math.sin(a) * R, Math.sin(2 * a) * R * 0.42]); if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const LP = cum[NP];
    const at = (s, out) => {
      s = ((s % LP) + LP) % LP;
      let lo = 0, hi = NP;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
      const f = (s - cum[lo]) / (cum[hi] - cum[lo] || 1), a = pts[lo], b = pts[hi];
      out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; out.ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return out;
    };
    const men = new T.InstancedMesh(geo('dancer', () => dancerGeo(0)), K.vmat(), n + 2);
    const cloth = new T.InstancedMesh(geo('dragonBody', () => bodyGeo(false)), twoSided(), n);
    const tail = new T.Mesh(geo('dragonTail', () => bodyGeo(true)), twoSided());
    men.frustumCulled = cloth.frustumCulled = false;
    grp.add(men, cloth, tail);
    const all = new T.Group();
    grp.add(all);
    const { head, jaw, eyes } = dragonHead(all, k);
    const pearl = new T.Mesh(geo('pearl', () => K.merge([gs('#fff6dc', 0, 0, 0, 0.3, 0.3, 0.3, 10, 8), gcyl('#c9a06a', 0, -0.75, 0, 0.03, 0.03, 0.9, 5), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU; return gcone('#ffb84d', Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36, 0.08, 0.22, 4, 0, -a, -PI / 2); })])), glowMat('pearl', '#ffd27a', 0.6));
    grp.add(pearl);
    const glow = X.halo('#fff3b0', 1.4, 0.7);
    pearl.add(glow);
    u.r = R + 1.5; u.h = 3.6;
    const live = alive(all, u, { head, eyes, headYaw: 0.7, at: [0, 0, 0.4] }, seed);
    const dm = new T.Object3D(), q = {}, ph = seed * 0.7;
    let sH = 0, cheerOn = false, cheerK = 0, rear = 0;
    u.cheer = function (on) { cheerOn = on !== false; };
    u.hello = function () { rear = 1.6; };
    u.headAt = (out) => all.getWorldPosition(out); // where its head is now (for a camera that wants to look at it)
    u.update = function (dt, t) {
      cheerK = damp(cheerK, cheerOn ? 1 : 0, 3, dt);
      rear = Math.max(0, rear - dt);
      const v = 2.0 + cheerK * 1.4, A = 0.32 + cheerK * 0.25, w = 3.0 + cheerK * 1.4, rearK = Math.sin(clamp(rear / 1.6, 0, 1) * PI);
      sH += dt * v;
      // the pearl, and the one who carries it
      at(sH + 2.6, q);
      dm.position.set(q.x, Math.max(0, Math.sin(t * w * 1.1 + 1)) * 0.12, q.z); dm.rotation.set(0, q.ry, 0); dm.updateMatrix(); men.setMatrixAt(0, dm.matrix);
      pearl.position.set(q.x + Math.sin(q.ry) * 0.28, 2.6 + Math.sin(t * 2.6 + ph) * 0.35, q.z + Math.cos(q.ry) * 0.28); pearl.rotation.y = t * 2;
      // the head, and the one who carries it
      at(sH, q);
      const hy = 2.2 + A * Math.sin(t * w + 0.8) + rearK * 0.9;
      dm.position.set(q.x, Math.max(0, Math.sin(t * w * 1.1)) * 0.12, q.z); dm.rotation.set(0, q.ry, 0); dm.updateMatrix(); men.setMatrixAt(1, dm.matrix);
      all.position.set(q.x + Math.sin(q.ry) * 0.28, hy, q.z + Math.cos(q.ry) * 0.28);
      all.rotation.set(-A * 0.5 * Math.cos(t * w + 0.8) - rearK * 0.4, q.ry + Math.sin(t * 1.9 + ph) * 0.3, Math.sin(t * w * 0.5) * 0.12 + rearK * Math.sin(t * 16) * 0.25, 'YXZ');
      live(dt, t);
      jaw.rotation.x = 0.12 + (0.5 + 0.5 * Math.sin(t * 4.4)) * 0.22 + rearK * 0.25;
      // the body on its poles: each piece rises and falls a little after the one before it
      for (let i = 0; i <= n; i++) {
        at(sH - 1.55 - i * GAP, q);
        const p = t * w - i * 0.75, y = 2.1 + A * Math.sin(p), slope = A * Math.cos(p) * (0.75 / GAP) * (w / v) / w;
        dm.position.set(q.x, Math.max(0, Math.sin(p * 1.1 + 0.3)) * 0.12, q.z); dm.rotation.set(0, q.ry, 0); dm.updateMatrix();
        if (i < n) men.setMatrixAt(i + 2, dm.matrix);
        dm.position.set(q.x + Math.sin(q.ry) * 0.28, y, q.z + Math.cos(q.ry) * 0.28); dm.rotation.set(Math.atan(slope * 2.2), q.ry, 0, 'YXZ');
        if (i < n) { dm.updateMatrix(); cloth.setMatrixAt(i, dm.matrix); }
        else { tail.position.copy(dm.position); tail.rotation.set(dm.rotation.x, dm.rotation.y, Math.sin(t * 3) * 0.2, 'YXZ'); }
      }
      men.instanceMatrix.needsUpdate = true; cloth.instanceMatrix.needsUpdate = true;
    };
    u.update(0, 0);
  };

  /* lanterns of paper that rise into the sky from the ground round the origin, glowing, and drift away up to
     opts.h (70 m), as many as opts.n (28) in the air at once, from a circle opts.r across (6). Nothing rises until
     release(); then they keep rising. One draw */
  MAKERS.skylanterns = function (grp, u, o, rnd, seed) {
    const n = o.n || 28, H = o.h || 70, R = o.r || 6;
    const mesh = new T.InstancedMesh(geo('skylantern', () => K.merge([ // a lantern of paper, 1 m tall (bigger than life, so it reads high up)
      gcyl('#ffbf63', 0, 0.5, 0, 0.45, 0.33, 0.93, 8, 0, 0, 0, true), gcyl('#ffe0a0', 0, 0.99, 0, 0.46, 0.46, 0.08, 8), gcyl('#ff8a4a', 0, 0.03, 0, 0.34, 0.34, 0.07, 8, 0, 0, 0, true),
      gs('#fff3c0', 0, 0.12, 0, 0.13, 0.1, 0.13, 5, 3),
    ])), glowMat('sky', '#ffa040', 0.85), n);
    mesh.frustumCulled = false; mesh.count = 0; grp.add(mesh);
    const q = K.rng(55 + seed), L = [];
    for (let i = 0; i < n; i++) L.push({ a: q() * TAU, d: q() * R, v: 1.1 + q() * 0.9, sway: q() * TAU, born: 1e9 });
    const dm = new T.Object3D();
    let on = false, t0 = 0;
    u.r = R; u.h = H; u.rising = false;
    u.release = function () { if (on) return; on = true; u.rising = true; t0 = -1; };
    u.update = function (dt, t) {
      if (!on) return;
      if (t0 < 0) { t0 = t; L.forEach((l, i) => { l.born = t + (i / n) * 9 + q() * 0.6; }); }
      let c = 0;
      for (let i = 0; i < n; i++) {
        const l = L[i];
        let age = t - l.born;
        if (age < 0) continue;
        let y = 0.6 + age * l.v;
        if (y > H) { l.born = t; l.a = q() * TAU; l.d = q() * R; age = 0; y = 0.6; } // it is gone in the sky: another one rises
        const out = l.d + y * 0.18, s = Math.min(1, age * 1.5) * (y > H * 0.8 ? Math.max(0.15, (H - y) / (H * 0.2)) : 1);
        dm.position.set(Math.cos(l.a) * out + Math.sin(t * 0.7 + l.sway) * 0.4, y, Math.sin(l.a) * out + Math.cos(t * 0.6 + l.sway) * 0.4);
        dm.rotation.set(Math.sin(t * 1.3 + l.sway) * 0.1, l.sway, 0); dm.scale.setScalar(s); dm.updateMatrix();
        mesh.setMatrixAt(c++, dm.matrix);
      }
      mesh.count = c; mesh.instanceMatrix.needsUpdate = true;
    };
  };

  /* the little airport she has just landed at (ride-east.js draws it): a gate over the way, 8.4 m between its posts,
     4.9 m under its beam, with the words of welcome; the flag of China, a terminal, the tower, the aeroplane.
     The words read from the +Z side. opts.text, opts.back (the words on the far side) */
  MAKERS.airport = function (grp, u, o, rnd, seed) {
    X.airport(grp, u, o, seed, {
      red: RED, tiles: GREEN_T, text: 'ברוכה הבאה לסין!', fg: RED,
      flag(S, W, H) { // red, a big gold star and four small ones near the pole (on each face a hair in front of the cloth)
        for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) S.quad([i * W / 6, j * H / 2, 0], [(i + 1) * W / 6, j * H / 2, 0], [(i + 1) * W / 6, (j + 1) * H / 2, 0], [i * W / 6, (j + 1) * H / 2, 0], '#e5322d', 2);
        const stars = [[W / 6, H * 0.75, H * 0.15], [W / 3, H * 0.9, H * 0.05], [W * 0.4, H * 0.8, H * 0.05], [W * 0.4, H * 0.65, H * 0.05], [W / 3, H * 0.55, H * 0.05]];
        stars.forEach(([x, y, r]) => both(S, starPts(x, y, r), '#ffde00', 0.012));
      },
    });
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant; opts.size: 's' | 'm' | 'l' | 'xl' | a number
     ---------------------------------------------------------------------------------
     watchtower     a tower of the wall to ride through: userData.inner (9), clear (3.6; top 5.1 under the arch),
                    depth (9); pass() (its lanterns swing); opts.inner, opts.foot (down to the ground below a wall)
     wall           a straight piece of the wall with a tower (opts.len, opts.towers, opts.lite);
                    C.wallAlong(pts, opts) draws the wall along any line over the hills
     mist           soft white layers lying in a valley; opts.r, opts.n
     kite           a kite on its string, opts.h above the hand; opts.shape 'swallow' | 'butterfly' | 'fish'
     lantern · bao  treasures: collect(), reset(); userData.gone when the pop is over; userData.value 3
     leaves         a soft heap of bamboo leaves on the path: bump(), reset(); userData.soft
     lanterns       red lanterns on a string across the way; opts.span, opts.n, opts.h, opts.sag, opts.poles; userData.clear
     bamboo         a clump of four tall stalks, 14 m; opts.lite = one stalk. For instancing (C.still('bamboo', { seed }))
     panda          sits and eats bamboo; look(x, y, z), wave(secs), hello() (= wave); opts.cub: a little one that
                    rolls across the way like the game's cat (mode('walk' | 'sit'), userData.speed, hop(), bump())
     pagoda         eight-sided, opts.floors (7)
     paifang        the gate of the garden, to ride through: opts.text, opts.back; userData.inner (8.9), clear (5.7); pass()
     moongate       a round way through a white wall: opts.len; userData.inner (6.1 at the ground), clear; pass()
     pavilion       six red pillars under a green roof
     zigzag         a zigzag bridge over the water (opts.legs, leg, w, ang, y); userData.pts
     lotus          leaves and flowers on the water; opts.r; origin on the water
     willow         a weeping willow; opts.lite; userData.crown
     dragon         the festival dragon dancing with its dancers (opts.r, opts.n): cheer(on), hello(), look()
     skylanterns    lanterns that rise into the sky after release() (opts.n, opts.h, opts.r)
     airport        the gate she sets off from; opts.text, opts.back; userData.inner, userData.clear
     ===================================================================================== */
  C.make = function (kind, opts) { ready(); return KINDS.make(kind, opts); };
  /* the model standing still, as one geometry (ride-east.js): for crowds and instancing */
  C.still = function (kind, opts) { ready(); return KINDS.still(kind, opts); };
  C.KINDS = Object.keys(MAKERS);
})();
