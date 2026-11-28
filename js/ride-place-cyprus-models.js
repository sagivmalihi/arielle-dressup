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
  /* at the end of a ride: free the cached geometries, materials and textures on the GPU (they stay cached and are set up
     again when used). Each renderer listens for their dispose; one that is never disposed (a geometry the kit's
     scatter draws instanced, a material a collected treasure cloned away from the scene) would keep the renderer of
     every ended ride alive. */
  C.release = function () {
    Object.keys(GEO).forEach((k) => { if (GEO[k] && GEO[k].dispose) GEO[k].dispose(); });
    Object.keys(MAT).forEach((k) => MAT[k].dispose());
    Object.keys(TEX).forEach((k) => TEX[k].dispose());
  };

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
  /* a little faceted gem of 8 faces (a bunch of flowers far from the road) */
  const go = (col, x, y, z, rx, ry, rz, rotY = 0) => K.g(new T.OctahedronGeometry(1), col, x, y, z, 0, rotY, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, true);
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
  /* a crown of leaves (painted parts) → where(c, a, e, out): the point where a ray from c leaves it (a = round the trunk,
     e = down from the top), pushed `out` further. Fruit hang and flowers open there, so none is hidden in the leaves. */
  function surface(leaves) {
    const m = new T.Mesh(K.merge(leaves), new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), o = new T.Vector3(), d = new T.Vector3();
    return function (c, a, e, out = 0) {
      d.set(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a));
      ray.set(o.set(c[0], c[1], c[2]), d);
      const hits = ray.intersectObject(m, false), t = (hits.length ? hits[hits.length - 1].distance : 0) + out;
      return [c[0] + d.x * t, c[1] + d.y * t, c[2] + d.z * t];
    };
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
  /* a damped wobble of `body` about its base, for what lies on the road. → step(dt). Adds u.bump(side). */
  function wobbler(u, body, o = {}) {
    let wt = -1, dir = 1;
    const amp = o.amp || 0.5, freq = o.freq || 13, dmp = o.damp || 4, hop = o.hop === undefined ? 0.1 : o.hop;
    u.bump = function (side) { wt = 0; dir = side < 0 ? -1 : side > 0 ? 1 : Math.random() < 0.5 ? -1 : 1; u.bumped = true; if (o.onBump) o.onBump(); };
    return function (dt) {
      if (wt < 0) return;
      wt += dt;
      const k = Math.exp(-dmp * wt);
      body.rotation.z = dir * amp * k * Math.sin(wt * freq);
      body.rotation.x = -amp * 0.45 * k * Math.sin(wt * freq * 0.8 + 0.5);
      body.position.y = hop * k * Math.abs(Math.sin(wt * freq * 0.5));
      if (k < 0.012) { wt = -1; body.rotation.set(0, body.rotation.y, 0); body.position.y = 0; }
    };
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
    const earCol = c.mask ? c.dark : c.patch ? c.patch[0] : c.base, earCol2 = c.patch ? c.patch[1] : earCol;
    const parts = [
      skull,
      gcone(earCol, 0.095, 0.135, -0.01, 0.062, 0.125, 4, 0, 0.3, -0.24), gcone(earCol2, -0.095, 0.135, -0.01, 0.062, 0.125, 4, 0, -0.3, 0.24),
      gcone('#ffb3c1', 0.095, 0.127, 0.008, 0.032, 0.075, 4, 0, 0.3, -0.24), gcone('#ffb3c1', -0.095, 0.127, 0.008, 0.032, 0.075, 4, 0, -0.3, 0.24),
      gs(c.mask ? '#b89684' : c.light, 0, -0.045, 0.1, 0.082, 0.052, 0.062, 7, 5), gs('#ff8fa8', 0, -0.022, 0.158, 0.02, 0.015, 0.014, 5, 3),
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
    u.hello = function () { u.meow(0.9); }; // she rang her bell: it answers (the kit's actors call hello())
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
     the flamingos of the salt lake: one mesh each, that morphs from standing tall to feeding
     ===================================================================================== */
  const FLAM = [{ c: '#ff9fc0', d: '#ff7aa8', l: '#ffd3e2' }, { c: '#ffb4cb', d: '#ff8fb4', l: '#ffe3ec' }, { c: '#ff8fb2', d: '#f56a98', l: '#ffc8d8' }];
  /* its neck from the chest to the back of its head, and its head (x, y, z, how far it nods down):
     standing tall · half way · its head down in the water */
  const FLAM_NECK = [
    { n: [[0, 0.96, 0.2], [0, 1.1, 0.42], [0, 1.32, 0.38], [0, 1.5, 0.28]], h: [0, 1.56, 0.33, 0.3] },
    { n: [[0, 0.96, 0.2], [0, 1.06, 0.48], [0, 1.0, 0.7], [0, 0.8, 0.78]], h: [0, 0.74, 0.82, 1.35] },
    { n: [[0, 0.95, 0.2], [0, 0.92, 0.46], [0, 0.62, 0.58], [0, 0.34, 0.54]], h: [0, 0.27, 0.55, 2.2] },
  ];
  function flamingoParts(c, pose, oneLeg) {
    const N = FLAM_NECK[pose], LEG = '#ff86ac';
    const parts = [
      gs(c.c, 0, 0.92, -0.06, 0.175, 0.17, 0.28, 10, 8, -0.15),
      gs(c.d, 0.155, 0.95, -0.1, 0.05, 0.125, 0.23, 7, 5, -0.2), gs(c.d, -0.155, 0.95, -0.1, 0.05, 0.125, 0.23, 7, 5, -0.2),
      gs(INK, 0.13, 0.9, -0.33, 0.028, 0.05, 0.085, 5, 3, -0.3), gs(INK, -0.13, 0.9, -0.33, 0.028, 0.05, 0.085, 5, 3, -0.3),
      gcone(c.l, 0, 0.93, -0.37, 0.085, 0.17, 5, -PI / 2 - 0.35),
      sweep(N.n, [0.085, 0.05, 0.042, 0.045], (uu, a) => (Math.sin(a) < -0.5 ? c.l : c.c), 6, 3),
    ];
    // the legs: long and thin, a knee half way down; one of them may be folded up under its body
    [1, -1].forEach((s) => {
      const x = s * 0.07;
      if (oneLeg && s > 0) parts.push(tube(LEG, [x, 0.78, -0.03], [x, 0.62, 0.15], 0.022, 0.02, 5), gs(LEG, x, 0.62, 0.15, 0.03, 0.03, 0.03, 5, 3), tube(LEG, [x, 0.62, 0.15], [x, 0.74, -0.14], 0.02, 0.018, 5), gs(LEG, x, 0.76, -0.17, 0.035, 0.014, 0.05, 5, 3));
      else parts.push(tube(LEG, [x, 0.78, -0.03], [x, 0.42, 0.0], 0.022, 0.02, 5), gs(LEG, x, 0.42, 0.0, 0.03, 0.03, 0.03, 5, 3), tube(LEG, [x, 0.42, 0.0], [x, 0.02, -0.02], 0.02, 0.018, 5), gs(LEG, x, 0.014, 0.03, 0.055, 0.014, 0.08, 5, 3));
    });
    // the head, with its big bent beak
    const head = [
      gs(c.c, 0, 0, 0, 0.078, 0.074, 0.088, 8, 6),
      tube(c.l, [0, -0.012, 0.06], [0, -0.035, 0.16], 0.044, 0.038, 6), gs(c.l, 0, -0.035, 0.16, 0.038, 0.038, 0.038, 6, 4),
      tube(INK, [0, -0.035, 0.16], [0, -0.115, 0.185], 0.037, 0.012, 6),
      ...eye(0.056, 0.02, 0.035, 0.034, 1.0), ...eye(-0.056, 0.02, 0.035, 0.034, -1.0),
      cheek(0.062, -0.022, 0.05, 0.022, 1.1), cheek(-0.062, -0.022, 0.05, 0.022, -1.1),
    ];
    return parts.concat(xf(head, N.h[0], N.h[1], N.h[2], N.h[3], 0, 0));
  }
  /* a flamingo, 1.6 m tall. It feeds with its head in the water (or stands tall: opts.pose 'tall'), and lift(secs)
     makes it raise its head and look about. Put it in shallow water with its feet a little under the surface. */
  MAKERS.flamingo = function (grp, u, o, rnd, seed) {
    const v = seed % FLAM.length, c = FLAM[v], oneLeg = o.oneLeg === undefined ? seed % 3 === 1 : !!o.oneLeg, sc = sizeOf(o);
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const m = morph('flam' + v + (oneLeg ? 'o' : ''), [0, 1, 2].map((p) => () => flamingoParts(c, p, oneLeg)));
    all.add(m);
    if (o.shadow !== false) shadow(grp, 0.3 * sc, 0.42 * sc, 0.18);
    u.r = 0.35 * sc; u.h = 1.65 * sc; u.size = sc; u.lifted = false;
    const tall = o.pose === 'tall' || (o.pose === undefined && seed % 4 === 3), ph = seed * 2.3;
    let k = tall ? 0 : 1, liftT = 0;
    /* lift(secs): its head comes up for a while (userData.lifted while it is up) */
    u.lift = function (secs) { liftT = secs || 3.2 + (seed % 4) * 0.5; };
    u.hello = function () { u.lift(); };
    u.update = function (dt, t) {
      liftT = Math.max(0, liftT - dt);
      u.lifted = liftT > 0;
      // feeding, it dips and comes half way up again; standing tall, it bows a little now and then
      const habit = tall ? Math.max(0, Math.sin(t * 0.4 + ph) - 0.85) * 2 : 0.86 + 0.14 * Math.sin(t * 1.3 + ph) - Math.max(0, Math.sin(t * 0.23 + ph * 2) - 0.9) * 5;
      k = damp(k, liftT > 0 ? 0 : clamp(habit, 0, 1), liftT > 0 ? 7 : 2.5, dt);
      const inf = m.morphTargetInfluences;
      inf[0] = 1 - Math.abs(2 * k - 1); inf[1] = Math.max(0, 2 * k - 1);
      all.rotation.y = Math.sin(t * 0.6 + ph) * (0.1 + 0.12 * k) + (liftT > 0 ? Math.sin(t * 2.2 + ph) * 0.25 : 0); // feeding, it sweeps its beak from side to side
      all.rotation.z = Math.sin(t * 0.8 + ph) * 0.015;
    };
  };

  /* =====================================================================================
     sea gulls
     ===================================================================================== */
  function gullFlying(w) { // w: −1 … 1 = its wings down … up
    const GREY = '#c9d3e0', parts = [
      gs(WHITE, 0, 0, 0, 0.11, 0.1, 0.27, 8, 6), gs(WHITE, 0, 0.045, 0.24, 0.085, 0.08, 0.09, 8, 6),
      gcone('#ffc93c', 0, 0.03, 0.36, 0.03, 0.12, 5, PI / 2), gs('#ff8a3d', 0, 0.012, 0.385, 0.012, 0.01, 0.02, 4, 3),
      gs(INK, 0.06, 0.07, 0.28, 0.02, 0.024, 0.014, 5, 3), gs(INK, -0.06, 0.07, 0.28, 0.02, 0.024, 0.014, 5, 3),
      gs(WHITE, 0, 0.01, -0.3, 0.085, 0.02, 0.13, 6, 3), gs('#ff9d4d', 0.035, -0.07, -0.16, 0.02, 0.02, 0.05, 4, 3), gs('#ff9d4d', -0.035, -0.07, -0.16, 0.02, 0.02, 0.05, 4, 3),
    ];
    [1, -1].forEach((s) => {
      const a = s * w * 0.62, bend = -s * w * 0.35; // the wing lifts at the shoulder, its outer half bends the other way
      const outer = xf([gs(GREY, s * 0.24, 0, -0.03, 0.26, 0.014, 0.09, 6, 3), gs(INK, s * 0.46, 0, -0.045, 0.075, 0.015, 0.055, 5, 3)], s * 0.5, 0, 0, 0, 0, bend);
      parts.push(...xf([gs(GREY, s * 0.27, 0, 0, 0.29, 0.02, 0.125, 6, 3), gs(WHITE, s * 0.24, -0.006, 0.05, 0.24, 0.016, 0.07, 6, 3), ...outer], s * 0.07, 0.035, 0.02, 0, 0, a));
    });
    return parts;
  }
  /* a gull with its wings out: one mesh that morphs from a glide to wings up and wings down */
  const gullWings = () => morph('gullF', [() => gullFlying(0.1), () => gullFlying(1), () => gullFlying(-0.85)]);
  /* a sea gull. Flying (the default): wings 2 m across, it beats them and glides; with opts.radius it flies a circle of that
     radius round its origin, opts.y metres up (the group itself stays put). opts.mode 'stand': it stands on a post or on the sand. */
  MAKERS.gull = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), ph = seed * 1.7;
    if (o.mode === 'stand') {
      const GREY = '#c9d3e0', body = new T.Mesh(geo('gullS', () => K.merge([
        gs(WHITE, 0, 0.22, -0.02, 0.1, 0.105, 0.2, 8, 6, -0.25), gs(GREY, 0.085, 0.24, -0.05, 0.035, 0.075, 0.17, 6, 4, -0.25), gs(GREY, -0.085, 0.24, -0.05, 0.035, 0.075, 0.17, 6, 4, -0.25),
        gs(INK, 0, 0.2, -0.24, 0.05, 0.02, 0.06, 5, 3), gs(WHITE, 0, 0.36, 0.1, 0.08, 0.078, 0.085, 8, 6),
        gcone('#ffc93c', 0, 0.345, 0.215, 0.028, 0.1, 5, PI / 2 + 0.1), gs('#ff8a3d', 0, 0.33, 0.24, 0.012, 0.01, 0.02, 4, 3),
        ...eye(0.05, 0.38, 0.14, 0.024, 0.75), ...eye(-0.05, 0.38, 0.14, 0.024, -0.75),
        cheek(0.068, 0.345, 0.13, 0.02, 1.0), cheek(-0.068, 0.345, 0.13, 0.02, -1.0),
        gcyl('#ff9d4d', 0.04, 0.07, 0, 0.012, 0.012, 0.14, 4), gcyl('#ff9d4d', -0.04, 0.07, 0, 0.012, 0.012, 0.14, 4), gs('#ff9d4d', 0.04, 0.008, 0.03, 0.035, 0.008, 0.05, 5, 3), gs('#ff9d4d', -0.04, 0.008, 0.03, 0.035, 0.008, 0.05, 5, 3),
      ])), K.vmat());
      body.scale.setScalar(sc * 1.25); grp.add(body);
      const sh = shadow(grp, 0.2 * sc, 0.28 * sc, 0.2), wings = gullWings();
      wings.visible = false; wings.scale.setScalar(sc * 0.75); wings.position.y = 0.3 * sc; grp.add(wings);
      u.r = 0.25 * sc; u.h = 0.58 * sc; u.gone = false; u.flying = false;
      let ft = -1, dx = 0, dz = 1;
      /* flee(dirX, dirZ): it takes off and flies up and away that way (world x / z), then userData.gone, like the game's
         pigeons (an item of type 'pigeon' on the road). It moves its own group while it flies. */
      u.flee = function (ax, az) {
        if (ft >= 0 || u.gone) return;
        if (ax === undefined || (!ax && !az)) { const a = Math.random() * TAU; ax = Math.sin(a); az = Math.cos(a); }
        const l = Math.hypot(ax, az) || 1; dx = ax / l; dz = az / l;
        ft = 0; u.flying = true; body.visible = false; sh.visible = false; wings.visible = true;
        grp.rotation.y = Math.atan2(dx, dz);
      };
      u.update = function (dt, t) {
        if (u.gone) return;
        if (ft < 0) { body.rotation.y = Math.sin(t * 0.7 + ph) * 0.5 * Math.max(0, Math.sin(t * 0.31 + ph)); body.scale.y = sc * 1.25 * (1 + Math.sin(t * 2 + ph) * 0.012); return; }
        ft += dt;
        const sp = 2.4 + ft * 6, f = Math.sin(ft * 26), inf = wings.morphTargetInfluences;
        grp.position.x += dx * sp * dt; grp.position.z += dz * sp * dt; grp.position.y += (2.2 + ft * 2.6) * dt;
        inf[0] = Math.max(0, f); inf[1] = Math.max(0, -f); wings.rotation.x = -0.35;
        if (ft > 2.2) { u.gone = true; grp.visible = false; }
      };
      return;
    }
    const fly = new T.Group(), y0 = o.y === undefined ? 6 : o.y, R = o.radius || 0, dir = seed % 2 ? 1 : -1;
    const m = gullWings();
    fly.add(m); fly.scale.setScalar(sc); grp.add(fly);
    u.r = sc; u.h = y0 + 0.4 * sc; u.fly = fly;
    let wp = ph;
    u.update = function (dt, t) {
      // a few beats, then a glide
      const beat = (t * 0.22 + ph * 0.13) % 1 < 0.55 ? 1 : 0.12;
      wp += dt * (beat > 0.5 ? 7.5 : 2.2);
      const f = Math.sin(wp) * beat, inf = m.morphTargetInfluences;
      inf[0] = Math.max(0, f); inf[1] = Math.max(0, -f);
      const a = dir * (t * (R ? 5.5 / R : 0) + ph);
      fly.position.set(Math.cos(a) * R, y0 - f * 0.08 * sc + Math.sin(t * 0.7 + ph) * 0.4, Math.sin(a) * R);
      fly.rotation.set(Math.sin(t * 0.9 + ph) * 0.06, R ? Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir) : 0, R ? -dir * 0.3 : Math.sin(t * 0.5 + ph) * 0.1);
    };
    fly.rotation.order = 'YXZ';
    u.update(0, 0);
  };

  /* =====================================================================================
     a sea turtle on her way to the water, her babies in a row behind her
     ===================================================================================== */
  const TURTLE = { skin: '#9fdcc0', skinD: '#74c4a4', shell: '#5fb894', scute: '#8fd6ae', rim: '#f6e7b0', belly: '#fff3cf' };
  function turtleParts(f, s = 1, lo = false) { // f: −1 … 1 = her front flippers reaching forward … pushing back
    const c = TURTLE, parts = [];
    const dome = K.g(new T.SphereGeometry(1, lo ? 7 : 10, lo ? 3 : 5, 0, TAU, 0, PI * 0.5), c.shell, 0, 0.12, -0.02, 0, 0, 0, 0.36, 0.27, 0.45, true);
    paintWhere(dome, (x, y, z) => { const ring = y > 0.3 ? 0 : y > 0.2 ? 1 : 2, seg = Math.floor(((Math.atan2(z + 0.02, x) + PI) / TAU) * (ring === 1 ? 6 : 10) + ring * 0.5); return ring === 0 ? c.scute : seg % 2 ? c.scute : null; });
    parts.push(dome, gcyl(c.rim, 0, 0.115, -0.02, 0.385, 0.37, 0.05, lo ? 7 : 10, 0, 0, 0, lo).scale(1, 1, 1.22));
    // head and neck (a baby is drawn with far fewer faces: it is as long as her head)
    if (lo) parts.push(gs(c.skin, 0, 0.23, 0.52, 0.15, 0.14, 0.17, 6, 4), gs(INK, 0.09, 0.27, 0.62, 0.04, 0.045, 0.03, 4, 3), gs(INK, -0.09, 0.27, 0.62, 0.04, 0.045, 0.03, 4, 3));
    else parts.push(gs(c.belly, 0, 0.09, -0.02, 0.32, 0.06, 0.4, 7, 4), sweep([[0, 0.14, 0.36], [0, 0.2, 0.5]], [0.1, 0.09], c.skin, 6, 2), gs(c.skin, 0, 0.25, 0.6, 0.13, 0.12, 0.15, 9, 7), gs(c.skinD, 0, 0.34, 0.56, 0.085, 0.035, 0.1, 6, 3),
      line([[-0.06, 0.2, 0.72], [0, 0.185, 0.745], [0.06, 0.2, 0.72]], 0.008), cheek(0.1, 0.22, 0.66, 0.03, 0.9), cheek(-0.1, 0.22, 0.66, 0.03, -0.9),
      ...eye(0.085, 0.28, 0.66, 0.045, 0.6), ...eye(-0.085, 0.28, 0.66, 0.045, -0.6), gcone(c.skin, 0, 0.09, -0.5, 0.045, 0.14, 5, -PI / 2));
    // flippers: the front pair rows, the hind pair steers
    [1, -1].forEach((sd) => {
      const front = [gs(c.skin, sd * 0.25, 0, 0.04, 0.27, 0.03, 0.1, lo ? 5 : 7, lo ? 3 : 4)];
      if (!lo) front.push(gs(c.skinD, sd * 0.3, 0.012, 0.04, 0.16, 0.022, 0.06, 5, 3));
      parts.push(...xf(front, sd * 0.27, 0.085 + (1 - Math.abs(f)) * 0.05, 0.22, 0, sd * (-0.15 + f * 0.75), sd * (1 - Math.abs(f)) * 0.3));
      parts.push(...xf([gs(c.skin, sd * 0.1, 0, -0.06, 0.13, 0.025, 0.085, lo ? 4 : 6, 3)], sd * 0.24, 0.07, -0.33, 0, sd * (0.5 - f * 0.3), 0));
    });
    return s === 1 ? parts : xf(parts, 0, 0, 0, 0, 0, 0, s);
  }
  /* a sea turtle, her shell 0.9 m long (bigger than life), with opts.babies little ones in a row behind her (0–5).
     walk(dt, speed): she rows herself along (call it every frame while her group is moved; about 0.4 m/s is her pace) */
  MAKERS.turtle = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), nb = o.babies === undefined ? 3 : clamp(o.babies | 0, 0, 5), all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const m = morph('turtle', [() => turtleParts(0), () => turtleParts(-1), () => turtleParts(1)]);
    all.add(m);
    let kids = null;
    if (nb) {
      kids = morph('turtleKids' + nb + '_' + (seed % 3), [0, -1, 1].map((f) => () => { const parts = []; for (let i = 0; i < nb; i++) parts.push(...xf(turtleParts(i % 2 ? -f : f, 0.3, true), Math.sin(i * 2.3 + seed) * 0.16, 0, -0.78 - i * 0.4)); return parts; }));
      all.add(kids);
    }
    shadow(grp, 0.5 * sc, 0.62 * sc, 0.2);
    u.r = 0.5 * sc; u.h = 0.45 * sc; u.size = sc; u.len = (0.75 + nb * 0.4) * sc;
    let ph = seed * 1.3, amp = 0, walked = false;
    u.walk = function (dt, speed) { const s = Math.abs(speed || 0); ph += dt * (1.5 + s * 5); amp = damp(amp, Math.min(1, s / 0.3), 6, dt); walked = true; };
    u.update = function (dt, t) {
      if (!walked) amp = damp(amp, 0, 6, dt);
      walked = false;
      const f = Math.sin(ph) * amp, set = (mm, ff) => { mm.morphTargetInfluences[0] = Math.max(0, -ff); mm.morphTargetInfluences[1] = Math.max(0, ff); };
      set(m, f);
      m.position.y = Math.max(0, Math.cos(ph)) * 0.025 * amp; m.rotation.x = -Math.max(0, Math.cos(ph)) * 0.05 * amp; m.rotation.y = Math.sin(t * 0.6 + seed) * 0.05;
      if (kids) { set(kids, Math.sin(ph * 2.2) * Math.max(amp, 0.25)); kids.position.x = Math.sin(t * 0.9 + seed) * 0.04; }
    };
  };

  /* =====================================================================================
     the donkey of the village, with two baskets of lemons and oranges
     ===================================================================================== */
  const DONKEY = [{ c: '#b9aeb4', d: '#8a7f8c', b: '#fff5e6' }, { c: '#c7a98c', d: '#96765e', b: '#fff5e6' }, { c: '#9c96a8', d: '#6f6a80', b: '#f6f0ea' }];
  /* a donkey, 1.3 m at the shoulder, 1.95 m to the tips of its ears. look(x, y, z): its head follows a place in the world
     (look() lets go); bray(): it throws up its head and calls (the sound is the place's); opts.load false: without its baskets */
  MAKERS.donkey = function (grp, u, o, rnd, seed) {
    const v = seed % DONKEY.length, c = DONKEY[v], load = o.load !== false, k = 'donkey' + v, sc = sizeOf(o);
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const body = part(all, k + 'B' + (load ? 'l' : ''), () => {
      const torso = paintWhere(gs(c.c, 0, 0.98, -0.02, 0.38, 0.4, 0.66, 10, 8), (x, y, z) => (y < 0.78 ? c.b : Math.abs(x) < 0.07 && y > 1.2 ? c.d : null));
      const parts = [torso, sweep([[0, 1.08, 0.42], [0, 1.34, 0.62], [0, 1.52, 0.72]], [0.3, 0.22, 0.19], c.c, 8, 3)];
      [[0.2, 0.42], [-0.2, 0.42], [0.2, -0.46], [-0.2, -0.46]].forEach(([x, z]) => parts.push(gcyl(c.c, x, 0.44, z, 0.118, 0.09, 0.76, 7), gcyl(c.b, x, 0.18, z, 0.093, 0.089, 0.12, 7), gcyl(INK, x, 0.06, z, 0.096, 0.106, 0.12, 7)));
      for (let i = 0; i < 5; i++) parts.push(gs(c.d, 0, 1.62 - i * 0.1, 0.6 - i * 0.065, 0.045, 0.085, 0.075, 5, 4)); // the mane
      if (load) {
        const cloth = ['#ff6b6b', '#5aa9ff', '#ffd54d'][seed % 3];
        parts.push(gs(cloth, 0, 1.22, -0.05, 0.4, 0.24, 0.34, 9, 5), gs(WHITE, 0, 1.235, -0.05, 0.405, 0.22, 0.05, 9, 4), gs(WHITE, 0, 1.235, 0.13, 0.402, 0.22, 0.03, 9, 4), gs(WHITE, 0, 1.235, -0.23, 0.402, 0.22, 0.03, 9, 4));
        [1, -1].forEach((s) => {
          parts.push(gcyl('#d9a86a', s * 0.5, 1.0, -0.05, 0.2, 0.15, 0.36, 9), K.g(new T.TorusGeometry(0.2, 0.025, 4, 9), WOOD_D, s * 0.5, 1.18, -0.05, PI / 2), gcyl(WOOD_D, s * 0.5, 0.98, -0.05, 0.182, 0.165, 0.03, 9));
          for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + s; parts.push(gs((i + (s > 0 ? 0 : 1)) % 2 ? '#ffe14d' : '#ff9d2e', s * 0.5 + Math.cos(a) * 0.1, 1.2 + (i % 2) * 0.03, -0.05 + Math.sin(a) * 0.1, 0.075, 0.07, i % 2 ? 0.09 : 0.075, 6, 4)); }
          parts.push(gs('#ff9d2e', s * 0.5, 1.26, -0.05, 0.075, 0.07, 0.075, 6, 4));
        });
      }
      return parts;
    });
    const tail = part(all, k + 'T', () => [sweep([[0, 1.12, -0.62], [0, 0.9, -0.74], [0, 0.66, -0.74]], [0.045, 0.035, 0.03], c.c, 5, 3), gs(c.d, 0, 0.56, -0.74, 0.06, 0.12, 0.06, 6, 4)], [0, 1.12, -0.62]);
    const head = part(all, k + 'H', () => [
      gs(c.c, 0, 1.62, 0.82, 0.2, 0.21, 0.25, 10, 8),
      gs(c.c, 0, 1.52, 1.02, 0.165, 0.16, 0.2, 9, 6),
      gs(c.b, 0, 1.46, 1.14, 0.16, 0.145, 0.16, 9, 7),
      gs(INK, 0.06, 1.48, 1.285, 0.022, 0.028, 0.014, 5, 3), gs(INK, -0.06, 1.48, 1.285, 0.022, 0.028, 0.014, 5, 3),
      line([[-0.09, 1.4, 1.255], [-0.04, 1.375, 1.285], [0.04, 1.375, 1.285], [0.09, 1.4, 1.255]], 0.012),
      cheek(0.165, 1.5, 1.0, 0.055, 1.25), cheek(-0.165, 1.5, 1.0, 0.055, -1.25),
      gs(c.b, 0.13, 1.68, 0.96, 0.085, 0.09, 0.05, 6, 4, 0, 0, 0.5), gs(c.b, -0.13, 1.68, 0.96, 0.085, 0.09, 0.05, 6, 4, 0, 0, -0.5), // light rings round its eyes
      gs(c.d, 0, 1.84, 0.84, 0.07, 0.08, 0.1, 6, 4),
    ], [0, 1.45, 0.66]);
    const eyes = part(head, k + 'E', () => [...eye(0.135, 1.69, 0.99, 0.07, 0.55), ...eye(-0.135, 1.69, 0.99, 0.07, -0.55)], [0, 1.69, 0.99]);
    const ear = (s) => part(head, k + 'Ear' + s, () => [gs(c.c, s * 0.15, 2.0, 0.76, 0.065, 0.2, 0.05, 7, 5, 0, -s * 0.22), gs('#ffc9d6', s * 0.152, 2.0, 0.785, 0.035, 0.15, 0.03, 6, 4, 0, -s * 0.22), gs(c.d, s * 0.195, 2.17, 0.76, 0.03, 0.04, 0.03, 5, 3)], [s * 0.12, 1.8, 0.76]);
    const ears = [ear(1), ear(-1)];
    const mouth = part(head, 'donkeyM', () => [gs('#e0607e', 0, 1.385, 1.22, 0.085, 0.05, 0.075, 7, 4), gs(WHITE, 0, 1.41, 1.265, 0.06, 0.02, 0.025, 6, 3)], [0, 1.4, 1.2]);
    mouth.scale.setScalar(0.01);
    shadow(grp, 0.55 * sc, 1.0 * sc);
    u.r = 0.6 * sc; u.h = 2.2 * sc; u.size = sc;
    const ph = seed * 1.7, lookAt = new T.Vector3();
    let looking = false, yaw = 0, pitch = 0, brayT = 0, brayK = 0;
    u.look = function (x, y, z) { looking = x !== undefined; if (looking) lookAt.set(x, y, z); };
    u.bray = function (secs) { brayT = secs || 1.5; };
    u.hello = function () { u.bray(1.4); };
    u.update = function (dt, t) {
      brayT = Math.max(0, brayT - dt);
      brayK = damp(brayK, brayT > 0 ? 1 : 0, 9, dt);
      let wy = Math.sin(t * 0.5 + ph) * 0.18, wp = Math.sin(t * 0.8 + ph * 2) * 0.05;
      if (looking) {
        grp.updateWorldMatrix(true, false);
        Va.copy(lookAt); grp.worldToLocal(Va);
        const hp = head.userData.pivot, dx = Va.x - hp[0] * sc, dy = Va.y - hp[1] * sc, dz = Va.z - hp[2] * sc;
        wy = clamp(Math.atan2(dx, dz), -1.0, 1.0); wp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.4, 0.4) * 0.6;
      }
      yaw = damp(yaw, wy, 4, dt); pitch = damp(pitch, wp, 4, dt);
      const hee = Math.sin(t * 9) * brayK; // "ee-aw": its head pumps up and down
      head.rotation.set(pitch - brayK * 0.55 + hee * 0.12, yaw, Math.sin(t * 0.9 + ph) * 0.04);
      mouth.scale.setScalar(Math.max(0.01, brayK * (0.75 + 0.25 * hee)));
      eyes.scale.y = (t * 0.29 + ph * 0.37) % 1 > 0.965 ? 0.12 : 1;
      // the ears: each flicks by itself now and then; they lie back while it calls
      for (let i = 0; i < 2; i++) { const fl = Math.max(0, Math.sin(t * 1.3 + ph + i * 2.4) - 0.9) * 10; ears[i].rotation.set(-brayK * 0.9 + fl * Math.sin(t * 22) * 0.25, 0, (i ? 1 : -1) * fl * 0.2); }
      tail.rotation.z = Math.sin(t * 2.3 + ph) * 0.3 * (0.4 + Math.max(0, Math.sin(t * 0.6 + ph))); tail.rotation.x = Math.sin(t * 1.7 + ph) * 0.08;
      const b = 1 + Math.sin(t * 1.7 + ph) * 0.01; body.scale.set(1 / Math.sqrt(b), b, 1 / Math.sqrt(b));
    };
  };

  /* =====================================================================================
     what grows there: palms, oleanders, lemon and orange trees, olives, cypresses
     (each is one still mesh; opts.shadow false leaves out the soft shadow under it)
     ===================================================================================== */
  /* a still thing: one cached merged mesh, a shadow under it */
  function still1(grp, o, key, build, shR, mat) {
    const m = new T.Mesh(geo(key, () => K.merge(build())), mat || K.vmat());
    grp.add(m);
    if (shR && o.shadow !== false) shadow(grp, shR[0], shR[1] === undefined ? shR[0] : shR[1], shR[2] === undefined ? 0.2 : shR[2]);
    return m;
  }
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  /* a palm, 6–8.5 m tall, its trunk leaning a little; a bunch of dates under the crown */
  MAKERS.palm = function (grp, u, o, rnd, seed) {
    const v = seed % 4, h = o.h || [6, 7.2, 8.4, 6.6][v], lean = (v % 2 ? 1 : -1) * (0.5 + (v % 3) * 0.3);
    still1(grp, o, 'palm' + v + '_' + h, () => {
      const top = [lean, h, 0.15];
      const parts = [sweep([[0, 0, 0], [lean * 0.2, h * 0.4, 0], [lean * 0.7, h * 0.8, 0.1], top], [0.32, 0.25, 0.2, 0.17], (uu) => (Math.floor(uu * h * 2.2) % 2 ? '#c9a27a' : '#b58c64'), 6, 3), gs('#a97b52', top[0], top[1] - 0.05, top[2], 0.3, 0.32, 0.3, 6, 4)];
      const N = 9;
      for (let i = 0; i < N; i++) { // a frond rises from the crown, arches over and hangs
        const a = (i / N) * TAU + v, up = i % 2 ? 0.35 : 0.08, col = ['#58b06a', '#6cc474', '#49a05f'][i % 3];
        parts.push(...xf([gs(col, 0.85, 0.18 + up * 0.4, 0, 0.95, 0.07, 0.3, 6, 3, 0, 0.32 + up * 0.3), gs(col, 2.1 - up * 0.2, 0.12 + up * 0.5, 0, 0.85, 0.06, 0.24, 6, 3, 0, -0.5 + up * 0.2)], top[0], top[1] + 0.1, top[2], 0, a, 0));
      }
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + v; parts.push(gs(i % 2 ? '#ffb347' : '#ff9d2e', top[0] + Math.cos(a) * 0.3, top[1] - 0.34 - (i % 2) * 0.12, top[2] + Math.sin(a) * 0.3, 0.13, 0.15, 0.13, 5, 4)); }
      return parts;
    }, [2.6, 2.6, 0.16]).rotation.y = seed * 1.3;
    u.r = 0.45; u.h = h + 1; u.crown = 3;
  };
  /* an oleander in flower: a round bush 2.2 m tall, pink (or white, every fourth) */
  MAKERS.oleander = function (grp, u, o, rnd, seed) {
    const v = seed % 4, sc = sizeOf(o), fl = [OLEANDER[0], OLEANDER[2], OLEANDER[1], OLEANDER[3]][v];
    still1(grp, o, 'oleander' + v, () => {
      const q = K.rng(40 + v);
      const leaves = [gi('#4f9f63', 0, 0.95, 0, 1.05, 0.92, 1.0, 1), gi('#5fb070', 0.62, 0.72, 0.32, 0.72, 0.66, 0.7, 1, 1), gi('#468f5a', -0.62, 0.76, -0.2, 0.76, 0.7, 0.72, 1, 2), gi('#5fb070', 0.08, 1.5, -0.1, 0.66, 0.62, 0.64, 1, 3)];
      const parts = [...leaves, gcyl('#7a6a4a', 0.15, 0.2, 0.1, 0.05, 0.07, 0.4, 4), gcyl('#7a6a4a', -0.2, 0.2, -0.05, 0.05, 0.07, 0.4, 4)];
      // bunches of flowers on the outside, most of them on its top half where the sun is
      const where = surface(leaves), light = tint(fl, '#ffffff', 0.45);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU * 2 + q() * 0.7, e = q() < 0.75 ? 0.1 + q() * 1.0 : 1.1 + q() * 0.5, p = where([0, 0.95, 0], a, e, 0.07), r = 0.13 + q() * 0.07;
        parts.push(gi(i % 3 === 0 ? light : fl, p[0], p[1], p[2], r * 1.15, r * 0.85, r * 1.15, 0, i));
      }
      return xf(parts, 0, 0, 0, 0, 0, 0, sc);
    }, [1.3 * sc, 1.3 * sc, 0.18]);
    u.r = 1.2 * sc; u.h = 2.2 * sc;
  };
  /* a lemon tree or an orange tree (opts.fruit 'lemon' | 'orange'; else by seed), 3.4 m tall, heavy with fruit.
     opts.pot: it grows in a big clay pot (for a yard or a square) */
  MAKERS.citrus = function (grp, u, o, rnd, seed) {
    const lemon = o.fruit ? o.fruit === 'lemon' : seed % 2 === 0, v = seed % 3, pot = !!o.pot, sc = sizeOf(o);
    still1(grp, o, 'citrus' + (lemon ? 'L' : 'O') + v + (pot ? 'p' : ''), () => {
      const q = K.rng(70 + v + (lemon ? 0 : 9)), y0 = pot ? 0.55 : 0, parts = [];
      if (pot) parts.push(gcyl(TILE, 0, 0.3, 0, 0.5, 0.36, 0.6, 9), gcyl(TILE_D, 0, 0.58, 0, 0.54, 0.52, 0.09, 9), gcyl('#7a5a3a', 0, 0.61, 0, 0.46, 0.46, 0.03, 9));
      parts.push(sweep([[0, y0, 0], [0.06, y0 + 0.7, 0.02], [-0.04, y0 + 1.35, 0]], [0.15, 0.12, 0.1], '#9a7556', 6, 2));
      const blobs = [[0, 2.25, 0, 1.2, 1.05], [0.75, 1.9, 0.3, 0.8, 0.72], [-0.75, 1.95, -0.2, 0.82, 0.74], [0.1, 2.0, -0.75, 0.74, 0.68], [-0.15, 1.85, 0.75, 0.74, 0.66]];
      const leaves = blobs.map(([x, y, z, r, ry], i) => gi((lemon ? ['#4fae68', '#5cb86b', '#55b56c', '#46a45e', '#62bd70'] : ['#3f9a5b', '#4fae68', '#46a45e', '#3a9054', '#55b56c'])[i], x, y0 + y, z, r, ry, r, i === 0 ? 1 : 0, i));
      parts.push(...leaves);
      // the fruit hang on the outside of the crown, all round it and more on its lower half, so many show from the road
      const where = surface(leaves), fr = lemon ? '#ffe14d' : '#ff9d2e';
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU * 3 + q() * 0.6, e = 0.75 + q() * 1.45, p = where([0, y0 + 2.0, 0], a, e, 0.05);
        parts.push(lemon ? gs(fr, p[0], p[1] - 0.04, p[2], 0.11, 0.14, 0.11, 6, 4) : gs(fr, p[0], p[1] - 0.03, p[2], 0.135, 0.13, 0.135, 6, 4));
      }
      for (let i = 0; i < 8; i++) { const p = where([0, y0 + 2.0, 0], q() * TAU, q() * 0.9, 0.02); parts.push(gi(WHITE, p[0], p[1], p[2], 0.08, 0.06, 0.08), gs('#ffe07a', p[0], p[1] + 0.05, p[2], 0.03, 0.02, 0.03, 4, 2)); } // blossom
      return xf(parts, 0, 0, 0, 0, 0, 0, sc);
    }, [1.6 * sc, 1.6 * sc, 0.2]);
    u.r = (pot ? 0.6 : 0.3) * sc; u.h = (pot ? 3.95 : 3.4) * sc; u.crown = 1.6 * sc; u.fruit = lemon ? 'lemon' : 'orange';
  };
  /* a wicker basket heaped with lemons and oranges, 0.75 m across, left on the road after the picking: something soft
     in her way. bump(side): it wobbles and a lemon jumps out of it and drops back */
  MAKERS.basket = function (grp, u, o, rnd, seed) {
    const v = seed % 2, body = new T.Group();
    grp.add(body);
    body.add(new T.Mesh(geo('basket' + v, () => {
      const parts = [paintWhere(gcyl('#d9a86a', 0, 0.22, 0, 0.38, 0.29, 0.44, 12), (x, y, z) => (Math.floor(y * 14 + Math.floor(((Math.atan2(z, x) + PI) / TAU) * 12) % 2 * 0.5) % 2 ? '#c8945a' : null))];
      parts.push(K.g(new T.TorusGeometry(0.38, 0.035, 4, 12), WOOD_D, 0, 0.44, 0, PI / 2), K.g(new T.TorusGeometry(0.3, 0.028, 4, 12), WOOD_D, 0, 0.03, 0, PI / 2), K.g(new T.TorusGeometry(0.36, 0.03, 4, 10, PI), WOOD_D, 0, 0.44, 0, 0, PI / 2, 0));
      for (let i = 0; i < 13; i++) { // a heap of fruit, higher in the middle
        const a = i * 2.4 + v, r = i < 8 ? 0.24 : i < 12 ? 0.12 : 0, y = 0.47 + (i < 8 ? 0 : i < 12 ? 0.09 : 0.17), lem = (i + v) % 2 === 0;
        parts.push(lem ? gs('#ffe14d', Math.cos(a) * r, y, Math.sin(a) * r, 0.085, 0.085, 0.11, 6, 4, 0, 0, a) : gs('#ff9d2e', Math.cos(a) * r, y, Math.sin(a) * r, 0.1, 0.095, 0.1, 6, 4));
      }
      parts.push(...leafOn(0.05, 0.66, 0.02, 0.6, 1.4), ...leafOn(-0.12, 0.6, -0.08, -0.8, 1.2));
      return K.merge(parts);
    }), K.vmat()));
    const hopper = new T.Mesh(geo('basketHop', () => K.merge([gs('#ffe14d', 0, 0, 0, 0.085, 0.085, 0.11, 6, 4)])), K.vmat());
    hopper.visible = false; body.add(hopper);
    shadow(grp, 0.48, 0.48, 0.22);
    u.r = 0.42; u.h = 0.7; u.soft = true;
    const wob = wobbler(u, body, { amp: 0.16, freq: 12, damp: 4, hop: 0.06, onBump: () => { jt = 0; hopper.visible = true; } });
    let jt = -1;
    u.update = function (dt) {
      wob(dt);
      if (jt < 0) return;
      jt += dt;
      const k = jt / 0.7;
      hopper.position.set(0.05 + k * 0.12, 0.62 + Math.max(0, 4 * k * (1 - k)) * 0.7, 0); hopper.rotation.z = k * 6;
      if (k >= 1) { jt = -1; hopper.visible = false; }
    };
  };
  /* an old olive tree: a twisted trunk, a wide silver-green crown; 4.5 m */
  MAKERS.olive = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o);
    still1(grp, o, 'olive' + v, () => {
      const parts = [
        sweep([[0, 0, 0], [0.18, 0.7, 0.05], [-0.12, 1.4, -0.05], [0.05, 2.0, 0]], [0.42, 0.3, 0.26, 0.2], '#a08a74', 6, 3),
        sweep([[-0.05, 1.4, 0], [-0.7, 2.1, 0.2], [-1.1, 2.6, 0.3]], [0.2, 0.14, 0.09], '#a08a74', 5, 2), sweep([[0.05, 1.7, 0], [0.7, 2.3, -0.3], [1.0, 2.8, -0.4]], [0.18, 0.13, 0.09], '#a08a74', 5, 2),
        gs('#8a7560', 0.2, 0.12, 0.25, 0.3, 0.14, 0.26, 6, 4), gs('#8a7560', -0.28, 0.1, -0.1, 0.26, 0.12, 0.3, 6, 4),
      ];
      [[0, 3.3, 0, 1.5, 1.05], [-1.3, 2.95, 0.35, 1.1, 0.8], [1.25, 3.1, -0.45, 1.15, 0.85], [0.3, 2.9, 1.0, 0.95, 0.7], [-0.3, 3.0, -1.05, 1.0, 0.72]].forEach(([x, y, z, r, ry], i) => parts.push(gi(OLIVE[(i + v) % 3], x, y, z, r, ry, r, i === 0 ? 1 : 0, i * 2 + v)));
      return xf(parts, 0, 0, 0, 0, 0, 0, sc);
    }, [2.3 * sc, 2.3 * sc, 0.2]);
    u.r = 0.5 * sc; u.h = 4.5 * sc; u.crown = 2.4 * sc;
  };
  /* a cypress: the tall dark flame of the Mediterranean, 8–11 m */
  MAKERS.cypress = function (grp, u, o, rnd, seed) {
    const v = seed % 3, h = o.h || [8, 9.5, 11][v];
    still1(grp, o, 'cypress' + v + '_' + h, () => [
      gcyl('#8f6d52', 0, 0.45, 0, 0.16, 0.2, 0.9, 5),
      K.g(new T.SphereGeometry(1, 7, 6), '#3f8f5a', 0, 0.7 + (h - 0.7) * 0.46, 0, 0, 0, 0, 0.95, (h - 0.7) * 0.54, 0.95, true),
      K.g(new T.SphereGeometry(1, 6, 5), '#357f50', 0.25, 0.7 + (h - 0.7) * 0.36, -0.2, 0, 1, 0, 0.75, (h - 0.7) * 0.4, 0.75, true),
      gcone('#4a9c63', 0, h - 0.6, 0, 0.42, 1.5, 6),
    ], [1.1, 1.1, 0.2]);
    u.r = 0.9; u.h = h + 0.2;
  };

  /* =====================================================================================
     on the sea: sailing boats, and the great rock that stands in the water
     ===================================================================================== */
  /* a sailing boat, 6.5 m long, its mast 8 m. It rocks on the waves by itself; whoever placed it sails it along (+Z = its bow) */
  MAKERS.sailboat = function (grp, u, o, rnd, seed) {
    const v = seed % 5, col = o.color || ['#ff6b6b', '#3f7fd6', '#ffd54d', '#2fb8a8', '#ff8fc0'][v], sc = sizeOf(o);
    const rock = new T.Group();
    rock.scale.setScalar(sc); grp.add(rock);
    rock.add(new T.Mesh(geo('sailboat' + col, () => {
      const hull = K.g(new T.SphereGeometry(1, 12, 5, 0, TAU, PI / 2, PI / 2), WHITE, 0, 0.75, 0, 0, 0, 0, 1.05, 1.0, 3.3);
      // a band of the boat's colour round the hull, and a thin dark line under it
      const parts = [hull, gs(col, 0, 0.6, 0, 1.075, 0.075, 3.37, 12, 3), gs('#3b6fb6', 0, 0.36, 0, 0.99, 0.03, 3.13, 12, 2), gs('#f1e4c8', 0, 0.75, 0, 1.0, 0.04, 3.2, 10, 3), gb(WHITE, 0, 1.02, -0.5, 1.1, 0.5, 1.7), gb(col, 0, 1.3, -0.5, 1.2, 0.08, 1.8),
        gb('#9fd0ea', 0.56, 1.05, -0.5, 0.02, 0.22, 1.2), gb('#9fd0ea', -0.56, 1.05, -0.5, 0.02, 0.22, 1.2),
        gcyl('#e9dcc3', 0, 4.7, 0.5, 0.05, 0.07, 8.0, 5), tube('#e9dcc3', [0, 1.55, 0.4], [0, 1.75, -2.6], 0.05, 0.04, 4),
        tube(WHITE, [0, 8.6, 0.5], [0, 0.85, 3.1], 0.012, 0.012, 3), tube(WHITE, [0, 8.6, 0.5], [0, 0.9, -3.0], 0.012, 0.012, 3)];
      // the sails, seen from both sides: the mainsail with a band in the boat's colour, and the jib
      const main = [[0, 8.3, 0.42], [0.25, 1.75, 0.42], [0.1, 1.75, -2.5]], band = [[0.21, 2.9, 0.42], [0.25, 1.75, 0.42], [0.1, 1.75, -2.5], [0.12, 2.75, -2.05]], jib = [[0, 7.6, 0.6], [-0.2, 1.3, 3.0], [-0.3, 1.45, 0.7]];
      const both = (c2, p, dx) => { const q = p.map((w) => [w[0] + dx, w[1], w[2]]); return [flat(c2, ...q), flat(c2, ...q.slice().reverse())]; };
      parts.push(...both('#fffdf4', main, 0), ...both(col, band, 0.012), ...both(col, band, -0.012), ...both('#fff6e0', jib, 0));
      parts.push(flat(col, [0, 8.7, 0.5], [0, 8.4, 0.5], [0, 8.55, -0.1]), flat(col, [0, 8.55, -0.1], [0, 8.4, 0.5], [0, 8.7, 0.5]));
      // somebody at the tiller
      parts.push(gb(HAPPY[(v + 2) % HAPPY.length], 0, 1.05, -2.0, 0.34, 0.4, 0.24), gs('#f3c9a8', 0, 1.42, -2.0, 0.15, 0.15, 0.15, 7, 5), K.g(new T.SphereGeometry(0.17, 7, 4, 0, TAU, 0, PI * 0.5), WHITE, 0, 1.45, -2.0));
      return K.merge(parts);
    }), K.vmat()));
    u.r = 3.3 * sc; u.h = 8.8 * sc; u.size = sc;
    const ph = seed * 1.7;
    u.update = function (dt, t) { rock.rotation.z = Math.sin(t * 0.9 + ph) * 0.06 + 0.05; rock.rotation.x = Math.cos(t * 0.7 + ph) * 0.035; rock.position.y = Math.sin(t * 1.1 + ph) * 0.1 - 0.12; };
  };
  /* the great rock in the sea, as off the coast of Paphos: 24 m tall and 30 m wide, a smaller one beside it, foam round its foot.
     The origin is on the water. opts.size scales it. userData.perch = places on it where a gull can stand ([x, y, z]) */
  MAKERS.searock = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), v = seed % 2;
    const perch = [];
    still1(grp, o, 'searock' + v, () => {
      const q = K.rng(900 + v), c = new T.Color(), lo = new T.Color('#cbb68d'), hi = new T.Color('#f6e8c6'), wet = new T.Color('#a99672'), parts = [];
      /* a boulder: a ball of facets pushed about, flat under the water, lighter where the sun falls on it */
      const boulder = (x, z, rx, h, rz, det, lean) => {
        const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, seen = {};
        for (let i = 0; i < p.count; i++) {
          const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join(',');
          const k = seen[key] || (seen[key] = 0.82 + q() * 0.36), y = p.getY(i);
          p.setXYZ(i, p.getX(i) * k * rx * (1 - Math.max(0, y) * 0.28) + (y > 0 ? y * lean : 0), Math.max(-0.12, y * (0.9 + (k - 1) * 0.5)) * h, p.getZ(i) * k * rz * (1 - Math.max(0, y) * 0.28));
        }
        g.translate(x, 0, z); g.computeVertexNormals();
        const col = new Float32Array(p.count * 3);
        for (let f = 0; f < p.count; f += 3) {
          const cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3 / h, ny = g.attributes.normal.getY(f);
          c.copy(lo).lerp(hi, clamp(cy * 0.7 + ny * 0.5 + q() * 0.15, 0, 1));
          if (cy < 0.07) c.lerp(wet, 0.6);
          for (let j = 0; j < 3; j++) { col[(f + j) * 3] = c.r; col[(f + j) * 3 + 1] = c.g; col[(f + j) * 3 + 2] = c.b; }
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3));
        return g;
      };
      parts.push(boulder(0, 0, 13, 24, 10, 2, 2.5), boulder(15, 5, 6, 10, 5.5, 1, -1), boulder(-14, -6, 4.5, 6, 4, 1, 0.5), boulder(9, -9, 3, 3.2, 3.4, 1, 0));
      // foam where the sea meets it
      const foam = (x, z, rx, rz) => { const g = new T.RingGeometry(0.86, 1.12, 18, 1); g.rotateX(-PI / 2); return K.g(g, WHITE, x, 0.06, z, 0, 0, 0, rx, 1, rz); };
      parts.push(foam(0, 0, 13.6, 10.6), foam(15, 5, 6.5, 6), foam(-14, -6, 5, 4.5), foam(9, -9, 3.5, 3.9));
      return xf(parts, 0, 0, 0, 0, 0, 0, sc);
    }, null);
    [[1.5, 23.8, 0], [15.5, 10.1, 5], [-14, 6.1, -6], [9, 3.3, -9]].forEach((p) => perch.push([p[0] * sc, p[1] * sc, p[2] * sc]));
    u.r = 20 * sc; u.h = 24.5 * sc; u.perch = perch;
  };

  /* =====================================================================================
     the white village: houses with blue doors and shutters, garden walls under bougainvillea, the stone windmill
     ===================================================================================== */
  /* pieces of a house, on a wall that looks along +Z (x, y = the middle of the bottom edge; z = the face of the wall) */
  const hDoor = (x, y, z, w, h, col) => [
    gb(STONE, x, y + h / 2 + 0.05, z, w + 0.26, h + 0.1, 0.1), gb(col, x, y + h / 2, z + 0.04, w, h, 0.08),
    gb(tint(col, WHITE, 0.28), x, y + h * 0.72, z + 0.085, w * 0.62, h * 0.28, 0.02), gb(tint(col, WHITE, 0.28), x, y + h * 0.3, z + 0.085, w * 0.62, h * 0.34, 0.02),
    gs('#ffd54d', x + w * 0.36, y + h * 0.5, z + 0.1, 0.05, 0.05, 0.04, 5, 3), gb(STONE, x, y + 0.06, z + 0.22, w + 0.5, 0.12, 0.44),
  ];
  const hWin = (x, y, z, w, h, col, box) => { // a window, its two shutters open to the sides, and (box) flowers on the sill
    const parts = [gb(STONE, x, y + h / 2, z, w + 0.16, h + 0.16, 0.08), gb('#9fd0ea', x, y + h / 2, z + 0.03, w, h, 0.05), gb(WHITE, x, y + h / 2, z + 0.06, 0.05, h, 0.02), gb(WHITE, x, y + h / 2, z + 0.06, w, 0.05, 0.02)];
    [-1, 1].forEach((s) => { const sx = x + s * (w * 0.75 + 0.1); parts.push(gb(col, sx, y + h / 2, z + 0.04, w * 0.5, h + 0.04, 0.06)); for (let i = 0; i < 3; i++) parts.push(gb(tint(col, WHITE, 0.3), sx, y + h * (0.22 + i * 0.28), z + 0.075, w * 0.36, h * 0.12, 0.02)); });
    if (box) { parts.push(gb(TILE, x, y - 0.1, z + 0.14, w + 0.1, 0.2, 0.24)); for (let i = 0; i < 4; i++) parts.push(gi(['#ff6b8a', '#ff8fc0', '#ff5f6e', '#ffb3d1'][i], x - w * 0.4 + i * w * 0.27, y + 0.07, z + 0.16, 0.13, 0.1, 0.12), gi('#5cb86b', x - w * 0.3 + i * w * 0.22, y + 0.0, z + 0.26, 0.08, 0.1, 0.06)); }
    return parts;
  };
  /* a clay pot with a plant in flower */
  const hPot = (x, y, z, s, col) => [gcyl(TILE, x, y + 0.2 * s, z, 0.24 * s, 0.17 * s, 0.4 * s, 7), gcyl(TILE_D, x, y + 0.4 * s, z, 0.27 * s, 0.26 * s, 0.07 * s, 7), gi('#4fae68', x, y + 0.66 * s, z, 0.3 * s, 0.26 * s, 0.3 * s), gi(col, x + 0.12 * s, y + 0.84 * s, z + 0.08 * s, 0.15 * s, 0.12 * s, 0.15 * s), gi(col, x - 0.14 * s, y + 0.74 * s, z + 0.14 * s, 0.13 * s, 0.11 * s, 0.13 * s), gi(tint(col, WHITE, 0.4), x, y + 0.8 * s, z - 0.14 * s, 0.12 * s, 0.1 * s, 0.12 * s)];
  /* bougainvillea pouring down a wall from (x, y, z): n clouds of flowers over w metres, hanging h metres */
  function bougain(q, x, y, z, w, h, n, out = 0.25) {
    // the plant: soft green masses along the top
    const parts = [], m = Math.max(1, Math.round(w / 1.3)), sd = out < 0 ? -1 : 1;
    for (let i = 0; i < m; i++) {
      const fx = x + ((i + 0.5) / m - 0.5) * w + (q() - 0.5) * 0.3, dw = (w / m) * 0.72;
      parts.push(gi(i % 2 ? '#4f9f63' : '#5fae6a', fx, y - 0.1, z + out * 0.45, dw, 0.42, 0.3, 0, i));
    }
    // and its flowers: many small bunches of magenta and pink over the green, thinning out as they trail down the wall,
    // a leaf or two with every third one
    for (let i = 0, nf = Math.round(n * 1.5); i < nf; i++) {
      const fx = x + (q() - 0.5) * w, drop = Math.pow(q(), 2.4) * h, r = 0.14 + q() * 0.12, fz = z + sd * Math.abs(out) * (0.75 + q() * 0.6);
      parts.push(gi(BOUGAIN[(q() * BOUGAIN.length) | 0], fx, y + 0.14 - drop, fz, r * 1.25, r, r * 0.85, 0, i));
      if (drop > 0.45) parts.push(go('#4f9f63', fx + 0.1, y + 0.3 - drop, fz - sd * 0.05, r * 0.8, r * 0.9, r * 0.5, q() * 3)); // the stem it hangs from
    }
    return parts;
  }
  /* a tiled roof with four slopes over a box of w × d whose walls end at y (over: how far it sticks out) */
  const hipRoof = (x, y, z, w, d, h, over = 0.45) => { const g = K.g(new T.ConeGeometry(Math.SQRT1_2, 1, 4), TILE, 0, 0, 0, 0, PI / 4, 0); g.scale(w + over * 2, h, d + over * 2); g.translate(x, y + h / 2, z); g.computeVertexNormals(); return [paintWhere(g, (fx, fy, fz) => (Math.abs(fz - z) > Math.abs(fx - x) * (d / w) ? null : TILE_D)), gb(STONE, x, y + 0.05, z, w + over * 2 + 0.1, 0.1, d + over * 2 + 0.1)]; };
  /* a white house of the village. Its front (the door) looks along +Z. Four kinds by seed (or opts.variant 0…3):
     0 a low cube with a roof terrace · 1 two floors, an outside stair and a tiled roof · 2 a veranda of three arches · 3 a house with a wing and a vine pergola */
  MAKERS.house = function (grp, u, o, rnd, seed) {
    const v = (o.variant === undefined ? seed : o.variant) % 4, blue = SHUTTER[seed % SHUTTER.length], flowers = o.flowers !== false;
    const DIM = [[7, 6, 3.3], [6.4, 6, 6.2], [8.6, 6.2, 3.5], [9.2, 5.4, 3.3]][v], W = DIM[0], D = DIM[1], H = DIM[2], F = D / 2;
    still1(grp, o, 'house' + v + blue + (flowers ? 'f' : ''), () => {
      const q = K.rng(300 + seed), parts = [];
      const base = (x, z, w, d) => gb(STONE, x, 0.2, z, w + 0.12, 0.4, d + 0.12);
      if (v === 0) {
        parts.push(gb(WALL, 0, H / 2, 0, W, H, D), base(0, 0, W, D), gb(WALL_SH, 0, H + 0.2, 0, W + 0.2, 0.4, D + 0.2), gb('#efe6d2', 0, H + 0.32, 0, W - 0.5, 0.2, D - 0.5));
        parts.push(...hDoor(-1.2, 0, F, 1.05, 2.15, blue), ...hWin(1.6, 1.1, F, 1.0, 1.15, blue, true), ...xf(hWin(0, 1.2, 0, 0.9, 1.05, blue), W / 2, 0, 0.6, 0, PI / 2, 0));
        // on the roof: a water tank, washing on a line, a pot
        parts.push(gcyl(WHITE, 2.0, H + 1.0, -1.4, 0.55, 0.55, 1.0, 9), gs('#dfe8ee', 2.0, H + 1.5, -1.4, 0.55, 0.18, 0.55, 9, 3), gcyl('#c9ced6', 1.6, H + 0.45, -1.4, 0.04, 0.04, 0.5, 4), gcyl('#c9ced6', 2.4, H + 0.45, -1.4, 0.04, 0.04, 0.5, 4));
        parts.push(gcyl(WOOD, -2.8, H + 1.15, 1.6, 0.04, 0.04, 1.5, 4), gcyl(WOOD, 0.4, H + 1.15, 1.6, 0.04, 0.04, 1.5, 4), tube(WHITE, [-2.8, H + 1.85, 1.6], [0.4, H + 1.85, 1.6], 0.012, 0.012, 3));
        [['#ff8fc0', -2.2, 0.5, 0.6], ['#ffd54d', -1.5, 0.4, 0.45], [WHITE, -0.85, 0.6, 0.7], ['#7de3e0', -0.1, 0.45, 0.5]].forEach(([c2, x, w, h]) => parts.push(gb(c2, x, H + 1.83 - h / 2, 1.6, w, h, 0.02, 0, 0, (q() - 0.5) * 0.1)));
        parts.push(...hPot(-2.6, 0, F + 0.55, 1.1, '#ff5f6e'), ...hPot(0.2, 0, F + 0.45, 0.8, '#ff8fc0'));
        // a blue bench by the door
        parts.push(gb(blue, 3.0, 0.48, F + 0.42, 1.5, 0.07, 0.42), gb(blue, 3.0, 0.82, F + 0.2, 1.5, 0.3, 0.06), gb(blue, 2.35, 0.24, F + 0.42, 0.07, 0.48, 0.4), gb(blue, 3.65, 0.24, F + 0.42, 0.07, 0.48, 0.4));
        if (flowers) parts.push(...bougain(q, W / 2 - 1.2, H + 0.5, F, 2.6, 2.6, 12), ...bougain(q, W / 2, H + 0.4, F - 1.5, 0.6, 2.2, 5, 0.1).map((g) => g.translate(0.3, 0, 0)));
      } else if (v === 1) {
        parts.push(gb(WALL, 0, H / 2, 0, W, H, D), base(0, 0, W, D), ...hipRoof(0, H, 0, W, D, 1.7), gb(WALL_SH, 0, 3.1, F + 0.02, W, 0.12, 0.06));
        const LX = -W / 2 + 3.6; // the middle of the landing
        parts.push(...hDoor(2.2, 0, F, 1.0, 2.15, blue), ...hWin(-1.95, 4.1, F, 0.9, 1.2, blue, true), ...hWin(2.0, 4.1, F, 0.9, 1.2, blue, true));
        // the stair along the front up to a little balcony with its door
        for (let i = 0; i < 9; i++) parts.push(gb(i % 2 ? WALL : WALL_SH, -W / 2 - 0.65 + i * 0.42, (i + 1) * 0.33 / 2, F + 0.65, 0.44, (i + 1) * 0.33, 1.1));
        parts.push(gb(WALL, LX, 1.5, F + 0.65, 1.7, 3.0, 1.1), gb(STONE, LX, 3.05, F + 0.65, 1.9, 0.12, 1.3), ...hDoor(LX, 3.1, F, 0.95, 2.0, blue));
        [[LX - 0.8, F + 1.24], [LX + 0.85, F + 1.24], [LX + 0.85, F + 0.2]].forEach(([x, z]) => parts.push(gcyl(blue, x, 3.6, z, 0.04, 0.04, 1.0, 4)));
        parts.push(tube(blue, [LX - 0.8, 4.08, F + 1.24], [LX + 0.85, 4.08, F + 1.24], 0.04, 0.04, 4), tube(blue, [LX + 0.85, 4.08, F + 1.24], [LX + 0.85, 4.08, F + 0.2], 0.04, 0.04, 4), tube(blue, [-W / 2 - 0.75, 1.25, F + 1.24], [LX - 0.8, 4.08, F + 1.24], 0.04, 0.04, 4));
        parts.push(gb(WALL, 1.9, H + 1.9, -1.2, 0.6, 1.3, 0.6), gb(TILE_D, 1.9, H + 2.6, -1.2, 0.8, 0.14, 0.8), ...hPot(W / 2 - 0.1, 0, F + 0.6, 1.0, '#ff8fc0'), ...hPot(LX + 0.5, 3.1, F + 0.95, 0.6, '#ff5f6e'));
        if (flowers) parts.push(...bougain(q, W / 2 - 0.2, 5.6, F, 1.2, 3.4, 10), ...xf(bougain(q, 0, 5.6, 0, 2.4, 3.0, 9), W / 2, 0, F - 1.2, 0, PI / 2, 0));
      } else if (v === 2) {
        const VD = 2.4; // the veranda in front
        parts.push(gb(WALL, 0, H / 2, 0, W, H, D), base(0, 0, W, D + 0.0), ...hipRoof(0, H, 0, W, D, 1.5, 0.35), gb(STONE, 0, 0.12, F + VD / 2, W, 0.24, VD));
        parts.push(gb(WALL, 0, H - 0.45, F + VD - 0.2, W, 0.9, 0.4), gb(WALL_SH, 0, H + 0.06, F + VD / 2, W + 0.2, 0.14, VD + 0.2));
        for (let i = 0; i < 4; i++) parts.push(gb(WALL, -W / 2 + 0.25 + i * ((W - 0.5) / 3), (H - 0.9) / 2, F + VD - 0.2, 0.5, H - 0.9, 0.42));
        for (let i = 0; i < 3; i++) { // the arches: a white half ring in each opening
          const cx = -W / 2 + 0.25 + (i + 0.5) * ((W - 0.5) / 3), r = (W - 0.5) / 6 - 0.25;
          parts.push(K.g(new T.RingGeometry(r, r + 0.5, 9, 1, 0, PI), WALL, cx, H - 0.9 - r, F + VD + 0.012), K.g(new T.RingGeometry(r, r + 0.5, 9, 1, 0, PI), WALL_SH, cx, H - 0.9 - r, F + VD - 0.412, 0, PI, 0));
        }
        parts.push(...hDoor(0, 0.24, F, 1.1, 2.15, blue), ...hWin(-2.7, 1.3, F, 1.0, 1.15, blue), ...hWin(2.7, 1.3, F, 1.0, 1.15, blue));
        parts.push(gb(blue, -2.6, 0.7, F + 1.3, 0.8, 0.06, 0.8), gcyl(blue, -2.6, 0.46, F + 1.3, 0.05, 0.05, 0.46, 5), gb(blue, -3.3, 0.6, F + 1.3, 0.42, 0.06, 0.42), gb(blue, -3.5, 0.9, F + 1.3, 0.05, 0.6, 0.42), gb(blue, -1.9, 0.6, F + 1.3, 0.42, 0.06, 0.42), gb(blue, -1.7, 0.9, F + 1.3, 0.05, 0.6, 0.42));
        parts.push(...hPot(W / 2 - 0.7, 0.24, F + VD + 0.5, 1.1, '#ff5f6e'), ...hPot(-W / 2 + 0.7, 0.24, F + VD + 0.5, 1.1, '#ff8fc0'), ...hPot(2.4, 0.24, F + 1.2, 0.8, '#ffd54d'));
        if (flowers) parts.push(...bougain(q, -W / 2 + 1.5, H + 0.3, F + VD, 3.0, 2.3, 13));
      } else {
        const WW = 3.8, MW = W - WW, mx = -W / 2 + MW / 2, wx = W / 2 - WW / 2, WH = 2.8, WF = F - 1.2;
        parts.push(gb(WALL, mx, H / 2, 0, MW, H, D), base(mx, 0, MW, D), ...hipRoof(mx, H, 0, MW, D, 1.5), gb(WALL, wx, WH / 2, -0.6, WW, WH, D - 1.2), base(wx, -0.6, WW, D - 1.2), gb(WALL_SH, wx, WH + 0.15, -0.6, WW + 0.2, 0.3, D - 1.0));
        parts.push(...hDoor(mx + 0.2, 0, F, 1.05, 2.15, blue), ...hWin(mx - 1.75, 1.1, F, 0.9, 1.15, blue, true), ...hWin(wx, 1.05, WF, 1.1, 1.1, blue));
        parts.push(K.g(new T.CylinderGeometry(0.42, 0.42, 0.06, 10), '#9fd0ea', mx + 0.2, 2.75, F + 0.03, PI / 2), K.g(new T.TorusGeometry(0.42, 0.06, 4, 10), blue, mx + 0.2, 2.75, F + 0.05));
        // the pergola in front of the wing: posts, beams, a vine with bunches of grapes
        const PZ = F + 1.0, px0 = wx - WW / 2 + 0.2, px1 = wx + WW / 2 - 0.2;
        [px0, px1].forEach((x) => parts.push(gcyl(WOOD, x, 1.25, PZ, 0.07, 0.08, 2.5, 5)));
        parts.push(gb(WOOD_D, wx, 2.55, PZ, WW, 0.1, 0.12));
        for (let i = 0; i < 5; i++) { const x = px0 + (i / 4) * (px1 - px0); parts.push(gb(WOOD, x, 2.62, (PZ + WF) / 2, 0.08, 0.08, PZ - WF + 0.3)); }
        for (let i = 0; i < 9; i++) { const x = px0 + q() * (px1 - px0), z = WF + 0.3 + q() * (PZ - WF); parts.push(gi(i % 2 ? '#5cb86b' : '#7ccb6a', x, 2.72, z, 0.55, 0.16, 0.5)); if (i % 3 === 0) parts.push(gcone('#9a78d8', x, 2.38, z, 0.13, 0.36, 5, PI), gs('#b99cff', x, 2.52, z, 0.13, 0.08, 0.13, 5, 3)); }
        parts.push(tube('#7a5a3a', [px0, 0, PZ + 0.1], [px0 + 0.1, 2.6, PZ], 0.04, 0.03, 4), gb(blue, wx, 0.72, WF + 1.0, 1.3, 0.07, 0.75), gcyl(blue, wx, 0.36, WF + 1.0, 0.06, 0.1, 0.72, 5), ...hPot(mx - 2.4, 0, F + 0.5, 1.1, '#ff5f6e'));
        if (flowers) parts.push(...bougain(q, mx - MW / 2 + 1.0, H + 0.2, F, 1.8, 2.6, 9));
      }
      return parts;
    }, null);
    u.r = Math.hypot(W, D) / 2 + (v === 2 ? 1.2 : 0.5); u.h = H + 2; u.w = W; u.d = D + (v === 2 ? 2.4 : v === 1 ? 1.3 : 0); u.front = F + (v === 2 ? 2.4 : v === 1 ? 1.3 : 0.6);
  };
  /* a white garden wall under bougainvillea: opts.len metres along X (8), 1.4 m high; cats like to lie on it
     (userData.top = how high its top is). opts.gate: a blue gate in the middle; opts.flowers false: bare */
  MAKERS.wall = function (grp, u, o, rnd, seed) {
    const len = o.len || 8, gate = !!o.gate, flowers = o.flowers !== false, blue = SHUTTER[seed % SHUTTER.length];
    still1(grp, o, 'wall' + len + (gate ? 'g' : '') + (flowers ? 'f' : '') + (seed % 5), () => {
      const q = K.rng(500 + seed % 5), parts = [], gw = gate ? 1.5 : 0;
      const run = (x0, x1) => parts.push(gb(WALL, (x0 + x1) / 2, 0.66, 0, x1 - x0, 1.32, 0.34), gb(WALL_SH, (x0 + x1) / 2, 1.37, 0, x1 - x0 + 0.06, 0.1, 0.46));
      if (gate) { run(-len / 2, -gw / 2); run(gw / 2, len / 2); } else run(-len / 2, len / 2);
      const posts = [-len / 2 + 0.25, len / 2 - 0.25].concat(gate ? [-gw / 2 - 0.25, gw / 2 + 0.25] : []);
      posts.forEach((x) => parts.push(gb(WALL, x, 0.8, 0, 0.5, 1.6, 0.5), gb(WALL_SH, x, 1.65, 0, 0.62, 0.12, 0.62), gs(WALL, x, 1.82, 0, 0.17, 0.17, 0.17, 6, 4)));
      if (gate) { parts.push(gb(blue, 0, 0.68, 0, gw, 1.2, 0.07)); for (let i = 0; i < 5; i++) parts.push(gb(tint(blue, WHITE, 0.3), -gw / 2 + 0.2 + i * (gw - 0.4) / 4, 0.7, 0.045, 0.1, 1.0, 0.02)); }
      if (flowers) { const cx = (q() - 0.5) * len * 0.4 + (gate ? len * 0.25 : 0); parts.push(...bougain(q, cx, 1.75, 0, Math.min(len * 0.5, 4.2), 1.2, Math.round(len * 1.1), 0.2), ...bougain(q, cx, 1.7, -0.25, Math.min(len * 0.4, 3.4), 0.5, 4, -0.2)); }
      parts.push(...hPot(len / 2 - 1.1 - q(), 1.42, 0, 0.6, ['#ff5f6e', '#ffd54d', '#ff8fc0'][seed % 3]));
      return parts;
    }, null);
    u.r = len / 2; u.h = 2.4; u.top = 1.43; u.len = len;
  };
  /* the stone windmill of the village: a round tower 7 m tall, a cap, and a wheel of eight white sails that turns
     (userData.spin = turns in radians per second). Its sails look along +Z. */
  MAKERS.windmill = function (grp, u, o, rnd, seed) {
    const blue = SHUTTER[seed % SHUTTER.length], sc = sizeOf(o), all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    all.add(new T.Mesh(geo('windmill' + blue, () => {
      const q = K.rng(77), tower = K.g(new T.CylinderGeometry(1.75, 2.35, 6.8, 14, 5), STONE, 0, 3.4, 0);
      const cols = {}; // stones of two tones, in rows
      paintWhere(tower, (x, y, z) => { const key = Math.floor(y / 0.68) + ':' + Math.floor(((Math.atan2(z, x) + PI) / TAU) * 14 + (Math.floor(y / 0.68) % 2) * 0.5); if (cols[key] === undefined) cols[key] = q(); return cols[key] < 0.3 ? STONE_D : cols[key] > 0.82 ? '#f6eedc' : null; });
      const parts = [tower, gcyl(STONE_D, 0, 0.2, 0, 2.5, 2.6, 0.4, 14), gcyl('#f6eedc', 0, 6.9, 0, 1.95, 1.85, 0.25, 14), gcone('#c98a5a', 0, 7.95, 0, 2.2, 1.9, 14), gs('#a97b52', 0, 8.95, 0, 0.16, 0.16, 0.16, 6, 4)];
      // the door and a little window look to the side of the sails, so both are seen from the road
      const side = [...hDoor(0, 0.3, 0, 1.0, 2.0, blue), ...hWin(0, 3.9, 0, 0.6, 0.8, blue).slice(0, 4)];
      parts.push(...xf(xf(side, 0, 0, 0, 0, PI / 2, 0), 2.37, 0, 0, 0, 0, 0.088)); // turned to +X, then leaning in with the wall
      parts.push(tube(WOOD_D, [0, 6.3, 1.2], [0, 6.42, 2.75], 0.14, 0.11, 6));
      return K.merge(parts);
    }), K.vmat()));
    const wheel = new T.Mesh(geo('windmillSails', () => {
      const R = 4.3, parts = [gcyl(WOOD_D, 0, 0, 0, 0.26, 0.26, 0.3, 8, PI / 2), tube(WOOD, [0, 0, 0.1], [0, 0, 1.5], 0.07, 0.03, 4)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU, tip = [Math.cos(a) * R, Math.sin(a) * R, 0], nxt = [Math.cos(b) * R, Math.sin(b) * R, 0];
        parts.push(tube(WOOD, [0, 0, 0], tip, 0.055, 0.04, 4), tube('#e9dcc3', tip, nxt, 0.014, 0.014, 3), tube('#e9dcc3', tip, [0, 0, 1.5], 0.012, 0.012, 3));
        // a three-cornered sail: along its spoke, its free corner tied towards the next one
        const p1 = [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.02], p2 = [Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97, 0.02], p3 = [Math.cos(a + 0.5) * R * 0.62, Math.sin(a + 0.5) * R * 0.62, 0.22];
        parts.push(flat(i % 2 ? '#fffdf4' : '#f6efe0', p1, p2, p3), flat('#ece3d0', p3, p2, p1));
      }
      return K.merge(parts);
    }), K.vmat());
    wheel.position.set(0, 6.42, 2.75); wheel.rotation.x = -0.08; all.add(wheel);
    if (o.shadow !== false) shadow(grp, 3.2 * sc, 3.2 * sc, 0.2);
    u.r = 2.7 * sc; u.h = 10.8 * sc; u.size = sc; u.spin = o.spin === undefined ? 0.45 : o.spin;
    u.update = function (dt) { wheel.rotation.z -= dt * u.spin; };
    wheel.rotation.z = seed * 0.4;
  };

  /* =====================================================================================
     the beach: umbrellas and sunbeds, sandcastles, the lifeguard's tower, the boardwalk, the ice-cream stand
     ===================================================================================== */
  /* a beach umbrella with its sunbeds (opts.beds 0…2; every fourth is thatched with palm leaves) */
  MAKERS.umbrella = function (grp, u, o, rnd, seed) {
    const straw = o.straw === undefined ? seed % 4 === 3 : !!o.straw, col = o.color || HAPPY[seed % HAPPY.length], beds = o.beds === undefined ? 2 : o.beds;
    still1(grp, o, 'umbrella' + (straw ? 'S' : col) + beds, () => {
      const parts = [gcyl(straw ? WOOD : WHITE, 0, 1.2, 0, 0.04, 0.05, 2.4, 5), gs(straw ? WOOD_D : col, 0, 2.62, 0, 0.07, 0.07, 0.07, 5, 3)];
      if (straw) parts.push(K.g(new T.ConeGeometry(1.75, 0.75, 10, 1, true), '#e3c98a', 0, 2.25, 0), K.g(new T.ConeGeometry(1.25, 0.6, 10, 1, true), '#d4b46e', 0, 2.42, 0, 0, 0.3, 0));
      else {
        const stripes = (x, y, z) => (Math.floor(((Math.atan2(z, x) + PI) / TAU) * 8 + 0.001) % 2 ? WHITE : null);
        parts.push(paintWhere(K.g(new T.ConeGeometry(1.7, 0.62, 8, 1, true), col, 0, 2.28, 0), stripes));
        // the edge: a short skirt in the same stripes, with a pointed flap under each panel
        parts.push(paintWhere(K.g(new T.CylinderGeometry(1.7, 1.7, 0.16, 8, 1, true), col, 0, 1.89, 0), stripes));
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU, am = (a0 + a1) / 2, c2 = stripes(Math.sin(am), 0, Math.cos(am)) || col;
          parts.push(flat(c2, [Math.sin(a0) * 1.7, 1.81, Math.cos(a0) * 1.7], [Math.sin(am) * 1.57, 1.66, Math.cos(am) * 1.57], [Math.sin(a1) * 1.7, 1.81, Math.cos(a1) * 1.7]));
        }
      }
      for (let i = 0; i < beds; i++) { // a sunbed: a frame, a raised back, a towel
        const x = (i ? 1 : -1) * 0.95, tw = i ? '#fff3b0' : tint(col, WHITE, 0.35);
        parts.push(gb(WHITE, x, 0.3, 0.25, 0.72, 0.07, 1.4), gb(WHITE, x, 0.52, -0.72, 0.72, 0.07, 0.75, 0.62), gb(tw, x, 0.345, 0.3, 0.6, 0.03, 1.2), gb(tw, x, 0.56, -0.7, 0.6, 0.03, 0.6, 0.62));
        [[-0.3, 0.85], [0.3, 0.85], [-0.3, -0.35], [0.3, -0.35]].forEach(([dx, z]) => parts.push(gb(WHITE, x + dx, 0.14, z, 0.06, 0.28, 0.06)));
      }
      return parts;
    }, [1.7, 1.7, 0.22], twoSided());
    u.r = 1.8; u.h = 2.7;
  };
  /* a sandcastle, 1.5 m wide (bigger than a child would build): towers, a gate, a paper flag; a bucket and a spade beside it */
  MAKERS.sandcastle = function (grp, u, o, rnd, seed) {
    const v = seed % 2, flag = HAPPY[seed % HAPPY.length], sc = sizeOf(o);
    still1(grp, o, 'sandcastle' + v + flag, () => {
      const tower = (x, z, r, h) => { const p = [gcyl(SAND, x, h / 2, z, r * 0.9, r, h, 8), gcyl(SAND_D, x, h + 0.03, z, r * 1.08, r * 0.95, 0.08, 8)]; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; p.push(gb(SAND, x + Math.cos(a) * r * 0.75, h + 0.13, z + Math.sin(a) * r * 0.75, r * 0.5, 0.12, r * 0.5, 0, -a, 0)); } return p; };
      const parts = [gs(SAND_D, 0, 0, 0, 1.05, 0.14, 1.0, 9, 3), gb(SAND, 0, 0.28, 0, 1.2, 0.44, 1.2), gb(INK, 0, 0.2, 0.61, 0.26, 0.3, 0.02), gs(INK, 0, 0.35, 0.61, 0.13, 0.12, 0.012, 6, 3)];
      [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]].forEach(([x, z]) => parts.push(...tower(x, z, 0.24, 0.72)));
      parts.push(...tower(0, 0, v ? 0.36 : 0.3, v ? 0.95 : 1.15), gcone(SAND_D, 0, (v ? 0.95 : 1.15) + 0.42, 0, 0.3, 0.5, 8));
      const top = (v ? 0.95 : 1.15) + 0.6;
      parts.push(gcyl(WOOD, 0, top + 0.2, 0, 0.012, 0.012, 0.5, 3), flat(flag, [0, top + 0.45, 0], [0, top + 0.25, 0], [0.3, top + 0.35, 0]), flat(flag, [0.3, top + 0.35, 0], [0, top + 0.25, 0], [0, top + 0.45, 0]));
      // the bucket, the spade, a few shells
      parts.push(gcyl('#ff6b6b', 1.25, 0.17, 0.5, 0.2, 0.15, 0.34, 8), K.g(new T.TorusGeometry(0.19, 0.015, 3, 8, PI), WHITE, 1.25, 0.34, 0.5), tube('#5aa9ff', [1.0, 0.03, -0.3], [1.45, 0.06, -0.55], 0.025, 0.025, 4), gb('#5aa9ff', 0.93, 0.03, -0.26, 0.2, 0.03, 0.16, 0, 0.5, 0));
      [[-1.2, 0.6, '#ffc9d6'], [-1.0, -0.8, WHITE], [0.4, 1.2, '#ffd9a0']].forEach(([x, z, c2]) => parts.push(gs(c2, x, 0.04, z, 0.1, 0.05, 0.085, 6, 3)));
      return xf(parts, 0, 0, 0, 0, 0, 0, sc);
    }, [1.3 * sc, 1.3 * sc, 0.16]);
    u.r = 1.2 * sc; u.h = 2.2 * sc;
  };
  /* a big beach ball, 0.6 m, that rolled onto the boardwalk: something soft in her way. bump(side): it bounces up and spins */
  MAKERS.beachball = function (grp, u, o, rnd, seed) {
    const v = seed % 3, R = 0.3, cols = [['#ff6b6b', '#ffd54d', '#5aa9ff'], ['#ff8fc0', '#7de3e0', '#ffd54d'], ['#b99cff', '#ff9d4d', '#63c98a']][v];
    const ball = new T.Mesh(geo('beachball' + v, () => K.merge([
      paintWhere(K.g(new T.SphereGeometry(R, 12, 8), WHITE), (x, y, z) => (Math.abs(y) > R * 0.86 ? null : Math.floor(((Math.atan2(z, x) + PI) / TAU) * 6) % 2 ? null : cols[Math.floor(((Math.atan2(z, x) + PI) / TAU) * 3) % 3])),
      gs(cols[0], 0, R * 0.985, 0, 0.07, 0.02, 0.07, 6, 2), gs(cols[0], 0, -R * 0.985, 0, 0.07, 0.02, 0.07, 6, 2),
    ])), K.vmat());
    ball.position.y = R; ball.rotation.set(0.4, seed, 0.3);
    grp.add(ball);
    const sh = shadow(grp, 0.34, 0.34, 0.24);
    u.r = 0.34; u.h = R * 2; u.soft = true;
    let bt = -1, dir = 1;
    u.bump = function (side) { bt = 0; dir = side < 0 ? -1 : 1; u.bumped = true; };
    u.update = function (dt) {
      if (bt < 0) return;
      bt += dt;
      const k = bt / 1.1, hop = Math.abs(Math.sin(k * PI * 2.5)) * (1 - k) * 0.9;
      ball.position.y = R + hop; ball.rotation.z -= dt * dir * 9 * (1 - k);
      sh.scale.setScalar(0.34 * (1 - hop * 0.4));
      if (k >= 1) { bt = -1; ball.position.y = R; sh.scale.setScalar(0.34); }
    };
  };
  /* a few shells and a starfish lying on the sand (0.8 m across: scatter them along the beach) */
  MAKERS.shells = function (grp, u, o, rnd, seed) {
    const v = seed % 3;
    still1(grp, o, 'shells' + v, () => {
      const q = K.rng(80 + v), parts = [];
      const sf = new T.Shape(); // the starfish
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.05 : 0.14; sf[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      parts.push(...xf(xf([K.g(new T.ExtrudeGeometry(sf, { depth: 0.03, bevelEnabled: false }), ['#ff9d6e', '#ff8fa8', '#ffb347'][v])], 0, 0, 0, -PI / 2), (q() - 0.5) * 0.5, 0.005, (q() - 0.5) * 0.5, 0, q() * TAU, 0));
      for (let i = 0; i < 3; i++) {
        const x = (q() - 0.5) * 0.7, z = (q() - 0.5) * 0.7, c2 = ['#fff1e6', '#ffd9c9', '#ffe9b8', '#f6d6ff'][(i + v) % 4], ry = q() * TAU;
        parts.push(...xf([K.g(new T.SphereGeometry(0.07, 7, 3, 0, TAU, 0, PI / 2), c2, 0, 0, 0, 0, 0, 0, 1, 0.55, 1.15), gs(tint(c2, '#c98a6a', 0.3), 0, 0.01, -0.07, 0.03, 0.015, 0.02, 4, 2)], x, 0, z, 0, ry, 0));
      }
      return parts;
    }, null);
    u.r = 0.4; u.h = 0.06; u.lie = true;
  };
  /* the lifeguard's tower: a white hut on legs with a blue roof, a ring buoy, a little flag. Its ramp comes down along +Z. */
  MAKERS.lifeguard = function (grp, u, o) {
    still1(grp, o, 'lifeguard', () => {
      const parts = [], PY = 2.3;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => parts.push(tube(WOOD, [sx * 1.15, 0, sz * 1.15], [sx * 0.85, PY, sz * 0.85], 0.08, 0.07, 5)));
      parts.push(gb(WOOD_L, 0, PY + 0.06, 0.25, 2.2, 0.12, 2.7), gb(WHITE, 0, PY + 1.0, -0.2, 1.9, 1.76, 1.6), gb('#9fd0ea', 0, PY + 1.15, 0.61, 0.9, 0.6, 0.02), gb(DOOR_BLUE, 0, PY + 2.0, -0.15, 2.3, 0.14, 2.1, 0.12), gb(DOOR_BLUE, 0, PY + 1.6, 0.9, 2.2, 0.06, 0.5, 0.35));
      [[-1.05, 1.5], [1.05, 1.5], [-1.05, 0.7], [1.05, 0.7]].forEach(([x, z]) => parts.push(gcyl(WHITE, x, PY + 0.55, z, 0.035, 0.035, 0.9, 4)));
      parts.push(tube(WHITE, [-1.05, PY + 1.0, 0.7], [-1.05, PY + 1.0, 1.5], 0.035, 0.035, 4), tube(WHITE, [1.05, PY + 1.0, 0.7], [1.05, PY + 1.0, 1.5], 0.035, 0.035, 4), tube(WHITE, [-1.05, PY + 1.0, 1.5], [-0.5, PY + 1.0, 1.5], 0.035, 0.035, 4), tube(WHITE, [1.05, PY + 1.0, 1.5], [0.5, PY + 1.0, 1.5], 0.035, 0.035, 4));
      parts.push(gb(WOOD_L, 0, PY / 2 + 0.02, 2.95, 0.95, 0.08, 3.6, Math.atan2(PY, 2.8)));
      for (let i = 0; i < 6; i++) parts.push(gb(WOOD_D, 0, PY - 0.2 - i * 0.39, 1.75 + i * 0.47, 0.95, 0.05, 0.08));
      // the ring buoy on the wall, the flag on the roof
      parts.push(paintWhere(K.g(new T.TorusGeometry(0.3, 0.09, 6, 12), '#ff5f5f', 0.62, PY + 1.05, 0.63), (x, y) => (Math.floor(((Math.atan2(y - PY - 1.05, x - 0.62) + PI) / TAU) * 8) % 2 ? WHITE : null)));
      parts.push(gcyl(WHITE, -0.8, PY + 2.9, -0.6, 0.025, 0.025, 1.6, 4), flat('#ffd54d', [-0.8, PY + 3.65, -0.6], [-0.8, PY + 3.2, -0.6], [-0.1, PY + 3.42, -0.6]), flat('#ffd54d', [-0.1, PY + 3.42, -0.6], [-0.8, PY + 3.2, -0.6], [-0.8, PY + 3.65, -0.6]));
      return parts;
    }, [2.0, 2.6, 0.2]);
    u.r = 2.2; u.h = 6.1;
  };
  /* a piece of the wooden boardwalk, along Z: opts.len (6) × opts.w (8.6) metres; planks (opts.deck false: only the
     posts and ropes, when the road itself is drawn as planks), posts with ropes on opts.rail 'both' | 'left' | 'right' | 'none' */
  MAKERS.boardwalk = function (grp, u, o, rnd, seed) {
    const len = o.len || 6, w = o.w || 8.6, deck = o.deck !== false, rail = o.rail || 'both';
    still1(grp, o, 'boardwalk' + len + '_' + w + deck + rail, () => {
      const parts = [], n = Math.round(len / 0.3), pw = len / n, sides = rail === 'both' ? [-1, 1] : rail === 'left' ? [1] : rail === 'right' ? [-1] : [];
      if (deck) for (let i = 0; i < n; i++) parts.push(gb([WOOD, WOOD_L, '#d2a479'][(i * 7) % 3], 0, 0.02, -len / 2 + (i + 0.5) * pw, w, 0.06, pw - 0.03));
      sides.forEach((s) => {
        const x = s * (w / 2 - 0.14), np = Math.max(1, Math.round(len / 3));
        for (let i = 0; i <= np; i++) {
          const z = -len / 2 + (i / np) * len;
          if (i < np || o.last) parts.push(gcyl(WOOD_D, x, 0.55, z, 0.085, 0.1, 1.1, 6), gs(WHITE, x, 1.12, z, 0.11, 0.08, 0.11, 6, 3));
          if (i < np) { const z1 = z + len / np, zm = (z + z1) / 2; parts.push(tube('#f3ead6', [x, 0.92, z], [x, 0.7, zm], 0.03, 0.03, 4), tube('#f3ead6', [x, 0.7, zm], [x, 0.92, z1], 0.03, 0.03, 4)); }
        }
      });
      return parts;
    }, null);
    u.r = len / 2; u.h = 1.2; u.len = len; u.w = w;
  };
  /* the ice-cream stand of the boardwalk: a pink cart under a striped awning, a giant cone on its roof, and the seller,
     who holds a cone out and waves. Its counter looks along +Z. wave(secs), cheer(on) (he keeps waving). */
  MAKERS.icecream = function (grp, u, o, rnd, seed) {
    const PINK = '#ff9fc4', CRM = '#fff3c9', MINT = '#a8ecd0', BODY = '#ffe3ee';
    grp.add(new T.Mesh(geo('icecream', () => {
      const parts = [gb(BODY, 0, 0.8, 0, 3.0, 1.1, 1.5), gb(WHITE, 0, 1.38, 0, 3.15, 0.08, 1.65), gb(PINK, 0, 0.3, 0, 3.02, 0.14, 1.52)];
      for (let i = 0; i < 7; i++) parts.push(gb(i % 2 ? PINK : WHITE, -1.29 + i * 0.43, 0.82, 0.755, 0.43, 0.9, 0.02)); // the striped front
      [-1, 1].forEach((s) => parts.push(K.g(new T.CylinderGeometry(0.46, 0.46, 0.1, 12), '#5aa9ff', s * 1.58, 0.46, 0.1, 0, 0, PI / 2), K.g(new T.CylinderGeometry(0.2, 0.2, 0.13, 8), WHITE, s * 1.58, 0.46, 0.1, 0, 0, PI / 2)));
      for (let i = 0; i < 4; i++) parts.push(gb(WHITE, 1.58, 0.46, 0.1, 0.12, 0.8, 0.06, (i / 4) * PI), gb(WHITE, -1.58, 0.46, 0.1, 0.12, 0.8, 0.06, (i / 4) * PI));
      parts.push(gcyl('#c9ced6', 1.2, 0.2, -0.6, 0.05, 0.05, 0.4, 5), gcyl('#c9ced6', -1.2, 0.2, -0.6, 0.05, 0.05, 0.4, 5));
      // the tubs under the glass
      [PINK, CRM, MINT, '#c9a6ff', '#8a5a3c', '#ffd54d'].forEach((c2, i) => parts.push(gcyl(WHITE, -1.05 + i * 0.42, 1.46, 0.28, 0.18, 0.18, 0.1, 8), gs(c2, -1.05 + i * 0.42, 1.5, 0.28, 0.16, 0.09, 0.16, 7, 3)));
      parts.push(gb('#cfeefa', 0, 1.72, 0.68, 2.7, 0.52, 0.03), gb('#cfeefa', 0, 1.97, 0.3, 2.7, 0.03, 0.8), gb(WHITE, 0, 1.99, 0.69, 2.76, 0.05, 0.06));
      // four posts and the awning: stripes that slope to the front, a scalloped edge
      [[-1.5, 0.72], [1.5, 0.72], [-1.5, -0.72], [1.5, -0.72]].forEach(([x, z]) => parts.push(gcyl(WHITE, x, 2.35, z, 0.04, 0.04, 1.9, 5)));
      for (let i = 0; i < 8; i++) { const x = -1.54 + i * 0.44, c2 = i % 2 ? WHITE : PINK; parts.push(gb(c2, x, 3.32, 0.15, 0.44, 0.06, 2.3, 0.16), gs(c2, x, 3.08, 1.3, 0.22, 0.14, 0.05, 6, 3)); }
      // the giant cone on the roof
      const cone = K.g(new T.ConeGeometry(0.5, 1.3, 10), '#e9b872', 0, 4.1, -0.25, PI);
      parts.push(paintWhere(cone, (x, y) => (Math.floor(y * 7 + Math.atan2(x, 1) * 3) % 2 ? '#d9a55a' : null)), gs(PINK, 0, 4.95, -0.25, 0.56, 0.5, 0.56, 9, 7), gs(CRM, 0.1, 5.55, -0.3, 0.48, 0.44, 0.48, 9, 7), gs(MINT, -0.05, 6.05, -0.22, 0.4, 0.37, 0.4, 9, 7),
        gs('#ff5f6e', 0, 6.48, -0.22, 0.13, 0.13, 0.13, 6, 5), tube('#7a5a3a', [0, 6.58, -0.22], [0.1, 6.78, -0.2], 0.012, 0.01, 3), gs(PINK, 0, 4.72, -0.25, 0.6, 0.14, 0.6, 9, 3));
      const q = K.rng(12);
      for (let i = 0; i < 12; i++) { const a = q() * TAU, e = 0.3 + q() * 0.9; parts.push(gb(HAPPY[i % HAPPY.length], Math.cos(a) * Math.sin(e) * 0.56, 4.95 + Math.cos(e) * 0.5, -0.25 + Math.sin(a) * Math.sin(e) * 0.56, 0.1, 0.03, 0.03, q(), q() * 3, q())); }
      // the seller behind the counter: a striped shirt, an apron, a paper hat; a cone held out in one hand
      const SK = '#e8ae7e';
      parts.push(gcyl('#7de3e0', 0.55, 1.55, -0.5, 0.2, 0.22, 0.75, 8), gb(WHITE, 0.55, 1.5, -0.3, 0.3, 0.6, 0.03), gs('#7de3e0', 0.55, 1.92, -0.5, 0.2, 0.1, 0.2, 8, 3), gcyl(SK, 0.55, 1.98, -0.5, 0.06, 0.06, 0.08, 5),
        gs(SK, 0.55, 2.2, -0.5, 0.2, 0.2, 0.2, 9, 7), ...eye(0.63, 2.23, -0.335, 0.04, 0.2), ...eye(0.47, 2.23, -0.335, 0.04, -0.2), line([[0.49, 2.13, -0.325], [0.55, 2.105, -0.31], [0.61, 2.13, -0.325]], 0.009), cheek(0.67, 2.15, -0.36, 0.035, 0.5), cheek(0.43, 2.15, -0.36, 0.035, -0.5),
        K.g(new T.SphereGeometry(0.205, 8, 4, 0, TAU, 0, PI * 0.5), '#5a3c2a', 0.55, 2.22, -0.52), gcyl(WHITE, 0.55, 2.44, -0.5, 0.17, 0.19, 0.16, 8), gb(PINK, 0.55, 2.38, -0.5, 0.39, 0.05, 0.39),
        tube('#7de3e0', [0.34, 1.86, -0.5], [0.2, 1.7, -0.2], 0.06, 0.055, 5), tube(SK, [0.2, 1.7, -0.2], [0.12, 1.86, 0.1], 0.05, 0.045, 5),
        gcone('#e9b872', 0.12, 1.98, 0.1, 0.07, 0.2, 6, PI), gs(PINK, 0.12, 2.11, 0.1, 0.09, 0.085, 0.09, 6, 4), gs(CRM, 0.12, 2.22, 0.1, 0.075, 0.07, 0.075, 6, 4));
      return K.merge(parts);
    }), K.vmat()));
    // the arm that waves
    const arm = part(grp, 'icecreamArm', () => [tube('#7de3e0', [0.76, 1.86, -0.5], [0.76, 2.2, -0.5], 0.06, 0.055, 5), tube('#e8ae7e', [0.76, 2.2, -0.5], [0.76, 2.5, -0.5], 0.05, 0.045, 5), gs('#e8ae7e', 0.76, 2.56, -0.5, 0.065, 0.075, 0.05, 6, 4)], [0.76, 1.86, -0.5]);
    const sign = K.sign('גלידה', { h: 0.62, bg: '#ffffff', fg: '#ff5fa2', border: '#ffd54d', pad: 0.45 });
    sign.position.set(-0.55, 2.62, 1.08); sign.rotation.x = -0.1; grp.add(sign);
    shadow(grp, 2.1, 1.6, 0.24);
    u.r = 2.0; u.h = 6.8; u.w = 3.2; u.d = 1.7;
    let waveT = 0, waveK = 0, on = false;
    u.wave = function (secs) { waveT = secs || 2.4; };
    u.cheer = function (yes) { on = yes !== false; };
    u.update = function (dt, t) {
      waveT = Math.max(0, waveT - dt);
      waveK = damp(waveK, on || waveT > 0 ? 1 : 0, 8, dt);
      arm.rotation.z = -2.5 + waveK * (2.2 + 0.35 * Math.sin(t * 10)); // down by his side, or up and waving
      sign.rotation.z = Math.sin(t * 1.4) * 0.03;
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     where the ride begins: the flag, and the gate of the little airport
     ===================================================================================== */
  /* the outline of the island on its flag, in a box of 1 × 1 (x east, y north) */
  const ISLAND = [[0.02, 0.5], [0.07, 0.36], [0.16, 0.27], [0.3, 0.22], [0.37, 0.1], [0.44, 0.14], [0.47, 0.24], [0.6, 0.26], [0.7, 0.22], [0.8, 0.3], [0.76, 0.42], [0.74, 0.52], [0.84, 0.66], [1.0, 0.9], [0.97, 0.9], [0.78, 0.72], [0.58, 0.64], [0.4, 0.64], [0.32, 0.72], [0.27, 0.62], [0.2, 0.6], [0.12, 0.6], [0.05, 0.58]];
  /* the cloth of the flag of Cyprus, w × h, hanging from x = 0 towards +X, seen from both sides */
  function flagCloth(w, h) {
    const parts = [gb(WHITE, w / 2, 0, 0, w, h, 0.012)], sh = new T.Shape();
    ISLAND.forEach((p, i) => sh[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    [1, -1].forEach((s) => {
      const isl = new T.ShapeGeometry(sh);
      isl.scale(s * w * 0.62, h * 0.62, 1); isl.translate(w / 2 - s * w * 0.31, -h * 0.2, s * 0.009);
      isl.computeVertexNormals(); // (the mirrored one looks the other way: it is the back of the flag)
      parts.push(K.g(isl, '#d98a1f'));
      for (let k = -1; k <= 1; k += 2) for (let i = 0; i < 5; i++) { // two olive branches under it
        const t = i / 4, x = w / 2 + k * (0.04 + t * 0.2) * w, y = -h * 0.36 + Math.sin(t * 1.2) * h * 0.08;
        parts.push(K.g(new T.CircleGeometry(1, 6), '#4f9f63', x, y, s * 0.009, 0, s < 0 ? PI : 0, k * (0.5 + t * 0.4), w * 0.035, h * 0.022, 1));
      }
    });
    return parts;
  }
  /* the flag of Cyprus on its pole: opts.h = the height of the pole (6), the cloth 1.8 × 1.2 m (opts.w) */
  MAKERS.flag = function (grp, u, o, rnd, seed) {
    const h = o.h || 6, w = o.w || 1.8, fh = w * 0.66;
    still1(grp, o, 'flagPole' + h, () => [gcyl('#e9edf2', 0, h / 2, 0, 0.04, 0.06, h, 6), gs('#ffd54d', 0, h + 0.07, 0, 0.09, 0.09, 0.09, 6, 4), gcyl('#c9ced6', 0, 0.1, 0, 0.2, 0.26, 0.2, 8)], [0.3, 0.3, 0.16]);
    const cloth = new T.Mesh(geo('flagCloth' + w, () => K.merge(flagCloth(w, fh))), K.vmat());
    cloth.position.set(0.05, h - fh / 2 - 0.15, 0); grp.add(cloth);
    u.r = 0.3; u.h = h + 0.2; u.cloth = cloth;
    const ph = seed * 1.3;
    u.update = function (dt, t) { cloth.rotation.y = Math.sin(t * 1.9 + ph) * 0.3 + Math.sin(t * 4.3 + ph) * 0.06; cloth.scale.x = 1 - Math.abs(Math.sin(t * 1.9 + ph)) * 0.05; };
  };
  /* the gate of the little airport, where she sets off: two white pillars and a beam over the road (9.4 m between the
     pillars, 4.6 m under the beam), a welcome on it (opts.text), the flag, a windsock, a trolley of suitcases.
     The words read from +Z: turn the group so +Z looks at her as she comes. */
  MAKERS.airgate = function (grp, u, o, rnd, seed) {
    const A = 5.0, HB = 4.6;
    still1(grp, o, 'airgate', () => {
      const parts = [];
      [-1, 1].forEach((s) => parts.push(gb(WALL, s * A, HB / 2, 0, 0.6, HB, 0.6), gb(SEA_BLUE, s * A, 0.35, 0, 0.72, 0.7, 0.72), gb(SEA_BLUE, s * A, HB - 0.2, 0, 0.66, 0.16, 0.66)));
      parts.push(gb(WALL, 0, HB + 0.5, 0, A * 2 + 1.4, 1.0, 0.7), gb(SEA_BLUE, 0, HB + 0.06, 0, A * 2 + 1.5, 0.12, 0.78), gb(SEA_BLUE, 0, HB + 1.03, 0, A * 2 + 1.5, 0.1, 0.78));
      parts.push(gcyl(WALL, 0, HB + 1.12, 0, 0.12, 0.16, 0.3, 6));
      // the windsock on its pole, to the left; suitcases on a trolley, to the right
      parts.push(gcyl('#e9edf2', -A - 2.4, 2.6, 0.4, 0.05, 0.07, 5.2, 6), gcyl('#c9ced6', -A - 2.4, 0.1, 0.4, 0.2, 0.26, 0.2, 8));
      const TX = A + 1.9;
      parts.push(gb('#c9ced6', TX, 0.32, 0.5, 1.5, 0.06, 0.9), tube('#c9ced6', [TX + 0.75, 0.32, 0.9], [TX + 0.95, 1.1, 0.9], 0.03, 0.03, 4), tube('#c9ced6', [TX + 0.75, 0.32, 0.1], [TX + 0.95, 1.1, 0.1], 0.03, 0.03, 4), tube('#c9ced6', [TX + 0.95, 1.1, 0.1], [TX + 0.95, 1.1, 0.9], 0.03, 0.03, 4));
      [[-0.55, 0.1], [0.55, 0.1], [-0.55, 0.9], [0.55, 0.9]].forEach(([dx, z]) => parts.push(K.g(new T.CylinderGeometry(0.13, 0.13, 0.07, 8), INK, TX + dx, 0.13, z, PI / 2)));
      [['#ff8fc0', -0.3, 0.66, 0.8, 0.6, 0.34], ['#ffd54d', 0.42, 0.56, 0.5, 0.4, 0.3], ['#7de3e0', -0.25, 1.12, 0.6, 0.3, 0.3], ['#b99cff', 0.4, 0.9, 0.42, 0.26, 0.26]].forEach(([c2, dx, y, w, h, d]) => parts.push(gb(c2, TX + dx, y, 0.5, w, h, d), gb(tint(c2, INK, 0.25), TX + dx, y + h / 2 + 0.03, 0.5, w * 0.3, 0.05, 0.05)));
      return parts;
    }, null);
    // the sock itself swings in the wind
    const sock = new T.Mesh(geo('airsock', () => { const g = K.g(new T.CylinderGeometry(0.16, 0.34, 1.7, 8, 5, true), '#ff8a3d', 0.95, 0, 0, 0, 0, -PI / 2); return K.merge([paintWhere(g, (x) => (Math.floor(x / 0.34) % 2 ? WHITE : null)), K.g(new T.TorusGeometry(0.34, 0.025, 4, 8), '#c9ced6', 0.1, 0, 0, 0, PI / 2, 0)]); }), twoSided());
    sock.position.set(-A - 2.4, 5.0, 0.4); grp.add(sock);
    const flag = C.make('flag', { seed: 1, h: 6.2, shadow: false });
    flag.position.set(A + 0.0, HB + 1.0, 0); flag.scale.setScalar(0.7); grp.add(flag);
    const text = o.text === undefined ? 'ברוכה הבאה לקפריסין!' : o.text;
    if (text) {
      const b = K.sign(text, { h: 0.86, bg: '#ffffff', fg: '#2f6fd6', border: '#ffd54d', pad: 0.5 });
      if (b.userData.w > A * 2 - 0.4) b.scale.setScalar((A * 2 - 0.4) / b.userData.w);
      b.position.set(0, HB + 0.53, 0.37); grp.add(b);
    }
    // a round plate with a little plane on it, on top of the beam: it spins round once as she rides through
    const plate = new T.Mesh(geo('airplate', () => {
      const parts = [K.g(new T.CylinderGeometry(0.95, 0.95, 0.12, 16), '#5aa9ff', 0, 0, 0, PI / 2), K.g(new T.CylinderGeometry(1.05, 1.05, 0.08, 16), WHITE, 0, 0, 0, PI / 2)];
      [1, -1].forEach((s) => parts.push(...xf([gs(WHITE, 0, 0, 0, 0.62, 0.13, 0.05, 8, 4), gb(WHITE, -0.05, 0, 0, 0.26, 1.05, 0.04, 0, 0, 0.25), gb(WHITE, -0.5, 0.02, 0, 0.14, 0.42, 0.04, 0, 0, 0.25)], 0, 0, s * 0.08, 0, s > 0 ? 0 : PI, 0.5)));
      return K.merge(parts);
    }), K.vmat());
    plate.position.set(0, HB + 2.0, 0); grp.add(plate);
    u.r = A + 0.6; u.h = HB + 6; u.inner = A * 2 - 0.6; u.clear = HB;
    let pt = -1;
    /* pass(): she rode through (the kit calls it on a gate) */
    u.pass = function () { if (pt < 0) pt = 0; u.passed = true; };
    u.update = function (dt, t) {
      sock.rotation.y = Math.sin(t * 0.7) * 0.25 + 0.3; sock.rotation.z = -0.12 + Math.sin(t * 2.3) * 0.06; flag.userData.update(dt, t);
      if (pt >= 0) { pt += dt; const k = Math.min(1, pt / 1.2); plate.rotation.y = TAU * (1 - (1 - k) * (1 - k)); if (k >= 1) { pt = -1; plate.rotation.y = 0; } }
    };
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant; opts.size: 's' | 'm' | 'l' | 'xl' | a number
     ---------------------------------------------------------------------------------
     lemon · orange      treasures: collect() → userData.gone, reset(); opts.y; userData.value (5)
     cat                 mode('sun' | 'loaf' | 'sit' | 'walk') + userData.speed (the game moves a crossing cat),
                         meow(secs), turn(rad), bump(); opts.variant, opts.mode
     flamingo            lift(secs) → userData.lifted; opts.pose 'tall', opts.oneLeg, opts.shadow false (in the water)
     gull                flies a circle: opts.y, opts.radius (the group stays put); opts.mode 'stand' (on a post, on the sand,
                         on the road): flee(dirX, dirZ) → userData.gone, as the game's pigeons (type 'pigeon')
     turtle              walk(dt, speed) (about 0.4 m/s); opts.babies 0…5 (in a row behind her); userData.len
     donkey              look(x, y, z), bray(secs); opts.load false (no baskets)
     palm · oleander · citrus (opts.fruit 'lemon' | 'orange', opts.pot) · olive · cypress     still; userData.crown
     basket · beachball  soft things on the road: bump(side); userData.soft
     sailboat            rocks on the waves; origin on the water        searock   the great rock; userData.perch (for gulls)
     house               opts.variant 0…3, opts.flowers; userData.w, .d, .front     wall   opts.len, opts.gate; userData.top
     windmill            userData.spin                                  flag      the flag of Cyprus; opts.h, opts.w
     umbrella            opts.beds 0…2, opts.straw, opts.color          sandcastle · lifeguard · shells (userData.lie)
     boardwalk           opts.len, opts.w, opts.deck, opts.rail 'both' | 'left' | 'right' | 'none', opts.last
     icecream            the stand and its seller: wave(secs), cheer(on); its counter looks along +Z
     airgate             opts.text; pass() (its plate spins round); userData.inner (the way through), .clear (under the beam)
     hello()             cat (meows) · flamingo (lifts its head) · donkey (brays): what the kit's actors call when she rings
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
      const out = solidOnly(K.merge(list));
      list.forEach((g) => g.dispose());
      return out;
    });
  };
  /* a geometry without the triangles that have no area (the parts a pose folds away into a point cost nothing still) */
  function solidOnly(g) {
    const p = g.attributes.position.array, keep = [], A = new T.Vector3(), B = new T.Vector3(), Cc = new T.Vector3();
    for (let f = 0; f < p.length / 9; f++) {
      const i = f * 9;
      A.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]); B.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]);
      if (Cc.crossVectors(A, B).lengthSq() > 1e-12) keep.push(f);
    }
    if (keep.length === p.length / 9) return g;
    const out = new T.BufferGeometry();
    Object.keys(g.attributes).forEach((nm) => {
      const src = g.attributes[nm], k = src.itemSize, arr = new Float32Array(keep.length * 3 * k);
      keep.forEach((f, j) => arr.set(src.array.subarray(f * 3 * k, f * 3 * k + 3 * k), j * 3 * k));
      out.setAttribute(nm, new T.BufferAttribute(arr, k));
    });
    g.dispose();
    return out;
  }
})();
