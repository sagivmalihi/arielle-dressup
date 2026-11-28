/* ride-place-cyprus-models.js — who and what she meets on the ride in Cyprus: cats in the sun, a donkey, flamingos,
   a sea turtle, gulls; sailing boats and the great rock in the sea; white houses with blue shutters, lemon and
   orange trees, a stone windmill; the beach with its umbrellas, sandcastles and the ice-cream stand.
   Needs THREE + ride-kit.js (both loaded only when a ride starts).

     const cat = DU.rideScene.cyprus.make('cat', { seed: 2, mode: 'sun' });   // a THREE.Group
     scene.add(cat); … every frame: cat.userData.update(dt, t);

   The conventions of ride-models.js: origin on the ground (or on the water) at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes), h (height), update(dt, t), …actions }; r and h are already
   multiplied by the size. Geometry is cached per kind + variant. A model never moves its own group.
   Animals are round and soft-coloured, with big eyes that sparkle and pink cheeks.
   Animals that only lift a head or open a beak are ONE mesh that morphs between poses (a live flamingo costs one draw).
   See the table at the bottom for the kinds, their sizes and what they can do.

     DU.rideScene.cyprus.still(kind, opts) → one BufferGeometry of the model standing still, in its own coordinates
                                             (for crowds: merge it into the scenery or draw it instanced with K.vmat()) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const C = ((DU.rideScene = DU.rideScene || {}).cyprus = DU.rideScene.cyprus || {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, Va, Vb, UP, M4, Q4, E4, P3, S3;
  let GEO = {}, MAT = {}, TEX = {}, auto = 0;
  const NOOP = function () {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  function ready() {
    if (K && T === window.THREE) return;
    T = window.THREE; K = DU.rideKit;
    Va = new T.Vector3(); Vb = new T.Vector3(); UP = new T.Vector3(0, 1, 0);
    M4 = new T.Matrix4(); Q4 = new T.Quaternion(); E4 = new T.Euler(); P3 = new T.Vector3(); S3 = new T.Vector3();
  }
  C.resetModels = function () { GEO = {}; MAT = {}; TEX = {}; };

  /* ---------- colours of the place ---------- */
  const INK = '#3b3560', BLUSH = '#ffb1c9', CREAM = '#fff6dc', WHITE = '#ffffff';
  const SEA_BLUE = '#3f7fd6', DOOR_BLUE = '#3b74c9', SHUTTER = ['#3b74c9', '#4f8fe0', '#2f9fb8', '#5a7fd0'];
  const WALL = '#fffdf6', WALL_SH = '#f1ead9', STONE = '#eadfc8', STONE_D = '#d6c8aa', TILE = '#e58a5c', TILE_D = '#cf7448';
  const WOOD = '#c9976b', WOOD_D = '#a97b52', WOOD_L = '#ddb48a', SAND = '#f3e2b3', SAND_D = '#e3cc94';
  const LEAF = ['#5cb86b', '#46a45e', '#7ccb6a', '#3f9a5b'], OLIVE = ['#9db88a', '#86a878', '#b3c99a'];
  const BOUGAIN = ['#e0489a', '#f06bb0', '#c93f9f', '#ff8fc0'], OLEANDER = ['#ff8fc0', '#ffb3d1', '#ff6fa8', '#ffffff'];
  const HAPPY = ['#ff8fc0', '#ffd54d', '#7de3e0', '#ff9d4d', '#b99cff', '#ff6b6b', '#5aa9ff'];

  /* ---------- small helpers (colour first, then where, then how big) ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  /* an ellipsoid */
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6, rotX = 0, rotZ = 0, rotY = 0) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, rotX, rotY, rotZ, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  /* a faceted blob (leaves, rocks) */
  const gi = (col, x, y, z, rx, ry, rz, det = 0, rotY = 0) => K.g(new T.IcosahedronGeometry(1, det), col, x, y, z, 0, rotY, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, true);
  const gb = (col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz);
  const gcyl = (col, x, y, z, rt, rb, h, seg = 7, rx = 0, ry = 0, rz = 0, open = false) => K.g(new T.CylinderGeometry(rt, rb, h, seg, 1, open), col, x, y, z, rx, ry, rz);
  const gcone = (col, x, y, z, r, h, seg = 6, rx = 0, ry = 0, rz = 0) => K.g(new T.ConeGeometry(r, h, seg), col, x, y, z, rx, ry, rz);
  /* a rod from p1 to p2 (radius r at p1, r2 at p2) */
  function tube(col, p1, p2, r, r2, seg) {
    Va.set(p1[0], p1[1], p1[2]); Vb.set(p2[0], p2[1], p2[2]); Vb.sub(Va);
    const len = Vb.length(); Vb.normalize(); Q4.setFromUnitVectors(UP, Vb); E4.setFromQuaternion(Q4);
    return K.g(new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 5), col, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2, E4.x, E4.y, E4.z);
  }
  /* flat faces from corner points: 3 points = a triangle, 4 = a quad (seen from the side where they run anticlockwise) */
  function flat(col, ...p) {
    const v = p.length === 4 ? [p[0], p[1], p[2], p[0], p[2], p[3]] : p, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([].concat(...v), 3));
    g.computeVertexNormals();
    return K.paint(g, col);
  }
  /* a soft tapering tube through points (a neck, a tail, a branch). rads: one radius per point.
     col: a colour, or fn(u 0…1 along, a angle round) → colour */
  function sweep(pts, rads, col, seg = 7, sub = 4) {
    const Pv = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    const curve = new T.CatmullRomCurve3(Pv, false, 'centripetal');
    const n = (Pv.length - 1) * sub, rings = [], c = new T.Color();
    const radAt = (u) => { const f = u * (rads.length - 1), i = Math.min(rads.length - 2, Math.floor(f)); return rads[i] + (rads[i + 1] - rads[i]) * (f - i); };
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPoint(u), tan = curve.getTangent(u).normalize();
      const ref = Math.abs(tan.x) > 0.9 ? Va.set(0, 1, 0) : Va.set(1, 0, 0);
      const B = new T.Vector3().crossVectors(tan, ref).normalize(), N = new T.Vector3().crossVectors(B, tan).normalize();
      rings.push({ p, B, N, r: radAt(u), u, tan });
    }
    const pos = [], nor = [], colr = [];
    const put = (ring, j, tip) => {
      const a = (j / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a), r = tip ? 0 : ring.r;
      const dx = ring.N.x * ca + ring.B.x * sa, dy = ring.N.y * ca + ring.B.y * sa, dz = ring.N.z * ca + ring.B.z * sa;
      const off = tip ? ring.r * 0.55 * tip : 0;
      pos.push(ring.p.x + dx * r + ring.tan.x * off, ring.p.y + dy * r + ring.tan.y * off, ring.p.z + dz * r + ring.tan.z * off);
      if (tip) nor.push(ring.tan.x * tip, ring.tan.y * tip, ring.tan.z * tip); else nor.push(dx, dy, dz);
      c.set(typeof col === 'function' ? col(ring.u, a) : col); colr.push(c.r, c.g, c.b);
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
      const A = rings[i], Bn = rings[i + 1];
      put(A, j); put(Bn, j + 1); put(Bn, j); put(A, j); put(A, j + 1); put(Bn, j + 1);
    }
    for (let j = 0; j < seg; j++) { // rounded ends
      put(rings[0], j + 1); put(rings[0], j); put(rings[0], j, -1);
      put(rings[n], j); put(rings[n], j + 1); put(rings[n], j, 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
    return g;
  }
  /* recolour the triangles whose centre fn(x, y, z) gives a colour for (null = keep) */
  function paintWhere(g, fn) {
    const c = new T.Color(), a = g.attributes.color.array, p = g.attributes.position.array;
    for (let f = 0; f < p.length / 9; f++) {
      const i = f * 9, col = fn((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3);
      if (!col) continue;
      c.set(col);
      for (let k = 0; k < 3; k++) { a[i + k * 3] = c.r; a[i + k * 3 + 1] = c.g; a[i + k * 3 + 2] = c.b; }
    }
    return g;
  }
  /* move a list of painted parts as one: turned (x, then y, then z), scaled, then put at x, y, z. Changes them in place. */
  function xf(parts, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
    M4.compose(P3.set(x, y, z), Q4.setFromEuler(E4.set(rx, ry, rz)), S3.set(s, s, s));
    parts.forEach((g) => g.applyMatrix4(M4));
    return parts;
  }
  /* in a pose where a part is not there (closed eyes while the eyes are open…): it is folded away into a point inside the body */
  const tuck = (parts, x, y, z) => { parts.forEach((g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, x + (p.getX(i) - x) * 0.02, y + (p.getY(i) - y) * 0.02, z + (p.getZ(i) - z) * 0.02); }); return parts; };
  /* a big friendly eye looking along +Z (turned by yaw to the side): the white (or a coloured iris), a large dark pupil, a sparkle */
  function eye(x, y, z, r, yaw = 0, col = INK, white = WHITE) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (f, up, side) => [x + s * f * r + c * side * r, y + up * r, z + c * f * r - s * side * r];
    const p = at(0.42, 0.02, 0), h = at(0.86, 0.3, -0.26 * Math.sign(x || 1));
    return [gs(white, x, y, z, r, r * 1.08, r, 7, 5), gs(col, p[0], p[1], p[2], r * 0.72, r * 0.8, r * 0.72, 7, 5), gs(WHITE, h[0], h[1], h[2], r * 0.26, r * 0.26, r * 0.2, 5, 3)];
  }
  const cheek = (x, y, z, r, yaw = 0) => K.g(new T.SphereGeometry(1, 6, 4), BLUSH, x, y, z, 0, yaw, 0, r, r * 0.72, r * 0.35);
  /* a thin dark curve through points (a smile, a closed eye) */
  const line = (pts, r = 0.012, col = INK) => sweep(pts, pts.map((_, i) => (i === 0 || i === pts.length - 1 ? r * 0.6 : r)), col, 4, 2);
  function shadow(grp, rx, rz, op) {
    const b = K.blob(1, op === undefined ? 0.24 : op);
    b.scale.set(rx, rz === undefined ? rx : rz, 1);
    grp.add(b);
    return b;
  }
  const lam = (key, opts) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts)));
  const glowMat = (key, emissive, k) => lam('glow' + key, { emissive: new T.Color(emissive), emissiveIntensity: k });
  const twoSided = () => lam('two', { side: T.DoubleSide });
  /* a part of a body that can turn about a pivot: the geometry is drawn in body coordinates and stored moved by −pivot */
  function part(parent, key, build, pivot, mat) {
    const pv = pivot || [0, 0, 0];
    const g = geo(key, () => { const m = K.merge(build()); m.translate(-pv[0], -pv[1], -pv[2]); return m; });
    const m = new T.Mesh(g, mat || K.vmat());
    const pp = parent.userData.pivot || [0, 0, 0];
    m.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
    m.userData.pivot = pv; m.userData.home = m.position.clone();
    parent.add(m);
    return m;
  }
  /* one mesh that morphs between poses: builds = [() => parts of the pose at rest, () => the same parts in another pose, …]
     (the same parts in the same order, so the corners match). mesh.morphTargetInfluences[i] = how much of pose i + 1. */
  function morph(key, builds) {
    const g = geo(key, () => {
      const all = builds.map((b) => K.merge(b())), base = all[0], n = base.attributes.position.count;
      const others = all.slice(1).filter((o, i) => o.attributes.position.count === n || console.warn('cyprus models: pose ' + (i + 1) + ' of ' + key + ' has other corners') || false);
      base.morphAttributes.position = others.map((o) => o.attributes.position);
      base.morphAttributes.normal = others.map((o) => o.attributes.normal);
      return base;
    });
    const m = new T.Mesh(g, lam('morph'));
    m.morphTargetInfluences = g.morphAttributes.position.map(() => 0);
    return m;
  }
  const SIZES = { s: 0.7, m: 1, l: 1.4, xl: 2 };
  const sizeOf = (o, def) => (typeof o.size === 'number' ? o.size : SIZES[o.size] || def || 1);
  /* a soft glow behind a treasure */
  function halo(color, size, opacity) {
    const tex = TEX.halo || (TEX.halo = K.canvasTex(64, 64, (c) => {
      const gr = c.createRadialGradient(32, 32, 1, 32, 32, 31);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    }));
    const key = 'halo' + color + opacity;
    const s = new T.Sprite(MAT[key] || (MAT[key] = new T.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false })));
    s.scale.set(size, size, 1);
    return s;
  }
  /* a treasure: it floats, turns and glows; collect() pops and fades (then userData.gone); reset() brings it back.
     The same behaviour as the stars of ride-models.js, so the game collects it like one. */
  function treasure(grp, u, o, mesh, haloCol, size, seed) {
    const y0 = o.y === undefined ? 0.95 : o.y, ph = seed * 1.7, hs = size * 2.6;
    const inner = new T.Group();
    inner.position.y = y0;
    const hl = halo(haloCol, hs, 0.5), sh = shadow(grp, size * 0.42, size * 0.42, 0.18);
    inner.add(hl, mesh); grp.add(inner);
    u.r = Math.round(size * 62) / 100; u.h = Math.round((y0 + size * 0.55) * 100) / 100; u.gone = false; u.value = o.value || 5;
    let ct = -1, own = false;
    const eachMat = (fn) => inner.traverse((c) => { if (c.material) fn(c); });
    u.collect = function () {
      if (ct >= 0 || u.gone) return;
      ct = 0;
      if (!own) { own = true; eachMat((c) => { c.material = c.material.clone(); c.material.transparent = true; }); }
    };
    u.reset = function () { ct = -1; u.gone = false; grp.visible = true; inner.scale.setScalar(1); if (own) eachMat((c) => { c.material.opacity = c.isSprite ? 0.5 : 1; }); sh.material.opacity = 0.18; };
    u.update = function (dt, t) {
      if (u.gone) return;
      if (ct < 0) {
        mesh.rotation.y = t * 2.0 + ph; mesh.rotation.z = Math.sin(t * 1.3 + ph) * 0.18;
        inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07;
        hl.scale.setScalar(hs * (1 + 0.1 * Math.sin(t * 5 + ph)));
        return;
      }
      ct += dt;
      const k = Math.min(1, ct / 0.4), e = 1 - (1 - k) * (1 - k);
      mesh.rotation.y += dt * 24;
      inner.scale.setScalar(1 + 0.9 * e); inner.position.y = y0 + 0.8 * e;
      eachMat((c) => { c.material.opacity = (c.isSprite ? 0.5 : 1) * (1 - k * k); });
      sh.material.opacity = 0.18 * (1 - k);
      if (k >= 1) { u.gone = true; grp.visible = false; }
    };
  }

  const MAKERS = {};

  /* =====================================================================================
     the treasures of the white village: lemons and oranges
     ===================================================================================== */
  const leafOn = (x, y, z, rz, s = 1) => [gs('#5cb86b', x + Math.sin(-rz) * 0.07 * s, y + Math.cos(rz) * 0.07 * s, z, 0.035 * s, 0.085 * s, 0.012 * s, 6, 4, 0, rz), gcyl('#7a5a3a', x, y, z, 0.012 * s, 0.014 * s, 0.05 * s, 4)];
  /* a lemon, 0.36 m long (as big as a star, so it reads from far) */
  MAKERS.lemon = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('lemon', () => K.merge([
      gs('#ffe14d', 0, 0, 0, 0.15, 0.15, 0.2, 10, 7), gs('#fff08a', 0.03, 0.05, 0.02, 0.1, 0.09, 0.14, 7, 5),
      gcone('#ffe14d', 0, 0, 0.2, 0.05, 0.08, 6, PI / 2), gcone('#f5cf2e', 0, 0, -0.2, 0.045, 0.06, 6, -PI / 2),
      ...xf(leafOn(0, 0, 0, 0.5), 0, 0.02, -0.215, -0.9, 0, 0),
    ])), glowMat('lemon', '#ffb400', 0.3));
    m.rotation.x = -0.5;
    const tilt = new T.Group(); tilt.add(m);
    treasure(grp, u, o, tilt, '#fff6a8', 0.54, seed);
  };
  /* an orange with its leaf, 0.34 m across */
  MAKERS.orange = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('orange', () => K.merge([
      gs('#ff9d2e', 0, 0, 0, 0.17, 0.165, 0.17, 10, 8), gs('#ffb95e', 0.04, 0.05, 0.04, 0.11, 0.1, 0.11, 7, 5),
      gs('#3f9a5b', 0, 0.16, 0, 0.022, 0.012, 0.022, 5, 3), ...leafOn(0, 0.165, 0, 0.9, 1.1), ...leafOn(0, 0.165, 0, -0.7, 0.8),
    ])), glowMat('orange', '#ff6a00', 0.3));
    treasure(grp, u, o, m, '#ffd9a0', 0.54, seed);
  };

  /* =====================================================================================
     the cats of Cyprus: they lie in the sun everywhere, and one crosses the road now and then
     ===================================================================================== */
  const CATS = [
    { n: 'ginger', base: '#f5a85c', dark: '#dc8436', light: '#fff1dc', iris: '#7fd08a', stripes: true },
    { n: 'grey', base: '#aeb4c6', dark: '#7d8499', light: '#f6f4f0', iris: '#ffd35a', stripes: true },
    { n: 'tux', base: '#4a4560', dark: '#35304a', light: '#ffffff', iris: '#d8f06a', stripes: false },
    { n: 'white', base: '#fffaf2', dark: '#f0e2d0', light: '#ffffff', iris: '#6fb8ff', stripes: false },
    { n: 'calico', base: '#fffaf2', dark: '#f5a85c', light: '#ffffff', iris: '#7fd08a', stripes: false, patch: ['#f5a85c', '#4a4560'] },
    { n: 'cream', base: '#f6e3c5', dark: '#8a6a58', light: '#fff8ea', iris: '#6fb8ff', stripes: false, mask: true },
  ];
  /* the head, round its own middle, looking along +Z. open: eyes open (else: closed and happy); mouth: it meows */
  function catHead(c, open, mouth) {
    const H = [0, 0, 0];
    const skull = gs(c.base, 0, 0, 0, 0.165, 0.142, 0.15, 10, 8);
    if (c.stripes) paintWhere(skull, (x, y, z) => (y > 0.06 && z > -0.06 && Math.abs(Math.abs(x) - 0.045) < 0.02 ? c.dark : Math.abs(x) < 0.014 && y > 0.07 && z > 0 ? c.dark : null));
    if (c.patch) paintWhere(skull, (x, y) => (y > -0.01 && x > 0.02 ? c.patch[0] : y > 0.0 && x < -0.03 ? c.patch[1] : null));
    if (c.mask) paintWhere(skull, (x, y, z) => (z > 0.06 && Math.abs(x) < 0.1 && y < 0.07 ? c.dark : null));
    const earCol = c.mask ? c.dark : c.patch ? c.patch[0] : c.base, earCol2 = c.patch ? c.patch[1] : earCol;
    const parts = [
      skull,
      gcone(earCol, 0.095, 0.135, -0.01, 0.062, 0.125, 4, 0, 0.3, -0.24), gcone(earCol2, -0.095, 0.135, -0.01, 0.062, 0.125, 4, 0, -0.3, 0.24),
      gcone('#ffb3c1', 0.095, 0.127, 0.008, 0.032, 0.075, 4, 0, 0.3, -0.24), gcone('#ffb3c1', -0.095, 0.127, 0.008, 0.032, 0.075, 4, 0, -0.3, 0.24),
      gs(c.light, 0, -0.045, 0.1, 0.082, 0.052, 0.062, 7, 5), gs('#ff8fa8', 0, -0.022, 0.158, 0.02, 0.015, 0.014, 5, 3),
      cheek(0.115, -0.035, 0.085, 0.032, 0.9), cheek(-0.115, -0.035, 0.085, 0.032, -0.9),
    ];
    [-1, 1].forEach((s) => [0.012, -0.022].forEach((dy, i) => parts.push(tube(WHITE, [s * 0.07, -0.045, 0.125], [s * 0.23, -0.04 + dy * 2.2, 0.1 - i * 0.02], 0.0045, 0.002, 3))));
    // the eyes: open ones and closed ones are both there; the pair that is not shown is folded away inside the head
    const openEyes = [...eye(0.07, 0.028, 0.104, 0.046, 0.3, INK, c.iris), ...eye(-0.07, 0.028, 0.104, 0.046, -0.3, INK, c.iris)];
    const shut = (s) => line([[s * 0.035, 0.03, 0.146], [s * 0.07, 0.012, 0.148], [s * 0.107, 0.032, 0.132]], 0.0085, c.n === 'tux' ? '#b9b3d6' : INK);
    const shutEyes = [shut(1), shut(-1)];
    parts.push(...(open ? openEyes : tuck(openEyes, H[0], H[1], H[2])), ...(open ? tuck(shutEyes, H[0], H[1], H[2]) : shutEyes));
    // the mouth: a little smile, or open and pink when it meows
    const smileC = [line([[0, -0.04, 0.162], [0.022, -0.058, 0.156], [0.045, -0.046, 0.146]], 0.006), line([[0, -0.04, 0.162], [-0.022, -0.058, 0.156], [-0.045, -0.046, 0.146]], 0.006)];
    const openM = [gs('#e0607e', 0, -0.066, 0.146, 0.03, 0.034, 0.02, 6, 4), gs('#ff9db3', 0, -0.078, 0.156, 0.018, 0.016, 0.012, 5, 3)];
    parts.push(...(mouth ? tuck(smileC, 0, -0.04, 0.1) : smileC), ...(mouth ? openM : tuck(openM, 0, -0.05, 0.1)));
    return parts;
  }
  /* an egg-shaped body whose long axis is z, with stripes across the back, patches, and a light belly */
  function catTorso(c, x, y, z, rx, ry, rz, belly = 0.55) {
    return paintWhere(K.g(new T.SphereGeometry(1, 10, 8), c.base, x, y, z, PI / 2, 0, 0, rx, rz, ry), (fx, fy, fz) => {
      if (fy < y - ry * belly) return c.light;
      const k = Math.abs(fz - z) / rz, band = (k > 0.12 && k < 0.4) || (k > 0.6 && k < 0.82);
      if (c.stripes && fy > y - ry * 0.05 && band) return c.dark;
      if (c.patch) return fz > z + rz * 0.15 && fx > -rx * 0.2 ? c.patch[1] : fz < z - rz * 0.1 && fx < rx * 0.3 ? c.patch[0] : null;
      return null;
    });
  }
  const catPaw = (c, x, z, top, col) => [gcyl(col || c.base, x, top / 2 + 0.01, z, 0.042, 0.038, top - 0.02, 5), gs(c.mask ? c.dark : c.light, x, 0.028, z + 0.016, 0.048, 0.03, 0.06, 5, 3)];
  const catTail = (c, pts, r) => {
    const tip = c.stripes || c.mask ? c.dark : c.patch ? c.patch[0] : c.n === 'tux' ? c.light : c.base;
    return [sweep(pts, pts.map((_, i) => r * (1 - 0.25 * i / (pts.length - 1))), (uu) => (uu > 0.78 ? tip : c.stripes && Math.floor(uu * 7) % 2 ? c.dark : c.base), 5, 3)];
  };
  /* the poses in which a cat rests: what it is made of, where its head is, where its tail starts
     sit    upright, its tail round its paws                                    (0.76 m tall)
     loaf   paws tucked in, like a loaf of bread                                (0.5 m)
     sun    stretched out on its side, its belly to the sun                      (0.3 m) */
  const CAT_POSE = {
    sit: { h: 0.76, r: 0.3, head: [0, 0.58, 0.1, 0, 0, 0], lift: [0, 0.025, -0.01, -0.32, 0, 0], tailAt: [0, 0.05, -0.2],
      body: (c) => [catTorso(c, 0, 0.16, -0.05, 0.165, 0.155, 0.18), gs(c.base, 0, 0.33, 0.02, 0.125, 0.2, 0.118, 8, 6), gs(c.light, 0, 0.3, 0.105, 0.075, 0.13, 0.045, 6, 4), ...catPaw(c, 0.06, 0.13, 0.27), ...catPaw(c, -0.06, 0.13, 0.27)],
      tail: (c) => catTail(c, [[0, 0, 0], [0.2, 0, -0.03], [0.32, 0, 0.1], [0.3, 0, 0.26]], 0.04), sway: 'y' },
    loaf: { h: 0.5, r: 0.34, head: [0, 0.33, 0.2, 0.1, 0, 0], lift: [0, 0.07, 0.0, -0.5, 0, 0], tailAt: [0.1, 0.05, -0.24],
      body: (c) => [catTorso(c, 0, 0.16, -0.02, 0.2, 0.16, 0.28, 0.7), gs(c.light, 0.075, 0.04, 0.2, 0.06, 0.04, 0.08, 6, 4), gs(c.light, -0.075, 0.04, 0.2, 0.06, 0.04, 0.08, 6, 4), gs(c.base, 0.17, 0.09, -0.12, 0.08, 0.09, 0.14, 6, 4), gs(c.base, -0.17, 0.09, -0.12, 0.08, 0.09, 0.14, 6, 4)],
      tail: (c) => catTail(c, [[0, 0, 0], [0.14, 0, -0.06], [0.22, 0, 0.08], [0.2, 0, 0.26]], 0.04), sway: 'y' },
    sun: { h: 0.32, r: 0.42, head: [-0.02, 0.13, 0.36, 0.25, 0.35, 0.95], lift: [-0.03, 0.12, 0.0, -0.45, -0.1, -0.75], tailAt: [0, 0.07, -0.33],
      body: (c) => {
        const t = catTorso(c, 0, 0, 0, 0.17, 0.2, 0.33, 0.45); // lying on its side: the belly looks to +X
        t.applyMatrix4(M4.makeRotationZ(PI / 2 - 0.25)); t.translate(0, 0.14, 0); t.scale(1, 0.82, 1);
        const leg = (z, dz, up) => [tube(c.base, [0.08, 0.09 + up, z], [0.34, 0.05 + up, z + dz], 0.045, 0.036, 5), gs(c.mask ? c.dark : c.light, 0.36, 0.05 + up, z + dz, 0.05, 0.04, 0.045, 5, 3)];
        return [t, ...leg(0.17, 0.12, 0), ...leg(0.2, 0.02, 0.07), ...leg(-0.2, -0.1, 0), ...leg(-0.16, 0.0, 0.07)];
      },
      tail: (c) => catTail(c, [[0, 0, 0], [-0.06, 0, -0.17], [-0.2, 0, -0.26], [-0.34, 0, -0.2]], 0.04), sway: 'y' },
  };
  function catRest(c, key, name) {
    const Pz = CAT_POSE[name], hd = Pz.head, lf = Pz.lift;
    // the head at rest, and lifted to meow or to look
    const head = (open, mouth, k) => xf(catHead(c, open, mouth), hd[0] + lf[0] * k, hd[1] + lf[1] * k, hd[2] + lf[2] * k, hd[3] + lf[3] * k, hd[4] + lf[4] * k, hd[5] + lf[5] * k);
    const asleep = name !== 'sit';
    return morph(key + name, [
      () => Pz.body(c).concat(head(!asleep, false, 0)),          // at rest: a sitting cat looks about, the others doze
      () => Pz.body(c).concat(head(true, true, 1)),               // "miaow!": head up, eyes open, mouth open
      () => Pz.body(c).concat(head(asleep, false, asleep ? 0.75 : 0)), // the other eyes: a blink for the sitting cat, awake for the dozing ones
    ]);
  }
  /* a cat, 0.76 m tall when it sits (bigger than life, so she sees it from the saddle).
     opts.variant 'ginger' | 'grey' | 'tux' | 'white' | 'calico' | 'cream' (or by seed); opts.mode 'sun' | 'loaf' | 'sit' | 'walk' */
  MAKERS.cat = function (grp, u, o, rnd, seed) {
    const vi = CATS.findIndex((q) => q.n === o.variant), v = vi < 0 ? seed % CATS.length : vi, c = CATS[v], key = 'cat' + v, sc = sizeOf(o);
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const sets = {}, ph = seed * 1.9;
    const sh = shadow(grp, 0.3 * sc, 0.4 * sc, 0.22);
    function rest(name) {
      const Pz = CAT_POSE[name], set = new T.Group(), body = catRest(c, key, name);
      const tail = part(set, key + 'T' + name, () => Pz.tail(c), [0, 0, 0]);
      tail.position.set(Pz.tailAt[0], Pz.tailAt[1], Pz.tailAt[2]);
      set.add(body);
      return { set, body, tail, Pz };
    }
    function walking() {
      const set = new T.Group();
      set.userData.pivot = [0, 0, 0];
      const body = part(set, key + 'W', () => [catTorso(c, 0, 0.33, -0.02, 0.135, 0.13, 0.25), gs(c.base, 0, 0.4, 0.19, 0.1, 0.1, 0.1, 6, 4)].concat(xf(catHead(c, true, false), 0, 0.5, 0.29)));
      const legs = (k, a) => part(set, key + 'L' + k, () => catPaw(c, a * 0.08, 0.13, 0.28).concat(catPaw(c, -a * 0.08, -0.17, 0.28)));
      const tail = part(set, key + 'TW', () => catTail(c, [[0, 0.36, -0.25], [0, 0.5, -0.37], [0, 0.68, -0.4], [0, 0.78, -0.32]], 0.038), [0, 0.36, -0.25]);
      return { set, body, legsA: legs('A', 1), legsB: legs('B', -1), tail };
    }
    let md = '', cur = null, meowT = 0, awakeT = 0, k0 = 0, k1 = 0, turnY = 0;
    u.variant = c.n; u.speed = 0.8; u.size = sc;
    /* mode('sun' | 'loaf' | 'sit' | 'walk'); while it walks, userData.speed (m/s) = how fast its group is being moved */
    u.mode = function (m) {
      m = m === 'walk' || CAT_POSE[m] ? m : 'sit';
      if (m === md) return;
      md = m;
      if (!sets[m]) { sets[m] = m === 'walk' ? walking() : rest(m); all.add(sets[m].set); }
      Object.keys(sets).forEach((n) => (sets[n].set.visible = n === m));
      cur = sets[m];
      const Pz = CAT_POSE[m];
      u.r = (Pz ? Pz.r : 0.32) * sc; u.h = (Pz ? Pz.h : 0.72) * sc;
      sh.scale.set((m === 'sun' ? 0.42 : 0.28) * sc, (m === 'sit' ? 0.3 : 0.42) * sc, 1);
    };
    /* meow(): it lifts its head, opens its eyes and its mouth (the sound is the game's); a dozing cat then watches for a while */
    u.meow = function (secs) { meowT = secs || 0.7; awakeT = 4 + (seed % 3); };
    /* turn(rad): it faces that way inside its own group */
    u.turn = function (rad) { turnY = rad; all.rotation.y = rad; };
    u.bump = function () { u.bumped = true; u.meow(0.5); };
    u.mode(o.mode || 'sit');
    u.update = function (dt, t) {
      meowT = Math.max(0, meowT - dt); awakeT = Math.max(0, awakeT - dt);
      if (md === 'walk') {
        const w = cur, a = Math.sin(t * 15 * (u.speed / 0.8) + ph), b = Math.cos(t * 15 * (u.speed / 0.8) + ph);
        w.legsA.position.set(0, Math.max(0, b) * 0.04, a * 0.065); w.legsB.position.set(0, Math.max(0, -b) * 0.04, -a * 0.065);
        w.body.position.y = Math.abs(a) * 0.012; w.body.rotation.z = a * 0.03;
        w.tail.rotation.z = Math.sin(t * 3 + ph) * 0.3; w.tail.rotation.x = Math.sin(t * 2.1 + ph) * 0.12;
        return;
      }
      const asleep = md !== 'sit', inf = cur.body.morphTargetInfluences;
      k0 = damp(k0, meowT > 0 ? 1 : 0, 14, dt);
      // a sitting cat blinks now and then; a dozing one stays awake a little after it was called
      const want1 = asleep ? (awakeT > 0 ? 1 : 0) : ((t * 0.27 + ph * 0.37) % 1 > 0.96 ? 1 : 0);
      k1 = damp(k1, want1, asleep ? 6 : 30, dt);
      inf[0] = k0; inf[1] = k1 * (1 - k0);
      cur.tail.rotation.y = Math.sin(t * (asleep ? 1.1 : 1.7) + ph) * 0.32 + (asleep ? Math.max(0, Math.sin(t * 0.5 + ph * 2) - 0.8) * 2 : 0);
      cur.body.scale.y = 1 + Math.sin(t * (asleep ? 1.5 : 2.2) + ph) * 0.014;
    };
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant; opts.size: 's' | 'm' | 'l' | 'xl' | a number
     ---------------------------------------------------------------------------------
     lemon · orange      treasures: collect() → userData.gone, reset(); opts.y; userData.value (5)
     cat                 mode('sun' | 'loaf' | 'sit' | 'walk') + userData.speed (the game moves a crossing cat),
                         meow(secs), turn(rad), bump(); opts.variant, opts.mode
     ===================================================================================== */
  C.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'cyprus-' + kind;
    if (!f) { console.warn('rideScene.cyprus: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 131), seed);
    if (!u.update) u.update = NOOP;
    return grp;
  };
  C.KINDS = Object.keys(MAKERS);

  /* the model standing still, as one geometry in its own coordinates (shadows, glows and see-through parts are left out;
     a morphing animal is frozen in the pose it has at opts.t, after opts.act (the name of an action) was called) */
  C.still = function (kind, opts) {
    ready();
    const o = opts || {}, key = 'still|' + kind + '|' + JSON.stringify(o);
    return geo(key, () => {
      const grp = C.make(kind, o), list = [], u = grp.userData;
      if (o.act && typeof u[o.act] === 'function') u[o.act]();
      const t1 = o.t || 0;
      for (let t = 0; t <= t1 + 1e-6; t += 1 / 30) u.update(1 / 30, t);
      grp.updateMatrixWorld(true);
      grp.traverse((m) => {
        if (!m.isMesh || !m.visible || !m.geometry.attributes.color || !m.geometry.attributes.normal || m.material.transparent) return;
        for (let p = m.parent; p; p = p.parent) if (!p.visible) return;
        const g = new T.BufferGeometry(), src = m.geometry, inf = m.morphTargetInfluences, mp = src.morphAttributes.position, mn = src.morphAttributes.normal;
        ['position', 'normal', 'color'].forEach((nm) => g.setAttribute(nm, src.attributes[nm].clone()));
        if (inf && mp) inf.forEach((w, i) => { // bake the pose in
          if (!w) return;
          const a = g.attributes.position.array, b = src.attributes.position.array, c = mp[i].array, an = g.attributes.normal.array, bn = src.attributes.normal.array, cn = mn[i].array;
          for (let j = 0; j < a.length; j++) { a[j] += (c[j] - b[j]) * w; an[j] += (cn[j] - bn[j]) * w; }
        });
        g.applyMatrix4(m.matrixWorld);
        list.push(g);
      });
      const out = K.merge(list);
      list.forEach((g) => g.dispose());
      return out;
    });
  };
})();
