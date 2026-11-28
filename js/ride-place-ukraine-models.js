/* ride-place-ukraine-models.js — who and what she meets on the ride in Ukraine: sunflowers that turn to her, storks on
   their nests and in the sky, geese that cross the road, bees; haystacks and wheat; white cottages with thatched roofs
   and flowers painted on the walls, woven fences with clay jugs, cherry trees, a well; a wooden bridge, windmills,
   willows; the flower arch of the village green and the table with the round festive bread.
   Needs THREE + ride-kit.js (both loaded only when a ride starts).

     const goose = DU.rideScene.ukraine.make('goose', { seed: 2, goslings: 3 });   // a THREE.Group
     scene.add(goose); … every frame: goose.userData.update(dt, t);

   The conventions of ride-models.js: origin on the ground (or on the water) at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes), h (height), update(dt, t), …actions }; r and h are already
   multiplied by the size. Geometry is cached per kind + variant. A model never moves its own group.
   Animals are round and soft-coloured, with big eyes that sparkle and pink cheeks.
   Animals that only move a neck, a beak, wings or legs are ONE mesh that morphs between poses (a live goose costs one draw).
   See the table at the bottom for the kinds, their sizes and what they can do.

     DU.rideScene.ukraine.still(kind, opts) → one BufferGeometry of the model standing still, in its own coordinates
                                              (for crowds: merge it into the scenery or draw it instanced with K.vmat())
     DU.rideScene.ukraine.lite(kind)        → { geometry, material, tick(t) }: a flower of a few triangles, made to be
                                              drawn by the thousand with THREE.InstancedMesh (a field of sunflowers);
                                              kinds: sunflower (32 triangles) · sunflowerFar (9) · wheat (11) · poppy (8) ·
                                              cornflower (14). Their normals all point up: a field is lit like the ground.
     DU.rideScene.ukraine.liteGeo(kind)     → the geometry alone (for the kit's scatter, on its own material) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const U = ((DU.rideScene = DU.rideScene || {}).ukraine = DU.rideScene.ukraine || {});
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
  U.resetModels = function () { GEO = {}; MAT = {}; TEX = {}; };
  /* at the end of a ride: free the cached geometries, materials and textures on the GPU (they stay cached and are set up
     again when used). Each renderer listens for their dispose; one that is never disposed (a geometry the kit's
     scatter draws instanced, a material a collected treasure cloned away from the scene) would keep the renderer of
     every ended ride alive. */
  U.release = function () {
    Object.keys(GEO).forEach((k) => { if (GEO[k] && GEO[k].dispose) GEO[k].dispose(); });
    Object.keys(MAT).forEach((k) => MAT[k].dispose());
    Object.keys(TEX).forEach((k) => TEX[k].dispose());
  };

  /* ---------- colours of the place ---------- */
  const INK = '#3b3560', BLUSH = '#ffb1c9', CREAM = '#fff6dc', WHITE = '#ffffff';
  const SUN = '#ffd23f', SUN_D = '#ffb52e', SEED = '#8a5632', SEED_D = '#6b3f22', SEED_L = '#c98a4b', STEM = '#62b25c';
  const LEAF = ['#5cb86b', '#4fa85e', '#74c56a', '#3f9a5b'], WILLOW = ['#9fd67a', '#86c96a', '#b4e08c'];
  const WHEAT = '#f2d16b', WHEAT_D = '#dfb651', WHEAT_L = '#f8e08f', HAY = '#f2d47a', HAY_D = '#dcb85c', THATCH = '#e6c574', THATCH_D = '#c9a352', THATCH_L = '#f1d78f';
  const WALL = '#fffdf6', WALL_SH = '#f1ead9', STONE = '#e6dccb', GLASS = '#9fd0ea';
  const WOOD = '#c9976b', WOOD_D = '#a97b52', WOOD_L = '#ddb48a', BARK = '#8a5f48', WATTLE = '#b98d5e', WATTLE_L = '#d3aa78';
  const CLAY = ['#d9825a', '#c96a45', '#e6a06a', '#7fb08a'], EMB = '#e23b4e', EMB_D = '#3a3550';
  const FLAG_B = '#3f8fe8', FLAG_Y = '#ffd54d', CHERRY = '#e2334d', CHERRY_D = '#c4243f';
  const ACCENT = [['#4f8fe0', '#3b74c9'], ['#5fb07a', '#46935f'], ['#e0764f', '#c45f3c'], ['#f0b93a', '#d99f22']]; // the paint of a cottage: [light, deep]
  const FLOWERS = ['#ff5a6a', '#5aa9ff', '#ffd54d', '#ff8fc0', '#ffffff', '#ff9d4d', '#b99cff'];
  const HAPPY = ['#ff8fc0', '#ffd54d', '#7de3e0', '#ff9d4d', '#b99cff', '#ff6b6b', '#5aa9ff'];
  const SKIN = ['#ffe0c8', '#f6cba3', '#e8ae7e', '#f3c9a8'], HAIR = ['#ecc874', '#8a5a34', '#5a3a28', '#c98a3c'];

  /* ---------- small helpers (colour first, then where, then how big) ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  /* an ellipsoid */
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6, rotX = 0, rotZ = 0, rotY = 0) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, rotX, rotY, rotZ, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  /* a faceted blob (leaves, rocks) */
  const gi = (col, x, y, z, rx, ry, rz, det = 0, rotY = 0) => K.g(new T.IcosahedronGeometry(1, det), col, x, y, z, 0, rotY, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, true);
  /* a little faceted gem of 8 faces (a flower, a cherry) */
  const go = (col, x, y, z, rx, ry, rz) => K.g(new T.OctahedronGeometry(1), col, x, y, z, 0, 0, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, true);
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
  /* a box whose top is another rectangle than its bottom (a roof, a tower that narrows): w0 × d0 at y0, w1 × d1 at y1 */
  function frustum(col, y0, y1, w0, d0, w1, d1, x = 0, z = 0) {
    const b = new T.BoxGeometry(1, 1, 1).toNonIndexed(), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setXYZ(i, x + p.getX(i) * (top ? w1 : w0), top ? y1 : y0, z + p.getZ(i) * (top ? d1 : d0)); }
    b.computeVertexNormals();
    return K.paint(b, col);
  }
  /* a flat flower of n petals in the x/y plane, looking along +Z (painted on a wall; the head of the cheapest sunflower).
     cols: one colour, or a few that take turns from one half petal to the next */
  function star(cols, x, y, z, R, r, n, rot = 0) {
    const pos = [], nor = [], colr = [], c = new T.Color(), cs = Array.isArray(cols) ? cols : [cols];
    for (let i = 0; i < n * 2; i++) {
      const a0 = rot + (i / (n * 2)) * TAU, a1 = rot + ((i + 1) / (n * 2)) * TAU, r0 = i % 2 ? r : R, r1 = i % 2 ? R : r;
      pos.push(x, y, z, x + Math.cos(a0) * r0, y + Math.sin(a0) * r0, z, x + Math.cos(a1) * r1, y + Math.sin(a1) * r1, z);
      c.set(cs[i % cs.length]);
      for (let k = 0; k < 3; k++) { colr.push(c.r, c.g, c.b); nor.push(0, 0, 1); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
    return g;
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
  function morph(key, builds, mat) {
    const g = geo(key, () => {
      const all = builds.map((b) => K.merge(b())), base = all[0], n = base.attributes.position.count;
      const others = all.slice(1).filter((o, i) => o.attributes.position.count === n || console.warn('ukraine models: pose ' + (i + 1) + ' of ' + key + ' has other corners') || false);
      base.morphAttributes.position = others.map((o) => o.attributes.position);
      base.morphAttributes.normal = others.map((o) => o.attributes.normal);
      return base;
    });
    const m = new T.Mesh(g, mat || lam('morph'));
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
  /* a damped wobble of `body` about its base, for what lies on the road. → step(dt). Adds u.bump(side). */
  function wobbler(u, body, o = {}) {
    let wt = -1, dir = 1;
    const amp = o.amp || 0.5, freq = o.freq || 13, dmp = o.damp || 4, hop = o.hop === undefined ? 0.1 : o.hop, sq = o.squash || 0;
    u.bump = function (side) { wt = 0; dir = side < 0 ? -1 : side > 0 ? 1 : Math.random() < 0.5 ? -1 : 1; u.bumped = true; };
    return function (dt) {
      if (wt < 0) return;
      wt += dt;
      const k = Math.exp(-dmp * wt);
      body.rotation.z = dir * amp * k * Math.sin(wt * freq);
      body.rotation.x = -amp * 0.45 * k * Math.sin(wt * freq * 0.8 + 0.5);
      body.position.y = hop * k * Math.abs(Math.sin(wt * freq * 0.5));
      if (sq) { const s = 1 - sq * k * Math.cos(wt * freq); body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }
      if (k < 0.012) { wt = -1; body.rotation.set(0, body.rotation.y, 0); body.position.y = 0; body.scale.set(1, 1, 1); }
    };
  }
  /* one static mesh from parts, cached by key */
  const solid = (grp, key, build, mat) => { const m = new T.Mesh(geo(key, () => K.merge(build())), mat || K.vmat()); grp.add(m); return m; };
  /* both sides of a flat face (a ribbon, a flag) in a one-sided mesh */
  const flat2 = (col, ...p) => [flat(col, ...p), flat(col, ...p.slice().reverse())];

  const MAKERS = {}, LITE = {};

  /* =====================================================================================
     sunflowers
     ===================================================================================== */
  /* the head of a sunflower round its own middle, looking along +Z. R = the radius of its seeds; face: it smiles */
  function sunHead(R, face, n = 13) {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = a + PI / n, L = R * 1.2;
      parts.push(K.g(new T.ConeGeometry(R * 0.36, L, 4), SUN_D, Math.cos(a) * (R * 0.8 + L / 2), Math.sin(a) * (R * 0.8 + L / 2), -R * 0.1, 0, 0, a - PI / 2, 1, 1, 0.28));
      parts.push(K.g(new T.ConeGeometry(R * 0.33, L * 0.86, 4), SUN, Math.cos(b) * (R * 0.78 + L * 0.43), Math.sin(b) * (R * 0.78 + L * 0.43), R * 0.05, 0, 0, b - PI / 2, 1, 1, 0.28));
    }
    const disc = paintWhere(gs(face ? SEED_L : SEED, 0, 0, R * 0.04, R, R, R * 0.4, 10, 4), (x, y) => (!face && Math.hypot(x, y) < R * 0.5 ? SEED_D : face && Math.hypot(x, y) > R * 0.8 ? SEED : null));
    parts.push(disc, gcyl(STEM, 0, 0, -R * 0.3, R * 0.8, R * 0.4, R * 0.42, 8, PI / 2));
    if (face) parts.push(
      ...eye(R * 0.36, R * 0.16, R * 0.33, R * 0.21, 0.12), ...eye(-R * 0.36, R * 0.16, R * 0.33, R * 0.21, -0.12),
      line([[-R * 0.26, -R * 0.24, R * 0.4], [0, -R * 0.38, R * 0.42], [R * 0.26, -R * 0.24, R * 0.4]], R * 0.05),
      cheek(R * 0.62, -R * 0.14, R * 0.31, R * 0.15, 0.4), cheek(-R * 0.62, -R * 0.14, R * 0.31, R * 0.15, -0.4));
    return parts;
  }
  /* a tall sunflower at the edge of the field, 1.75 – 2.25 m. It sways, and it can turn to look at her:
     face(x, z) (a place in the world), turn(rad) (inside its own group), rest(). opts.face: false = no smile */
  MAKERS.sunflower = function (grp, u, o, rnd, seed) {
    const v = seed % 4, H = [2.0, 1.75, 2.25, 1.9][v], face = o.face === undefined ? true : !!o.face, sc = sizeOf(o);
    const plant = solid(grp, 'sunf' + v + (face ? 'f' : ''), () => {
      const lean = [0.07, -0.06, 0.04, -0.03][v];
      const parts = [sweep([[0, 0, 0], [lean, H * 0.45, 0.02], [lean * 0.5, H * 0.85, -0.04], [0, H, 0.03]], [0.048, 0.042, 0.035, 0.03], STEM, 5, 3)];
      [[0.26, 0.6 + v, 1], [0.44, 2.6 + v, 0.92], [0.6, 4.4 + v, 0.8], [0.76, 1.5 + v, 0.62]].forEach(([f, a, s], i) => {
        const leaf = xf([gs(LEAF[i % 3], 0, 0, 0.24 * s, 0.15 * s, 0.016, 0.22 * s, 6, 4), tube(STEM, [0, 0, 0], [0, 0, 0.08 * s], 0.014, 0.012, 3)], 0, 0, 0, 0.42);
        parts.push(...xf(leaf, lean * (f < 0.5 ? f * 2 : 1), H * f, 0, 0, a));
      });
      return parts.concat(xf(sunHead(0.2, face), 0, H + 0.03, 0.12, -0.18));
    });
    plant.scale.setScalar(sc);
    shadow(grp, 0.42 * sc, 0.42 * sc, 0.18);
    u.r = 0.35 * sc; u.h = (H + 0.45) * sc; u.size = sc;
    const ph = seed * 1.9;
    let yaw = 0, want = 0, hop = 0, followT = 0;
    const seen = new T.Vector3();
    u.turn = function (rad) { if (Math.abs((rad || 0) - want) > 0.3 && hop <= 0) hop = 0.5; want = rad || 0; };
    u.face = function (x, z) { grp.updateWorldMatrix(true, false); P3.set(x, 0, z); grp.worldToLocal(P3); u.turn(clamp(Math.atan2(P3.x, P3.z), -2.5, 2.5)); };
    u.rest = function () { want = 0; followT = 0; };
    /* look(x, y, z): where she is (the kit's actors are told every frame); hello(): she rang, so it turns to her and
       follows her with its face for a few seconds, then turns back */
    u.look = function (x, y, z) { if (x !== undefined) seen.set(x, y, z); };
    u.hello = function () { followT = 5 + (seed % 3); };
    u.update = function (dt, t) {
      if (followT > 0) { followT -= dt; u.face(seen.x, seen.z); if (followT <= 0) want = 0; }
      yaw = damp(yaw, want, 5, dt);
      plant.rotation.set(Math.sin(t * 0.8 + ph * 2) * 0.025, yaw, Math.sin(t * 1.1 + ph) * 0.035);
      if (hop > 0) { hop -= dt; const k = Math.sin(clamp(1 - hop / 0.5, 0, 1) * PI); plant.scale.set(sc * (1 - 0.05 * k), sc * (1 + 0.09 * k), sc * (1 - 0.05 * k)); } // a happy little stretch as it turns
    };
  };
  /* ---------- flowers of a few triangles, to be drawn by the thousand ---------- */
  LITE.sunflower = function () { // 30 triangles, 1.75 m: nine petals (a light and a deep half each), the seeds, a stem, two leaves
    const H = 1.72;
    const head = xf([star([SUN, SUN_D], 0, 0, 0, 0.31, 0.17, 9, 0.2), K.paint(new T.CircleGeometry(0.135, 6).toNonIndexed().translate(0, 0, 0.012), SEED)], 0, H, 0.05, -0.2);
    return head.concat([
      K.g(new T.CylinderGeometry(0.022, 0.04, H, 3, 1, true), STEM, 0, H / 2, 0),
      flat(LEAF[0], [0, H * 0.5, 0], [0.34, H * 0.56, 0.06], [0.2, H * 0.4, 0.14]), flat(LEAF[2], [0, H * 0.34, 0], [-0.32, H * 0.42, 0.08], [-0.2, H * 0.26, 0.12]),
    ]);
  };
  LITE.sunflowerFar = function () { // 8 triangles: for the rows far from the road
    const H = 1.72;
    return xf([K.paint(new T.CircleGeometry(0.3, 6).toNonIndexed(), SUN), flat(SEED, [-0.11, -0.1, 0.012], [0.11, -0.1, 0.012], [0, 0.13, 0.012])], 0, H, 0.05, -0.2)
      .concat([flat(STEM, [-0.035, 0, 0], [0.035, 0, 0], [0.02, H, 0], [-0.02, H, 0])]);
  };
  LITE.wheat = function () { // 11 triangles: a tuft of five stalks, three of them with ears, 0.95 m
    const parts = [];
    [[-0.2, -0.05, -0.16], [-0.08, 0.06, -0.05], [0.02, -0.04, 0.03], [0.12, 0.05, 0.1], [0.22, -0.02, 0.18]].forEach(([x, z, l], i) => {
      const h = 0.78 + (i % 3) * 0.07;
      parts.push(flat(i % 2 ? WHEAT_D : WHEAT, [x - 0.035, 0, z], [x + 0.035, 0, z], [x + l, h, z]));
      if (i % 2 === 0) parts.push(flat(WHEAT_L, [x + l - 0.045, h - 0.02, z], [x + l + 0.045, h - 0.02, z], [x + l * 1.35, h + 0.2, z]), flat(WHEAT_L, [x + l - 0.045, h - 0.02, z], [x + l * 1.35, h + 0.2, z], [x + l * 0.9, h + 0.16, z]));
    });
    return parts;
  };
  LITE.poppy = function () { // 8 triangles: a red poppy, 0.6 m
    return xf([K.paint(new T.CircleGeometry(0.15, 5).toNonIndexed(), '#ff4f5e'), flat(INK, [-0.04, -0.035, 0.01], [0.04, -0.035, 0.01], [0, 0.045, 0.01])], 0, 0.6, 0.02, -0.5)
      .concat([flat('#6dbb63', [-0.014, 0, 0], [0.014, 0, 0], [0, 0.6, 0]), flat('#6dbb63', [0, 0.2, 0], [0.13, 0.3, 0.03], [0.02, 0.32, 0])]);
  };
  LITE.cornflower = function () { // 14 triangles: a blue cornflower, 0.55 m
    return xf([star(['#5a8dff', '#7fa8ff'], 0, 0, 0, 0.13, 0.06, 6)], 0, 0.55, 0.02, -0.5).concat([flat('#6dbb63', [-0.012, 0, 0], [0.012, 0, 0], [0, 0.55, 0]), flat('#6dbb63', [0, 0.18, 0], [-0.12, 0.3, 0.03], [-0.02, 0.3, 0])]);
  };
  /* the geometry of a lite flower. Every normal points up, so a flower is lit like the ground under it whichever way
     it faces: a field whose faces turn away from the sun still looks golden, on any vertex-coloured Lambert material
     (the kit's scatter draws it on its own). */
  U.liteGeo = function (kind) {
    ready();
    if (!LITE[kind]) { console.warn('rideScene.ukraine: no lite', kind); return null; }
    return geo('lite' + kind, () => {
      const g = K.merge(LITE[kind]()), n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
      return g;
    });
  };
  /* the wind in a field: every flower leans a little, each in its own time (the lean grows with the height) */
  const wind = { value: 0 };
  function liteMat() {
    if (MAT.lite) return MAT.lite;
    const m = (MAT.lite = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uWind = wind;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uWind;\nvoid main() {')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n  transformed.x += sin(uWind * 1.7 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23) * 0.035 * position.y * position.y;\n#endif');
    };
    m.customProgramCacheKey = () => 'ukraineLite';
    return m;
  }
  /* → { geometry, material, tick(t) }: the flower with a material of its own that is seen from both sides and sways
     (tick(t) every frame moves the wind) */
  U.lite = function (kind) {
    const g = U.liteGeo(kind);
    return g && { geometry: g, material: liteMat(), tick: (t) => { wind.value = t; } };
  };
  U.LITE = Object.keys(LITE);

  /* =====================================================================================
     the fields: hay, wheat, bees
     ===================================================================================== */
  /* a haystack round its pole, 3 m tall. Every second one has a hay fork leaning on it */
  MAKERS.haystack = function (grp, u, o, rnd, seed) {
    const v = seed % 2, sc = sizeOf(o);
    const m = solid(grp, 'hay' + v, () => {
      const prof = [[0.02, 0], [1.3, 0], [1.42, 0.5], [1.3, 1.25], [0.95, 1.95], [0.4, 2.5], [0.02, 2.72]].map((p) => new T.Vector2(p[0], p[1]));
      const stack = paintWhere(K.g(new T.LatheGeometry(prof, 9), HAY, 0, 0, 0, 0, 0, 0, 1, 1, 1, true), (x, y, z) => (Math.floor(y * 2.6 + Math.atan2(z, x) * 1.5) % 2 ? HAY_D : null));
      const parts = [stack, tube(WOOD_D, [0, 2.5, 0], [0.04, 3.15, 0], 0.045, 0.03, 5)];
      for (let i = 0; i < 5; i++) { const a = i * 1.4 + v; parts.push(gi(i % 2 ? HAY : THATCH_L, Math.cos(a) * 1.45, 0.1, Math.sin(a) * 1.45, 0.3, 0.12, 0.24, 0, a)); }
      if (v) parts.push(tube(WOOD_L, [1.5, 0, 0.5], [0.95, 2.1, 0.2], 0.03, 0.025, 4), ...[-0.12, 0, 0.12].map((d) => tube(WOOD_L, [0.97, 2.02, 0.2 + d * 0.5], [0.84 - Math.abs(d) * 0.2, 2.5, 0.16 + d], 0.016, 0.01, 3)));
      return parts;
    });
    m.scale.setScalar(sc);
    shadow(grp, 1.7 * sc, 1.7 * sc, 0.2);
    u.r = 1.5 * sc; u.h = 3.15 * sc;
  };
  /* a round bale of straw lying in a mown field, 1.4 m */
  MAKERS.bale = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o);
    const m = solid(grp, 'bale', () => {
      const roll = paintWhere(gcyl(HAY, 0, 0.7, 0, 0.7, 0.7, 1.25, 12, 0, 0, PI / 2), (x, y, z) => (Math.abs(x) > 0.6 ? (Math.hypot(y - 0.7, z) < 0.3 ? HAY_D : THATCH_L) : Math.floor((Math.atan2(y - 0.7, z) + PI) * 2.2) % 2 ? HAY_D : null));
      return [roll, gcyl(WHEAT_L, 0.3, 0.7, 0, 0.71, 0.71, 0.05, 12, 0, 0, PI / 2), gcyl(WHEAT_L, -0.3, 0.7, 0, 0.71, 0.71, 0.05, 12, 0, 0, PI / 2)];
    });
    m.scale.setScalar(sc);
    shadow(grp, 0.9 * sc, 0.9 * sc, 0.2);
    u.r = 0.8 * sc; u.h = 1.4 * sc;
  };
  /* a small square bale that fell on the road: soft, she can hop over it. bump(side): it squashes and bounces */
  MAKERS.strawbale = function (grp, u, o, rnd, seed) {
    const body = new T.Group();
    grp.add(body);
    solid(body, 'strawbale', () => {
      const parts = [gb(HAY, 0, 0.27, 0, 1.0, 0.5, 0.56), gb(HAY_D, 0, 0.27, 0, 1.02, 0.3, 0.5), gb('#e06a5a', -0.26, 0.27, 0, 0.04, 0.53, 0.59), gb('#e06a5a', 0.26, 0.27, 0, 0.04, 0.53, 0.59)];
      for (let i = 0; i < 6; i++) parts.push(tube(THATCH_L, [-0.4 + i * 0.16, 0.5, (i % 2 ? 0.1 : -0.12)], [-0.45 + i * 0.18, 0.64, (i % 2 ? 0.18 : -0.2)], 0.012, 0.006, 3));
      return parts;
    });
    shadow(grp, 0.7, 0.5, 0.22);
    u.r = 0.55; u.h = 0.56; u.soft = true;
    u.update = wobbler(u, body, { amp: 0.12, freq: 12, damp: 4, hop: 0.12, squash: 0.25 });
  };
  /* a pumpkin that rolled out of a garden, 0.45 m tall. bump(side): it wobbles */
  MAKERS.pumpkin = function (grp, u, o, rnd, seed) {
    const v = seed % 3, body = new T.Group(), col = ['#ff9d3a', '#ffb347', '#f5823a'][v], col2 = ['#f5882a', '#f59e2e', '#e06e2a'][v];
    grp.add(body);
    solid(body, 'pumpkin' + v, () => [
      paintWhere(gs(col, 0, 0.21, 0, 0.3, 0.21, 0.3, 12, 6), (x, y, z) => (Math.floor(((Math.atan2(z, x) + PI) / TAU) * 12) % 2 ? col2 : null)),
      tube('#6f9a4a', [0, 0.4, 0], [0.04, 0.52, 0.02], 0.035, 0.022, 5), ...xf([gs(LEAF[0], 0, 0, 0.1, 0.07, 0.01, 0.1, 6, 3)], 0.02, 0.42, 0, 0.3, 1.2),
    ]);
    shadow(grp, 0.36, 0.36, 0.22);
    u.r = 0.34; u.h = 0.5;
    u.update = wobbler(u, body, { amp: 0.3, freq: 11, damp: 3.4, hop: 0.06 });
  };
  /* a sheaf of wheat, 1.4 m (opts.n: 3 = three sheaves leaning on each other) */
  function sheafParts() {
    const parts = [gcyl(WHEAT_D, 0, 0.36, 0, 0.15, 0.3, 0.72, 8), gcyl('#c98a4b', 0, 0.74, 0, 0.165, 0.165, 0.07, 8), gcyl(WHEAT, 0, 1.0, 0, 0.34, 0.15, 0.5, 8)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; parts.push(...xf([gs(WHEAT_L, 0, 0.1, 0, 0.055, 0.14, 0.055, 5, 3)], Math.cos(a) * 0.3, 1.22, Math.sin(a) * 0.3, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45)); }
    parts.push(gs(WHEAT_L, 0, 1.3, 0, 0.2, 0.14, 0.2, 6, 3));
    return parts;
  }
  MAKERS.sheaf = function (grp, u, o, rnd, seed) {
    const n = o.n || (seed % 2 ? 3 : 1), sc = sizeOf(o);
    const m = solid(grp, 'sheaf' + n, () => {
      if (n === 1) return sheafParts();
      let parts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; parts = parts.concat(xf(xf(sheafParts(), 0, 0, 0.46, -0.3), 0, 0, 0, 0, a)); }
      return parts;
    });
    m.scale.setScalar(sc);
    shadow(grp, (n > 1 ? 0.9 : 0.45) * sc, (n > 1 ? 0.9 : 0.45) * sc, 0.2);
    u.r = (n > 1 ? 0.8 : 0.36) * sc; u.h = 1.45 * sc;
  };
  /* a few bees going round over the flowers (two rings that turn against each other: two draws). opts.n, opts.r, opts.y */
  MAKERS.bees = function (grp, u, o, rnd, seed) {
    const n = Math.max(2, Math.min(10, o.n || 6)), R = o.r || 0.8, y0 = o.y === undefined ? 1.5 : o.y;
    const bee = (x, y, z, ry) => xf([
      paintWhere(gs('#ffd23f', 0, 0, 0, 0.055, 0.055, 0.08, 6, 5), (fx, fy, fz) => (Math.abs(fz + 0.01) < 0.018 || fz < -0.05 ? INK : null)),
      gs(INK, 0, 0.005, 0.085, 0.042, 0.04, 0.04, 5, 4), gs(WHITE, 0.022, 0.02, 0.115, 0.013, 0.015, 0.008, 4, 3), gs(WHITE, -0.022, 0.02, 0.115, 0.013, 0.015, 0.008, 4, 3),
      ...flat2('#eaf6ff', [0.01, 0.05, 0.02], [0.12, 0.1, 0.0], [0.09, 0.06, -0.07]), ...flat2('#eaf6ff', [-0.01, 0.05, 0.02], [-0.09, 0.06, -0.07], [-0.12, 0.1, 0.0]),
    ], x, y, z, 0, ry);
    const ring = (k) => {
      const m = new T.Mesh(geo('bees' + n + '_' + k + '_' + Math.round(R * 10), () => {
        let parts = [];
        for (let i = k; i < n; i += 2) { const a = (i / n) * TAU + i, r = R * (0.45 + ((i * 37) % 10) / 18); parts = parts.concat(bee(Math.cos(a) * r, ((i * 53) % 10) / 14 - 0.35, Math.sin(a) * r, -a + (k ? PI : 0))); }
        return K.merge(parts);
      }), K.vmat());
      grp.add(m);
      return m;
    };
    const a = ring(0), b = ring(1), ph = seed * 1.3;
    u.r = R; u.h = y0 + 0.5;
    u.update = function (dt, t) {
      a.rotation.y = -(t * 1.5 + ph); b.rotation.y = t * 1.1 + ph;
      a.position.y = y0 + Math.sin(t * 2.3 + ph) * 0.14; b.position.y = y0 + 0.1 + Math.sin(t * 1.9 + ph + 2) * 0.16;
      a.rotation.z = Math.sin(t * 31) * 0.05; b.rotation.x = Math.sin(t * 29) * 0.05; // a tremble, for wings too small to see beating
    };
    u.update(0, 0);
  };
  /* painted wooden beehives on little legs, 1.1 m (opts.n of them in a row, each its own colour) */
  MAKERS.beehive = function (grp, u, o, rnd, seed) {
    const n = Math.max(1, Math.min(6, o.n || 1));
    solid(grp, 'hive' + n + '_' + (seed % 5), () => {
      let parts = [];
      const PAINT = [['#5aa9ff', '#ffd54d'], ['#ffd54d', '#ff8fc0'], ['#7fcf9a', '#ffffff'], ['#ff9fc4', '#ffffff'], ['#b99cff', '#ffd54d']];
      for (let i = 0; i < n; i++) {
        const c = PAINT[(seed + i) % PAINT.length], x = (i - (n - 1) / 2) * 0.95;
        parts = parts.concat(xf([
          ...[[-0.2, -0.17], [0.2, -0.17], [-0.2, 0.17], [0.2, 0.17]].map(([lx, lz]) => gb(WOOD_D, lx, 0.15, lz, 0.06, 0.3, 0.06)),
          gb(c[0], 0, 0.57, 0, 0.56, 0.54, 0.5), gb(WHITE, 0, 0.57, 0, 0.58, 0.05, 0.52), gcone('#e58a5c', 0, 1.0, 0, 0.52, 0.34, 4, 0, PI / 4),
          gb(INK, 0, 0.38, 0.251, 0.2, 0.035, 0.012), gb(WOOD_L, 0, 0.335, 0.3, 0.3, 0.025, 0.12),
          star(c[1], 0, 0.66, 0.256, 0.1, 0.05, 5, 0.3), K.paint(new T.CircleGeometry(0.035, 6).toNonIndexed().translate(0, 0.66, 0.262), '#ff9d4d'),
        ], x, 0, 0, 0, ((i * 7 + seed) % 5 - 2) * 0.06));
      }
      return parts;
    });
    shadow(grp, 0.5 * n, 0.45, 0.2);
    u.r = 0.45 * n; u.h = 1.17;
  };

  /* =====================================================================================
     trees and flowers of the village and the river
     ===================================================================================== */
  /* a cherry tree full of cherries, 4.6 m */
  MAKERS.cherrytree = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o);
    const m = solid(grp, 'cherry' + v, () => {
      const q = K.rng(31 + v * 7), lean = [0.1, -0.12, 0.05][v];
      const parts = [sweep([[0, 0, 0], [lean, 0.9, 0.03], [-lean * 0.5, 1.7, 0], [0, 2.4, 0]], [0.2, 0.15, 0.12, 0.1], BARK, 6, 2),
        tube(BARK, [0, 1.6, 0], [0.95, 2.6, 0.25], 0.09, 0.05, 5), tube(BARK, [0, 1.7, 0], [-0.85, 2.7, -0.3], 0.09, 0.05, 5)];
      const blobs = [[0, 3.35, 0, 1.5, 1.2, 1.5, 1], [1.05, 2.95, 0.4, 0.95, 0.8, 0.95, 0], [-1.05, 3.0, -0.3, 1.0, 0.85, 1.0, 0], [0.1, 2.9, -1.0, 0.9, 0.75, 0.9, 0], [-0.2, 2.85, 1.0, 0.9, 0.72, 0.9, 0]];
      const leaves = blobs.map((b, i) => gi(LEAF[(i + v) % 4], b[0], b[1], b[2], b[3], b[4], b[5], b[6], i));
      parts.push(...leaves);
      // cherries in pairs on the outside of the crown, all round it and more on its lower half, so many show from the road
      const where = surface(leaves);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU * 3 + q() * 0.6, e = 0.7 + q() * 1.5, p = where([0, 3.05, 0], a, e, 0.06);
        parts.push(gs(CHERRY, p[0], p[1], p[2], 0.105, 0.1, 0.105, 5, 3), gs(CHERRY_D, p[0] + 0.13, p[1] - 0.06, p[2] + 0.05, 0.1, 0.095, 0.1, 5, 3), tube('#5a8a3a', [p[0] + 0.06, p[1] + 0.16, p[2] + 0.02], [p[0], p[1] + 0.06, p[2]], 0.012, 0.012, 3));
      }
      return parts;
    });
    m.scale.setScalar(sc);
    shadow(grp, 2.0 * sc, 2.0 * sc, 0.2);
    u.r = 0.5 * sc; u.h = 4.6 * sc; u.crown = 2.1 * sc;
  };
  /* a poplar, tall and slim, 9 – 11 m: they stand in rows along the roads */
  MAKERS.poplar = function (grp, u, o, rnd, seed) {
    const v = seed % 3, H = [10, 9, 11][v], sc = sizeOf(o);
    const m = solid(grp, 'poplar' + v, () => [
      gcyl(BARK, 0, 0.8, 0, 0.16, 0.24, 1.6, 6),
      gi(['#6fbf6a', '#5fb262', '#7ccb6a'][v], 0, H * 0.56, 0, 0.95, H * 0.45, 0.95, 1), gi(['#5fb262', '#52a45a', '#6fbf6a'][v], 0.22, H * 0.4, 0.12, 0.8, H * 0.28, 0.8, 0, 1), gi(['#7ccb6a', '#6fbf6a', '#8dd47a'][v], -0.1, H * 0.78, -0.05, 0.55, H * 0.22, 0.55, 0, 2),
    ]);
    m.scale.setScalar(sc);
    shadow(grp, 1.3 * sc, 1.3 * sc, 0.2);
    u.r = 0.4 * sc; u.h = (H + 0.3) * sc; u.crown = 1.0 * sc;
  };
  /* a willow that hangs its branches over the river, 6.4 m */
  MAKERS.willow = function (grp, u, o, rnd, seed) {
    const v = seed % 2, sc = sizeOf(o);
    const m = solid(grp, 'willow' + v, () => {
      const lean = v ? 0.5 : -0.4, top = [lean, 3.6, 0.1];
      const parts = [sweep([[0, 0, 0], [lean * 0.3, 1.2, 0], [lean * 0.8, 2.6, 0.05], top], [0.36, 0.28, 0.22, 0.16], '#9a7a5c', 6, 2), gi(WILLOW[0], top[0], 4.9, top[2], 2.5, 1.5, 2.5, 1)];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + v, r = 2.15 + (i % 3) * 0.2, len = 1.5 + ((i * 7) % 5) * 0.22; parts.push(gi(WILLOW[i % 3], top[0] + Math.cos(a) * r, 4.6 - len * 0.72, top[2] + Math.sin(a) * r, 0.55, len, 0.55, 0, i)); }
      return parts;
    });
    m.scale.setScalar(sc);
    shadow(grp, 2.9 * sc, 2.9 * sc, 0.2);
    u.r = 0.6 * sc; u.h = 6.4 * sc; u.crown = 2.9 * sc;
  };
  /* tall mallows as they grow under the windows: a stem with blossoms up its side */
  function mallowParts(x, z, h, col, k) {
    const parts = [K.g(new T.CylinderGeometry(0.018, 0.03, h, 3, 1, true), STEM, x, h / 2, z), gi(LEAF[1], x + 0.08, 0.14, z + 0.04, 0.2, 0.1, 0.16), gi(LEAF[2], x - 0.1, 0.1, z - 0.02, 0.17, 0.08, 0.14)];
    for (let i = 0; i < 5; i++) { const y = h * (0.42 + i * 0.13), s = 0.125 - i * 0.014, sd = (i + k) % 2 ? 1 : -1; parts.push(go(col, x + sd * 0.06, y, z + 0.05, s, s, s * 0.5), go('#ffe680', x + sd * 0.06, y, z + 0.05 + s * 0.42, s * 0.3)); }
    return parts;
  }
  /* a clump of mallows, 1.7 m (opts.n stems) */
  MAKERS.mallow = function (grp, u, o, rnd, seed) {
    const n = o.n || 3;
    solid(grp, 'mallow' + n + '_' + (seed % 4), () => {
      let parts = [];
      for (let i = 0; i < n; i++) parts = parts.concat(mallowParts((i - (n - 1) / 2) * 0.34, ((i * 5 + seed) % 3) * 0.1 - 0.1, 1.35 + ((i * 3 + seed) % 4) * 0.13, ['#ff7fa8', '#ffffff', '#ff5a6a', '#ffb3d1', '#e06ac0'][(i + seed) % 5], i));
      return parts;
    });
    u.r = 0.2 * n; u.h = 1.8;
  };

  /* =====================================================================================
     the treasure: a wreath of flowers with ribbons
     ===================================================================================== */
  function wreathParts(R, r, nF, ribbons) {
    const parts = [K.g(new T.TorusGeometry(R, r, 5, 12), '#6dbb63')];
    for (let i = 0; i < nF; i++) {
      const a = (i / nF) * TAU + 0.2, c = FLOWERS[i % FLOWERS.length], x = Math.cos(a) * R, y = Math.sin(a) * R, zf = (i % 2 ? 1 : -1) * r * 0.5, s = r * (1.75 + (i % 3) * 0.2);
      parts.push(go(c, x, y, zf, s, s, s * 0.8), go(c === '#ffd54d' ? '#ff9d4d' : '#ffe680', x, y, zf + (i % 2 ? 1 : -1) * s * 0.62, s * 0.38));
      const b = a + PI / nF; parts.push(go(i % 2 ? '#4fa85e' : '#74c56a', Math.cos(b) * R * 1.04, Math.sin(b) * R * 1.04, -zf, r * 1.0, r * 1.5, r * 0.7));
    }
    if (ribbons) ['#ff5a6a', '#ffd54d', '#5aa9ff', '#7fcf9a', '#ff8fc0', '#b99cff'].forEach((c, i) => { // ribbons down from the back, each waving a little its own way
      const x0 = (i - 2.5) * R * 0.3, w = R * 0.11, L = R * (1.5 + (i % 3) * 0.22), y0 = -Math.sqrt(Math.max(0, R * R - x0 * x0)) * 0.9, zb = -r * 1.2;
      const pt = (k) => [x0 + (i - 2.5) * R * 0.1 * k + Math.sin(k * 5 + i) * R * 0.07, y0 - L * k, zb - Math.sin(k * 4 + i * 2) * R * 0.14 - k * R * 0.2];
      for (let k = 0; k < 3; k++) { const p = pt(k / 3), q = pt((k + 1) / 3); parts.push(...flat2(c, [p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [q[0] + w, q[1], q[2]], [q[0] - w, q[1], q[2]])); }
    });
    return parts;
  }
  /* a wreath of field flowers with ribbons, 0.5 m across: it floats and turns like a star, the ribbons flying */
  MAKERS.wreath = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('wreath', () => K.merge(wreathParts(0.2, 0.045, 9, true))), glowMat('wreath', '#ff7fa8', 0.22));
    m.position.y = 0.12;
    const tilt = new T.Group(); tilt.add(m);
    treasure(grp, u, o, tilt, '#ffe9f3', 0.58, seed);
  };

  /* =====================================================================================
     storks
     ===================================================================================== */
  const ST = { w: '#ffffff', w2: '#eef0f8', k: '#3a3550', red: '#ff6b4d', red2: '#f0553a' };
  /* the head of a stork round its own middle, the beak along +Z. open (0…1): how far the beak is open */
  function storkHead(open) {
    const g = open * 0.2;
    return [
      gs(ST.w, 0, 0, 0, 0.088, 0.084, 0.1, 8, 6),
      ...xf([gcone(ST.red, 0, 0, 0.19, 0.036, 0.38, 5, PI / 2)], 0, 0.008, 0.045, -g), ...xf([gcone(ST.red2, 0, 0, 0.18, 0.029, 0.36, 5, PI / 2)], 0, -0.016, 0.045, g),
      ...eye(0.064, 0.022, 0.04, 0.04, 1.0), ...eye(-0.064, 0.022, 0.04, 0.04, -1.0),
      cheek(0.074, -0.034, 0.05, 0.03, 1.1), cheek(-0.074, -0.034, 0.05, 0.03, -1.1),
    ];
  }
  /* a stork standing. p = { neck: four points, head: [x, y, z], th (the beak up, radians), open }; one: it stands on one leg */
  function storkStand(p, one) {
    const parts = [
      gs(ST.w, 0, 0.86, -0.02, 0.2, 0.2, 0.34, 10, 7, -0.3),
      gs(ST.w2, 0.17, 0.88, -0.04, 0.05, 0.15, 0.28, 7, 5, -0.3), gs(ST.w2, -0.17, 0.88, -0.04, 0.05, 0.15, 0.28, 7, 5, -0.3),
      gs(ST.k, 0.13, 0.76, -0.28, 0.065, 0.1, 0.22, 6, 4, -0.55), gs(ST.k, -0.13, 0.76, -0.28, 0.065, 0.1, 0.22, 6, 4, -0.55),
      gs(ST.w, 0, 0.72, -0.34, 0.09, 0.05, 0.13, 6, 4, -0.4),
      sweep(p.neck, [0.09, 0.066, 0.056, 0.054], ST.w, 6, 3),
      ...xf(storkHead(p.open || 0), p.head[0], p.head[1], p.head[2], -p.th),
    ];
    const toes = (x, z) => [[0, 0.11], [0.06, 0.07], [-0.06, 0.07]].map(([dx, dz]) => tube(ST.red, [x, 0.014, z], [x + dx, 0.012, z + dz], 0.012, 0.008, 3));
    parts.push(tube(ST.red, [0.07, 0.68, -0.02], [0.075, 0.35, 0.0], 0.021, 0.017, 5), gs(ST.red, 0.075, 0.35, 0, 0.027, 0.027, 0.027, 5, 3), tube(ST.red, [0.075, 0.35, 0], [0.08, 0.015, 0.01], 0.017, 0.014, 5), ...toes(0.08, 0.01));
    if (one) parts.push(tube(ST.red, [-0.07, 0.68, -0.02], [-0.075, 0.5, 0.1], 0.021, 0.017, 5), gs(ST.red, -0.075, 0.5, 0.1, 0.027, 0.027, 0.027, 5, 3), tube(ST.red, [-0.075, 0.5, 0.1], [-0.075, 0.66, -0.1], 0.017, 0.014, 5), ...xf(toes(0, 0), -0.075, 0.67, -0.1, 1.2));
    else parts.push(tube(ST.red, [-0.07, 0.68, -0.02], [-0.075, 0.35, 0.0], 0.021, 0.017, 5), gs(ST.red, -0.075, 0.35, 0, 0.027, 0.027, 0.027, 5, 3), tube(ST.red, [-0.075, 0.35, 0], [-0.08, 0.015, 0.01], 0.017, 0.014, 5), ...toes(-0.08, 0.01));
    return parts;
  }
  const STORK_POSE = {
    rest: { neck: [[0, 0.99, 0.2], [0, 1.17, 0.3], [0, 1.34, 0.25], [0, 1.46, 0.28]], head: [0, 1.51, 0.3], th: -0.3 },
    mid: { neck: [[0, 0.99, 0.2], [0, 1.19, 0.25], [0, 1.38, 0.18], [0, 1.51, 0.14]], head: [0, 1.56, 0.14], th: 0.6 },
    up: { neck: [[0, 0.99, 0.2], [0, 1.18, 0.18], [0, 1.35, 0.07], [0, 1.47, -0.01]], head: [0, 1.52, -0.03], th: 1.5 },
  };
  /* a stork in the air: wings 3.4 m across. phi = how far the wings are up (+) or down (−) */
  function storkFly(phi) {
    const parts = [
      gs(ST.w, 0, 0, 0, 0.18, 0.16, 0.38, 10, 7), gs(ST.w, 0, 0.02, -0.42, 0.11, 0.035, 0.15, 6, 4),
      sweep([[0, 0.02, 0.3], [0, 0.05, 0.54], [0, 0.04, 0.78]], [0.085, 0.062, 0.054], ST.w, 6, 3),
      ...xf(storkHead(0), 0, 0.05, 0.84, 0.1),
      tube(ST.red, [0.05, -0.07, -0.28], [0.05, -0.04, -0.98], 0.019, 0.013, 4), tube(ST.red, [-0.05, -0.07, -0.28], [-0.05, -0.04, -0.98], 0.019, 0.013, 4),
    ];
    [1, -1].forEach((s) => {
      const phi2 = phi * 1.7 - 0.08;
      const W = (x, z) => { const ix = Math.min(x, 0.72), ox = Math.max(0, x - 0.72); return [s * (0.12 + ix * Math.cos(phi) + ox * Math.cos(phi2)), 0.07 + ix * Math.sin(phi) + ox * Math.sin(phi2), z + 0.06]; };
      parts.push(
        flat(ST.w, W(0, 0.2), W(0.72, 0.24), W(0.72, -0.1), W(0, -0.16)), flat(ST.k, W(0.04, -0.16), W(0.72, -0.1), W(0.72, -0.3), W(0.1, -0.3)),
        flat(ST.w2, W(0.72, 0.24), W(1.3, 0.16), W(1.25, -0.06), W(0.72, -0.1)), flat(ST.k, W(0.72, -0.1), W(1.25, -0.06), W(1.2, -0.27), W(0.72, -0.3)),
        flat(ST.k, W(1.26, 0.15), W(1.64, 0.2), W(1.28, 0.06)), flat(ST.k, W(1.27, 0.06), W(1.68, 0.07), W(1.27, -0.02)), flat(ST.k, W(1.26, -0.03), W(1.64, -0.08), W(1.24, -0.12)), flat(ST.k, W(1.22, -0.12), W(1.52, -0.22), W(1.2, -0.27)));
    });
    return parts;
  }
  /* a white stork, 1.6 m standing. opts.mode 'stand' (on its nest, in a field) | 'fly' (origin on the ground under it, opts.y up).
     clap(secs): it throws its head back and clatters its beak (userData.clapping). userData.flap (0…1) while it flies */
  MAKERS.stork = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), fly = o.mode === 'fly', one = !fly && (o.oneLeg === undefined ? seed % 2 === 1 : !!o.oneLeg), ph = seed * 1.7;
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    u.size = sc; u.clapping = false;
    if (fly) {
      const y0 = o.y === undefined ? 7 : o.y;
      const m = morph('storkF', [() => storkFly(0.5), () => storkFly(-0.38)], lam('morph2', { side: T.DoubleSide }));
      all.add(m); all.position.y = y0;
      const sh = shadow(grp, 1.2 * sc, 0.6 * sc, 0.12);
      sh.visible = o.shadow === true; // high in the air its shadow would only be a blot on the field
      u.r = 1.8 * sc; u.h = y0 + 0.4 * sc; u.flap = o.flap === undefined ? 0.6 : o.flap;
      let wp = ph;
      u.clap = NOOP;
      u.update = function (dt, t) {
        // a few slow beats, then it glides with its wings a little up
        const beat = (t * 0.16 + ph * 0.3) % 1 < 0.35 + u.flap * 0.5 ? 1 : 0;
        wp += dt * (4.2 + u.flap * 2.5) * beat;
        const f = beat ? 0.5 - 0.5 * Math.cos(wp) : 0.22;
        m.morphTargetInfluences[0] = damp(m.morphTargetInfluences[0], f, 10, dt);
        all.position.y = y0 + (0.5 - m.morphTargetInfluences[0]) * 0.22 * sc + Math.sin(t * 0.7 + ph) * 0.15;
        all.rotation.z = Math.sin(t * 0.45 + ph) * 0.08;
      };
      return;
    }
    const R = STORK_POSE;
    const m = morph('storkS' + (one ? 1 : 0), [() => storkStand(R.rest, one), () => storkStand(R.mid, one), () => storkStand(Object.assign({ open: 1 }, R.up), one), () => storkStand(R.up, one)]);
    all.add(m);
    shadow(grp, 0.3 * sc, 0.42 * sc, 0.2);
    u.r = 0.36 * sc; u.h = 1.62 * sc;
    let clapT = 0, len = 0, k = 0;
    u.clap = function (secs) { len = secs || 1.7; clapT = len + 0.3; u.clapping = true; };
    u.hello = function () { u.clap(); }; // she rang her bell: it answers (the kit's actors call hello())
    u.update = function (dt, t) {
      const inf = m.morphTargetInfluences;
      if (clapT > 0) { clapT -= dt; if (clapT <= 0) u.clapping = false; }
      k = damp(k, clapT > 0.3 ? 1 : 0, clapT > 0.3 ? 9 : 5, dt);
      const up = clamp(k * 2 - 1, 0, 1), c = Math.sin((len - clapT) * 42) > 0 ? 1 : 0; // the clatter: open, shut, open, shut
      inf[0] = k < 0.5 ? k * 2 : 2 - k * 2; inf[1] = up * c; inf[2] = up * (1 - c);
      m.rotation.y = Math.sin(t * 0.5 + ph) * 0.22 * (1 - k); m.scale.y = 1 + Math.sin(t * 1.6 + ph) * 0.008;
    };
  };
  /* a storks' nest on a pole with an old cartwheel, 5.6 m up (opts.h; opts.pole: false = only the wheel and the nest, for a roof).
     opts.storks 0 | 1 | 2 stand in it (userData.storks), opts.chicks: little ones look out. clap() → they all answer, one after the other.
     userData.top = the height of the nest's floor */
  MAKERS.storknest = function (grp, u, o, rnd, seed) {
    const pole = o.pole !== false, H = pole ? (o.h || 5.2) : 0, nS = o.storks === undefined ? 1 + (seed % 2) : o.storks, chicks = o.chicks === undefined ? seed % 3 !== 0 : !!o.chicks;
    solid(grp, 'nest' + (pole ? H : 'r') + (chicks ? 'c' : '') + (seed % 3), () => {
      const q = K.rng(77 + seed % 3), TW = ['#b98d5e', '#a57a4e', '#cfa878', '#8f6a48'];
      const parts = [];
      if (pole) parts.push(gcyl(WOOD_D, 0, H / 2, 0, 0.09, 0.14, H, 6), gcyl(WOOD, 0, 0.2, 0, 0.2, 0.26, 0.4, 6));
      parts.push(K.g(new T.TorusGeometry(0.62, 0.045, 4, 12), WOOD, 0, H + 0.03, 0, PI / 2), gcyl(WOOD_D, 0, H + 0.03, 0, 0.1, 0.1, 0.1, 6));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; parts.push(tube(WOOD, [0, H + 0.03, 0], [Math.cos(a) * 0.62, H + 0.03, Math.sin(a) * 0.62], 0.03, 0.03, 4)); }
      parts.push(K.g(new T.TorusGeometry(0.66, 0.2, 5, 10), TW[0], 0, H + 0.2, 0, PI / 2), K.g(new T.TorusGeometry(0.72, 0.17, 5, 9), TW[1], 0, H + 0.36, 0, PI / 2, 0, 0.4), gcyl(TW[2], 0, H + 0.3, 0, 0.62, 0.55, 0.16, 9));
      for (let i = 0; i < 16; i++) { const a = q() * TAU, r0 = 0.5 + q() * 0.3, y = H + 0.12 + q() * 0.3, l = 0.35 + q() * 0.3, b = a + (q() - 0.5) * 1.6; parts.push(tube(TW[i % 4], [Math.cos(a) * r0, y, Math.sin(a) * r0], [Math.cos(a) * r0 + Math.cos(b) * l, y + (q() - 0.3) * 0.25, Math.sin(a) * r0 + Math.sin(b) * l], 0.022, 0.012, 3)); }
      if (chicks) [[-0.2, 0.25, 0.3], [0.22, 0.2, -0.4], [0.02, -0.28, 0.9]].slice(0, 2 + (seed % 2)).forEach(([x, z, ry]) => parts.push(...xf([ // little grey-white heads looking over the rim
        gs('#f4f2f6', 0, 0, 0, 0.1, 0.095, 0.1, 7, 5), gs('#f4f2f6', 0, -0.12, -0.03, 0.12, 0.1, 0.13, 7, 4), gcone('#5a5468', 0, -0.01, 0.15, 0.03, 0.14, 4, PI / 2),
        gs(INK, 0.06, 0.025, 0.075, 0.022, 0.026, 0.016, 5, 3), gs(INK, -0.06, 0.025, 0.075, 0.022, 0.026, 0.016, 5, 3), gs(WHITE, 0.066, 0.034, 0.088, 0.008, 0.008, 0.006, 4, 2), gs(WHITE, -0.054, 0.034, 0.088, 0.008, 0.008, 0.006, 4, 2),
      ], x, H + 0.62, z, 0, ry)));
      return parts;
    });
    const top = H + 0.4, storks = [];
    for (let i = 0; i < nS; i++) {
      const s = U.make('stork', { seed: seed + i * 3, oneLeg: i === 1, size: o.storkSize || 1 });
      s.remove(s.children.find((c) => c.userData.shadow)); // no blot of shadow up there
      s.position.set(nS > 1 ? (i ? 0.32 : -0.3) : 0, top, nS > 1 ? (i ? -0.12 : 0.1) : 0); s.rotation.y = nS > 1 ? (i ? -0.5 : 0.6) : (seed % 4) * 0.4 - 0.4;
      grp.add(s); storks.push(s);
    }
    if (pole) shadow(grp, 0.8, 0.8, 0.18);
    u.r = 0.95; u.h = top + (nS ? 1.62 : 0.45); u.top = top; u.storks = storks;
    const wait = [];
    u.clap = function (secs) { storks.forEach((s, i) => wait.push({ s, t: i * 0.35, secs })); };
    if (nS) u.hello = function () { u.clap(); };
    u.update = function (dt, t) {
      for (let i = wait.length - 1; i >= 0; i--) { wait[i].t -= dt; if (wait[i].t <= 0) { wait[i].s.userData.clap(wait[i].secs); wait.splice(i, 1); } }
      for (let i = 0; i < storks.length; i++) storks[i].userData.update(dt, t);
    };
  };

  /* =====================================================================================
     geese
     ===================================================================================== */
  const GOOSE = [{ w: '#ffffff', w2: '#eef0f6', b: '#ff9d4d', b2: '#f5843a' }, { w: '#fffaf0', w2: '#f3ecdd', b: '#ffab5e', b2: '#f5903f' }, { w: '#cfcad6', w2: '#b3aec0', b: '#ff9d4d', b2: '#f5843a' }];
  function gooseHead(c, open) {
    const g = open * 0.3;
    return [
      gs(c.w, 0, 0, 0, 0.088, 0.084, 0.098, 8, 6),
      ...xf([K.g(new T.ConeGeometry(0.052, 0.16, 6), c.b, 0, 0, 0.07, PI / 2, 0, 0, 1, 1, 0.5)], 0, 0.0, 0.065, -g), ...xf([K.g(new T.ConeGeometry(0.044, 0.14, 6), c.b2, 0, 0, 0.06, PI / 2, 0, 0, 1, 1, 0.36)], 0, -0.022, 0.065, g),
      ...eye(0.066, 0.026, 0.035, 0.038, 1.0), ...eye(-0.066, 0.026, 0.035, 0.038, -1.0),
      cheek(0.078, -0.03, 0.04, 0.028, 1.1), cheek(-0.078, -0.03, 0.04, 0.028, -1.1),
    ];
  }
  /* a goose in a pose. p = { neck, head, th, open, wing (0…1: lifted), stride (−1…1: the left foot forward), roll (its waddle) } */
  function gooseParts(c, p) {
    const upper = [
      gs(c.w, 0, 0.42, -0.03, 0.2, 0.19, 0.32, 10, 7, -0.12), gs(c.w, 0, 0.44, 0.14, 0.16, 0.17, 0.18, 8, 6), gs(c.w, 0, 0.51, -0.36, 0.1, 0.06, 0.14, 6, 4, -0.5),
      sweep(p.neck, [0.088, 0.07, 0.06, 0.057], c.w, 6, 3),
      ...xf(gooseHead(c, p.open || 0), p.head[0], p.head[1], p.head[2], -p.th),
    ];
    [1, -1].forEach((s) => upper.push(...xf([gs(c.w2, s * 0.02, -0.08, -0.15, 0.045, 0.13, 0.27, 7, 5, -0.15)], s * 0.18, 0.52, 0.06, 0, 0, s * (p.wing || 0) * 0.95)));
    xf(upper, 0, 0, 0, 0, 0, (p.roll || 0) * 0.07);
    const legs = [];
    [1, -1].forEach((s) => { const fz = s * (p.stride || 0) * 0.11; legs.push(tube(c.b, [s * 0.08, 0.28, -0.02], [s * 0.085, 0.03, fz], 0.025, 0.02, 5), gs(c.b, s * 0.085, 0.016, fz + 0.05, 0.068, 0.016, 0.09, 5, 3)); });
    return upper.concat(legs);
  }
  const GOOSE_POSE = {
    rest: { neck: [[0, 0.5, 0.2], [0, 0.66, 0.3], [0, 0.82, 0.26], [0, 0.93, 0.29]], head: [0, 0.97, 0.31], th: -0.1 },
    honk: { neck: [[0, 0.5, 0.2], [0, 0.68, 0.36], [0, 0.86, 0.5], [0, 0.99, 0.62]], head: [0, 1.03, 0.66], th: 0.42, open: 1, wing: 0.75 },
    stepL: { neck: [[0, 0.5, 0.2], [0, 0.66, 0.31], [0, 0.82, 0.29], [0, 0.93, 0.33]], head: [0, 0.97, 0.35], th: -0.1, stride: 1, roll: 1 },
    stepR: { neck: [[0, 0.5, 0.2], [0, 0.66, 0.29], [0, 0.82, 0.24], [0, 0.93, 0.26]], head: [0, 0.97, 0.28], th: -0.1, stride: -1, roll: -1 },
  };
  const gosling = (x, z, k) => [
    gs('#ffe07a', x, 0.13, z, 0.095, 0.09, 0.125, 6, 4), gs('#ffe890', x, 0.26, z + 0.09, 0.075, 0.072, 0.075, 6, 4), gcone('#ff9d4d', x, 0.25, z + 0.17, 0.024, 0.055, 4, PI / 2),
    gs(INK, x + 0.045, 0.275, z + 0.135, 0.016, 0.019, 0.012, 4, 3), gs(INK, x - 0.045, 0.275, z + 0.135, 0.016, 0.019, 0.012, 4, 3),
    gs('#ff9d4d', x + 0.04, 0.012, z + 0.03, 0.03, 0.012, 0.045, 4, 2), gs('#ff9d4d', x - 0.04, 0.012, z + 0.03, 0.03, 0.012, 0.045, 4, 2),
  ];
  /* a goose, 1.05 m to the top of its head (opts.goslings: n little ones walk in a row behind it).
     It crosses the road like the game's cat: mode('walk' | 'sit') + userData.speed; turn(rad).
     honk(secs): it stretches its neck, opens its beak and lifts its wings (the sound is the game's). bump() = a honk */
  MAKERS.goose = function (grp, u, o, rnd, seed) {
    const v = o.grey ? 2 : seed % GOOSE.length, c = GOOSE[v], sc = sizeOf(o), nK = Math.max(0, Math.min(5, o.goslings || 0)), ph = seed * 1.9, R = GOOSE_POSE;
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const m = morph('goose' + v, [() => gooseParts(c, R.rest), () => gooseParts(c, R.honk), () => gooseParts(c, R.stepL), () => gooseParts(c, R.stepR)]);
    all.add(m);
    let kids = null;
    if (nK) { kids = new T.Mesh(geo('goslings' + nK, () => { let parts = []; for (let i = 0; i < nK; i++) parts = parts.concat(gosling(Math.sin(i * 1.9 + 1) * 0.12, -0.7 - i * 0.4, i)); return K.merge(parts); }), K.vmat()); all.add(kids); }
    shadow(grp, 0.3 * sc, (0.42 + nK * 0.2) * sc, 0.22).position.z = -nK * 0.2 * sc;
    u.r = 0.36 * sc; u.h = 1.06 * sc; u.size = sc; u.speed = 1.9;
    let md = 'sit', honkT = 0, kH = 0, amp = 0, wp = ph;
    u.mode = function (mm) { md = mm === 'walk' ? 'walk' : 'sit'; };
    u.honk = function (secs) { honkT = secs || 0.9; };
    u.hello = function () { u.honk(1.0); };
    u.turn = function (rad) { all.rotation.y = rad; };
    u.bump = function () { u.bumped = true; u.honk(0.8); };
    u.mode(o.mode);
    u.update = function (dt, t) {
      const inf = m.morphTargetInfluences, walking = md === 'walk';
      honkT = Math.max(0, honkT - dt);
      amp = damp(amp, walking ? 1 : 0, 8, dt);
      if (walking) wp += dt * u.speed * 6.2;
      const a = Math.sin(wp) * amp;
      kH = damp(kH, honkT > 0 ? 0.72 + 0.28 * Math.abs(Math.sin(honkT * 11)) : 0, 16, dt); // "ga-ga!": the beak opens twice
      inf[0] = kH; inf[1] = Math.max(0, a) * (1 - kH * 0.4); inf[2] = Math.max(0, -a) * (1 - kH * 0.4);
      m.position.y = Math.abs(Math.cos(wp)) * 0.014 * amp;
      m.rotation.y = (1 - amp) * Math.sin(t * 0.55 + ph) * 0.2; // standing, it looks about
      if (kids) { kids.position.y = Math.abs(Math.sin(wp * 1.3 + 1)) * 0.03 * amp + Math.sin(t * 2.4 + ph) * 0.006; kids.rotation.y = Math.sin(wp * 0.5) * 0.06 * amp; kids.position.x = Math.sin(wp * 0.65) * 0.04 * amp; }
    };
  };

  /* =====================================================================================
     the village: cottages, fences, the well
     ===================================================================================== */
  /* a flower painted on a wall that looks along +Z, with two leaves; s = its size */
  const wallFlower = (x, y, z, s, col, rot = 0) => [
    star(col, x, y, z, s, s * 0.5, 5, rot), K.paint(new T.CircleGeometry(s * 0.3, 5).toNonIndexed().translate(x, y, z + 0.006), col === '#ffd54d' ? '#ff9d4d' : '#ffd54d'),
    flat('#5fae5a', [x - s * 0.5, y - s * 0.5, z], [x - s * 1.5, y - s * 0.75, z], [x - s * 1.0, y - s * 0.1, z]), flat('#74c56a', [x + s * 0.5, y - s * 0.5, z], [x + s * 1.0, y - s * 0.1, z], [x + s * 1.5, y - s * 0.75, z]),
  ];
  /* a white cottage with a thatched roof, flowers painted on its walls, painted shutters, mallows under the windows.
     About 8 × 5.4 m and 5.5 m tall; the door looks along +Z. Four ways to paint and to lay it out (by seed).
     userData.w / .d = its footprint, userData.chimney = [x, y, z] where a storks' nest can sit */
  MAKERS.cottage = function (grp, u, o, rnd, seed) {
    const v = seed % 4, ac = ACCENT[v], W = [7.6, 6.6, 8.4, 7.0][v], D = [5.2, 4.8, 5.4, 5.0][v], h = 2.5, y0 = 0.3, zf = D / 2, top = y0 + h + [2.7, 2.5, 2.9, 2.6][v], doorX = [0, -1.5, 0.4, 1.4][v];
    const chim = [[1.7, top - 0.1, -0.4], [-1.5, top - 0.2, -0.3], [-2.2, top - 0.3, -0.2], [1.2, top - 0.1, -0.5]][v];
    solid(grp, 'cottage' + v, () => {
      const parts = [gb(WALL, 0, y0 + h / 2, 0, W, h, D), gb(ac[0], 0, y0 / 2 + 0.06, 0, W + 0.26, y0 + 0.12, D + 0.26)];
      // the thatch: three layers that narrow to the ridge, each one a little over the edge of the next
      const ov = 0.75, ridge = W / 2 - 1.5, ye = y0 + h - 0.12, lay = [[0, 0.36, THATCH_D], [0.33, 0.7, THATCH], [0.67, 1, THATCH_L]];
      lay.forEach(([a, b, col], i) => {
        const wAt = (k) => (W + ov * 2) * (1 - k) + ridge * 2 * k, dAt = (k) => (D + ov * 2) * (1 - k) + 0.05 * k, lip = i ? 0.16 : 0;
        parts.push(frustum(col, ye + (top - ye) * a - (i ? 0.06 : 0), ye + (top - ye) * b, wAt(a) + lip, dAt(a) + lip, wAt(b), dAt(b)));
      });
      parts.push(gcyl(THATCH_D, 0, top + 0.02, 0, 0.2, 0.2, ridge * 2 + 0.5, 6, 0, 0, PI / 2));
      parts.push(gb(WALL, chim[0], chim[1] - 0.5, chim[2], 0.62, 1.5, 0.62), gb('#e58a5c', chim[0], chim[1] + 0.29, chim[2], 0.76, 0.1, 0.76));
      // the door, its frame and a stone step
      parts.push(gb(ac[1], doorX, y0 + 1.02, zf + 0.02, 1.2, 2.14, 0.06), gb(ac[0], doorX, y0 + 0.98, zf + 0.04, 0.96, 1.96, 0.06), gb(ac[1], doorX, y0 + 1.3, zf + 0.075, 0.7, 0.05, 0.02), gb(ac[1], doorX, y0 + 0.6, zf + 0.075, 0.7, 0.05, 0.02),
        gs('#ffd54d', doorX + 0.34, y0 + 1.0, zf + 0.09, 0.04, 0.04, 0.03, 5, 3), gb(STONE, doorX, 0.12, zf + 0.5, 1.5, 0.24, 0.8));
      // windows with shutters, a flower painted on each shutter, a garland painted under each window
      const winX = [[-2.4, 2.4], [0.5, 2.2], [-2.7, 2.9], [-1.9, -0.2]][v];
      winX.forEach((x, i) => {
        parts.push(gb(ac[1], x, y0 + 1.42, zf + 0.015, 1.02, 1.12, 0.05), gb(GLASS, x, y0 + 1.42, zf + 0.03, 0.84, 0.94, 0.05), gb(WHITE, x, y0 + 1.42, zf + 0.045, 0.05, 0.94, 0.04), gb(WHITE, x, y0 + 1.42, zf + 0.045, 0.84, 0.05, 0.04),
          gb(ac[0], x - 0.7, y0 + 1.42, zf + 0.03, 0.34, 1.1, 0.05), gb(ac[0], x + 0.7, y0 + 1.42, zf + 0.03, 0.34, 1.1, 0.05), gb(WOOD_L, x, y0 + 0.86, zf + 0.09, 1.1, 0.06, 0.2));
        parts.push(...wallFlower(x - 0.7, y0 + 1.5, zf + 0.06, 0.1, '#ffd54d'), ...wallFlower(x + 0.7, y0 + 1.5, zf + 0.06, 0.1, '#ffd54d'));
        parts.push(...wallFlower(x, y0 + 0.5, zf + 0.012, 0.2, FLOWERS[(i + v) % 3], 0.3), ...wallFlower(x - 0.5, y0 + 0.42, zf + 0.012, 0.13, FLOWERS[(i + v + 1) % 3]), ...wallFlower(x + 0.5, y0 + 0.42, zf + 0.012, 0.13, FLOWERS[(i + v + 2) % 3]));
      });
      // more painted flowers: over the door, and climbing the corners of the wall
      [-0.42, 0, 0.42].forEach((dx, i) => parts.push(...wallFlower(doorX + dx, y0 + 2.2 + (i === 1 ? 0.06 : 0), zf + 0.012, i === 1 ? 0.15 : 0.11, FLOWERS[(i * 2 + v) % 4], i)));
      [-1, 1].forEach((sd) => [0.7, 1.25, 1.8].forEach((yy, i) => parts.push(...wallFlower(sd * (W / 2 - 0.3), y0 + yy, zf + 0.012, 0.15 - i * 0.02, FLOWERS[(i + (sd > 0 ? 1 : 0) + v) % 4], i * 0.5))));
      // windows in the side walls
      [-1, 1].forEach((sd) => parts.push(...xf([gb(ac[1], 0, y0 + 1.42, 0.015, 0.9, 1.0, 0.05), gb(GLASS, 0, y0 + 1.42, 0.03, 0.72, 0.82, 0.05), gb(WHITE, 0, y0 + 1.42, 0.045, 0.05, 0.82, 0.04), ...wallFlower(0, y0 + 0.5, 0.012, 0.17, FLOWERS[(v + 1) % 4])], sd * W / 2, 0, 0.3, 0, sd * PI / 2)));
      // mallows under the windows, a sunflower at the corner, a bench by the door
      winX.forEach((x, i) => [-0.32, 0.05, 0.4].forEach((dx, k) => parts.push(...mallowParts(x + dx, zf + 0.45 + (k % 2) * 0.14, 1.25 + ((k + i) % 3) * 0.2, ['#ff7fa8', '#ffffff', '#ff5a6a', '#ffb3d1'][(k + i + v) % 4], k))));
      parts.push(...xf(LITE.sunflower(), (v % 2 ? 1 : -1) * (W / 2 + 0.45), 0, zf + 0.3, 0, 0.2, 0, 1.15), ...xf(LITE.sunflower(), (v % 2 ? 1 : -1) * (W / 2 + 0.95), 0, zf - 0.2, 0, -0.3, 0, 1.0));
      const bx = doorX + (doorX > 0 ? -1.75 : 1.75);
      if (!winX.some((x) => Math.abs(x - bx) < 1.0)) parts.push(gb(WOOD, bx, 0.5, zf + 0.42, 1.2, 0.07, 0.36), gb(WOOD_D, bx - 0.48, 0.25, zf + 0.42, 0.08, 0.5, 0.3), gb(WOOD_D, bx + 0.48, 0.25, zf + 0.42, 0.08, 0.5, 0.3));
      return parts;
    }, twoSided());
    shadow(grp, W * 0.62, D * 0.72, 0.18);
    u.r = Math.hypot(W / 2 + 0.75, D / 2 + 0.75); u.h = top + 1.0; u.w = W + 1.5; u.d = D + 1.5; u.chimney = [chim[0], chim[1] + 0.34, chim[2]];
  };
  /* a clay jug, as they dry upside down on the posts of a fence: its mouth is at the origin, looking down */
  const jug = (x, y, z, c, c2) => [gcyl(c, x, y + 0.05, z, 0.075, 0.06, 0.1, 7), gs(c, x, y + 0.2, z, 0.125, 0.14, 0.125, 8, 5), gcyl(c2, x, y + 0.2, z, 0.128, 0.128, 0.035, 8, 0, 0, 0, true), gcyl(c2, x, y + 0.005, z, 0.082, 0.082, 0.03, 7)];
  /* a woven fence with clay jugs on some of its posts: opts.len metres along x (6), 1.2 m tall; sections stand end to end.
     opts.jugs: false = none; every second section has a sunflower looking over it */
  MAKERS.fence = function (grp, u, o, rnd, seed) {
    const len = o.len || 6, v = seed % 4, jugs = o.jugs !== false, n = Math.max(1, Math.round(len / 1.0)), step = len / n;
    solid(grp, 'fence' + len + '_' + v + (jugs ? 'j' : ''), () => {
      const parts = [];
      for (let i = 0; i <= n; i++) {
        const x = -len / 2 + i * step, hh = 1.22 + ((i * 3 + v) % 3) * 0.06;
        if (i < n || o.end !== false) parts.push(gcyl(WOOD_D, x, hh / 2, 0, 0.04, 0.055, hh, 5), gcone(WOOD_D, x, hh + 0.05, 0, 0.04, 0.1, 5));
        if (jugs && i < n && (i + v) % 3 === 1) parts.push(...jug(x, hh - 0.02, 0, CLAY[(i + v) % CLAY.length], (i + v) % 2 ? '#fff0c8' : '#b9623f'));
        if (i === n) break;
        for (let j = 0; j < 4; j++) { const sd = (i + j) % 2 ? 1 : -1; parts.push(gb((i + j) % 3 ? WATTLE : WATTLE_L, x + step / 2, 0.2 + j * 0.25, 0, step * 1.04, 0.2, 0.035, 0, sd * 0.11, 0)); }
      }
      if (v % 2 === 0) parts.push(...xf(LITE.sunflower(), -len / 2 + step * 1.5, 0, -0.3, 0, 0.15, 0, 1.12));
      return parts;
    }, twoSided());
    u.r = len / 2; u.h = 1.5; u.len = len;
  };
  /* the village well with its long sweep ("the crane"), 4.6 m: a bucket hangs over the ring of logs */
  MAKERS.well = function (grp, u, o, rnd, seed) {
    solid(grp, 'well', () => {
      const parts = [gcyl(WOOD, 0, 0.45, 0, 0.62, 0.66, 0.9, 8), gcyl(WOOD_D, 0, 0.3, 0, 0.67, 0.67, 0.07, 8), gcyl(WOOD_D, 0, 0.7, 0, 0.64, 0.64, 0.07, 8), gcyl(WOOD_L, 0, 0.92, 0, 0.68, 0.68, 0.06, 8), gcyl('#6cc4e8', 0, 0.9, 0, 0.5, 0.5, 0.09, 8)];
      parts.push(tube(WOOD_D, [1.9, 0, 0], [1.9, 3.1, 0], 0.11, 0.08, 6), tube(WOOD_D, [1.9, 2.7, 0], [1.75, 3.35, 0.16], 0.06, 0.05, 4), tube(WOOD_D, [1.9, 2.7, 0], [1.75, 3.35, -0.16], 0.06, 0.05, 4));
      parts.push(tube(WOOD, [4.0, 1.9, 0], [0.0, 4.45, 0], 0.085, 0.05, 5), gb(STONE, 3.9, 1.85, 0, 0.5, 0.42, 0.42, 0, 0, 0.55));
      parts.push(tube(WOOD_L, [0.0, 4.45, 0], [0.0, 1.5, 0], 0.022, 0.022, 4), gcyl(WOOD_L, 0, 1.33, 0, 0.19, 0.15, 0.32, 7), gcyl(WOOD_D, 0, 1.4, 0, 0.195, 0.19, 0.05, 7), K.g(new T.TorusGeometry(0.15, 0.012, 3, 8, PI), '#9aa7b2', 0, 1.49, 0));
      return parts;
    });
    shadow(grp, 1.0, 1.0, 0.2);
    u.r = 0.9; u.h = 4.6;
  };
  /* a child of the village in an embroidered shirt: a girl with a wreath of flowers and ribbons, or a boy with a straw hat.
     1.25 m. wave(secs), cheer(on). opts.girl true | false (or by seed); opts.hold: 'bread' = holds the round bread on a cloth */
  MAKERS.villager = function (grp, u, o, rnd, seed) {
    const girl = o.girl === undefined ? seed % 2 === 0 : !!o.girl, v = seed % 4, hold = o.hold === 'bread', sc = sizeOf(o);
    const skin = SKIN[v], hair = HAIR[(seed >> 1) % HAIR.length], leg = 0.5, tor = 0.38, hr = 0.18, tr = 0.14, shY = leg + tor, hy = shY + hr * 0.92 + 0.03, L = tor * 0.95;
    const key = 'folk' + (girl ? 'g' : 'b') + v + (seed >> 1) % HAIR.length + (hold ? 'h' : '');
    const fig = new T.Group();
    fig.scale.setScalar(sc); grp.add(fig);
    solid(fig, key, () => {
      const parts = [gcyl(WHITE, 0, leg + tor / 2, 0, tr * 0.9, tr, tor, 8), gs(WHITE, 0, shY - 0.012, 0, tr * 0.93, tr * 0.5, tr * 0.93, 8, 3), gcyl(skin, 0, shY + 0.03, 0, 0.05, 0.055, 0.07, 5)];
      // the embroidery: a band down the front, a collar, a sash
      parts.push(gb(EMB, 0, leg + tor * 0.62, tr * 0.93, 0.07, tor * 0.6, 0.02), gcyl(EMB, 0, shY - 0.03, 0, tr * 0.66, tr * 0.7, 0.035, 8), gcyl(girl ? '#ffd54d' : EMB, 0, leg + 0.03, 0, tr * 1.04, tr * 1.04, 0.07, 8));
      [0.16, 0.3, 0.44].forEach((k, i) => parts.push(gb(i % 2 ? '#ffd54d' : EMB_D, 0, leg + tor * (0.36 + k), tr * 0.94 + 0.012, 0.03, 0.03, 0.01, 0, 0, PI / 4)));
      if (girl) { // a red skirt with a flowered apron, red boots
        parts.push(gcyl(['#e23b4e', '#d9365a', '#e0483f', '#c93a5c'][v], 0, leg * 0.62, 0, tr * 1.0, tr * 1.85, leg * 0.8, 9), gb(WHITE, 0, leg * 0.6, tr * 1.52, 0.17, leg * 0.62, 0.02, -0.2), gb(EMB, 0, leg * 0.36, tr * 1.68, 0.17, 0.035, 0.022, -0.2));
        parts.push(star('#5aa9ff', 0, leg * 0.66, tr * 1.52, 0.035, 0.018, 5), star('#ffd54d', -0.045, leg * 0.52, tr * 1.6, 0.03, 0.015, 5));
        [-1, 1].forEach((s) => parts.push(gcyl(skin, s * tr * 0.5, 0.2, 0, 0.05, 0.048, 0.2, 5), gs('#d9365a', s * tr * 0.5, 0.06, 0.03, 0.07, 0.06, 0.12, 6, 3), gcyl('#d9365a', s * tr * 0.5, 0.14, 0, 0.058, 0.056, 0.14, 5)));
      } else { // wide blue trousers, boots
        [-1, 1].forEach((s) => parts.push(gs(['#4f8fe0', '#3b74c9', '#5a9be8', '#4a7fd0'][v], s * tr * 0.52, leg * 0.6, 0, 0.1, leg * 0.44, 0.105, 7, 5), gs('#6b4a3a', s * tr * 0.52, 0.06, 0.03, 0.07, 0.06, 0.12, 6, 3), gcyl('#6b4a3a', s * tr * 0.52, 0.15, 0, 0.06, 0.058, 0.16, 5)));
      }
      // the head: big eyes, a smile, pink cheeks
      parts.push(gs(skin, 0, hy, 0, hr, hr, hr, 9, 6), gs(INK, hr * 0.37, hy + hr * 0.04, hr * 0.9, 0.027, 0.034, 0.016, 5, 3), gs(INK, -hr * 0.37, hy + hr * 0.04, hr * 0.9, 0.027, 0.034, 0.016, 5, 3),
        gs(WHITE, hr * 0.42, hy + hr * 0.12, hr * 0.98, 0.009, 0.009, 0.006, 4, 2), gs(WHITE, -hr * 0.32, hy + hr * 0.12, hr * 0.98, 0.009, 0.009, 0.006, 4, 2),
        line([[-hr * 0.24, hy - hr * 0.3, hr * 0.93], [0, hy - hr * 0.42, hr * 0.96], [hr * 0.24, hy - hr * 0.3, hr * 0.93]], 0.008, '#b0575f'),
        gs(BLUSH, hr * 0.6, hy - hr * 0.2, hr * 0.76, 0.028, 0.02, 0.014, 4, 2), gs(BLUSH, -hr * 0.6, hy - hr * 0.2, hr * 0.76, 0.028, 0.02, 0.014, 4, 2));
      parts.push(K.g(new T.SphereGeometry(hr * 1.07, 10, 5, 0, TAU, 0, PI * 0.52), hair, 0, hy + 0.005, -hr * 0.04, -0.42));
      if (girl) { // a braid down her back, the wreath on her head, its ribbons behind
        parts.push(gs(hair, 0, hy - hr * 0.2, -hr * 0.22, hr * 1.04, hr * 0.9, hr * 0.92, 8, 5), sweep([[0, hy - hr * 0.5, -hr * 0.95], [0.02, shY - 0.1, -tr * 1.1], [0, shY - 0.3, -tr * 1.05]], [0.05, 0.045, 0.03], hair, 5, 2), go(EMB, 0, shY - 0.33, -tr * 1.05, 0.04));
        parts.push(...xf(wreathParts(hr * 0.86, 0.034, 8, false), 0, hy + hr * 0.62, -hr * 0.05, -PI / 2 - 0.25));
        ['#ff5a6a', '#ffd54d', '#5aa9ff', '#7fcf9a'].forEach((c, i) => { const x = (i - 1.5) * 0.06; parts.push(...flat2(c, [x - 0.02, hy + hr * 0.3, -hr * 0.98], [x + 0.02, hy + hr * 0.3, -hr * 0.98], [x * 1.5 + 0.02, shY - 0.2 - (i % 2) * 0.06, -tr * 1.25 - (i % 2) * 0.04], [x * 1.5 - 0.02, shY - 0.2 - (i % 2) * 0.06, -tr * 1.25 - (i % 2) * 0.04])); });
      } else { // a straw hat with a red band
        parts.push(gcyl(THATCH, 0, hy + hr * 0.52, 0, hr * 1.75, hr * 1.8, 0.025, 12), gcyl(THATCH_L, 0, hy + hr * 0.8, 0, hr * 0.82, hr * 0.95, hr * 0.56, 9), gcyl(EMB, 0, hy + hr * 0.6, 0, hr * 0.97, hr * 0.98, 0.05, 9));
      }
      if (hold) { // the round bread on an embroidered cloth, held out in both hands
        const by = leg + tor * 0.55, bz = tr + 0.3;
        parts.push(gb(WHITE, 0, by, bz, 0.46, 0.02, 0.3)); // the towel over her hands, its embroidered ends hanging down
        [-1, 1].forEach((s) => parts.push(gb(WHITE, s * 0.235, by - 0.17, bz, 0.014, 0.34, 0.28), gb(EMB, s * 0.237, by - 0.25, bz, 0.016, 0.045, 0.28), gb(EMB_D, s * 0.237, by - 0.29, bz, 0.016, 0.018, 0.28), gb(EMB, s * 0.237, by - 0.32, bz, 0.016, 0.03, 0.28)));
        parts.push(...xf(breadParts(), 0, by + 0.01, bz, 0, 0, 0, 0.42));
      }
      return parts;
    }, twoSided());
    const armG = geo(key + 'A', () => K.merge([gs(WHITE, 0, 0, 0, 0.06, 0.06, 0.06, 6, 3), gcyl(WHITE, 0, -L * 0.42, 0, 0.066, 0.052, L * 0.84, 6), gcyl(EMB, 0, -L * 0.2, 0, 0.068, 0.066, 0.045, 6), gcyl(EMB, 0, -L * 0.8, 0, 0.07, 0.07, 0.04, 6), gs(skin, 0, -L - 0.01, 0, 0.054, 0.054, 0.054, 6, 3)]));
    const arm = (s) => { const m = new T.Mesh(armG, K.vmat()); m.position.set(s * (tr + 0.05), shY - 0.04, 0); fig.add(m); return m; };
    const armL = arm(1), armR = arm(-1);
    shadow(grp, 0.3 * sc, 0.26 * sc, 0.24);
    u.r = 0.3 * sc; u.h = (hy + hr * 1.3) * sc; u.girl = girl;
    const ph = seed * 1.3;
    let waveT = 0, waveK = 0, cheerOn = false, cheerK = 0;
    u.wave = function (secs) { waveT = secs || 2.4; };
    u.cheer = function (on) { cheerOn = on !== false; };
    u.update = function (dt, t) {
      waveT = Math.max(0, waveT - dt);
      waveK += ((waveT > 0 ? 1 : 0) - waveK) * Math.min(1, dt * 9); cheerK += ((cheerOn ? 1 : 0) - cheerK) * Math.min(1, dt * 9);
      fig.position.y = cheerK * Math.abs(Math.sin(t * 7.5 + ph)) * (hold ? 0.1 : 0.22) * sc;
      fig.rotation.z = Math.sin(t * 1.2 + ph) * 0.02;
      if (hold) { armL.rotation.set(-1.25, 0, -0.32); armR.rotation.set(-1.25, 0, 0.32); return; } // her hands are full
      const lz = 0.12 + cheerK * (2.6 + 0.22 * Math.sin(t * 13)), rz = -0.12 - cheerK * (2.6 + 0.22 * Math.sin(t * 13 + 1.3)) - waveK * (1 - cheerK) * (2.4 + 0.38 * Math.sin(t * 11));
      armL.rotation.set(Math.sin(t * 1.3 + ph) * 0.06, 0, lz); armR.rotation.set(-Math.sin(t * 1.3 + ph) * 0.06, 0, rz);
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     the river: the wooden bridge, a boat, the windmill
     ===================================================================================== */
  /* a wooden bridge she rides over: it runs along z from −span / 2 to span / 2 (opts.span, 46), opts.w wide (8.6) between
     its rails, flat. Its deck is at opts.y above the origin (0 = level with the road; the origin is at road height, the
     piles go opts.depth (3) down into the water). opts.deck: false = no planks (the road of the world is the deck).
     Flower boxes hang on the rails. userData.deckY = the height of the planks */
  MAKERS.bridge = function (grp, u, o) {
    const span = o.span || 46, w = o.w || 8.6, y = o.y || 0, depth = o.depth === undefined ? 3 : o.depth, deck = o.deck !== false;
    solid(grp, 'bridge' + span + '_' + w + '_' + y + '_' + depth + (deck ? 'd' : ''), () => {
      const parts = [], N = Math.max(4, Math.round(span / 2.9)), Lb = span / N;
      if (deck) for (let i = 0, n = Math.round(span / 0.92); i < n; i++) { const z = -span / 2 + (i + 0.5) * (span / n); parts.push(flat(i % 3 === 0 ? WOOD_L : i % 3 === 1 ? WOOD : '#d2a47a', [-w / 2, y + 0.04, z + span / n / 2 - 0.02], [w / 2, y + 0.04, z + span / n / 2 - 0.02], [w / 2, y + 0.04, z - span / n / 2 + 0.02], [-w / 2, y + 0.04, z - span / n / 2 + 0.02])); }
      [-1, 1].forEach((sd) => {
        const x = sd * (w / 2 + 0.1);
        parts.push(gb(WOOD_D, x, y - 0.14, 0, 0.3, 0.32, span + 0.3), gb(WOOD_D, x, y + 1.12, 0, 0.14, 0.12, span + 0.2), gb(WOOD, x, y + 0.62, 0, 0.08, 0.1, span));
        for (let i = 0; i <= N; i++) {
          const z = -span / 2 + i * Lb;
          parts.push(gb(WOOD, x, y + 0.6, z, 0.18, 1.3, 0.18), gb(WOOD_L, x, y + 1.28, z, 0.26, 0.07, 0.26));
          if (i === N) break;
          parts.push(tube(WOOD_L, [x, y + 0.14, z + 0.1], [x, y + 1.06, z + Lb - 0.1], 0.04, 0.04, 4), tube(WOOD_L, [x, y + 1.06, z + 0.1], [x, y + 0.14, z + Lb - 0.1], 0.04, 0.04, 4));
          if (i % 2 === 0) { // a box of red and yellow flowers on the rail
            const zc = z + Lb / 2, xo = x + sd * -0.22;
            parts.push(gb('#e58a5c', xo, y + 1.05, zc, 0.24, 0.2, 1.0));
            for (let k = 0; k < 4; k++) parts.push(go(k % 2 ? '#ff5a6a' : '#ffd54d', xo, y + 1.24, zc - 0.36 + k * 0.24, 0.13, 0.1, 0.13), go('#74c56a', xo + sd * -0.08, y + 1.16, zc - 0.24 + k * 0.24, 0.1, 0.07, 0.1));
          }
        }
      });
      const piers = Math.max(1, Math.round(span / 8) - 1); // pairs of piles in the water, a beam across each pair
      for (let i = 0; i <= piers + 1; i++) {
        const z = -span / 2 + (i * span) / (piers + 1);
        [-1, 1].forEach((sd) => parts.push(gcyl(WOOD_D, sd * (w / 2 - 0.4), y - depth / 2 - 0.1, z, 0.2, 0.24, depth + 0.4, 6), gcyl('#eaf8ff', sd * (w / 2 - 0.4), y - depth + 0.42, z, 0.34, 0.34, 0.05, 8)));
        parts.push(gb(WOOD_D, 0, y - 0.38, z, w + 0.5, 0.26, 0.3));
      }
      return parts;
    });
    u.r = span / 2; u.h = y + 1.4; u.span = span; u.w = w; u.deckY = y + 0.04;
  };
  /* a rowing boat tied up at the bank, 3.4 m: it rocks on the water. The origin is on the water */
  MAKERS.rowboat = function (grp, u, o, rnd, seed) {
    const v = seed % 4, col = ['#5aa9ff', '#ff8fa0', '#7fcf9a', '#ffd54d'][v], rock = new T.Group();
    grp.add(rock);
    solid(rock, 'rowboat' + v, () => {
      const hull = K.g(new T.SphereGeometry(1, 10, 5, 0, TAU, PI / 2, PI / 2), WOOD, 0, 0.36, 0, 0, 0, 0, 0.62, 0.5, 1.7, true), inner = K.g(new T.SphereGeometry(1, 10, 4, 0, TAU, PI / 2, PI / 2), WOOD_L, 0, 0.37, 0, 0, 0, 0, 0.54, 0.4, 1.56, true);
      paintWhere(hull, (x, y) => (y > 0.24 ? col : null));
      inner.index = null; { const p = inner.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)], b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i, b[0], b[1], b[2]); p.setXYZ(i + 1, a[0], a[1], a[2]); } inner.computeVertexNormals(); } // seen from inside
      return [hull, inner, K.g(new T.TorusGeometry(1, 0.05, 4, 14), WHITE, 0, 0.37, 0, PI / 2, 0, 0, 0.61, 1.69, 1),
        gb(WOOD_L, 0, 0.3, 0.45, 1.04, 0.05, 0.26), gb(WOOD_L, 0, 0.3, -0.55, 0.98, 0.05, 0.26),
        tube(WOOD_L, [0.5, 0.42, 0.1], [0.95, 0.3, -1.2], 0.025, 0.025, 4), gb(WOOD_L, 1.0, 0.28, -1.38, 0.16, 0.03, 0.4, 0, -0.34, 0), tube(WOOD_L, [-0.5, 0.42, 0.1], [-0.3, 0.44, -1.25], 0.025, 0.025, 4), gb(WOOD_L, -0.27, 0.44, -1.42, 0.16, 0.03, 0.4, 0, 0.15, 0)];
    });
    u.r = 1.7; u.h = 0.6;
    const ph = seed * 1.7;
    u.update = function (dt, t) { rock.rotation.z = Math.sin(t * 1.2 + ph) * 0.05; rock.rotation.x = Math.cos(t * 0.9 + ph) * 0.025; rock.position.y = Math.sin(t * 1.5 + ph) * 0.03 - 0.08; };
  };
  /* a wooden windmill on its hill, 8.5 m to the roof, sails 4.8 m long that turn (userData.spin, radians a second).
     Its sails look along +Z */
  MAKERS.windmill = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o), all = new T.Group(), HB = 6.4, hubY = 5.5, hubZ = 1.95, Ls = 4.8;
    all.scale.setScalar(sc); grp.add(all);
    const body = ['#c9976b', '#d3a47a', '#bf8c62'][v], roofC = ['#a9604a', '#8f6a55', '#b5704f'][v];
    solid(all, 'mill' + v, () => {
      const parts = [gcyl(STONE, 0, 0.3, 0, 2.5, 2.75, 0.6, 8), frustum(body, 0.5, HB, 3.3, 3.3, 2.5, 2.5)];
      for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) { // the boards of its walls
        const k = (i + 0.5) / 4 - 0.5, b = [k * 3.3, 0.52, 1.66], t2 = [k * 2.5, HB - 0.02, 1.26];
        parts.push(...xf([tube(i % 2 ? WOOD_D : WOOD_L, b, t2, 0.05, 0.04, 4)], 0, 0, 0, 0, (f * PI) / 2));
      }
      parts.push(frustum(roofC, HB - 0.05, HB + 0.5, 3.3, 3.3, 3.0, 3.0), frustum(roofC, HB + 0.45, HB + 2.1, 3.1, 3.1, 0.3, 0.3), gs('#ffd54d', 0, HB + 2.2, 0, 0.14, 0.14, 0.14, 6, 4));
      parts.push(gb(WOOD_D, 0, 1.55, 1.58, 1.0, 1.9, 0.08, -0.06), gb(WOOD_L, 0, 1.55, 1.63, 0.8, 1.7, 0.05, -0.06), gs('#ffd54d', 0.28, 1.5, 1.67, 0.04, 0.04, 0.03, 5, 3), gb(STONE, 0, 0.66, 2.0, 1.3, 0.2, 0.7));
      parts.push(gb(WHITE, 0, 3.6, 1.42, 0.8, 0.8, 0.08, -0.06), gb(GLASS, 0, 3.6, 1.45, 0.62, 0.62, 0.08, -0.06), gb(WHITE, 0, 3.6, 1.48, 0.05, 0.62, 0.05, -0.06), gb(WHITE, 0, 3.6, 1.48, 0.62, 0.05, 0.05, -0.06));
      parts.push(gcyl(WOOD_D, 0, hubY, hubZ - 0.4, 0.16, 0.2, 0.9, 7, PI / 2), tube(WOOD_D, [0, 4.6, -1.3], [0, 0.3, -4.2], 0.1, 0.08, 5), tube(WOOD_D, [0.5, 0.0, -4.2], [-0.5, 0.0, -4.2], 0.08, 0.08, 5));
      return parts;
    });
    const sails = new T.Mesh(geo('millSails', () => {
      let parts = [gcyl(WOOD_D, 0, 0, 0, 0.24, 0.24, 0.3, 8, PI / 2), gs('#ffd54d', 0, 0, 0.17, 0.12, 0.12, 0.08, 6, 4)];
      for (let i = 0; i < 4; i++) {
        const one = [gb(WOOD_D, 0, Ls / 2, 0, 0.13, Ls, 0.1), gb(WOOD_L, 0.95, Ls * 0.6, 0, 0.06, Ls * 0.78, 0.05)];
        for (let k = 0; k < 7; k++) one.push(gb(WOOD_L, 0.48, 1.05 + k * 0.6, 0, 0.98, 0.05, 0.04));
        one.push(...flat2(CREAM, [0.08, 1.05, -0.03], [0.92, 1.05, -0.03], [0.92, Ls - 0.15, -0.03], [0.08, Ls - 0.15, -0.03]));
        parts = parts.concat(xf(one, 0, 0, 0, 0, 0, (i * PI) / 2));
      }
      return K.merge(parts);
    }), K.vmat());
    sails.position.set(0, hubY, hubZ + 0.1); all.add(sails);
    shadow(grp, 3.2 * sc, 3.2 * sc, 0.2);
    u.r = 2.8 * sc; u.h = (hubY + Ls + 0.2) * sc; u.spin = o.spin === undefined ? 0.55 : o.spin;
    sails.rotation.z = seed * 0.7;
    u.update = function (dt) { sails.rotation.z -= dt * u.spin; };
  };

  /* =====================================================================================
     the village green: the flower arch, the table with the round bread
     ===================================================================================== */
  /* the round festive bread, 0.62 m across: a plaited rim, flowers, leaves and little birds of dough, a sprig of red berries */
  function breadParts() {
    const CR = '#e8a85a', CR_L = '#f6cf86', CR_D = '#c98440';
    const parts = [gcyl(CR, 0, 0.09, 0, 0.3, 0.31, 0.18, 12), gs(CR, 0, 0.17, 0, 0.3, 0.1, 0.3, 12, 4), K.g(new T.TorusGeometry(0.27, 0.05, 5, 14), CR_D, 0, 0.2, 0, PI / 2)];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; parts.push(gs(CR_L, Math.cos(a) * 0.27, 0.23, Math.sin(a) * 0.27, 0.05, 0.03, 0.035, 5, 3, 0, 0, -a + 0.6)); } // the plait
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; parts.push(...xf([star(CR_L, 0, 0, 0, 0.055, 0.028, 5)], Math.cos(a) * 0.14, 0.275 - 0.02, Math.sin(a) * 0.14, -PI / 2), go(CR_D, Math.cos(a) * 0.14, 0.265, Math.sin(a) * 0.14, 0.018)); }
    parts.push(...xf([star(CR_L, 0, 0, 0, 0.08, 0.04, 6)], 0, 0.285, 0, -PI / 2), go(CR_D, 0, 0.29, 0, 0.026));
    [[0.07, 0.02], [0.1, -0.03], [0.05, -0.05], [0.12, 0.03]].forEach(([x, z]) => parts.push(go(CHERRY, x, 0.3, z + 0.06, 0.022))); // a sprig of red berries
    return parts;
  }
  /* a table on the green, 2.4 m long: an embroidered cloth, the round bread, a jug of sunflowers, a bowl of cherries */
  MAKERS.table = function (grp, u, o, rnd, seed) {
    solid(grp, 'table', () => {
      const parts = [gb(WOOD, 0, 0.84, 0, 2.4, 0.08, 1.0), ...[[-1.05, -0.38], [1.05, -0.38], [-1.05, 0.38], [1.05, 0.38]].map(([x, z]) => gb(WOOD_D, x, 0.4, z, 0.1, 0.8, 0.1))];
      // the cloth: white, its two ends hang down with red patterns
      parts.push(gb(WHITE, 0, 0.89, 0, 2.5, 0.02, 0.62), gb(WHITE, -1.26, 0.62, 0, 0.02, 0.56, 0.62), gb(WHITE, 1.26, 0.62, 0, 0.02, 0.56, 0.62));
      [-1, 1].forEach((s) => { [0.4, 0.52, 0.76].forEach((yy, i) => parts.push(gb(i === 1 ? EMB_D : EMB, s * 1.275, yy, 0, 0.012, i === 1 ? 0.03 : 0.07, 0.62))); for (let k = 0; k < 5; k++) parts.push(...xf([star(EMB, 0, 0, 0, 0.045, 0.02, 4, PI / 4)], s * 1.275, 0.64, -0.24 + k * 0.12, 0, s * PI / 2)); });
      [-1, 1].forEach((s) => { parts.push(gb(EMB, 0, 0.901, s * 0.27, 2.5, 0.006, 0.05)); for (let k = 0; k < 9; k++) parts.push(...xf([star(k % 2 ? EMB_D : EMB, 0, 0, 0, 0.04, 0.018, 4, PI / 4)], -1.0 + k * 0.25, 0.903, s * 0.19, -PI / 2)); });
      parts.push(...xf(breadParts(), 0, 0.9, 0));
      // a jug with three sunflowers, a bowl of cherries
      parts.push(gs(CLAY[0], -0.78, 1.06, -0.05, 0.13, 0.16, 0.13, 8, 5), gcyl(CLAY[1], -0.78, 1.24, -0.05, 0.085, 0.07, 0.1, 7), gcyl('#fff0c8', -0.78, 1.06, -0.05, 0.133, 0.133, 0.04, 8, 0, 0, 0, true));
      [[-0.1, 0.3, -0.3], [0.08, 0.42, 0.25], [0.02, 0.36, 0]].forEach(([dx, hh, rz], i) => parts.push(tube(STEM, [-0.78, 1.26, -0.05], [-0.78 + dx, 1.26 + hh, -0.05 + (i - 1) * 0.06], 0.012, 0.012, 3), ...xf(sunHead(0.07, false, 9), -0.78 + dx, 1.3 + hh, 0.0 + (i - 1) * 0.06, -0.3, 0, rz)));
      parts.push(K.g(new T.SphereGeometry(1, 9, 4, 0, TAU, PI / 2, PI / 2), '#7fb0e8', 0.8, 1.02, 0.02, 0, 0, 0, 0.18, 0.12, 0.18), gcyl(WHITE, 0.8, 1.02, 0.02, 0.185, 0.185, 0.02, 9, 0, 0, 0, true));
      for (let k = 0; k < 9; k++) { const a = k * 2.4, r = k < 6 ? 0.1 : 0.03; parts.push(go(k % 2 ? CHERRY : CHERRY_D, 0.8 + Math.cos(a) * r, k < 6 ? 1.03 : 1.07, 0.02 + Math.sin(a) * r, 0.042)); }
      return parts;
    }, twoSided());
    shadow(grp, 1.5, 0.8, 0.2);
    u.r = 1.3; u.h = 1.7;
  };
  /* the big arch of flowers over the way onto the village green. opts.width = the clear way between its posts (9.6),
     opts.height (4.6). opts.text / opts.backText: banners hang under it, as on the game's balloon arch (the words read
     from +Z: turn the group so +Z looks at the arriving rider). userData.inner / .clear as on that arch */
  MAKERS.flowerarch = function (grp, u, o, rnd, seed) {
    const Wd = Math.max(8, o.width || 9.6), H = o.height || 4.6, A = Wd / 2 + 0.6, B = H + 0.6, N = 26;
    solid(grp, 'farch' + Wd + '_' + H, () => {
      const q = K.rng(909), parts = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * PI, cx = -Math.cos(a) * A, cy = Math.sin(a) * B + 0.3, nx = -Math.cos(a), ny = Math.sin(a);
        parts.push(gi(LEAF[i % 4], cx, cy, 0, 0.56, 0.5, 0.56, 0, i)); // the green it is tied of
        for (let j = 0; j < 4; j++) {
          const ang = (j / 4) * TAU + i * 0.9, off = 0.48, s = 0.24 + q() * 0.08, col = FLOWERS[(i * 2 + j * 3) % FLOWERS.length];
          const x = cx + nx * Math.cos(ang) * off, y = cy + ny * Math.cos(ang) * off, z = Math.sin(ang) * off;
          parts.push(gi(col, x, y, z, s, s, s, 0, i + j), go(col === '#ffd54d' ? '#ff9d4d' : '#ffe680', x + nx * Math.cos(ang) * s * 0.75, y + ny * Math.cos(ang) * s * 0.75, z + Math.sin(ang) * s * 0.75, s * 0.42));
        }
      }
      // a sunflower at each foot and a big one on top; ribbons down from the top
      [-1, 1].forEach((sd) => parts.push(...xf(sunHead(0.3, false, 11), sd * A, 0.95, 0.45, -0.1), ...xf(sunHead(0.3, false, 11), sd * A, 0.95, -0.45, -0.1, PI)));
      parts.push(...xf(sunHead(0.42, false, 13), 0, B + 0.75, 0.42, -0.1), ...xf(sunHead(0.42, false, 13), 0, B + 0.75, -0.42, -0.1, PI), gcyl(STEM, 0, B + 0.45, 0, 0.07, 0.07, 0.5, 5));
      ['#ff5a6a', '#ffd54d', '#5aa9ff', '#7fcf9a', '#ff8fc0', '#b99cff', '#ffffff', '#ff9d4d'].forEach((c, i) => {
        const sd = i % 2 ? 1 : -1, x0 = sd * (A * 0.5 + (i >> 1) * A * 0.11), y0 = Math.sin(Math.acos(Math.min(1, Math.abs(x0) / A))) * B, L = 1.5 + (i % 3) * 0.35, w = 0.09;
        const pt = (k) => [x0 + Math.sin(k * 4 + i) * 0.1, y0 - L * k, Math.sin(k * 5 + i * 2) * 0.16];
        for (let k = 0; k < 4; k++) { const p = pt(k / 4), p2 = pt((k + 1) / 4); parts.push(flat(c, [p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [p2[0] + w, p2[1], p2[2]], [p2[0] - w, p2[1], p2[2]])); }
      });
      parts.push(gcyl(WOOD, -A, 0.25, 0, 0.36, 0.42, 0.5, 8), gcyl(WOOD, A, 0.25, 0, 0.36, 0.42, 0.5, 8));
      return parts;
    }, twoSided());
    const text = o.text;
    let banner = null;
    if (text) { // two plates back to back, so the words read properly from both sides
      const plate = (txt, back) => { const b = K.sign(txt, { h: 0.95, bg: '#ffffff', fg: '#e23b6e', border: '#ffd54d', pad: 0.55 }); const maxW = A * 1.2; if (b.userData.w > maxW) b.scale.setScalar(maxW / b.userData.w); if (back) b.rotation.y = PI; return b; };
      banner = new T.Group();
      banner.add(plate(text, false), plate(o.backText || text, true));
      banner.children[0].position.z = 0.012; banner.children[1].position.z = -0.012;
      banner.position.set(0, H - 0.75, 0);
      grp.add(banner);
    }
    shadow(grp, 0.8, 0.8, 0.22).position.x = -A;
    shadow(grp, 0.8, 0.8, 0.22).position.x = A;
    u.r = Wd / 2; u.h = B + 1.4; u.inner = Wd; u.clear = H - 1.3;
    u.update = function (dt, t) { if (banner) banner.rotation.x = Math.sin(t * 1.3) * 0.05; };
  };

  /* =====================================================================================
     the little airfield where the ride begins
     ===================================================================================== */
  /* the blue and yellow flag on its pole (opts.h, 5.2 m): it waves (one mesh that morphs) */
  function flagParts(H, w, hh, phase) {
    const parts = [gcyl('#e9edf2', 0, H / 2, 0, 0.035, 0.05, H, 6), gs('#ffd54d', 0, H + 0.04, 0, 0.07, 0.07, 0.07, 6, 4)];
    const N = 6, pt = (i, top) => { const k = i / N; return [0.04 + k * w, H - 0.1 - (top ? 0 : hh) - k * k * 0.12, Math.sin(k * 5 + phase) * 0.16 * k]; };
    for (let i = 0; i < N; i++) [[FLAG_B, 0, 0.5], [FLAG_Y, 0.5, 1]].forEach(([c, a, b]) => {
      const mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
      const t0 = pt(i, true), b0 = pt(i, false), t1 = pt(i + 1, true), b1 = pt(i + 1, false);
      parts.push(...flat2(c, mix(t0, b0, b), mix(t1, b1, b), mix(t1, b1, a), mix(t0, b0, a)));
    });
    return parts;
  }
  MAKERS.flag = function (grp, u, o, rnd, seed) {
    const H = o.h || 5.2, w = o.w || 1.9, ph = seed * 1.1;
    const m = morph('flag' + H + '_' + w, [() => flagParts(H, w, w * 0.62, 0), () => flagParts(H, w, w * 0.62, 2.1), () => flagParts(H, w, w * 0.62, 4.2)]);
    grp.add(m);
    u.r = 0.3; u.h = H + 0.15;
    u.update = function (dt, t) { // the wave runs along the cloth: three poses, one after the other
      const k = ((t * 1.25 + ph) % 3 + 3) % 3, inf = m.morphTargetInfluences, w0 = Math.max(0, 1 - Math.min(k, 3 - k)), w1 = Math.max(0, 1 - Math.abs(k - 1)), w2 = Math.max(0, 1 - Math.abs(k - 2));
      inf[0] = w1; inf[1] = w2; void w0;
    };
  };
  /* a small plane on the grass, 7 m long: white with a blue and a yellow stripe */
  function planeParts() {
    const parts = [sweep([[0, 1.25, 3.1], [0, 1.3, 1.6], [0, 1.3, -0.6], [0, 1.45, -3.2]], [0.3, 0.72, 0.62, 0.16], (uu, a) => (Math.sin(a) < -0.5 ? FLAG_B : Math.sin(a) < -0.2 ? FLAG_Y : WHITE), 9, 4)];
    parts.push(gb(WHITE, 0, 1.95, 0.6, 7.6, 0.12, 1.3), gb(FLAG_B, 3.6, 1.95, 0.6, 0.5, 0.13, 1.32), gb(FLAG_B, -3.6, 1.95, 0.6, 0.5, 0.13, 1.32), gb(WHITE, 0, 1.55, -3.0, 2.6, 0.08, 0.7), frustum(FLAG_Y, 1.5, 2.6, 0.1, 0.9, 0.08, 0.45, 0, -3.1));
    parts.push(gb('#9fd0ea', 0, 1.68, 1.5, 1.0, 0.36, 0.9), gb('#9fd0ea', 0, 1.62, 0.2, 1.3, 0.3, 0.9), tube('#b9c2cc', [0.5, 1.9, 0.6], [0.62, 1.4, 0.6], 0.03, 0.03, 4), tube('#b9c2cc', [-0.5, 1.9, 0.6], [-0.62, 1.4, 0.6], 0.03, 0.03, 4));
    parts.push(gs('#ff6b6b', 0, 1.25, 3.3, 0.16, 0.16, 0.2, 7, 4), gb('#3a3550', 0, 1.25, 3.42, 1.9, 0.14, 0.04, 0, 0, 0.5));
    [[0.85, 0.9], [-0.85, 0.9]].forEach(([x, z]) => parts.push(tube('#b9c2cc', [x * 0.6, 0.9, z], [x, 0.3, z], 0.04, 0.04, 4), gcyl('#3c3f4a', x, 0.3, z, 0.3, 0.3, 0.16, 10, 0, 0, PI / 2)));
    parts.push(gcyl('#3c3f4a', 0, 0.2, -2.8, 0.2, 0.2, 0.12, 8, 0, 0, PI / 2), tube('#b9c2cc', [0, 1.2, -2.8], [0, 0.2, -2.8], 0.03, 0.03, 4));
    return parts;
  }
  /* the gate of a little country airfield, where she comes out with her bike: two posts and a beam with the words of
     welcome (opts.text; they read from +Z: turn the group so +Z looks at her), flags, a windsock, a trolley of
     suitcases, and the small plane she came in (opts.plane: false = none). opts.width = the way between the posts (9.6) */
  MAKERS.airgate = function (grp, u, o, rnd, seed) {
    const Wd = o.width || 9.6, A = Wd / 2 + 0.3, H = 4.3, text = o.text === undefined ? 'ברוכה הבאה לאוקראינה!' : o.text;
    solid(grp, 'airgate' + Wd + (o.plane === false ? '' : 'p'), () => {
      const parts = [];
      [-1, 1].forEach((sd) => {
        parts.push(gcyl(WHITE, sd * A, H / 2, 0, 0.26, 0.3, H, 8), gcyl(FLAG_B, sd * A, 0.3, 0, 0.36, 0.4, 0.6, 8), gcyl(FLAG_Y, sd * A, 0.75, 0, 0.31, 0.31, 0.2, 8), gcyl(FLAG_B, sd * A, H - 0.3, 0, 0.29, 0.29, 0.2, 8));
        // a little flag on each post
        parts.push(gcyl('#e9edf2', sd * A, H + 1.6, 0, 0.03, 0.03, 1.5, 5), ...flat2(FLAG_B, [sd * A, H + 2.3, 0], [sd * A + 1.0, H + 2.24, 0.08], [sd * A + 1.0, H + 1.94, 0.1], [sd * A, H + 2.0, 0]), ...flat2(FLAG_Y, [sd * A, H + 2.0, 0], [sd * A + 1.0, H + 1.94, 0.1], [sd * A + 1.0, H + 1.64, 0.06], [sd * A, H + 1.7, 0]));
      });
      parts.push(gb(WHITE, 0, H + 0.45, 0, Wd + 1.6, 1.1, 0.5), gb(FLAG_B, 0, H + 1.03, 0, Wd + 1.9, 0.1, 0.62), gb(FLAG_Y, 0, H - 0.12, 0, Wd + 1.6, 0.08, 0.54));
      parts.push(gcyl(WHITE, 0, H + 1.12, 0, 0.05, 0.07, 0.3, 5));
      // the hut of the airfield, behind the left post; the trolley with her suitcases
      parts.push(gb(WALL, -A - 4.4, 1.5, -2.6, 4.6, 3.0, 3.6), frustum(FLAG_B, 3.0, 3.9, 5.2, 4.2, 4.2, 0.4, -A - 4.4, -2.6), gb(GLASS, -A - 5.2, 1.8, -0.78, 1.4, 1.0, 0.06), gb(FLAG_Y, -A - 3.2, 1.1, -0.78, 0.95, 2.0, 0.06), gb(WHITE, -A - 5.2, 1.8, -0.76, 0.06, 1.0, 0.06));
      parts.push(gb('#b9c2cc', A + 2.2, 0.36, 1.2, 1.5, 0.08, 0.9), ...[[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]].map(([x, z]) => gcyl('#3c3f4a', A + 2.2 + x, 0.14, 1.2 + z, 0.14, 0.14, 0.08, 8, 0, 0, PI / 2)), tube('#b9c2cc', [A + 2.95, 0.4, 1.2], [A + 3.2, 1.1, 1.2], 0.03, 0.03, 4),
        gb('#ff8fc0', A + 1.9, 0.68, 1.15, 0.7, 0.56, 0.5), gb('#7de3e0', A + 2.6, 0.6, 1.3, 0.5, 0.4, 0.6), gb('#ffd54d', A + 2.1, 1.1, 1.2, 0.56, 0.28, 0.44, 0, 0.3), gb(WHITE, A + 1.9, 0.68, 1.41, 0.2, 0.08, 0.02));
      if (o.plane !== false) parts.push(...xf(planeParts(), A + 9.5, 0, -7.5, 0, -0.9));
      return parts;
    }, twoSided());
    if (text) { // the words of welcome, on the side she comes from
      const b = K.sign(text, { h: 0.86, bg: '#ffffff', fg: '#2f6fd6', pad: 0.4, radius: 0.2 });
      if (b.userData.w > Wd + 0.8) b.scale.setScalar((Wd + 0.8) / b.userData.w);
      b.position.set(0, H + 0.45, 0.262);
      grp.add(b);
    }
    // the windsock on its pole: it swings in the wind
    const sock = new T.Mesh(geo('windsock', () => {
      const parts = [];
      for (let i = 0; i < 5; i++) parts.push(K.g(new T.CylinderGeometry(0.3 - (i + 1) * 0.045, 0.3 - i * 0.045, 0.42, 8, 1, true), i % 2 ? WHITE : '#ff8a3d', 0, 0, 0.25 + i * 0.42, PI / 2));
      return K.merge(parts);
    }), twoSided());
    sock.position.set(-A - 9.5, 5.0, 2.0); grp.add(sock);
    solid(grp, 'sockPole', () => [gcyl('#e9edf2', -A - 9.5, 2.5, 2.0, 0.05, 0.07, 5.0, 6), K.g(new T.TorusGeometry(0.3, 0.025, 4, 10), '#e9edf2', -A - 9.5, 5.0, 2.05)]);
    shadow(grp, 0.7, 0.7, 0.2).position.x = -A;
    shadow(grp, 0.7, 0.7, 0.2).position.x = A;
    // a tiny plane on a stick over the middle of the beam: it loops the loop as she rides through
    const loop = new T.Group(), tiny = new T.Mesh(geo('tinyPlane', () => K.merge(xf([gs(WHITE, 0, 0, 0, 0.2, 0.2, 0.7, 8, 5), gb(FLAG_B, 0, 0.02, 0.1, 1.7, 0.05, 0.36), gb(FLAG_Y, 0, 0.2, -0.55, 0.05, 0.36, 0.26), gb(FLAG_B, 0, 0.04, -0.55, 0.66, 0.04, 0.2), gs('#ff6b6b', 0, 0, 0.7, 0.07, 0.07, 0.08, 5, 3)], 0, 0, 0, -0.15, PI / 2, 0, 0.9))), K.vmat());
    loop.position.set(0, H + 1.5, 0); loop.add(tiny); grp.add(loop);
    u.r = Wd / 2; u.h = H + 2.4; u.inner = Wd; u.clear = H - 0.2;
    let pt = -1;
    /* pass(): she rode through (the kit calls it on a gate) */
    u.pass = function () { if (pt < 0) pt = 0; u.passed = true; };
    u.update = function (dt, t) {
      sock.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.3; sock.rotation.x = 0.16 + Math.sin(t * 2.3) * 0.06;
      if (pt < 0) return;
      pt += dt;
      const k = Math.min(1, pt / 1.4), a = TAU * (1 - (1 - k) * (1 - k)); // round a circle of 0.9 m over the beam, nose first
      tiny.position.set(Math.sin(a) * 0.9, (1 - Math.cos(a)) * 0.9, 0); tiny.rotation.z = a;
      if (k >= 1) { pt = -1; tiny.position.set(0, 0, 0); tiny.rotation.z = 0; }
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant; opts.size: 's' | 'm' | 'l' | 'xl' | a number
     ---------------------------------------------------------------------------------
     sunflower            face(x, z), turn(rad), rest(), look(x, y, z) + hello() (it follows her a few seconds);
                          opts.face (false = no smile). The field itself: lite('sunflower')
     wreath               the treasure: collect() → userData.gone, reset(); opts.y; userData.value (5)
     stork                opts.mode 'stand' | 'fly' (opts.y, userData.flap); clap(secs), userData.clapping; opts.oneLeg
     storknest            opts.h, opts.pole (false: for a roof), opts.storks 0…2, opts.chicks; clap(secs); userData.storks, .top
     goose                mode('walk' | 'sit') + userData.speed (the game moves it across like a cat), turn(rad),
                          honk(secs), bump(); opts.goslings 0…5, opts.grey
     bees                 opts.n, opts.r, opts.y                    beehive   opts.n in a row
     haystack · bale · sheaf (opts.n 1 | 3)                          scenery of the fields
     strawbale · pumpkin  on the road: bump(side); a strawbale is userData.soft
     cherrytree · poplar · willow · mallow (opts.n)                  userData.crown = the radius of the leaves
     cottage              four variants; userData.w, .d, .chimney    fence   opts.len, opts.jugs, opts.end
     well                 the well with its sweep
     villager             wave(secs), cheer(on); opts.girl, opts.hold 'bread'
     bridge               opts.span (along z), opts.w, opts.y, opts.depth, opts.deck; userData.deckY
     rowboat              rocks on the water                         windmill   userData.spin
     flowerarch           opts.width, opts.height, opts.text, opts.backText; userData.inner, .clear
     table                the table with the round bread
     flag                 opts.h, opts.w                              airgate   opts.text, opts.width, opts.plane; pass()
     hello()              stork · storknest (clap) · goose (honk) · sunflower (turns to her): what the kit's actors call
                          when she rings
     ===================================================================================== */
  U.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'ukraine-' + kind;
    if (!f) { console.warn('rideScene.ukraine: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 131), seed);
    if (!u.update) u.update = NOOP;
    return grp;
  };
  U.KINDS = Object.keys(MAKERS);

  /* the model standing still, as one geometry in its own coordinates (shadows, glows and see-through parts are left out;
     a morphing animal is frozen in the pose it has at opts.t, after opts.act (the name of an action) was called) */
  U.still = function (kind, opts) {
    ready();
    const o = opts || {}, key = 'still|' + kind + '|' + JSON.stringify(o);
    return geo(key, () => {
      const grp = U.make(kind, o), list = [], u = grp.userData;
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
