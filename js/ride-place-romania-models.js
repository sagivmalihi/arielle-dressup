/* ride-place-romania-models.js — what she meets when she rides in Romania: sheep and the shepherd's dog in the
   Carpathian mountains, geese and a hay cart in a village of wooden houses, the tall carved wooden gates, painted
   eggs to collect, and the fairy-tale castle on its green hill. Needs THREE + ride-kit.js (loaded only when a ride
   starts). The ride itself is in ride-place-romania.js.

     const sheep = DU.rideScene.romania.make('sheep', { seed: 2 });   // a THREE.Group
     scene.add(sheep); … every frame: sheep.userData.update(dt, t);

   The conventions of ride-models.js: origin on the ground at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes on the ground), h (height), update(dt, t), …actions }.
   Geometry is cached per kind + variant. Models never move their own group.
   Everyone is round and smiling: big eyes with a sparkle, pink cheeks. See the table at the bottom.

     DU.rideScene.romania.still(kind, opts) → one BufferGeometry of the model standing still (a flock, a village) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const S = ((DU.rideScene = DU.rideScene || {}).romania = {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, UP, Va, Vb, Vd, Qa, Ea;
  let GEO = {}, MAT = {}, auto = 0;
  const NOOP = function () {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  function ready() {
    if (K && T === window.THREE) return;
    T = window.THREE; K = DU.rideKit;
    UP = new T.Vector3(0, 1, 0); Va = new T.Vector3(); Vb = new T.Vector3(); Vd = new T.Vector3(); Qa = new T.Quaternion(); Ea = new T.Euler();
  }
  S.resetModels = function () { GEO = {}; MAT = {}; };

  /* ---------- colours of the place ---------- */
  const INK = '#3b3560', BLUSH = '#ffb1c9', WHITE = '#ffffff', CREAM = '#fff6e6', GOLD = '#ffd35a';
  const WOOD = '#b98252', WOOD_D = '#8d5b37', WOOD_L = '#dcae7a', WOOD_G = '#c4a27e';   // oak, its shadow, carving, weathered fence
  const SHINGLE = ['#9a6448', '#82533c'], RED = ['#ea6352', '#d24f43'];                    // wooden shingles · the castle's red roofs
  const STONE = '#fbf3e3', STONE_D = '#eddcc0', STONE_G = '#cfc2a8';
  const LIME = ['#fbf6ec', '#cfe6f7', '#fff0c4'];                                          // the walls of the houses: white, sky blue, pale yellow
  const TRIM = '#3f7fc9', GLASS = '#9fd3ea';
  const FLOWER = ['#ff4f6a', '#ff8fc0', '#ff6b4a', '#ffffff', '#ffd54d'], LEAF = '#5cb86b', LEAF_D = '#3f9a5b';
  const HAY = '#f0cd72', HAY_D = '#d9ae4e', HAY_L = '#f8e3a6';
  const FLAG_RO = ['#002b7f', '#fcd116', '#ce1126'];

  /* ---------- small helpers ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  const mk = (key, parts, mat) => new T.Mesh(geo(key, () => K.merge(parts())), mat || K.vmat());
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const gb = (w, h, d, col, x, y, z, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gc = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  /* an ellipsoid, turned by rotX / rotZ after it is stretched */
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6, rotX = 0, rotZ = 0) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, rotX, 0, rotZ, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  /* a faceted blob (leaves, flowers, tufts) */
  const gi = (r, col, x, y, z, sx = 1, sy = 1, sz = 1, det = 0) => K.g(new T.IcosahedronGeometry(r, det), col, x, y, z, 0, 0, 0, sx, sy, sz, true);
  const gcone = (col, x, y, z, r, h, seg, rx, ry, rz) => K.g(new T.ConeGeometry(r, h, seg || 6), col, x, y, z, rx || 0, ry || 0, rz || 0);
  /* a wheel-like disc whose axis is X */
  const disc = (r, w, seg, col, x, y, z) => K.g(new T.CylinderGeometry(r, r, w, seg), col, x, y, z, 0, 0, PI / 2);
  /* a rod from p1 to p2 (radius r at p1, r2 at p2) */
  function tube(p1, p2, r, col, seg, r2) {
    Va.set(p1[0], p1[1], p1[2]); Vb.set(p2[0], p2[1], p2[2]); Vd.subVectors(Vb, Va);
    const len = Vd.length(); Vd.normalize(); Qa.setFromUnitVectors(UP, Vd); Ea.setFromQuaternion(Qa);
    return K.g(new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 5), col, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2, Ea.x, Ea.y, Ea.z);
  }
  /* flat faces from corner points, counter-clockwise seen from outside: 3 points = a triangle, 4 = a quad */
  function face(col, ...p) {
    const v = p.length === 4 ? [p[0], p[1], p[2], p[0], p[2], p[3]] : p, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([].concat(...v), 3));
    g.computeVertexNormals();
    return K.paint(g, col);
  }
  /* a soft tapering tube through points (a neck, a tail, a rope). rads: one radius per point */
  function sweep(pts, rads, col, seg = 7, sub = 4) {
    const Q = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    const curve = new T.CatmullRomCurve3(Q, false, 'centripetal');
    const n = (Q.length - 1) * sub, rings = [], c = new T.Color();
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
    for (let j = 0; j < seg; j++) { put(rings[0], j + 1); put(rings[0], j); put(rings[0], j, -1); put(rings[n], j); put(rings[n], j + 1); put(rings[n], j, 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
    return g;
  }
  /* recolour the triangles whose centre fn(x, y, z, index) gives a colour for (null = keep) */
  function paintWhere(g, fn) {
    const c = new T.Color(), a = g.attributes.color.array, p = g.attributes.position.array;
    for (let f = 0; f < p.length / 9; f++) {
      const i = f * 9, col = fn((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3, f);
      if (!col) continue;
      c.set(col);
      for (let k = 0; k < 3; k++) { a[i + k * 3] = c.r; a[i + k * 3 + 1] = c.g; a[i + k * 3 + 2] = c.b; }
    }
    return g;
  }
  /* a flat shape lying on the ground at height y (the shape's y becomes −z) */
  const lying = (shape, col, y, x, z) => { const g = new T.ShapeGeometry(shape, 6); g.rotateX(-PI / 2); return K.g(g, col, x || 0, y, z || 0); };
  function rrect(x0, y0, x1, y1, r) {
    const s = new T.Shape();
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  }
  /* the outline of a wall with a round-topped way through it, as one shape in x/y: the way is x0…x1 wide, straight up to
     `spring`, then half an ellipse up to `top`; the wall is X0…X1 wide and from y0 up to Y1 */
  function archWall(X0, X1, y0, Y1, x0, x1, spring, top, n) {
    const s = new T.Shape(), cx = (x0 + x1) / 2, rx = (x1 - x0) / 2, ry = top - spring, pts = [[X0, y0], [x0, y0], [x0, spring]];
    for (let i = 1; i < n; i++) { const a = PI - (i / n) * PI; pts.push([cx + Math.cos(a) * rx, spring + Math.sin(a) * ry]); }
    pts.push([x1, spring], [x1, y0], [X1, y0], [X1, Y1], [X0, Y1]);
    const keep = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-6; }); // (no point twice in a row)
    keep.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    s.closePath();
    return s;
  }
  /* a triangle, turned so that it faces up */
  function upTri(col, a, b, c) {
    const e1x = b[0] - a[0], e1z = b[2] - a[2], e2x = c[0] - a[0], e2z = c[2] - a[2];
    return e1z * e2x - e1x * e2z > 0 ? face(col, a, b, c) : face(col, a, c, b);
  }
  /* a wall of depth d (along z, centred on z) from a shape in x/y, with holes cut through it */
  const slabOf = (shape, d, col, x, y, z, ry) => { const e = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 4 }); e.translate(0, 0, -d / 2); return K.g(e, col, x || 0, y || 0, z || 0, 0, ry || 0, 0, 1, 1, 1, true); };
  /* move parts that were built round the origin */
  const moved = (parts, x, y, z, ry) => parts.map((g) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; });
  function shadow(grp, rx, rz, x, z, op) { const b = K.blob(1, op === undefined ? 0.24 : op); b.scale.set(rx, rz === undefined ? rx : rz, 1); b.position.x = x || 0; b.position.z = z || 0; grp.add(b); return b; }
  const glowMat = (key, emissive, k) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(emissive), emissiveIntensity: k }));
  const twoSided = () => MAT.two || (MAT.two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  const groundMat = () => MAT.ground || (MAT.ground = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 }));
  const SIZES = { s: 0.7, m: 1, l: 1.3 };
  const sizeOf = (o, def) => (typeof o.size === 'number' ? o.size : SIZES[o.size] || def || 1);
  /* a part of a body that turns about a pivot: the geometry is drawn in body coordinates and stored moved by −pivot */
  function part(parent, key, build, pivot, mat) {
    const pv = pivot || [0, 0, 0];
    const g = geo(key, () => { const m = K.merge(build()); m.translate(-pv[0], -pv[1], -pv[2]); return m; });
    const m = new T.Mesh(g, mat || K.vmat());
    const pp = parent.userData.pivot || [0, 0, 0];
    m.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
    m.userData.pivot = pv;
    parent.add(m);
    return m;
  }
  /* a big friendly eye looking along +Z, turned by yaw towards its own side: white, a large dark pupil, a sparkle */
  function eye(x, y, z, r, yaw = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (f, up, side) => [x + s * f * r + c * side * r, y + up * r, z + c * f * r - s * side * r];
    const p = at(0.45, 0.02, 0), h = at(0.86, 0.32, -0.26 * Math.sign(x || 1));
    return [gs(WHITE, x, y, z, r, r * 1.08, r * 0.92, 7, 5), gs(INK, p[0], p[1], p[2], r * 0.7, r * 0.8, r * 0.62, 7, 5), gs(WHITE, h[0], h[1], h[2], r * 0.25, r * 0.25, r * 0.2, 4, 3)];
  }
  const cheek = (x, y, z, r, yaw = 0) => K.g(new T.SphereGeometry(1, 6, 4), BLUSH, x, y, z, 0, yaw, 0, r, r * 0.72, r * 0.35);
  const smile = (a, b, c, r = 0.012) => sweep([a, b, c], [r, r, r], INK, 4, 3);
  /* a damped wobble of `body` about its base. → step(dt). Adds u.bump(side). */
  function wobbler(u, body, o = {}) {
    let wt = -1, dir = 1;
    const amp = o.amp || 0.5, freq = o.freq || 13, dmp = o.damp || 4;
    u.bump = function (side) { wt = 0; dir = side < 0 ? -1 : side > 0 ? 1 : Math.random() < 0.5 ? -1 : 1; u.bumped = true; };
    return function (dt) {
      if (wt < 0) return;
      wt += dt;
      const k = Math.exp(-dmp * wt);
      body.rotation.z = dir * amp * k * Math.sin(wt * freq); body.rotation.x = -amp * 0.4 * k * Math.sin(wt * freq * 0.8 + 0.5);
      if (k < 0.012) { wt = -1; body.rotation.set(0, body.rotation.y, 0); }
    };
  }
  /* a treasure: it floats, turns and glows; collect() pops and fades it; reset() brings it back (like the stars of ride-models.js) */
  function collectible(grp, u, o, mesh, haloCol, size, seed) {
    const y0 = o.y === undefined ? 0.95 : o.y, ph = seed * 1.7, hs = size * 2.6;
    const inner = new T.Group();
    inner.position.y = y0;
    const tex = MAT.haloTex || (MAT.haloTex = K.canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }));
    const hl = new T.Sprite(MAT['halo' + haloCol] || (MAT['halo' + haloCol] = new T.SpriteMaterial({ map: tex, color: haloCol, transparent: true, opacity: 0.5, depthWrite: false })));
    hl.scale.set(hs, hs, 1);
    inner.add(hl, mesh);
    const sh = shadow(grp, size * 0.42, size * 0.42, 0, 0, 0.18);
    grp.add(inner);
    u.r = Math.round(size * 62) / 100; u.h = Math.round((y0 + size * 0.55) * 100) / 100; u.gone = false; u.value = o.value || 1;
    let ct = -1, own = false;
    const eachMat = (fn) => inner.traverse((c) => { if (c.material) fn(c); });
    u.collect = function () { if (ct >= 0 || u.gone) return; ct = 0; if (!own) { own = true; eachMat((c) => { c.material = c.material.clone(); c.material.transparent = true; }); } };
    u.reset = function () { ct = -1; u.gone = false; grp.visible = true; inner.scale.setScalar(1); if (own) eachMat((c) => { c.material.opacity = c.isSprite ? 0.5 : 1; }); sh.material.opacity = 0.18; };
    u.update = function (dt, t) {
      if (u.gone) return;
      if (ct < 0) { mesh.rotation.y = t * 2.4 + ph; inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07; hl.scale.setScalar(hs * (1 + 0.1 * Math.sin(t * 5 + ph))); return; }
      ct += dt;
      const k = Math.min(1, ct / 0.4), e = 1 - (1 - k) * (1 - k);
      mesh.rotation.y += dt * 24; inner.scale.setScalar(1 + 0.9 * e); inner.position.y = y0 + 0.8 * e;
      eachMat((c) => { c.material.opacity = (c.isSprite ? 0.5 : 1) * (1 - k * k); });
      sh.material.opacity = 0.18 * (1 - k);
      if (k >= 1) { u.gone = true; grp.visible = false; }
    };
  }
  /* what every animal does by itself: it breathes and blinks; walk(dt, speed) swings two pairs of legs;
     mode('walk' | 'sit') + userData.speed lets the game move it across the road like its cat; turn(rad) faces it
     another way inside its own group; hop() jumps once, cheer(on) keeps hopping. → step(dt, t) for the rest of update */
  function beast(grp, u, B, seed, sc) {
    const ph0 = seed * 1.3;
    let ph = ph0, amp = 0, walked = false, md = 'sit', hopT = -1, cheerOn = false;
    u.walk = function (dt, speed) { const s = Math.abs(speed || 0); ph += dt * s * (B.stride || 7); amp = damp(amp, Math.min(1, s / 0.8), 8, dt); walked = true; };
    u.speed = B.speed || 1.6;
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.turn = function (rad) { B.all.rotation.y = rad; };
    u.hop = function () { if (hopT < 0) hopT = 0; };
    u.cheer = function (on) { cheerOn = on !== false; if (cheerOn) u.hop(); };
    u.bump = function () { u.hop(); u.bumped = true; }; // nobody is hurt: it hops out of her way
    return function (dt, t) {
      if (md === 'walk') u.walk(dt, u.speed);
      if (!walked) amp = damp(amp, 0, 8, dt);
      walked = false;
      const sw = Math.sin(ph) * amp * (B.swing || 0.55);
      B.legs[0].rotation.x = sw; B.legs[1].rotation.x = -sw;
      let y = Math.abs(Math.cos(ph)) * 0.03 * amp, tuck = 0;
      if (hopT >= 0) {
        hopT += dt;
        const k = hopT / (B.hopT || 0.46);
        if (k >= 1) { hopT = cheerOn ? 0 : -1; } else { y += Math.sin(k * PI) * (B.hopH || 0.3); tuck = Math.sin(k * PI); }
      }
      if (tuck) { B.legs[0].rotation.x = -0.5 * tuck; B.legs[1].rotation.x = 0.5 * tuck; }
      B.all.position.y = y * sc;
      if (B.body) { const b = 1 + Math.sin(t * 1.9 + ph0) * 0.015 - tuck * 0.05; B.body.scale.set(1 / Math.sqrt(b), b, 1 / Math.sqrt(b)); }
      if (B.eyes) B.eyes.scale.y = (t * 0.29 + ph0 * 0.37) % 1 > 0.965 ? 0.12 : 1;
      return { amp, tuck, hopping: hopT >= 0 };
    };
  }

  const MAKERS = {};

  /* =====================================================================================
     the animals
     ===================================================================================== */
  const WOOL = ['#ffffff', '#fbf5ea', '#f5f0f6'], FACE = ['#f6e2d0', '#5d5266', '#f1d9c6'], LEGS = ['#6a5d70', '#4a4152', '#7a6c66'];
  /* a sheep: a round cloud of wool, 1 m long and 1.05 m to the top of its head at size 1. Seed 1 has a dark face.
     When it stands it grazes now and then (its head goes down to the grass). hop() · cheer(on) · walk · mode · turn */
  MAKERS.sheep = function (grp, u, o, rnd, seed) {
    const v = seed % 3, sc = sizeOf(o), W = WOOL[v], F = FACE[v], k = 'sheep' + v;
    if (o.lite) { // a sheep for a flock seen from the road: the same shape in about 400 triangles, standing still, one mesh
      const m = mk('sheepLite' + v, () => {
        const P = [gs(W, 0, 0.64, -0.02, 0.4, 0.34, 0.5, 8, 5)];
        [[0.22, 0.78, 0.18, 0.22], [-0.22, 0.78, 0.18, 0.22], [0.24, 0.74, -0.22, 0.22], [-0.24, 0.74, -0.22, 0.22], [0, 0.9, 0, 0.24], [0, 0.66, 0.38, 0.22]].forEach(([x, y, z, r]) => P.push(gs(W, x, y, z, r, r * 0.92, r, 6, 4)));
        P.push(gs(F, 0, 0.84, 0.58, 0.16, 0.18, 0.19, 7, 5), gs(W, 0, 0.99, 0.52, 0.15, 0.1, 0.14, 6, 4), gs(F, 0.2, 0.88, 0.52, 0.12, 0.035, 0.06, 5, 3, 0, -0.35), gs(F, -0.2, 0.88, 0.52, 0.12, 0.035, 0.06, 5, 3, 0, 0.35));
        P.push(gs(INK, 0.085, 0.875, 0.72, 0.035, 0.045, 0.03, 4, 3), gs(INK, -0.085, 0.875, 0.72, 0.035, 0.045, 0.03, 4, 3));
        [[0.16, 0.24], [-0.16, 0.24], [0.16, -0.25], [-0.16, -0.25]].forEach(([x, z]) => P.push(gc(0.05, 0.045, 0.46, 4, LEGS[v], x, 0.23, z)));
        return P;
      });
      m.scale.setScalar(sc); grp.add(m);
      u.r = 0.45 * sc; u.h = 1.08 * sc; u.size = sc;
      return;
    }
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const body = part(all, k + 'B', () => {
      const P = [gs(W, 0, 0.62, -0.02, 0.36, 0.3, 0.46, 10, 7)];
      [[0.22, 0.75, 0.2, 0.2], [-0.22, 0.75, 0.2, 0.2], [0.24, 0.72, -0.2, 0.21], [-0.24, 0.72, -0.2, 0.21], [0, 0.88, 0.04, 0.23], [0, 0.85, -0.26, 0.21],
        [0.3, 0.57, 0.04, 0.19], [-0.3, 0.57, 0.04, 0.19], [0, 0.62, -0.45, 0.2], [0, 0.66, 0.36, 0.21], [0.1, 0.9, 0.24, 0.16], [-0.12, 0.9, -0.12, 0.17], [0.27, 0.56, -0.28, 0.16], [-0.27, 0.56, -0.28, 0.16]]
        .forEach(([x, y, z, r], i) => P.push(gs(i % 3 ? W : tint(W, '#e9e0f2', 0.3), x, y, z, r, r * 0.92, r, 7, 5)));
      P.push(gs(W, 0, 0.76, -0.55, 0.09, 0.09, 0.08, 6, 4)); // its tail
      return P;
    }, [0, 0.45, 0]);
    const head = part(all, k + 'H', () => [
      gs(F, 0, 0.84, 0.56, 0.16, 0.18, 0.19, 9, 7),
      gs(tint(F, '#ffffff', 0.22), 0, 0.76, 0.68, 0.11, 0.09, 0.09, 8, 5),
      gs(W, 0, 0.99, 0.51, 0.15, 0.1, 0.14, 7, 5), gs(W, 0.09, 0.97, 0.6, 0.08, 0.07, 0.08, 6, 4), gs(W, -0.09, 0.97, 0.6, 0.08, 0.07, 0.08, 6, 4), // the curl of wool on its head
      gs(F, 0.2, 0.88, 0.5, 0.12, 0.035, 0.06, 6, 4, 0, -0.35), gs(F, -0.2, 0.88, 0.5, 0.12, 0.035, 0.06, 6, 4, 0, 0.35),
      gs(BLUSH, 0.2, 0.875, 0.515, 0.08, 0.02, 0.035, 5, 3, 0, -0.35), gs(BLUSH, -0.2, 0.875, 0.515, 0.08, 0.02, 0.035, 5, 3, 0, 0.35),
      gs(INK, 0, 0.79, 0.775, 0.026, 0.018, 0.012, 5, 3), smile([-0.04, 0.735, 0.765], [0, 0.72, 0.775], [0.04, 0.735, 0.765], 0.01),
      cheek(0.12, 0.79, 0.68, 0.04, 0.7), cheek(-0.12, 0.79, 0.68, 0.04, -0.7),
    ], [0, 0.8, 0.36]);
    const eyes = part(head, k + 'E', () => [...eye(0.085, 0.875, 0.695, 0.048, 0.5), ...eye(-0.085, 0.875, 0.695, 0.048, -0.5)], [0, 0.875, 0.7]);
    const leg = (x, z) => [gc(0.05, 0.045, 0.42, 6, LEGS[v], x, 0.25, z), gc(0.056, 0.06, 0.07, 6, '#3f3846', x, 0.035, z)];
    const legs = [part(all, k + 'LA', () => leg(0.16, 0.24).concat(leg(-0.16, -0.25)), [0, 0.46, 0]), part(all, k + 'LB', () => leg(-0.16, 0.24).concat(leg(0.16, -0.25)), [0, 0.46, 0])];
    shadow(grp, 0.42 * sc, 0.6 * sc, 0, 0, 0.22);
    u.r = 0.45 * sc; u.h = 1.08 * sc; u.size = sc;
    const step = beast(grp, u, { all, body, eyes, legs, speed: 1.5, stride: 8, hopH: 0.32 }, seed, sc), ph = seed * 2.7;
    u.update = function (dt, t) {
      const st = step(dt, t);
      // grazing: when it stands still its head goes down to the grass for a while, then up to look round
      const g = (t * 0.13 + ph) % 1, graze = st.amp < 0.1 && !st.hopping && g > 0.55 ? Math.sin(((g - 0.55) / 0.45) * PI) : 0;
      head.rotation.set(graze * 0.75 + st.tuck * -0.2, Math.sin(t * 0.6 + ph) * 0.25 * (1 - graze), Math.sin(t * 0.9 + ph) * 0.05);
      if (graze > 0.6) head.rotation.x += Math.sin(t * 9) * 0.03; // chewing
    };
  };

  /* the shepherd's dog: big and fluffy, cream with a soft grey back, 1.15 m long, 0.95 m to its ears at size 1.
     wag(seconds): its tail goes fast and it bounces · hop() · cheer(on) · walk · mode · turn */
  MAKERS.dog = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), C = '#f6ecdc', BACK = '#b9ab98', DARK = '#8a7d70', k = 'dog';
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const body = part(all, k + 'B', () => [
      gs(C, 0, 0.57, -0.04, 0.26, 0.27, 0.47, 10, 7), gs(tint(C, BACK, 0.45), 0, 0.66, -0.08, 0.22, 0.19, 0.38, 9, 5), // its fluffy coat, a little greyer along its back
      gs(C, 0, 0.56, 0.3, 0.23, 0.25, 0.2, 8, 6), gs(WHITE, 0, 0.5, 0.42, 0.15, 0.17, 0.1, 7, 5), // its chest, and the white fluff on it
    ], [0, 0.4, 0]);
    const head = part(all, k + 'H', () => [
      gs(C, 0, 0.84, 0.5, 0.18, 0.17, 0.18, 9, 7), gs(BACK, 0, 0.94, 0.46, 0.15, 0.08, 0.14, 7, 4),
      gs(WHITE, 0, 0.77, 0.66, 0.1, 0.085, 0.13, 8, 5), gs(INK, 0, 0.8, 0.79, 0.04, 0.032, 0.03, 6, 4),
      gs('#ff8fa8', 0, 0.71, 0.72, 0.045, 0.02, 0.06, 6, 3, 0.3), // its tongue: it is happy
      gs(DARK, 0.16, 0.84, 0.44, 0.05, 0.13, 0.09, 6, 4, 0.1, 0.35), gs(DARK, -0.16, 0.84, 0.44, 0.05, 0.13, 0.09, 6, 4, 0.1, -0.35), // floppy ears
      smile([-0.05, 0.74, 0.735], [0, 0.73, 0.75], [0.05, 0.74, 0.735], 0.011),
      cheek(0.13, 0.79, 0.62, 0.04, 0.7), cheek(-0.13, 0.79, 0.62, 0.04, -0.7),
    ], [0, 0.72, 0.36]);
    const eyes = part(head, k + 'E', () => [...eye(0.075, 0.885, 0.64, 0.045, 0.45), ...eye(-0.075, 0.885, 0.64, 0.045, -0.45)], [0, 0.885, 0.64]);
    const tail = part(all, k + 'T', () => [sweep([[0, 0.66, -0.46], [0, 0.82, -0.62], [0, 0.98, -0.6], [0, 1.04, -0.48]], [0.08, 0.1, 0.09, 0.05], (uu) => (uu > 0.75 ? WHITE : C), 7, 3)], [0, 0.66, -0.46]);
    const leg = (x, z) => [gc(0.065, 0.055, 0.42, 6, C, x, 0.23, z), gs(WHITE, x, 0.035, z + 0.03, 0.07, 0.045, 0.09, 6, 3)];
    const legs = [part(all, k + 'LA', () => leg(0.14, 0.28).concat(leg(-0.14, -0.32)), [0, 0.44, 0]), part(all, k + 'LB', () => leg(-0.14, 0.28).concat(leg(0.14, -0.32)), [0, 0.44, 0])];
    shadow(grp, 0.35 * sc, 0.62 * sc, 0, 0, 0.22);
    u.r = 0.4 * sc; u.h = 1.0 * sc; u.size = sc;
    const step = beast(grp, u, { all, body, eyes, legs, speed: 2.2, stride: 6, hopH: 0.24, hopT: 0.36 }, seed, sc), ph = seed * 1.9;
    let wagT = 0, wagK = 0;
    u.wag = function (secs) { wagT = secs || 2.5; u.hop(); };
    u.hello = function () { u.wag(2.5); }; // (what the land kit calls when she rings her bell)
    u.update = function (dt, t) {
      const st = step(dt, t);
      wagT = Math.max(0, wagT - dt); wagK = damp(wagK, wagT > 0 ? 1 : 0, 6, dt);
      tail.rotation.set(-0.1 - wagK * 0.25, Math.sin(t * (3 + wagK * 14) + ph) * (0.25 + wagK * 0.45), 0);
      head.rotation.set(-wagK * 0.15 + st.tuck * -0.15, Math.sin(t * 0.5 + ph) * 0.35 * (1 - wagK), Math.sin(t * 1.3 + ph) * 0.06 + wagK * Math.sin(t * 7) * 0.12);
    };
  };

  /* a white goose with an orange beak: 0.75 m to the top of its head at size 1. It waddles; flap(seconds): it opens
     its wings and flaps them (when she rings her bell) · walk · mode · turn · hop · cheer */
  MAKERS.goose = function (grp, u, o, rnd, seed) {
    const sc = sizeOf(o), v = seed % 2, Wc = v ? '#f7f3ee' : WHITE, k = 'goose' + v, OR = '#ff9d3a';
    const all = new T.Group();
    all.scale.setScalar(sc); grp.add(all);
    const body = part(all, k + 'B', () => [
      gs(Wc, 0, 0.34, -0.02, 0.17, 0.16, 0.26, 9, 6), gs(tint(Wc, '#dfe6ee', 0.5), 0, 0.3, 0.02, 0.14, 0.11, 0.21, 7, 4),
      gcone(Wc, 0, 0.43, -0.28, 0.07, 0.16, 6, -1.1), // its tail
      sweep([[0, 0.42, 0.13], [0, 0.52, 0.21], [0, 0.6, 0.17], [0, 0.65, 0.2]], [0.075, 0.06, 0.055, 0.055], Wc, 6, 3), // a short neck, bent like an S
      gs(Wc, 0, 0.68, 0.24, 0.085, 0.08, 0.095, 8, 6),
      gcone(OR, 0, 0.665, 0.355, 0.034, 0.11, 6, PI / 2), gs(OR, 0, 0.68, 0.315, 0.04, 0.034, 0.03, 5, 3),
      ...eye(0.05, 0.705, 0.29, 0.026, 0.7), ...eye(-0.05, 0.705, 0.29, 0.026, -0.7),
      cheek(0.06, 0.665, 0.29, 0.02, 0.8), cheek(-0.06, 0.665, 0.29, 0.02, -0.8),
    ], [0, 0.3, 0]);
    const wing = (s) => part(all, k + 'W' + s, () => [gs(tint(Wc, '#d9e0ea', 0.45), s * 0.12, 0.38, -0.05, 0.05, 0.1, 0.2, 6, 4, 0.15)], [s * 0.12, 0.44, 0.04]);
    const wings = [wing(1), wing(-1)];
    const leg = (x) => [gc(0.016, 0.016, 0.2, 4, OR, x, 0.11, 0.02), K.g(new T.CircleGeometry(0.06, 5, -0.4, 1.2 + 0.8), OR, x, 0.012, 0.05, -PI / 2, 0, PI / 2)];
    const legs = [part(all, k + 'LA', () => leg(0.06), [0, 0.22, 0], twoSided()), part(all, k + 'LB', () => leg(-0.06), [0, 0.22, 0], twoSided())];
    shadow(grp, 0.22 * sc, 0.32 * sc, 0, 0, 0.2);
    u.r = 0.3 * sc; u.h = 0.78 * sc; u.size = sc;
    const step = beast(grp, u, { all, body, legs, speed: 1.2, stride: 12, swing: 0.6, hopH: 0.18, hopT: 0.4 }, seed, sc), ph = seed * 2.3;
    let flapT = 0, flapK = 0;
    u.flap = function (secs) { flapT = secs || 1.6; };
    u.hello = function () { u.flap(1.6); u.hop(); };
    u.update = function (dt, t) {
      const st = step(dt, t);
      flapT = Math.max(0, flapT - dt); flapK = damp(flapK, flapT > 0 ? 1 : 0, 9, dt);
      const f = flapK * (0.9 + 0.6 * Math.sin(t * 22));
      wings[0].rotation.set(0, 0, f); wings[1].rotation.set(0, 0, -f);
      // it waddles from foot to foot, and now and then it pecks at the grass
      const peck = st.amp < 0.1 && flapK < 0.1 && (t * 0.2 + ph) % 1 > 0.8 ? Math.sin((((t * 0.2 + ph) % 1) - 0.8) / 0.2 * PI) : 0;
      body.rotation.set(peck * 0.5 - flapK * 0.25, 0, Math.sin(t * 7 + ph) * 0.12 * st.amp);
    };
  };

  /* the shepherd: a friendly man in a white shirt and a sheepskin waistcoat, with his crook and his hat.
     wave(seconds) · cheer(on). 1.85 m */
  MAKERS.shepherd = function (grp, u, o, rnd, seed) {
    const v = seed % 3, SKIN = ['#f6cba3', '#e8ae7e', '#ffe0c8'][v], HAIRC = ['#5a3a28', '#2e2230', '#8a5a34'][v], SHIRT = '#fbf8f0', VEST = '#8a5a3c', FUR = '#f3e6cc', PANTS = '#4d5f8f';
    const leg = 0.8, tor = 0.54, hr = 0.17, tr = 0.17, hipY = leg, shY = leg + tor, hy = shY + hr * 0.92 + 0.03, L = tor * 0.95;
    const fig = new T.Group();
    fig.add(mk('shepherd' + v, () => {
      const P = [
        gc(tr * 0.92, tr, tor, 8, SHIRT, 0, hipY + tor / 2, 0), gs(SHIRT, 0, shY - 0.01, 0, tr * 0.94, tr * 0.5, tr * 0.94, 8, 3),
        gc(tr * 1.02, tr * 1.1, tor * 0.78, 8, VEST, 0, hipY + tor * 0.5, -0.004), gb(0.11, tor * 0.78, 0.04, SHIRT, 0, hipY + tor * 0.5, tr * 1.02), // the waistcoat, open at the front
        gc(tr * 1.12, tr * 1.12, 0.06, 8, FUR, 0, hipY + tor * 0.12, 0), gb(0.035, tor * 0.78, 0.05, FUR, 0.07, hipY + tor * 0.5, tr * 1.02), gb(0.035, tor * 0.78, 0.05, FUR, -0.07, hipY + tor * 0.5, tr * 1.02),
        gc(tr * 1.0, tr * 1.04, 0.07, 8, '#d9434f', 0, hipY + 0.02, 0), // a red sash
        gs(PANTS, 0, hipY, 0, tr, tr * 0.5, tr, 8, 3), gc(0.05, 0.055, 0.07, 5, SKIN, 0, shY + 0.03, 0),
        gs(SKIN, 0, hy, 0, hr, hr, hr, 9, 6), gs(HAIRC, 0, hy - hr * 0.1, -hr * 0.25, hr * 1.02, hr * 0.85, hr * 0.86, 8, 5),
        ...eye(hr * 0.36, hy + hr * 0.05, hr * 0.84, 0.032, 0.35), ...eye(-hr * 0.36, hy + hr * 0.05, hr * 0.84, 0.032, -0.35),
        smile([-0.045, hy - hr * 0.36, hr * 0.9], [0, hy - hr * 0.45, hr * 0.94], [0.045, hy - hr * 0.36, hr * 0.9], 0.011),
        cheek(hr * 0.62, hy - hr * 0.22, hr * 0.74, 0.03, 0.7), cheek(-hr * 0.62, hy - hr * 0.22, hr * 0.74, 0.03, -0.7),
        // his hat: a brown felt hat with a narrow brim and a little feather
        gc(hr * 0.86, hr * 0.98, hr * 0.62, 10, '#6e4b35', 0, hy + hr * 0.8, -0.01), gc(hr * 1.55, hr * 1.55, 0.03, 12, '#6e4b35', 0, hy + hr * 0.5, -0.01), gc(hr * 0.99, hr * 0.99, 0.05, 10, '#d9434f', 0, hy + hr * 0.6, -0.01),
        gs('#63c98a', hr * 0.7, hy + hr * 1.05, -0.05, 0.02, 0.1, 0.03, 4, 3, 0, -0.5),
      ];
      [-1, 1].forEach((s) => P.push(gc(0.075, 0.068, leg - 0.06, 6, PANTS, s * 0.09, (leg - 0.06) / 2 + 0.06, 0), gs('#5a3c2a', s * 0.09, 0.05, 0.04, 0.075, 0.055, 0.13, 6, 3)));
      // the left arm holds the crook
      P.push(tube([tr + 0.04, shY - 0.05, 0], [tr + 0.12, shY - 0.36, 0.12], 0.055, SHIRT, 5), tube([tr + 0.12, shY - 0.36, 0.12], [tr + 0.12, shY - 0.4, 0.3], 0.048, SHIRT, 5), gs(SKIN, tr + 0.12, shY - 0.4, 0.34, 0.055));
      P.push(gc(0.03, 0.03, 1.95, 5, WOOD_D, tr + 0.12, 0.98, 0.34), sweep([[tr + 0.12, 1.95, 0.34], [tr + 0.12, 2.1, 0.34], [tr + 0.12, 2.16, 0.24], [tr + 0.12, 2.08, 0.15]], [0.03, 0.03, 0.03, 0.03], WOOD_D, 5, 3));
      return P;
    }));
    const arm = mk('shepherdArm' + v, () => [gs(SHIRT, 0, 0, 0, 0.06, 0.06, 0.06, 6, 3), gc(0.055, 0.05, L, 6, SHIRT, 0, -L / 2, 0), gc(0.058, 0.058, 0.04, 6, '#d9434f', 0, -L * 0.88, 0), gs(SKIN, 0, -L - 0.02, 0, 0.055, 0.06, 0.055, 6, 4)]);
    arm.position.set(-(tr + 0.05), shY - 0.04, 0); fig.add(arm);
    grp.add(fig); shadow(grp, 0.34, 0.3, 0, 0.05, 0.24);
    u.r = 0.35; u.h = 2.15;
    const ph = seed * 1.3;
    let waveT = 0, waveK = 0, cheerOn = false, cheerK = 0;
    u.wave = function (secs) { waveT = secs || 2.4; };
    u.cheer = function (on) { cheerOn = on !== false; };
    u.update = function (dt, t) {
      waveT = Math.max(0, waveT - dt); waveK = damp(waveK, waveT > 0 ? 1 : 0, 9, dt); cheerK = damp(cheerK, cheerOn ? 1 : 0, 9, dt);
      const up = Math.max(waveK, cheerK);
      arm.rotation.set(Math.sin(t * 1.2 + ph) * 0.05 * (1 - up), 0, -0.1 - up * (2.5 + 0.35 * Math.sin(t * 11)));
      fig.position.y = cheerK * Math.abs(Math.sin(t * 6 + ph)) * 0.15;
      fig.rotation.y = Math.sin(t * 0.5 + ph) * 0.08;
    };
  };

  /* the hay cart: a wooden cart heaped with hay, pulled by a brown horse with red tassels on its bridle (as the horses
     of the villages wear them). 6.6 m long; the horse is at +Z. drive(dt, speed): the wheels turn and the horse walks ·
     neigh(): the horse nods and swishes its tail (when she rings her bell) */
  MAKERS.haycart = function (grp, u, o, rnd, seed) {
    const H = '#b8754a', HD = '#8e5636', MANE = '#5a3a28', k = 'haycart';
    grp.add(mk(k, () => {
      const P = [
        // the cart: its bed, the ladders along its sides, the shafts to the horse's collar
        gb(1.5, 0.12, 3.4, WOOD, 0, 0.92, -1.5), gb(1.56, 0.1, 0.1, WOOD_D, 0, 0.86, 0.2), gb(1.56, 0.1, 0.1, WOOD_D, 0, 0.86, -3.2),
        gb(0.1, 0.1, 3.4, WOOD_D, 0.78, 1.5, -1.5), gb(0.1, 0.1, 3.4, WOOD_D, -0.78, 1.5, -1.5), gb(0.12, 0.12, 0.6, WOOD_D, 0, 0.8, 0.5),
        tube([0.55, 0.95, 0.15], [0.36, 1.32, 2.6], 0.04, WOOD_D, 5), tube([-0.55, 0.95, 0.15], [-0.36, 1.32, 2.6], 0.04, WOOD_D, 5),
      ];
      for (let i = 0; i < 8; i++) [-1, 1].forEach((s) => P.push(gb(0.06, 0.6, 0.06, WOOD, s * 0.78, 1.2, -3.1 + i * 0.45)));
      // the hay: one big soft heap, tufts that stick out, a few wisps on the bed
      const heap = gs(HAY, 0, 1.5, -1.5, 1.02, 0.92, 1.9, 14, 8);
      paintWhere(heap, (x, y) => { const row = Math.floor(Math.acos(clamp((y - 1.5) / 0.92, -1, 1)) / (PI / 8)); return row > 5 ? HAY_D : row % 2 ? HAY_L : null; }); // layers of straw, ring by ring
      P.push(heap);
      [[0.55, 1.85, -0.5, 0.42], [-0.5, 2.0, -1.3, 0.45], [0.15, 2.3, -1.9, 0.4], [-0.4, 1.75, -2.6, 0.38], [0.6, 1.65, -2.4, 0.36]].forEach(([x, y, z, r], i) => P.push(gs(i % 2 ? HAY_L : HAY, x, y, z, r, r * 0.7, r * 1.3, 8, 5)));
      P.push(gcone(HAY_L, 0, 2.38, -1.4, 0.45, 0.35, 8)); // a soft peak
      // the horse
      P.push(gs(H, 0, 1.28, 2.1, 0.36, 0.4, 0.8, 10, 7), gs(tint(H, '#ffffff', 0.18), 0, 1.12, 2.2, 0.28, 0.26, 0.6, 8, 5));
      P.push(K.g(new T.TorusGeometry(0.32, 0.09, 5, 12), '#d9434f', 0, 1.62, 2.62, 0.4), gb(0.84, 0.12, 0.3, '#6e4b35', 0, 1.35, 2.1)); // the collar, a strap
      P.push(gs(GOLD, 0, 1.43, 2.86, 0.06), sweep([[0, 1.32, 1.36], [0, 1.18, 1.18], [0, 0.82, 1.12], [0, 0.62, 1.2]], [0.09, 0.12, 0.13, 0.06], MANE, 6, 3)); // a bell, the tail
      return P;
    }));
    // the horse's head and neck nod together; its legs walk in two pairs; the wheels turn on two axles
    const neck = new T.Group(); neck.position.set(0, 1.55, 2.6); grp.add(neck);
    neck.add(mk(k + 'N', () => moved([
      sweep([[0, 0, 0], [0, 0.4, 0.32], [0, 0.62, 0.5]], [0.24, 0.19, 0.16], H, 8, 3),
      sweep([[0, 0.2, -0.1], [0, 0.55, 0.25], [0, 0.8, 0.42]], [0.07, 0.09, 0.06], MANE, 5, 3),
      gs(H, 0, 0.62, 0.72, 0.16, 0.2, 0.3, 9, 6, 0.55), gs(tint(H, '#ffffff', 0.25), 0, 0.47, 0.93, 0.13, 0.12, 0.14, 8, 5),
      gs(INK, 0.06, 0.48, 1.04, 0.022, 0.018, 0.012, 4, 3), gs(INK, -0.06, 0.48, 1.04, 0.022, 0.018, 0.012, 4, 3),
      gcone(H, 0.08, 0.92, 0.55, 0.05, 0.16, 5, -0.2), gcone(H, -0.08, 0.92, 0.55, 0.05, 0.16, 5, -0.2), gs(MANE, 0, 0.86, 0.64, 0.07, 0.05, 0.1, 5, 4),
      ...eye(0.14, 0.7, 0.74, 0.05, 0.95), ...eye(-0.14, 0.7, 0.74, 0.05, -0.95), cheek(0.15, 0.56, 0.84, 0.04, 1.0), cheek(-0.15, 0.56, 0.84, 0.04, -1.0),
      smile([-0.06, 0.4, 0.98], [0, 0.38, 1.0], [0.06, 0.4, 0.98], 0.011),
      // the bridle with its red tassels
      K.g(new T.TorusGeometry(0.16, 0.022, 4, 10), '#6e4b35', 0, 0.6, 0.78, 0, 0, 0, 1, 1.25, 1), gi(0.07, '#ff4f6a', 0.17, 0.68, 0.66), gi(0.07, '#ff4f6a', -0.17, 0.68, 0.66), gi(0.06, '#ffd54d', 0, 0.9, 0.62), gi(0.07, '#ff4f6a', 0.2, 0.25, 0.1), gi(0.07, '#ff4f6a', -0.2, 0.25, 0.1),
    ], 0, 0, 0)));
    const hl = (x, z) => [gc(0.085, 0.07, 0.95, 6, H, x, 0.55, z), gc(0.085, 0.095, 0.12, 6, '#4b3a30', x, 0.06, z), gc(0.09, 0.09, 0.1, 6, '#fff6e6', x, 0.16, z)];
    const legs = [mk(k + 'LA', () => moved(hl(0.2, 0.5).concat(hl(-0.2, -0.45)), 0, -1.0, 0)), mk(k + 'LB', () => moved(hl(-0.2, 0.5).concat(hl(0.2, -0.45)), 0, -1.0, 0))];
    legs.forEach((m) => { m.position.set(0, 1.0, 2.1); grp.add(m); });
    const wheel = (r, half) => [-1, 1].flatMap((s) => { const P = [K.g(new T.TorusGeometry(r - 0.05, 0.06, 4, 14), WOOD_D, s * half, 0, 0, 0, PI / 2, 0), disc(0.1, 0.18, 8, WOOD_L, s * half, 0, 0)]; for (let i = 0; i < 4; i++) P.push(gb(0.05, (r - 0.08) * 2, 0.06, WOOD, s * half, 0, 0, (i * PI) / 4)); return P; });
    const axles = [[0.45, 0.82, -0.05], [0.58, 0.86, -2.6]].map(([r, half, z]) => { const m = mk(k + 'W' + r, () => wheel(r, half)); m.position.set(0, r, z); m.userData.r = r; grp.add(m); return m; });
    shadow(grp, 1.1, 3.4, 0, -0.2, 0.26);
    u.r = 1.0; u.h = 2.6; u.len = 6.6; u.wid = 1.8;
    const ph = seed * 1.7;
    let gait = ph, amp = 0, went = false, nT = 0, nK = 0;
    u.drive = function (dt, speed) { const s = Math.abs(speed || 0); gait += dt * s * 3.2; amp = damp(amp, Math.min(1, s / 0.8), 6, dt); went = true; for (const a of axles) a.rotation.x += (s * dt) / a.userData.r; };
    u.neigh = function () { nT = 1.4; };
    u.hello = u.neigh;
    u.update = function (dt, t) {
      if (!went) amp = damp(amp, 0, 6, dt);
      went = false;
      nT = Math.max(0, nT - dt); nK = damp(nK, nT > 0 ? 1 : 0, 8, dt);
      const sw = Math.sin(gait) * 0.32 * amp;
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      neck.rotation.set(Math.sin(gait * 2) * 0.05 * amp + Math.sin(t * 0.7 + ph) * 0.04 + nK * (0.25 + 0.2 * Math.sin(t * 12)), Math.sin(t * 0.4 + ph) * 0.12, 0);
    };
  };

  /* =====================================================================================
     the mountains, the fields and the village
     ===================================================================================== */
  /* a Carpathian spruce: tiers of dark green, a little snow-light on the tips. opts.h (9 m). About 80 triangles */
  MAKERS.spruce = function (grp, u, o, rnd, seed) {
    const v = seed % 3, h = o.h || [9, 11, 7.5][v];
    grp.add(mk('spruce' + v, () => sprucePartsAt(v, 0, 0, 1)));
    grp.scale.setScalar(h / 9);
    shadow(grp, 1.8, 1.8, 0, 0, 0.2);
    u.r = 1.6 * h / 9; u.h = h;
  };
  function sprucePartsAt(v, x, z, s) {
    const G = [['#3f8f5a', '#4f9e64'], ['#357f55', '#46925f'], ['#4a9a5e', '#5aab69']][v], P = [gc(0.18 * s, 0.26 * s, 1.6 * s, 5, '#8a5d40', x, 0.8 * s, z)];
    for (let i = 0; i < 4; i++) { const r = (2.0 - i * 0.42) * s, h = (3.0 - i * 0.3) * s, y = (1.2 + i * 1.75) * s + h / 2; P.push(gcone(G[i % 2], x, y, z, r, h, 8)); }
    return P;
  }
  /* a haystack in the Carpathian way: a tall round heap built round a pole that sticks out of its top. 3.6 m */
  MAKERS.haystack = function (grp, u, o, rnd, seed) {
    const v = seed % 2;
    grp.add(mk('haystack' + v, () => {
      // a soft round foot that narrows to a point round the pole; smooth, in layers of straw
      const prof = [[0.01, 0], [1.2, 0.04], [1.42, 0.55], [1.45, 1.05], [1.3, 1.7], [1.0, 2.35], [0.62, 2.9], [0.28, 3.3], [0.06, 3.55]].map(([r, y]) => new T.Vector2(r * (v ? 0.88 : 1), y * (v ? 1.1 : 1)));
      const g = K.g(new T.LatheGeometry(prof, 12), HAY, 0, 0, 0, 0, 0, 0);
      paintWhere(g, (x, y) => { let i = 0; while (i < prof.length - 2 && y > prof[i + 1].y) i++; return i === 0 ? HAY_D : i % 2 ? HAY_L : null; }); // ring by ring
      return [g, gc(0.05, 0.06, 4.7, 5, WOOD_D, 0, 2.35, 0)];
    }));
    shadow(grp, 1.6, 1.6, 0, 0, 0.22);
    u.r = 1.4; u.h = 4.6;
  };
  /* a round bale of hay lying on the road: soft to bump into (it rocks and bounces). bump(side); userData.soft. 1.1 m */
  MAKERS.bale = function (grp, u, o, rnd, seed) {
    const body = new T.Group();
    body.add(mk('bale', () => {
      const side = K.g(new T.CylinderGeometry(0.58, 0.58, 1.0, 12, 1), HAY, 0, 0.58, 0, 0, 0, PI / 2);
      paintWhere(side, (x, y, z, f) => (Math.abs(x) > 0.49 ? null : Math.floor(f / 2) % 2 ? HAY_L : null));
      const P = [side];
      [-1, 1].forEach((s) => { for (let i = 0; i < 2; i++) P.push(K.g(new T.TorusGeometry(0.18 + i * 0.2, 0.03, 3, 12), i ? HAY_D : HAY_L, s * 0.505, 0.58, 0, 0, PI / 2, 0)); });
      P.push(K.g(new T.TorusGeometry(0.585, 0.035, 3, 14), '#ff6b6b', 0.25, 0.58, 0, 0, PI / 2, 0), K.g(new T.TorusGeometry(0.585, 0.035, 3, 14), '#ff6b6b', -0.25, 0.58, 0, 0, PI / 2, 0)); // two red strings round it
      return P;
    }));
    grp.add(body); shadow(grp, 0.65, 0.75, 0, 0, 0.24);
    u.r = 0.6; u.h = 1.16; u.soft = true;
    u.update = wobbler(u, body, { amp: 0.16, freq: 11, damp: 4 });
  };
  /* a wooden fence along z: posts and two rails (opts.style 'rail'), or pointed pickets round a garden ('picket'). opts.len */
  MAKERS.fence = function (grp, u, o) {
    const L = o.len || 20, style = o.style || 'rail';
    grp.add(mk('fence' + style + L, () => {
      const P = [];
      if (style === 'picket') {
        const n = Math.max(2, Math.round(L / 0.26));
        for (let i = 0; i <= n; i++) { const z = -L / 2 + (i * L) / n; P.push(gb(0.04, 0.95, 0.14, i % 2 ? '#f3e6d0' : WHITE, 0, 0.5, z), gcone(i % 2 ? '#f3e6d0' : WHITE, 0, 1.02, z, 0.1, 0.16, 4, 0, PI / 4)); }
        P.push(gb(0.05, 0.07, L, WOOD_G, -0.05, 0.3, 0), gb(0.05, 0.07, L, WOOD_G, -0.05, 0.75, 0));
      } else {
        const n = Math.max(1, Math.round(L / 2.5));
        for (let i = 0; i <= n; i++) { const z = -L / 2 + (i * L) / n; P.push(gb(0.13, 1.25, 0.13, WOOD_D, 0, 0.62, z), gb(0.17, 0.06, 0.17, WOOD, 0, 1.27, z)); }
        for (let i = 0; i < n; i++) { const z0 = -L / 2 + (i * L) / n, z1 = z0 + L / n, zc = (z0 + z1) / 2; P.push(gb(0.07, 0.11, L / n + 0.05, WOOD_G, 0.07, 1.0, zc, 0.03 * (i % 2 ? 1 : -1)), gb(0.07, 0.11, L / n + 0.05, WOOD_G, 0.07, 0.55, zc, -0.02 * (i % 2 ? 1 : -1))); }
      }
      return P;
    }));
    u.r = L / 2; u.h = 1.3; u.len = L;
  };
  /* the roof of a house: four steep slopes of shingles (or two, with gables) whose ridge runs along x → parts.
     w, d: what it covers; y: the eaves; rh: its height; hip: how far the ends lean in (0 = gables); ov: the overhang */
  function roofParts(w, d, y, rh, hip, ov, cols, gable) {
    const hw = w / 2 + ov, hd = d / 2 + ov, P = [], N = clamp(Math.round(Math.hypot(rh, hd) / 0.55), 3, 16); // a row of shingles or tiles every half metre
    const E = [[-hw, y, hd], [hw, y, hd], [hw, y, -hd], [-hw, y, -hd]], R = [[-hw + hip, y + rh, 0], [hw - hip, y + rh, 0]];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const band = (a, b, rb, ra) => { for (let i = 0; i < N; i++) P.push(face(cols[i % 2], mix(a, ra, i / N), mix(b, rb, i / N), mix(b, rb, (i + 1) / N), mix(a, ra, (i + 1) / N))); };
    band(E[0], E[1], R[1], R[0]); band(E[2], E[3], R[0], R[1]);
    if (hip) { band(E[1], E[2], R[1], R[1]); band(E[3], E[0], R[0], R[0]); }
    else { P.push(face(gable || cols[1], E[1], E[2], R[1]), face(gable || cols[1], E[3], E[0], R[0])); }
    P.push(gb((hw - hip) * 2 + 0.2, 0.14, 0.3, cols[1], 0, y + rh + 0.04, 0)); // the ridge
    P.push(gb(hw * 2 - 0.02, 0.1, hd * 2 - 0.02, WOOD_D, 0, y - 0.05, 0)); // under the eaves
    return P;
  }
  /* a window in a wall that looks along +Z (turned by ry round x, z): blue frame, glass, a white cross; with a flower box */
  function windowParts(x, y, z, ry, w, h, box, seed) {
    const c = Math.cos(ry), s = Math.sin(ry), P = [];
    const at = (lx, ly, lz, bw, bh, bd, col) => P.push(gb(bw, bh, bd, col, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, 0, ry, 0));
    at(0, 0, 0.03, w + 0.18, h + 0.18, 0.06, TRIM); at(0, 0, 0.05, w, h, 0.06, GLASS);
    at(0, 0, 0.085, 0.05, h, 0.02, WHITE); at(0, h * 0.1, 0.085, w, 0.05, 0.02, WHITE);
    at(0, h / 2 + 0.16, 0.05, w + 0.36, 0.1, 0.12, WOOD_L); // a carved board over it
    if (box) {
      at(0, -h / 2 - 0.16, 0.2, w + 0.2, 0.22, 0.28, WOOD);
      for (let i = -2; i <= 2; i++) { const lx = i * (w / 4.4), col = i % 2 ? LEAF : FLOWER[(i + 2 + seed) % 3]; P.push(gi(0.12, col, x + lx * c + 0.24 * s, y - h / 2 - 0.0, z - lx * s + 0.24 * c, 1, 0.85, 1)); }
    }
    return P;
  }
  /* a village house: a stone footing, walls of logs (variant 0) or lime-washed sky blue or pale yellow, a tall steep roof of
     wooden shingles, a porch with carved posts along the front, blue windows with boxes of red geraniums.
     8 × 6 m and 7.6 m high; the door looks along +Z. opts.variant 0 | 1 | 2 */
  MAKERS.house = function (grp, u, o, rnd, seed) {
    const variant = o.variant === undefined ? seed % 3 : o.variant, w = 7.6, d = 5.8, B = 0.6, WH = 2.7, top = B + WH, k = 'house' + variant + '_' + (seed % 4);
    grp.add(mk(k, () => {
      const r = K.rng(seed * 31 + 5), P = [gb(w + 0.2, B, d + 0.2, STONE_G, 0, B / 2, 0)];
      if (variant === 0) for (let i = 0; i < 10; i++) P.push(gb(w + (i % 2) * 0.1, WH / 10, d + (i % 2) * 0.1, i % 2 ? WOOD : tint(WOOD, WOOD_D, 0.35), 0, B + (i + 0.5) * (WH / 10), 0)); // logs
      else P.push(gb(w, WH, d, LIME[variant], 0, B + WH / 2, 0), gb(w + 0.04, 0.24, d + 0.04, TRIM, 0, B + 0.12, 0)); // lime-wash with a blue band at its foot
      // the porch: its floor, carved posts, a rail; the roof comes down over it
      const pz = d / 2 + 0.8;
      P.push(gb(w, 0.16, 1.6, WOOD, 0, B - 0.02, pz));
      for (let i = 0; i < 5; i++) {
        const x = -w / 2 + 0.3 + (i * (w - 0.6)) / 4;
        P.push(gb(0.18, WH, 0.18, WOOD_D, x, B + WH / 2, pz + 0.65), gb(0.24, 0.12, 0.24, WOOD_L, x, B + WH * 0.35, pz + 0.65), gb(0.24, 0.12, 0.24, WOOD_L, x, B + WH * 0.7, pz + 0.65));
        P.push(gb(0.5, 0.12, 0.14, WOOD_D, x + 0.2, B + WH - 0.25, pz + 0.65, 0, 0, -0.7), gb(0.5, 0.12, 0.14, WOOD_D, x - 0.2, B + WH - 0.25, pz + 0.65, 0, 0, 0.7)); // braces
      }
      [-1, 1].forEach((s) => P.push(gb(w / 2 - 1.0, 0.1, 0.1, WOOD_L, s * (w / 4 + 0.5), B + 0.85, pz + 0.65)));
      for (let i = 0; i < 16; i++) { const x = -w / 2 + 0.5 + i * ((w - 1) / 15); if (Math.abs(x) > 0.9) P.push(gb(0.06, 0.7, 0.06, WOOD_L, x, B + 0.5, pz + 0.65)); }
      // door and windows
      P.push(gb(1.1, 2.0, 0.08, '#7a4a2c', 0, B + 1.0, d / 2 + 0.03), gb(1.3, 0.14, 0.1, WOOD_L, 0, B + 2.08, d / 2 + 0.04), gs(GOLD, 0.35, B + 1.0, d / 2 + 0.1, 0.05), gb(0.5, 0.5, 0.02, '#a8663f', 0, B + 1.35, d / 2 + 0.08, 0, 0, PI / 4));
      [-1, 1].forEach((s) => { P.push(...windowParts(s * 2.3, B + 1.45, d / 2, 0, 1.0, 1.1, true, seed + (s > 0 ? 1 : 0))); P.push(...windowParts(s * w / 2, B + 1.45, 0, s * PI / 2, 0.9, 1.0, s > 0, seed)); });
      P.push(...windowParts(-1.6, B + 1.45, -d / 2, PI, 0.9, 1.0, false, seed), ...windowParts(1.6, B + 1.45, -d / 2, PI, 0.9, 1.0, false, seed));
      // the roof: high and steep, over the porch too; a chimney; a little window in it
      const ry = top, rh = 4.2;
      P.push(...roofParts(w, d + 1.6, ry, rh, 1.6, 0.55, SHINGLE).map((g) => g.translate(0, 0, 0.8)));
      P.push(gb(0.55, 1.6, 0.55, LIME[0], 1.9, top + rh * 0.62, -0.6), gb(0.7, 0.14, 0.7, '#6e4b35', 1.9, top + rh * 0.62 + 0.85, -0.6));
      // (the dormer sits low on the front slope, so that it stands out of the roof)
      const dz = d / 2 + 1.3, dw = variant === 0 ? WOOD : LIME[variant];
      P.push(gb(1.0, 1.0, 1.2, dw, -1.4, top + 1.0, dz - 0.5), ...windowParts(-1.4, top + 1.0, dz + 0.1, 0, 0.5, 0.45, false, seed), ...roofParts(1.0, 1.2, top + 1.5, 0.6, 0, 0.14, SHINGLE, dw).map((g) => { g.rotateY(PI / 2); g.translate(-1.4, 0, dz - 0.5); return g; }));
      // flowers along the footing
      for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.4 + r() * (w - 0.8); if (Math.abs(x) > 0.9) P.push(gi(0.2 + r() * 0.08, i % 3 ? LEAF : FLOWER[(i + seed) % 5], x, 0.22, pz + 1.05 + r() * 0.25, 1, 0.8, 1)); }
      return P;
    }));
    shadow(grp, w * 0.62, d * 0.85, 0, 0.5, 0.2);
    u.r = Math.hypot(w, d + 1.6) / 2 + 0.6; u.h = top + 4.4; u.w = w + 1.1; u.d = d + 2.7;
  };
  /* The tall carved wooden gate of a Maramureș village, standing over the road for her to ride through: two thick
     posts carved with twisted ropes and suns, a round arch, a row of little windows for the birds under a shingle roof,
     and a small gate for people beside the big one. It reads from +Z (the road runs along z through it).
     opts.width (the way through, ≥ 8), opts.side: false = without the small gate */
  MAKERS.gate = function (grp, u, o, rnd, seed) {
    const W = Math.max(8, o.width || 8.4), side = o.side !== false, H = 5.6, PW = 0.62, x0 = W / 2 + PW / 2, k = 'gate' + W + (side ? 's' : '');
    grp.add(mk(k, () => {
      const P = [];
      const post = (x) => {
        P.push(gb(PW, H, PW, WOOD, x, H / 2, 0), gb(PW + 0.2, 0.4, PW + 0.2, STONE_G, x, 0.2, 0));
        // the twisted rope carved up both faces, and a sun at the middle of each
        [-1, 1].forEach((f) => {
          for (let i = 0; i < 16; i++) P.push(gb(0.13, 0.17, 0.04, i % 2 ? WOOD_L : tint(WOOD_L, WOOD, 0.4), x - PW / 2 + 0.1, 0.6 + i * 0.29, f * (PW / 2 + 0.01), 0, 0, (i % 2 ? 0.6 : -0.6)), gb(0.13, 0.17, 0.04, i % 2 ? tint(WOOD_L, WOOD, 0.4) : WOOD_L, x + PW / 2 - 0.1, 0.6 + i * 0.29, f * (PW / 2 + 0.01), 0, 0, (i % 2 ? -0.6 : 0.6)));
          P.push(K.g(new T.CylinderGeometry(0.19, 0.19, 0.05, 12), WOOD_L, x, 2.9, f * (PW / 2 + 0.02), PI / 2), K.g(new T.CylinderGeometry(0.08, 0.08, 0.07, 8), WOOD_D, x, 2.9, f * (PW / 2 + 0.025), PI / 2));
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; P.push(gb(0.04, 0.12, 0.06, WOOD_D, x + Math.cos(a) * 0.14, 2.9 + Math.sin(a) * 0.14, f * (PW / 2 + 0.025), 0, 0, a + PI / 2)); }
        });
      };
      post(-x0); post(x0);
      // the beam over the way, the round arch under it (a carved board with the arch cut out of it), a rope along the arch
      const beamY = H, aw = W / 2;
      P.push(gb(W + PW * 2 + (side ? 1.4 : 0) + 0.4, 0.45, 0.7, WOOD_D, side ? 0.7 : 0, beamY + 0.22, 0));
      P.push(slabOf(archWall(-aw, aw, H - 2.0, H, -aw, aw, H - 2.0, H - 0.25, 14), 0.36, WOOD, 0, 0, 0));
      const rope = [];
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI; rope.push([Math.cos(a) * (aw - 0.02), H - 2.0 + Math.sin(a) * 1.73, 0]); }
      [-1, 1].forEach((f) => P.push(sweep(rope.map((p) => [p[0], p[1], f * 0.19]), rope.map(() => 0.05), (uu) => (Math.floor(uu * 40) % 2 ? WOOD_L : tint(WOOD_L, WOOD, 0.4)), 5, 2)));
      [-1, 1].forEach((s) => [-1, 1].forEach((f) => P.push(K.g(new T.CylinderGeometry(0.24, 0.24, 0.04, 12), WOOD_L, s * (aw - 0.42), H - 0.42, f * 0.19, PI / 2), K.g(new T.CylinderGeometry(0.1, 0.1, 0.06, 8), '#ffd27a', s * (aw - 0.42), H - 0.42, f * 0.2, PI / 2))));
      // the little gate for people, beside the big one, with its own post
      if (side) {
        const xs = x0 + PW / 2 + 1.25, xp = xs + 0.85;
        P.push(gb(0.4, H, 0.4, WOOD, xp, H / 2, 0), gb(0.55, 0.3, 0.55, STONE_G, xp, 0.15, 0), gb(1.4, 0.3, 0.3, WOOD_D, xs - 0.05, 2.45, 0));
        for (let i = 0; i < 5; i++) P.push(gb(0.22, 2.2, 0.08, i % 2 ? WOOD_L : WOOD, xs - 0.6 + i * 0.25, 1.15, 0)); // its door, of boards
        P.push(gb(1.2, 0.12, 0.12, WOOD_D, xs - 0.1, 0.6, 0), gb(1.2, 0.12, 0.12, WOOD_D, xs - 0.1, 1.7, 0));
        P.push(gb(1.5, H - 2.6, 0.2, WOOD, xs - 0.05, (H + 2.6) / 2, 0)); // the carved board over it, with a sun on each face
        [-1, 1].forEach((f) => P.push(K.g(new T.CylinderGeometry(0.42, 0.42, 0.04, 12), WOOD_L, xs - 0.05, 4.1, f * 0.11, PI / 2), K.g(new T.CylinderGeometry(0.16, 0.16, 0.06, 8), '#ffd27a', xs - 0.05, 4.1, f * 0.12, PI / 2)));
      }
      // the row of little windows for the birds, and the roof
      const span = W + PW * 2 + (side ? 1.4 : 0) + 0.6, cx = side ? 0.7 : 0;
      P.push(gb(span, 0.7, 0.62, WOOD, cx, H + 0.8, 0));
      for (let x = -span / 2 + 0.4; x < span / 2 - 0.2; x += 0.55) P.push(gb(0.2, 0.26, 0.64, '#5a3a28', cx + x, H + 0.82, 0), gb(0.26, 0.05, 0.66, WOOD_L, cx + x, H + 0.98, 0));
      P.push(...roofParts(span, 0.9, H + 1.15, 1.6, 0, 0.55, SHINGLE, WOOD).map((g) => g.translate(cx, 0, 0)));
      P.push(gcone(WOOD_D, cx + span / 2 - 0.1, H + 2.9, 0, 0.09, 0.4, 5), gcone(WOOD_D, cx - span / 2 + 0.1, H + 2.9, 0, 0.09, 0.4, 5), gs(GOLD, cx, H + 2.95, 0, 0.12));
      return P;
    }));
    shadow(grp, 0.6, 0.6, -x0, 0, 0.22); shadow(grp, 0.6, 0.6, x0, 0, 0.22);
    u.r = W / 2 + 1; u.h = H + 3; u.inner = W; u.clear = H - 0.4; u.gate = true;
  };
  /* a village well with a long sweeping pole: a bucket on one end, a stone on the other; the pole rocks gently */
  MAKERS.well = function (grp, u, o, rnd, seed) {
    grp.add(mk('well', () => {
      const P = [gb(1.3, 0.85, 1.3, WOOD, 0, 0.42, 0), gb(1.42, 0.1, 1.42, WOOD_D, 0, 0.88, 0), gb(1.05, 0.04, 1.05, '#5aa9d6', 0, 0.82, 0)];
      for (let i = 0; i < 3; i++) P.push(gb(1.32, 0.05, 1.32, WOOD_D, 0, 0.2 + i * 0.25, 0));
      P.push(gc(0.12, 0.16, 3.6, 6, WOOD_D, 1.6, 1.8, 0), gb(0.1, 0.5, 0.36, WOOD_D, 1.6, 3.75, 0), gb(0.4, 0.06, 0.4, STONE_G, 1.6, 0.03, 0));
      return P;
    }));
    const pole = mk('wellPole', () => [tube([-4.6, 0, 0], [2.6, 0, 0], 0.07, WOOD, 5, 0.09), gs(STONE_G, 2.7, -0.15, 0, 0.3, 0.26, 0.28, 6, 4), tube([-4.5, 0, 0], [-4.5, -2.0, 0], 0.025, WOOD_D, 4), gc(0.16, 0.13, 0.3, 8, '#7a8796', -4.5, -2.15, 0)]);
    pole.position.set(1.6, 3.85, 0); grp.add(pole);
    shadow(grp, 1.0, 1.0, 0, 0, 0.22);
    u.r = 1.2; u.h = 6;
    const ph = seed * 1.7;
    u.update = function (dt, t) { pole.rotation.z = -0.28 + Math.sin(t * 0.6 + ph) * 0.05; };
    u.update(0, 0);
  };
  /* a far mountain of the Carpathians: forest on its feet, grey rock, snow on its top. opts.r (the radius of its foot),
     opts.h, opts.snow: false. Low-poly and cheap, for the backdrop */
  MAKERS.mountain = function (grp, u, o, rnd, seed) {
    const R = o.r || 140, Hh = o.h || 110, snow = o.snow !== false, v = seed % 4;
    grp.add(mk('mountain' + v + (snow ? 's' : ''), () => {
      const q = K.rng(91 + v * 17), SEG = 11, RINGS = [[1, 0], [0.78, 0.2], [0.55, 0.45], [0.34, 0.7], [0.16, 0.9]], pos = [], col = [], c = new T.Color();
      const off = Array.from({ length: SEG }, () => 0.82 + q() * 0.36), lean = (q() - 0.5) * 0.3;
      const pt = (i, j) => { const a = ((i % SEG) / SEG) * TAU, [k, h] = RINGS[j], wob = j ? 0.9 + q() * 0.0 : 1; return [Math.cos(a) * k * off[i % SEG] * wob + lean * h, h, Math.sin(a) * k * off[i % SEG] * wob]; };
      const ring = RINGS.map((_, j) => Array.from({ length: SEG }, (_, i) => pt(i, j)));
      const top = [lean, 1, 0];
      const paint = (h) => (snow && h > 0.66 ? (h > 0.72 || q() < 0.5 ? '#ffffff' : '#e6eef7') : h > 0.4 ? (q() < 0.5 ? '#a9b4bd' : '#97a4ae') : h > 0.12 ? (q() < 0.6 ? '#4f9a62' : '#5fa86c') : '#6fb46f');
      const tri = (a, b, d) => { const h = (a[1] + b[1] + d[1]) / 3; c.set(paint(h)); [a, b, d].forEach((p) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }); };
      for (let j = 0; j + 1 < RINGS.length; j++) for (let i = 0; i < SEG; i++) { const A = ring[j][i], Bq = ring[j][(i + 1) % SEG], Cq = ring[j + 1][(i + 1) % SEG], D = ring[j + 1][i]; tri(A, D, Cq); tri(A, Cq, Bq); }
      for (let i = 0; i < SEG; i++) tri(ring[RINGS.length - 1][i], top, ring[RINGS.length - 1][(i + 1) % SEG]);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      return [g];
    }));
    grp.children[0].scale.set(R, Hh, R);
    u.r = R; u.h = Hh;
  };

  /* =====================================================================================
     the castle on the hill
     ===================================================================================== */
  /* a round tower: its wall, a ring of corbels under the roof, a tall pointed roof of red tiles with a golden ball, and
     slit windows → parts. (x, z) its middle, r its radius, h the height of its wall, rh of its roof */
  const POLE = 2.8; // the flagpole on the top of a tower
  function towerParts(x, z, r, h, rh, y0, winSide) {
    const P = [gc(r, r * 1.06, h - (y0 || 0), 14, STONE, x, ((y0 || 0) + h) / 2, z), gc(r + 0.28, r, 0.6, 14, STONE_D, x, h - 0.3, z), gc(r + 0.32, r + 0.32, 0.3, 14, STONE, x, h + 0.15, z)];
    const roofG = K.g(new T.ConeGeometry(r + 0.75, rh, 14, 4), RED[0], x, h + 0.3 + rh / 2, z);
    paintWhere(roofG, (px, py) => (Math.floor((py - h) / (rh / 5)) % 2 ? RED[1] : null));
    P.push(roofG, gs(GOLD, x, h + 0.3 + rh + 0.15, z, 0.22), gc(0.035, 0.035, POLE, 4, '#e6eaf0', x, h + 0.3 + rh + POLE / 2, z));
    // windows: dark slits with round tops, on the side that is seen
    for (let i = 0; i < 3; i++) for (let lv = 0; lv < 2; lv++) {
      const a = (winSide || 0) + (i - 1) * 0.75, wy = (y0 || 0) + (h - (y0 || 0)) * (0.42 + lv * 0.32);
      P.push(...moved([gb(0.55, 1.1, 0.12, '#5b78a8', 0, 0, 0), K.g(new T.CylinderGeometry(0.275, 0.275, 0.12, 8, 1, false, 0, PI), '#5b78a8', 0, 0.55, 0, PI / 2, PI / 2, 0), gb(0.75, 0.1, 0.2, STONE_D, 0, -0.6, 0.04)], 0, 0, r + 0.02, 0).map((g) => { g.rotateY(a); g.translate(x, wy, z); return g; }));
    }
    return P;
  }
  const flagTop = (h, rh) => h + 0.3 + rh + POLE - 0.05;
  /* a straight piece of the curtain wall from (x0, z0) to (x1, z1), its battlements on the side `out` (+1 = to the left
     of the way from the first point to the second) → parts */
  function wallParts(x0, z0, x1, z1, h, th, out) {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.cos(ry), nz = -Math.sin(ry);
    const P = [gb(th, h, len, STONE, cx, h / 2, cz, 0, ry, 0), gb(th + 0.12, 0.9, len, STONE_D, cx, 0.45, cz, 0, ry, 0), gb(th + 0.1, 0.25, len, STONE_D, cx, h - 0.1, cz, 0, ry, 0)];
    const n = Math.max(1, Math.floor(len / 1.7));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; P.push(gb(0.5, 0.95, 0.9, STONE, cx + Math.sin(ry) * t * len + nx * out * th * 0.3, h + 0.45, cz + Math.cos(ry) * t * len + nz * out * th * 0.3, 0, ry, 0)); }
    return P;
  }
  /* The castle: walls round a courtyard with a gate tower at the front (+Z), round towers with red pointed roofs at
     its corners, and at the back the great house of the castle with a timber-framed top floor, a tall slender turret,
     balconies with flowers and flags flying. Sunny and friendly. 38 m wide; the courtyard (x −14…14, z −11…14) is
     where she arrives: the gate (8.4 m wide, 6 m high) is at z = 15.5. The origin is the middle of the courtyard.
     opts.skirt: false = without the slope of grass and rock round its foot (it stands on a hill) */
  MAKERS.castle = function (grp, u, o, rnd, seed) {
    const GX = 16, ZF = 15.5, ZB = -12.5, WH = 7.5, TH = 1.6, GW = 4.2, GH = 6.2;
    const P = [];
    // the courtyard: pale cobbles, a rose of stones in its middle, flower beds along the side walls
    const yard = [lying(rrect(-GX + 0.8, -ZF + 1.0, GX - 0.8, -ZB - 0.6, 1.0), '#efe3cc', 0.04), lying(rrect(-3.2, -9, 3.2, 9, 1.4), '#e4d4b6', 0.06)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, s = new T.Shape(); s.moveTo(0, 0); s.lineTo(Math.cos(a - 0.2) * 3.2, Math.sin(a - 0.2) * 3.2); s.lineTo(Math.cos(a) * 4.2, Math.sin(a) * 4.2); s.lineTo(Math.cos(a + 0.2) * 3.2, Math.sin(a + 0.2) * 3.2); s.closePath(); yard.push(lying(s, i % 2 ? '#f5c6d6' : '#d8c6a8', 0.08, 0, -1)); }
    const flat = new T.Mesh(K.merge(yard), groundMat());
    grp.add(flat);
    [-1, 1].forEach((s) => [-6, 4].forEach((z) => {
      P.push(gb(1.6, 0.4, 7, STONE_D, s * (GX - 1.7), 0.2, z), gb(1.4, 0.1, 6.8, '#9a6a48', s * (GX - 1.7), 0.42, z));
      for (let i = 0; i < 12; i++) P.push(gi(0.28, i % 3 ? FLOWER[(i + (s > 0 ? 1 : 0)) % 5] : LEAF, s * (GX - 1.7) + ((i % 2) - 0.5) * 0.7, 0.6, z - 3.1 + i * 0.56, 1, 0.8, 1));
    }));
    // the curtain walls and their corner towers
    P.push(...wallParts(-GX, ZB, -GX, ZF, WH, TH, -1), ...wallParts(GX, ZF, GX, ZB, WH, TH, -1));
    P.push(...wallParts(-GX, ZF, -GW - 1.2, ZF, WH, TH, -1), ...wallParts(GW + 1.2, ZF, GX, ZF, WH, TH, -1));
    P.push(...towerParts(-GX, ZF, 3.0, 13, 7, 0, 0.6), ...towerParts(GX, ZF, 3.0, 13, 7, 0, -0.6), ...towerParts(-GX, ZB, 2.8, 15, 7.5, 0, 0.9), ...towerParts(GX, ZB, 2.8, 15, 7.5, 0, -0.9));
    // the gate tower: a block with the round-topped way cut through it, a wooden door folded open on each side, the teeth
    // of the raised portcullis, battlements, and two small round towers beside it
    P.push(slabOf(archWall(-GW - 1.4, GW + 1.4, 0, 10, -GW, GW, GH - 2.2, GH, 16), 3.2, STONE, 0, 0, ZF));
    for (let i = 0; i < 6; i++) { const x = -GW - 0.9 + i * ((GW * 2 + 1.8) / 5); P.push(gb(0.9, 1.0, 3.3, STONE, x, 10.5, ZF)); }
    P.push(gb(GW * 2 + 3, 0.3, 3.4, STONE_D, 0, 9.85, ZF), gb(GW * 2 + 0.2, 0.32, 0.4, '#7a5236', 0, GH - 0.05, ZF + 1.4));
    for (let i = 0; i < 11; i++) P.push(gcone('#7a5236', -GW + 0.4 + i * ((GW * 2 - 0.8) / 10), GH - 0.45, ZF + 1.4, 0.09, 0.45, 4, PI));
    [-1, 1].forEach((s) => { P.push(gb(0.18, GH - 1.6, GW * 0.95, '#a8663f', s * (GW - 0.3), (GH - 1.6) / 2, ZF - 1.6 - GW * 0.47), gb(0.22, 0.18, GW * 0.95, '#6e4b35', s * (GW - 0.32), 1.0, ZF - 1.6 - GW * 0.47), gb(0.22, 0.18, GW * 0.95, '#6e4b35', s * (GW - 0.32), GH - 2.6, ZF - 1.6 - GW * 0.47)); });
    P.push(...towerParts(-GW - 2.4, ZF + 1.7, 1.9, 12, 5.5, 0, 0.3), ...towerParts(GW + 2.4, ZF + 1.7, 1.9, 12, 5.5, 0, -0.3));
    // a shield of flowers over the gate
    P.push(K.g(new T.CylinderGeometry(1.1, 1.1, 0.12, 16), WHITE, 0, 8.2, ZF + 1.66, PI / 2));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; P.push(gi(0.28, FLOWER[i % 3], Math.cos(a) * 0.7, 8.2 + Math.sin(a) * 0.7, ZF + 1.78)); }
    P.push(gi(0.3, GOLD, 0, 8.2, ZF + 1.8));
    // the great house at the back: a stone floor, a timber-framed floor over it that juts out a little, a steep red roof
    const hz0 = ZB - 10.5, hz1 = ZB + 1.0, hw = 13, hzc = (hz0 + hz1) / 2, hd = hz1 - hz0, F1 = 7.5, F2 = 13;
    P.push(gb(hw * 2, F1, hd, STONE, 0, F1 / 2, hzc), gb(hw * 2 + 0.6, F2 - F1, hd + 0.6, '#fff3dc', 0, (F1 + F2) / 2, hzc), gb(hw * 2 + 0.8, 0.3, hd + 0.8, '#7a5236', 0, F1 + 0.1, hzc));
    const front = hz1 + 0.31;
    for (let x = -hw; x <= hw + 0.01; x += 2.6) P.push(gb(0.26, F2 - F1, 0.12, '#7a5236', x, (F1 + F2) / 2, front));
    [F1 + 2.6, F2 - 0.15].forEach((y) => P.push(gb(hw * 2 + 0.6, 0.24, 0.12, '#7a5236', 0, y, front)));
    for (let x = -hw + 1.3, i = 0; x < hw; x += 2.6, i++) {
      if (i % 2) P.push(gb(0.18, 3.2, 0.1, '#7a5236', x - 0.6, F1 + 1.3, front + 0.02, 0, 0, 0.62), gb(0.18, 3.2, 0.1, '#7a5236', x + 0.6, F1 + 1.3, front + 0.02, 0, 0, -0.62));
      else P.push(...windowParts(x, F1 + 3.9, front - 0.04, 0, 1.0, 1.1, true, i), ...windowParts(x, F1 + 1.3, front - 0.04, 0, 0.9, 1.0, false, i));
    }
    for (let x = -hw + 2.5; x < hw - 1; x += 3.5) { if (Math.abs(x) < 2.5) continue; P.push(gb(1.1, 2.0, 0.14, '#5b78a8', x, 3.8, hz1 + 0.02), K.g(new T.CylinderGeometry(0.55, 0.55, 0.14, 10, 1, false, 0, PI), '#5b78a8', x, 4.8, hz1 + 0.02, PI / 2, PI / 2, 0), gb(1.4, 0.14, 0.4, STONE_D, x, 2.75, hz1 + 0.12)); }
    // windows on its back and its sides too (the way up the hill sees them)
    for (let x = -hw + 2.2; x < hw - 1; x += 4.4) P.push(...windowParts(x, 4.2, hz0, PI, 1.0, 1.4, false, 0), ...windowParts(x, F1 + 2.8, hz0 - 0.3, PI, 1.0, 1.2, true, 1));
    [-1, 1].forEach((s) => [hzc - 3, hzc + 2].forEach((z) => P.push(...windowParts(s * hw, 4.2, z, s * PI / 2, 1.0, 1.4, false, 0), ...windowParts(s * (hw + 0.3), F1 + 2.8, z, s * PI / 2, 1.0, 1.2, true, 2))));
    // its door: steps up to an arched wooden door, a balcony with flowers over it
    P.push(gb(3.4, 4.0, 0.2, STONE_D, 0, 2.0, hz1 + 0.05), gb(2.6, 3.4, 0.2, '#8a5233', 0, 1.7, hz1 + 0.12), K.g(new T.CylinderGeometry(1.3, 1.3, 0.2, 12, 1, false, 0, PI), '#8a5233', 0, 3.4, hz1 + 0.12, PI / 2, PI / 2, 0), gs(GOLD, 0.7, 1.7, hz1 + 0.25, 0.09));
    for (let i = 0; i < 3; i++) P.push(gb(4.4 - i * 0.5, 0.2, 0.5, STONE_D, 0, 0.1 + i * 0.2, hz1 + 0.9 - i * 0.35));
    P.push(gb(5.0, 0.25, 1.4, STONE, 0, 5.6, hz1 + 0.7), gb(5.0, 0.14, 0.1, '#7a5236', 0, 6.6, hz1 + 1.35));
    for (let i = 0; i < 12; i++) P.push(gb(0.08, 0.85, 0.08, '#7a5236', -2.4 + i * 0.44, 6.15, hz1 + 1.35));
    for (let i = 0; i < 9; i++) P.push(gi(0.26, i % 2 ? LEAF : FLOWER[i % 3], -2.2 + i * 0.55, 6.75, hz1 + 1.4, 1, 0.8, 1));
    // the roof, its dormers and chimneys
    P.push(...roofParts(hw * 2, hd, F2, 7.5, 5, 0.9, RED).map((g) => g.translate(0, 0, hzc)));
    [-6, 6].forEach((x) => { P.push(gb(1.6, 2.0, 2.0, '#fff3dc', x, F2 + 1.6, hz1 - 1.0), ...windowParts(x, F2 + 1.75, hz1 + 0.02, 0, 0.8, 0.8, false, 0)); P.push(...roofParts(1.6, 2.0, F2 + 2.6, 1.0, 0, 0.2, RED, '#fff3dc').map((g) => { g.rotateY(PI / 2); g.translate(x, 0, hz1 - 1.0); return g; })); });
    P.push(gb(0.9, 3, 0.9, STONE, -9, F2 + 5, hzc - 1), gb(1.1, 0.2, 1.1, '#7a5236', -9, F2 + 6.6, hzc - 1), gb(0.9, 3, 0.9, STONE, 10, F2 + 4.6, hzc + 1), gb(1.1, 0.2, 1.1, '#7a5236', 10, F2 + 6.2, hzc + 1));
    // the fairy-tale turret: tall and slender, a balcony ring near its top, the tallest roof; a smaller one on the other side;
    // little round turrets hanging on the front corners of the house
    P.push(...towerParts(8.5, hz1 - 0.5, 2.2, 25, 9, 0, 0.1), gc(3.0, 2.3, 0.6, 14, STONE_D, 8.5, 20.2, hz1 - 0.5), K.g(new T.TorusGeometry(2.9, 0.07, 4, 18), '#7a5236', 8.5, 21.2, hz1 - 0.5, PI / 2));
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P.push(gc(0.05, 0.05, 1.0, 4, '#7a5236', 8.5 + Math.cos(a) * 2.9, 20.7, hz1 - 0.5 + Math.sin(a) * 2.9)); }
    P.push(...towerParts(-9.5, hz1 - 0.8, 1.8, 19.5, 6.5, 0, -0.2));
    [-1, 1].forEach((s) => { P.push(gcone(STONE_D, s * (hw + 0.2), F2 - 3.3, hz1 + 0.4, 1.0, 1.6, 10, PI), gc(1.0, 1.0, 3.0, 10, '#fff3dc', s * (hw + 0.2), F2 - 1.0, hz1 + 0.4)); const rf = K.g(new T.ConeGeometry(1.4, 3.2, 10, 2), RED[0], s * (hw + 0.2), F2 + 2.1, hz1 + 0.4); paintWhere(rf, (px, py) => (py > F2 + 2.1 ? RED[1] : null)); P.push(rf, gs(GOLD, s * (hw + 0.2), F2 + 3.8, hz1 + 0.4, 0.15)); });
    // two long banners hang on the wall of the house, and green ivy climbs its corners
    [-1, 1].forEach((s) => { const x = s * 5.6; P.push(gb(1.3, 3.6, 0.06, '#5aa9ff', x, 5.0, hz1 + 0.06), gb(1.3, 0.3, 0.07, GOLD, x, 6.7, hz1 + 0.07), gb(0.3, 0.3, 0.08, GOLD, x, 4.6, hz1 + 0.08, 0, 0, PI / 4), gcone('#5aa9ff', x, 3.0, hz1 + 0.06, 0.65, 0.5, 3, PI, 0, 0)); });
    const q = K.rng(77);
    [[-hw + 0.3, 0], [hw - 0.3, 0], [-GX + 1, ZF - 1.5], [GX - 1, ZF - 1.5]].forEach(([x, z]) => { for (let i = 0; i < 9; i++) P.push(gi(0.5 + q() * 0.3, i % 3 ? LEAF : LEAF_D, x + (q() - 0.5) * 1.2, 0.6 + i * 0.62 + q() * 0.3, (z || hz1) + 0.2 + q() * 0.2, 1, 1, 0.5)); });
    // the foot of the castle: a slope of grass and rock round it, down to where the hill falls away (not in front of the gate)
    if (o.skirt !== false) {
      const out = [[-GX - 3.6, ZF + 3.6], [-GW - 4, ZF + 3.6], [GW + 4, ZF + 3.6], [GX + 3.6, ZF + 3.6], [GX + 3.6, hz0 - 2.6], [-GX - 3.6, hz0 - 2.6]], n = out.length, RUN = 8, DROP = -5;
      const nrm = (i) => { const a = out[i], b = out[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }; // outwards
      const low = (p, m) => [p[0] + m[0] * RUN, DROP, p[1] + m[1] * RUN], top = (p) => [p[0], 0.02, p[1]];
      for (let i = 0; i < n; i++) {
        if (i === 1) continue; // the way in, in front of the gate
        const a = out[i], b = out[(i + 1) % n], m = nrm(i), mp = nrm((i + n - 1) % n);
        P.push(upTri('#9fd57f', top(a), top(b), low(b, m)), upTri('#9fd57f', top(a), low(b, m), low(a, m)));
        if (i !== 2) P.push(upTri('#93cf74', top(a), low(a, mp), low(a, m))); // the corner between two slopes
        for (let k = 0; k < 3; k++) { const t = q(), d = 2.5 + q() * 3.5; P.push(gi(0.8 + q() * 0.6, k % 2 ? '#b9c4b0' : '#86c96a', a[0] + (b[0] - a[0]) * t + m[0] * d, (DROP * d) / RUN - 0.3, a[1] + (b[1] - a[1]) * t + m[1] * d, 1.3, 0.7, 1.3)); }
      }
    }
    grp.add(new T.Mesh(K.merge(P), K.vmat()));
    // the flags: Romania's on the turret and the two towers of the gate, pennants on the corner towers. One mesh that flies.
    const flags = [[8.5, flagTop(25, 9), hz1 - 0.5, 3.0, 2.0, FLAG_RO, 0], [-GW - 2.4, flagTop(12, 5.5), ZF + 1.7, 2.1, 1.4, FLAG_RO, 0], [GW + 2.4, flagTop(12, 5.5), ZF + 1.7, 2.1, 1.4, FLAG_RO, 0],
      [-GX, flagTop(13, 7), ZF, 2.4, 0.9, ['#ff8fc0'], 1], [GX, flagTop(13, 7), ZF, 2.4, 0.9, ['#ffd54d'], 1], [-GX, flagTop(15, 7.5), ZB, 2.4, 0.9, ['#7de3e0'], 1], [GX, flagTop(15, 7.5), ZB, 2.4, 0.9, ['#b99cff'], 1],
      [-9.5, flagTop(19.5, 6.5), hz1 - 0.8, 2.2, 0.8, ['#ff9d4d'], 1]];
    // (every triangle has its own corners, so the stripes of a flag stay sharp; the cloth flies towards +x, so that
    // from the front the blue of Romania's flag is next to the pole)
    const NX = 9, NY = 2, pos = [], col = [], fa = [], ff = [], c = new T.Color();
    flags.forEach(([fx, fy, fz, fw, fh, cols, pennant], f) => {
      const at = (i, j) => { const a = i / NX, half = pennant ? (fh / 2) * (1 - a * 0.92) : fh / 2; return [fx + 0.05 + a * fw, fy - fh / 2 + (j / NY - 0.5) * 2 * half, fz, a]; };
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        c.set(cols[Math.min(cols.length - 1, Math.floor(((i + 0.5) / NX) * cols.length))]);
        [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].forEach((p) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); fa.push(p[3]); ff.push(f); });
      }
    });
    const fg = new T.BufferGeometry(), pa = new Float32Array(pos);
    fg.setAttribute('position', new T.BufferAttribute(pa, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); fg.computeVertexNormals();
    const rest = Float32Array.from(pa), cloth = new T.Mesh(fg, twoSided());
    cloth.frustumCulled = false; grp.add(cloth);
    u.r = 30; u.h = 44; u.yard = { x0: -GX + 1, x1: GX - 1, z0: ZB + 1.5, z1: ZF - 1.6 }; u.gateZ = ZF; u.gateW = GW * 2; u.gateH = GH;
    const ph = seed * 1.3;
    u.update = function (dt, t) {
      for (let v = 0; v < fa.length; v++) {
        const a = fa[v], f = ff[v], w = t * 4.6 - a * 5 + f * 1.7 + ph, kk = v * 3;
        pa[kk + 2] = rest[kk + 2] + Math.sin(w) * 0.25 * a;
        pa[kk + 1] = rest[kk + 1] - a * a * 0.12 + Math.cos(w) * 0.05 * a;
        pa[kk] = rest[kk] - a * 0.08 * flags[f][3] + Math.cos(w) * 0.03 * a;
      }
      fg.attributes.position.needsUpdate = true; fg.computeVertexNormals();
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     her treasure: a painted egg, red, blue, yellow or green with bands of zigzags and dots (collect() / reset())
     ===================================================================================== */
  const EGGS = [['#e8414f', '#ffffff', '#ffd54d'], ['#3f7fe0', '#ffffff', '#ffd54d'], ['#ffc93d', '#e8414f', '#ffffff'], ['#3fb56a', '#ffffff', '#e8414f'], ['#ff7fb0', '#ffffff', '#ffd54d']];
  MAKERS.egg = function (grp, u, o, rnd, seed) {
    const v = seed % EGGS.length, [base, a, b] = EGGS[v];
    const m = new T.Mesh(geo('egg' + v, () => {
      const g = K.g(new T.SphereGeometry(1, 14, 12), base, 0, 0, 0, 0, 0, 0, 0.2, 0.27, 0.2, true);
      const pr = g.attributes.position.array;
      for (let i = 1; i < pr.length; i += 3) if (pr[i] > 0) pr[i] *= 1.12; // its top is a little longer: an egg
      g.computeVertexNormals();
      return K.merge([paintWhere(g, (x, y, z, f) => {
        const ny = y / 0.3, ang = Math.atan2(x, z), sec = Math.floor(((ang + PI) / TAU) * 14);
        if (Math.abs(ny) < 0.16) return (sec + (ny > 0 ? 1 : 0)) % 2 ? a : b;  // the middle: a zigzag in two colours
        if (Math.abs(ny) > 0.2 && Math.abs(ny) < 0.3) return a;              // a thin band on each side
        if (Math.abs(ny) > 0.5 && Math.abs(ny) < 0.66 && sec % 2) return b;   // dots round the top and the bottom
        return null;
      })]);
    }), glowMat('egg', '#ff9a6a', 0.18));
    m.scale.setScalar(1.45);
    collectible(grp, u, Object.assign({ value: 3 }, o), m, '#fff0c0', 0.66, seed);
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant (colours, a face, a house)
     ---------------------------------------------------------------------------------
     sheep            hop(), cheer(on), walk(dt, speed), mode('walk' | 'sit') + userData.speed, turn(rad), bump(); opts.size; opts.lite (a still flock sheep);
                      it grazes when it stands (seed 1: a dark face)
     dog              the same + wag(seconds)
     goose            the same + flap(seconds)
     shepherd         wave(seconds), cheer(on)
     haycart          drive(dt, speed), neigh(); the horse is at +Z; userData.len / .wid
     spruce           opts.h · haystack · fence (along z: opts.len, opts.style 'rail' | 'picket') · well (its pole rocks)
     bale             a round bale of hay on the road: bump(side); userData.soft
     house            opts.variant 0 logs · 1 sky blue · 2 pale yellow; the door looks along +Z; userData.w / .d (with the porch)
     gate             opts.width (≥ 8), opts.side; userData.inner / .clear / .gate; reads from +Z
     mountain         opts.r, opts.h, opts.snow (the backdrop)
     castle           the gate at +Z (userData.gateZ / .gateW / .gateH), userData.yard = the courtyard; opts.skirt; its flags fly
     egg              collect(), reset(); userData.gone, .value (3)
     ===================================================================================== */
  S.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'romania-' + kind;
    if (!f) { console.warn('rideScene.romania: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 307), seed);
    if (!u.update) u.update = NOOP;
    return grp;
  };
  S.KINDS = Object.keys(MAKERS);
  /* the model standing still, as one geometry in its own coordinates (shadows and glows are left out) */
  S.still = function (kind, opts) {
    const o = opts || {}, key = 'still|' + kind + '|' + JSON.stringify(o);
    return geo(key, () => {
      const grp = S.make(kind, o), list = [];
      grp.userData.update(0, o.t || 0);
      grp.updateMatrixWorld(true);
      grp.traverse((m) => { if (!m.isMesh || !m.visible || !m.geometry.attributes.color || !m.geometry.attributes.normal || m.material.transparent || m.geometry.index) return; const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); list.push(g); });
      const out = K.merge(list);
      list.forEach((g) => g.dispose());
      return out;
    });
  };
  /* a spruce as parts at (x, z) scaled by s, for stamping a forest into one geometry */
  S.spruceGeo = function (seed, h) { ready(); const v = Math.abs(seed | 0) % 3; return geo('spruceGeo' + v + '_' + (h || 9), () => K.merge(sprucePartsAt(v, 0, 0, (h || 9) / 9))); };
})();
