/* ride-place-airport-models.js — what stands, rolls and flies at the airport she rides to: planes, the terminal and
   the control tower, the things of the runway and the apron, the flags of the countries she can fly to, the people
   who work there, and her treasures (boarding passes, little suitcases, paper planes).
   Needs THREE + ride-kit.js (both loaded only when a ride starts). The ride itself is in ride-place-airport.js.

     const plane = DU.rideScene.airport.make('airliner', { seed: 2 });   // a THREE.Group
     scene.add(plane); … every frame: plane.userData.update(dt, t);

   The conventions of ride-models.js: origin on the ground at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes on the ground), h (height), update(dt, t), …actions }.
   Geometry is cached per kind + variant. Models never move their own group: a plane that takes off is moved by the
   ride along the runway, and told how high it is (fly) so that it can lift itself off its own shadow.
   Nothing here carries a name or a mark of a real company: every plane has a little picture on its tail instead.
   See the table at the bottom for the kinds and what they can do.

     DU.rideScene.airport.still(kind, opts) → one BufferGeometry of the model standing still (parked planes, crowds) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const S = ((DU.rideScene = DU.rideScene || {}).airport = {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, P, UP, Va, Vb, Vd, Qa, Ea;
  let GEO = {}, MAT = {}, TEX = {}, auto = 0;
  const NOOP = function () {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  function ready() {
    if (K && T === window.THREE) return;
    T = window.THREE; K = DU.rideKit; P = K.PAL;
    UP = new T.Vector3(0, 1, 0); Va = new T.Vector3(); Vb = new T.Vector3(); Vd = new T.Vector3(); Qa = new T.Quaternion(); Ea = new T.Euler();
  }
  S.resetModels = function () { GEO = {}; MAT = {}; TEX = {}; };

  /* ---------- colours of the place ---------- */
  const WHITE = '#ffffff', OFFW = '#f1f4f8', INK = '#3b3560', BLUSH = '#ffb1c9', GOLD = '#ffd35a', NAVY = '#34467a', NAVY_D = '#28365f';
  const GLASS = '#8fd0ea', GLASS_L = '#c4ebf7', GLASS_D = '#3e5a8c', TEAL = '#4fc9c9', TEAL_D = '#35b0b3', TYRE = '#3c3f4a', STEEL = '#b9c2cc', ORANGE = '#ff8a3d';
  const WALL = '#f7f4ec', STONE = '#e3ddd0', ASPHALT = '#6d7686';
  const BAGS = ['#ff8fc0', '#7de3e0', '#ffd54d', '#b99cff', '#ff9d4d', '#5aa9ff', '#ff6b6b', '#63c98a'];
  const SKIN = ['#ffe0c8', '#f6cba3', '#e8ae7e', '#c98c5e', '#9b6642'], HAIR = ['#2e2230', '#5a3a28', '#8a5a34', '#c98a3c', '#ecc874', '#b5482f'];
  /* the planes: a colour and a picture for the tail */
  const LIVERY = [
    { c: '#ff8fc0', d: '#f06aa6', mark: 'heart' }, { c: '#4fc9c9', d: '#35b0b3', mark: 'star' }, { c: '#ffc94d', d: '#f2ad2e', mark: 'sun' },
    { c: '#b99cff', d: '#9a7cf0', mark: 'flower' }, { c: '#ff9d4d', d: '#f0812e', mark: 'cloud' }, { c: '#5aa9ff', d: '#3d8de8', mark: 'moon' },
  ];

  /* ---------- small helpers ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  const mk = (key, parts, mat) => new T.Mesh(geo(key, () => K.merge(parts())), mat || K.vmat());
  const shade = (col, k) => '#' + new T.Color(col).multiplyScalar(k).getHexString();
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const gb = (w, h, d, col, x, y, z, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gc = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  /* an ellipsoid */
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, 0, 0, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  /* a faceted blob (leaves, flowers) */
  const gi = (r, col, x, y, z, sx = 1, sy = 1, sz = 1, det = 0) => K.g(new T.IcosahedronGeometry(r, det), col, x, y, z, 0, 0, 0, sx, sy, sz, true);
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
  /* a block with six flat faces from its bottom ring and its top ring; each ring goes (left, front) (right, front)
     (right, back) (left, back), where front = +z and right = +x. side = -1 mirrors it to the other side of the plane */
  function hexa(col, b, t, side) {
    if (side < 0) { const m = (r) => [r[1], r[0], r[3], r[2]].map((q) => [-q[0], q[1], q[2]]); b = m(b); t = m(t); }
    const parts = [face(col, t[0], t[1], t[2], t[3]), face(col, b[3], b[2], b[1], b[0])];
    for (let i = 0; i < 4; i++) parts.push(face(col, b[i], b[(i + 1) % 4], t[(i + 1) % 4], t[i]));
    return K.merge(parts);
  }
  /* a tapering slab (a wing) between two sections: each [x, y of its middle, z of its front edge, z of its back edge, thickness] */
  function slab(col, a, b) {
    if (a[0] > b[0]) { const q = a; a = b; b = q; }
    const ring = (k) => [[a[0], a[1] + (k * a[4]) / 2, a[2]], [b[0], b[1] + (k * b[4]) / 2, b[2]], [b[0], b[1] + (k * b[4]) / 2, b[3]], [a[0], a[1] + (k * a[4]) / 2, a[3]]];
    return hexa(col, ring(-1), ring(1));
  }
  /* a soft tapering tube through points. rads: one radius per point. col: a colour, or fn(u 0…1 along, a angle round)
     → colour; for a tube that runs towards +z, a = 0 is its +x side and π/2 its top */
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
  /* rounded rectangle */
  function rrect(x0, y0, x1, y1, r) {
    const s = new T.Shape();
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  }
  const poly = (pts) => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return s; };
  /* a flat shape standing in the x/y plane, looking along +z */
  const flat = (shape, col, x, y, z, s = 1, rz = 0, seg = 5) => K.g(new T.ShapeGeometry(shape, seg), col, x || 0, y || 0, z || 0, 0, 0, rz, s, s, s);
  /* a flat shape lying on the ground at height y (the shape's y becomes −z) */
  const lying = (shape, col, y, x, z, ry) => { const g = new T.ShapeGeometry(shape, 5); g.rotateX(-PI / 2); return K.g(g, col, x || 0, y, z || 0, 0, ry || 0, 0); };
  /* move parts that were built round the origin */
  const moved = (parts, x, y, z, ry) => parts.map((g) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; });
  function shadow(grp, rx, rz, x, z, op) { const b = K.blob(1, op === undefined ? 0.24 : op); b.scale.set(rx, rz === undefined ? rx : rz, 1); b.position.x = x || 0; b.position.z = z || 0; grp.add(b); return b; }
  /* several soft round shadows as one mesh, so they cost one draw: spots = [[x, z, rx, rz]] */
  function shadows(grp, spots, op) {
    const b = K.blob(1, op === undefined ? 0.2 : op);
    b.geometry.dispose();
    b.geometry = K.merge(spots.map(([x, z, rx, rz]) => { const g = new T.PlaneGeometry(rx * 2, (rz || rx) * 2); g.translate(x, -z, 0); return g; })); // (the blob lies flat: its y is −z)
    grp.add(b);
    return b;
  }
  /* materials of our own (the kit's shared one is K.vmat()) */
  const litMat = () => MAT.lit || (MAT.lit = new T.MeshBasicMaterial({ vertexColors: true }));
  const glowMat = (key, emissive, k) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(emissive), emissiveIntensity: k }));
  const twoSided = () => MAT.two || (MAT.two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  /* what is painted on the ground must win over the ground under it; what is painted on that, over both */
  const groundMat = (k) => MAT['ground' + k] || (MAT['ground' + k] = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3 * k, polygonOffsetUnits: -4 * k }));
  const dotTex = () => TEX.dot || (TEX.dot = K.canvasTex(64, 64, (c) => {
    const gr = c.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  }));
  function halo(color, size, opacity) {
    const key = 'halo' + color + opacity;
    const mat = MAT[key] || (MAT[key] = new T.SpriteMaterial({ map: dotTex(), color, transparent: true, opacity, depthWrite: false }));
    const s = new T.Sprite(mat);
    s.scale.set(size, size, 1);
    return s;
  }
  /* a damped wobble of `body` about its base. → step(dt). Adds u.bump(side). */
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
  /* a treasure: it floats, turns (or, with o.glide, banks like something that flies) and glows; collect() pops and
     fades it; reset() brings it back. The same behaviour as the stars of ride-models.js, so the game collects it like one. */
  function collectible(grp, u, o, mesh, haloCol, size, seed) {
    const y0 = o.y === undefined ? 0.95 : o.y, ph = seed * 1.7, hs = size * 2.6, glide = !!o.glide;
    const inner = new T.Group();
    inner.position.y = y0;
    let hl = null;
    if (o.halo !== false) { hl = halo(haloCol, hs, 0.5); inner.add(hl); }
    inner.add(mesh);
    const sh = o.shadow === false ? null : shadow(grp, size * 0.42, size * 0.42, 0, 0, 0.18);
    grp.add(inner);
    u.r = Math.round(size * 62) / 100; u.h = Math.round((y0 + size * 0.55) * 100) / 100; u.gone = false; u.value = o.value || 1;
    let ct = -1, own = false;
    const eachMat = (fn) => inner.traverse((c) => { if (c.material) fn(c); });
    u.collect = function () {
      if (ct >= 0 || u.gone) return;
      ct = 0;
      if (!own) { own = true; eachMat((c) => { c.material = c.material.clone(); c.material.transparent = true; }); }
    };
    u.reset = function () {
      ct = -1; u.gone = false; grp.visible = true; inner.scale.setScalar(1);
      if (own) eachMat((c) => { c.material.opacity = c.isSprite ? 0.5 : 1; });
      if (sh) sh.material.opacity = 0.18;
    };
    u.update = function (dt, t) {
      if (u.gone) return;
      if (ct < 0) {
        if (glide) { mesh.rotation.set(Math.sin(t * 1.9 + ph) * 0.12, 0, Math.sin(t * 2.6 + ph) * 0.28); inner.position.y = y0 + Math.sin(t * 2.1 + ph) * 0.12; }
        else { mesh.rotation.y = t * 2.4 + ph; inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07; }
        if (hl) hl.scale.setScalar(hs * (1 + 0.1 * Math.sin(t * 5 + ph)));
        return;
      }
      ct += dt;
      const k = Math.min(1, ct / 0.4), e = 1 - (1 - k) * (1 - k);
      mesh.rotation.y += dt * 24;
      inner.scale.setScalar(1 + 0.9 * e);
      inner.position.y = y0 + 0.8 * e;
      eachMat((c) => { c.material.opacity = (c.isSprite ? 0.5 : 1) * (1 - k * k); });
      if (sh) sh.material.opacity = 0.18 * (1 - k);
      if (k >= 1) { u.gone = true; grp.visible = false; }
    };
  }

  /* ---------- pictures ---------- */
  /* a plane seen from above, its nose up, about 2 high (for signs and tickets) */
  const planeShape = () => poly([[0, 1], [0.09, 0.82], [0.11, 0.35], [0.92, -0.12], [0.92, -0.3], [0.11, -0.08], [0.1, -0.62], [0.36, -0.86], [0.36, -0.98], [0, -0.88],
    [-0.36, -0.98], [-0.36, -0.86], [-0.1, -0.62], [-0.11, -0.08], [-0.92, -0.3], [-0.92, -0.12], [-0.11, 0.35], [-0.09, 0.82]]);
  function heartShape() { const s = new T.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.72, 0.06, -0.4, 0.6, 0, 0.24); s.bezierCurveTo(0.4, 0.6, 0.72, 0.06, 0, -0.42); return s; }
  function starShape(R, r) { const pts = []; for (let i = 0; i < 10; i++) { const a = (i * PI) / 5, rad = i % 2 ? r : R; pts.push([Math.sin(a) * rad, Math.cos(a) * rad]); } return poly(pts); }
  /* the picture on a tail, about 1 across, standing in the x/y plane: → parts */
  function markParts(kind, col, bg) {
    const C = (r, x, y, c, n, z) => K.g(new T.CircleGeometry(r, n || 12), c || col, x, y, z || 0);
    if (kind === 'heart') return [flat(heartShape(), col, 0, -0.04, 0, 1.05, 0, 8)];
    if (kind === 'star') return [flat(starShape(0.52, 0.23), col)];
    if (kind === 'sun') { const parts = [C(0.27, 0, 0)]; for (let i = 0; i < 8; i++) parts.push(flat(poly([[-0.07, 0.33], [0.07, 0.33], [0, 0.52]]), col, 0, 0, 0, 1, (i / 8) * TAU)); return parts; }
    if (kind === 'flower') { const parts = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + PI / 2; parts.push(C(0.2, Math.cos(a) * 0.27, Math.sin(a) * 0.27)); } parts.push(C(0.15, 0, 0, GOLD, 10, 0.004)); return parts; }
    if (kind === 'cloud') return [C(0.2, -0.26, -0.06), C(0.27, 0, 0.06), C(0.19, 0.27, -0.05), flat(rrect(-0.44, -0.26, 0.46, -0.02, 0.1), col)];
    return [C(0.42, 0, 0), C(0.34, 0.16, 0.1, bg, 12, 0.004)]; // a moon
  }

  const MAKERS = {};

  /* =====================================================================================
     planes
     ===================================================================================== */
  /* the body of the airliner: how thick it is at z, and how high its middle (the nose droops, the tail sweeps up) */
  const fusR = (z) => (z > 7 ? 1.7 * Math.pow(Math.max(0, 1 - ((z - 7) / 5.05) ** 2), 0.62) : z < -4 ? 1.7 * Math.pow(Math.max(0, 1 - Math.pow((-4 - z) / 8.3, 1.6)), 0.9) : 1.7);
  const fusY = (z) => (z > 7 ? 3 - 0.3 * ((z - 7) / 5) ** 2 : z < -4 ? 3 + (1.7 - fusR(z)) * 0.62 : 3);
  const STATIONS = [-12, -11.4, -10.6, -9.6, -8.4, -7, -5.5, -4, -1.5, 1.5, 4.5, 7, 8.2, 9, 9.7, 10.3, 10.8, 11.3, 11.65, 11.9];
  /* a point on its skin: z along it, a round it (0 = its left side, +x; π/2 = the top) */
  const skin = (z, a, out) => { const r = fusR(z) + (out === undefined ? 0.02 : out); return [Math.cos(a) * r, fusY(z) + Math.sin(a) * r, z]; };
  const pane = (col, z0, z1, a0, a1, out) => face(col, skin(z1, a0, out), skin(z0, a0, out), skin(z0, a1, out), skin(z1, a1, out));
  const WING_Y = 2.0, TIP_Y = 2.85;
  function airlinerBody(liv) {
    const parts = [sweep(STATIONS.map((z) => [0, fusY(z), z]), STATIONS.map(fusR), (uu, a) => (Math.sin(a) < -0.42 ? liv.c : WHITE), 14, 1)];
    // windows down both sides, a door at the front and one at the back, the windscreen round the nose
    for (let i = 0; i < 12; i++) { const z = -3.6 + i * 0.92; parts.push(pane('#44558a', z - 0.2, z + 0.2, 0.13, 0.36), pane('#44558a', z - 0.2, z + 0.2, PI - 0.36, PI - 0.13)); }
    [[7.75, 8.6], [-5.5, -4.7]].forEach(([z0, z1]) => {
      parts.push(pane('#dfe5ee', z0, z1, -0.3, 0.6, 0.012), pane('#dfe5ee', z0, z1, PI - 0.6, PI + 0.3, 0.012));
      parts.push(pane('#44558a', z0 + 0.27, z1 - 0.27, 0.16, 0.36, 0.03), pane('#44558a', z0 + 0.27, z1 - 0.27, PI - 0.36, PI - 0.16, 0.03));
    });
    parts.push(pane(GLASS_D, 9.72, 10.5, 0.88, PI / 2, 0.03), pane(GLASS_D, 9.72, 10.5, PI / 2, PI - 0.88, 0.03));
    parts.push(pane('#31456f', 8.95, 9.9, 0.16, 0.88, 0.03), pane('#31456f', 8.95, 9.9, PI - 0.88, PI - 0.16, 0.03));
    [1, -1].forEach((s) => {
      // the wing, its tip turned up in the colour of the plane; the tail plane
      parts.push(slab(OFFW, [s * 1.0, WING_Y, 2.2, -2.4, 0.5], [s * 10.8, TIP_Y, -2.6, -4.0, 0.14]));
      parts.push(hexa(liv.c, [[10.6, TIP_Y, -2.75], [10.82, TIP_Y, -2.75], [10.82, TIP_Y, -3.98], [10.6, TIP_Y, -3.98]], [[11.02, TIP_Y + 1.5, -3.6], [11.14, TIP_Y + 1.5, -3.6], [11.14, TIP_Y + 1.5, -4.3], [11.02, TIP_Y + 1.5, -4.3]], s));
      parts.push(slab(OFFW, [s * 0.3, 3.92, -8.8, -10.9, 0.3], [s * 4.6, 4.22, -10.9, -11.8, 0.1]));
      // the engine under the wing
      const ex = s * 4.4, ey = 1.1, ez = 1.2;
      parts.push(gc(0.8, 0.6, 2.7, 12, liv.c, ex, ey, ez, PI / 2), K.g(new T.TorusGeometry(0.74, 0.1, 6, 12), '#eef1f5', ex, ey, ez + 1.35), K.g(new T.CircleGeometry(0.7, 12), '#39405a', ex, ey, ez + 1.3));
      parts.push(K.g(new T.ConeGeometry(0.4, 0.8, 8), '#6a7389', ex, ey, ez - 1.6, -PI / 2), gb(0.22, 0.85, 1.9, OFFW, ex, 1.95, ez - 0.55));
    });
    // the tail fin with its picture on both sides
    parts.push(hexa(liv.c, [[-0.18, 4.0, -7.4], [0.18, 4.0, -7.4], [0.18, 4.0, -11.4], [-0.18, 4.0, -11.4]], [[-0.07, 8.9, -10.6], [0.07, 8.9, -10.6], [0.07, 8.9, -12.2], [-0.07, 8.9, -12.2]]));
    [1, -1].forEach((s) => markParts(liv.mark, WHITE, liv.c).forEach((g) => { g.scale(1.9, 1.9, 1.9); g.rotateY((s * PI) / 2); g.translate(s * 0.155, 6.25, -10.2); parts.push(g); }));
    parts.push(gs('#d8404a', 0, 4.72, 1.5, 0.2, 0.1, 0.26, 6, 4)); // the housing of the beacon on its back
    return parts;
  }
  /* a pilot who looks out of the side window of the cockpit: the head and shoulders, and one arm that can wave.
     Built round the middle of the head; side = 1 looks out to +x */
  function pilotParts(s, v) {
    const skn = SKIN[v % SKIN.length], hair = HAIR[(v * 3 + 1) % HAIR.length];
    const head = [
      gs(skn, 0, 0, 0, 0.36, 0.38, 0.36, 10, 8),
      gs(INK, s * 0.31, 0.05, 0.13, 0.05, 0.068, 0.05, 5, 4), gs(INK, s * 0.31, 0.05, -0.13, 0.05, 0.068, 0.05, 5, 4),
      gs(WHITE, s * 0.345, 0.08, 0.145, 0.018), gs(WHITE, s * 0.345, 0.08, -0.115, 0.018),
      sweep([[s * 0.325, -0.1, -0.11], [s * 0.36, -0.16, 0], [s * 0.325, -0.1, 0.11]], [0.012, 0.02, 0.012], INK, 4, 3),
      gs(BLUSH, s * 0.27, -0.08, 0.22, 0.07, 0.05, 0.07, 5, 3), gs(BLUSH, s * 0.27, -0.08, -0.22, 0.07, 0.05, 0.07, 5, 3),
      K.g(new T.SphereGeometry(0.39, 10, 5, 0, TAU, 0, PI * 0.5), NAVY, 0, 0.1, 0), gc(0.395, 0.395, 0.09, 10, NAVY_D, 0, 0.13, 0),
      gb(0.26, 0.035, 0.5, NAVY_D, s * 0.44, 0.1, 0, 0, 0, s * -0.12), gs(GOLD, s * 0.38, 0.25, 0, 0.05, 0.07, 0.07, 5, 4),
      gs(hair, s * -0.06, -0.03, 0, 0.36, 0.3, 0.38, 8, 5),
      gs(WHITE, s * -0.1, -0.58, 0, 0.3, 0.3, 0.5, 8, 5), gb(0.22, 0.05, 0.14, NAVY, s * 0.0, -0.33, 0.33), gb(0.22, 0.05, 0.14, NAVY, s * 0.0, -0.33, -0.33),
    ];
    if (v % 2) head.push(gs(hair, s * -0.05, -0.16, -0.36, 0.13, 0.26, 0.14, 6, 4)); // a ponytail
    const arm = [gs(WHITE, 0, 0, 0, 0.1), gc(0.085, 0.095, 0.42, 6, WHITE, 0, 0.21, 0), gc(0.07, 0.08, 0.36, 6, skn, 0, 0.6, 0), gs(skn, 0, 0.84, 0, 0.11, 0.12, 0.09, 6, 4), gc(0.1, 0.1, 0.05, 6, GOLD, 0, 0.4, 0)];
    return { head, arm };
  }
  /* The airliner: 24 m long, 22 m from wingtip to wingtip, 9 m to the top of its tail; a toy more than a machine.
     roll(dt, speed) turns its wheels · userData.thrust (0…1) spins its engines · gear(up) folds its wheels away ·
     fly(height, pitch, bank) lifts it off its shadow, its nose up by `pitch` about the main wheels ·
     blink(seconds) flashes all its lights · wave(seconds): the pilots wave from the cockpit windows.
     opts: pilot: false = an empty cockpit; lights: false = dark; size */
  MAKERS.airliner = function (grp, u, o, rnd, seed) {
    const v = seed % LIVERY.length, liv = LIVERY[v], sc = o.size || 1;
    const body = new T.Group();
    body.scale.setScalar(sc); grp.add(body);
    body.add(mk('airliner' + v, () => airlinerBody(liv)));
    const fans = [1, -1].map((s) => {
      const f = mk('airFan', () => [K.g(new T.ConeGeometry(0.26, 0.5, 8), WHITE, 0, 0, 0.2, PI / 2), gb(0.1, 0.1, 0.08, '#ff8fc0', 0.12, 0, 0.14)].concat([0, 1, 2, 3].map((i) => gb(0.13, 1.36, 0.03, '#aab3c2', 0, 0, 0, 0, 0, (i * PI) / 4))));
      f.position.set(s * 4.4, 1.1, 2.52); body.add(f); return f;
    });
    // the wheels: they hang from y = 1.9 and fold up into it
    const GY = 1.9, gear = new T.Group();
    gear.position.y = GY; body.add(gear);
    gear.add(mk('airStruts', () => [tube([0, 1.7 - GY, 8.3], [0, 0.5 - GY, 8.3], 0.11, STEEL, 6), tube([2.3, 0, -1.3], [2.3, 0.62 - GY, -1.3], 0.14, STEEL, 6), tube([-2.3, 0, -1.3], [-2.3, 0.62 - GY, -1.3], 0.14, STEEL, 6),
      gb(0.5, 0.7, 0.06, OFFW, 0.32, 1.2 - GY, 8.3), gb(0.5, 0.7, 0.06, OFFW, -0.32, 1.2 - GY, 8.3)]));
    const wheelGeo = (r, w, half) => () => [1, -1].flatMap((s) => [disc(r, w, 10, TYRE, s * half, 0, 0), disc(r * 0.5, w + 0.05, 6, '#e3e8ee', s * half, 0, 0), gb(w + 0.08, r * 0.95, r * 0.2, '#9aa5b5', s * half, 0, 0)]);
    const wheels = [[0, 0.5, 8.3, 'N'], [2.3, 0.62, -1.3, 'M'], [-2.3, 0.62, -1.3, 'M']].map(([x, y, z, k]) => {
      const w = mk('airWheel' + k, k === 'N' ? wheelGeo(0.5, 0.26, 0.2) : wheelGeo(0.62, 0.34, 0.3));
      w.position.set(x, y - GY, z); w.userData.rad = y; gear.add(w); return w;
    });
    // lights: red on its left wingtip and green on its right (always on); white flashes, the red beacon and the landing lights (they blink)
    let nav = null, strobe = null, halos = [];
    if (o.lights !== false) {
      nav = mk('airNav', () => [gs('#ff4d4d', 10.9, TIP_Y + 0.08, -3.3, 0.15), gs('#3fe07a', -10.9, TIP_Y + 0.08, -3.3, 0.15)], litMat());
      strobe = mk('airStrobe', () => [gs(WHITE, 10.95, TIP_Y + 0.08, -3.8, 0.14), gs(WHITE, -10.95, TIP_Y + 0.08, -3.8, 0.14), gs(WHITE, 0, 4.1, -12.15, 0.15), gs('#ff5a5a', 0, 4.78, 1.5, 0.19, 0.13, 0.24),
        gs('#fff6c8', 1.75, 2.1, 2.35, 0.2, 0.2, 0.12), gs('#fff6c8', -1.75, 2.1, 2.35, 0.2, 0.2, 0.12), gs('#fff6c8', 0, 1.45, 8.48, 0.16, 0.16, 0.1)], litMat());
      body.add(nav, strobe);
      halos = [[0, 4.9, 1.5, '#ff7a7a', 2.6], [1.75, 2.1, 2.6, '#fff3c0', 3.2], [-1.75, 2.1, 2.6, '#fff3c0', 3.2], [10.95, TIP_Y + 0.1, -3.7, '#ffffff', 2.2], [-10.95, TIP_Y + 0.1, -3.7, '#ffffff', 2.2]].map(([x, y, z, col, size]) => { const h = halo(col, size, 0.85); h.position.set(x, y, z); h.visible = false; h.userData.size = size; body.add(h); return h; });
    }
    // the pilots at the two side windows
    const pilots = [];
    if (o.pilot !== false) [1, -1].forEach((s, i) => {
      const pv = (seed + i * 3) % 10, g = new T.Group(), q = pilotParts(s, pv);
      g.position.set(s * 1.1, 3.72, 9.42);
      g.add(mk('airPilot' + s + pv, () => q.head));
      const arm = mk('airPilotArm' + pv % SKIN.length, () => q.arm);
      arm.position.set(s * 0.16, -0.42, -0.34); g.add(arm);
      body.add(g); pilots.push({ g, arm, s });
    });
    const sh1 = shadow(grp, 2.3 * sc, 12.6 * sc, 0, 0, 0.26), sh2 = shadow(grp, 11.6 * sc, 3.4 * sc, 0, -1.6 * sc, 0.22);
    u.r = 12 * sc; u.h = 8.9 * sc; u.len = 24 * sc; u.span = 22.3 * sc; u.size = sc; u.thrust = o.thrust || 0; u.livery = liv.mark; u.door = [1.72 * sc, 2.35 * sc, 8.18 * sc]; // door: the sill of its front left door
    const ph = seed * 1.3;
    let fanA = ph, gearUp = false, gearK = 0, blinkT = 0, waveT = 0, waveK = 0, high = 0;
    u.roll = function (dt, speed) { for (const w of wheels) w.rotation.x += ((speed || 0) * dt) / (w.userData.rad * sc); };
    u.gear = function (up) { gearUp = up !== false; };
    u.fly = function (h, pitch, bank) {
      const p = pitch || 0; high = h || 0;
      body.position.set(0, high + 1.3 * sc * Math.sin(p), -1.3 * sc * (1 - Math.cos(p)));
      body.rotation.set(-p, 0, bank || 0);
      const k = clamp(1 - high / 40, 0, 1);
      sh1.material.opacity = 0.26 * k; sh2.material.opacity = 0.22 * k;
      sh1.visible = sh2.visible = k > 0.02;
    };
    u.blink = function (secs) { blinkT = secs || 2.4; };
    u.wave = function (secs) { waveT = secs || 2.6; };
    u.hello = function () { u.wave(3); u.blink(3); }; // (what the land kit calls when she rings her bell)
    u.update = function (dt, t) {
      fanA += dt * (2.5 + u.thrust * 34);
      fans[0].rotation.z = fanA; fans[1].rotation.z = -fanA;
      gearK = damp(gearK, gearUp ? 1 : 0, 2.2, dt);
      gear.scale.y = Math.max(0.02, 1 - gearK); gear.visible = gearK < 0.97;
      if (strobe) {
        const quick = blinkT > 0;
        blinkT = Math.max(0, blinkT - dt);
        strobe.visible = quick ? (t * 6) % 1 < 0.55 : (t * 0.85 + ph) % 1 < 0.12;
        for (const h of halos) { h.visible = quick && strobe.visible; if (h.visible) h.scale.setScalar(h.userData.size * (1 + 0.25 * Math.sin(t * 19))); }
      }
      waveT = Math.max(0, waveT - dt);
      waveK = damp(waveK, waveT > 0 ? 1 : 0, 8, dt);
      for (const q of pilots) {
        q.arm.rotation.set(waveK * 0.25 * Math.sin(t * 5.5), 0, -q.s * (1.42 - waveK * (0.95 + 0.34 * Math.sin(t * 11))));
        q.g.rotation.z = q.s * waveK * -0.06 + Math.sin(t * 1.1 + ph) * 0.02; q.g.rotation.y = Math.sin(t * 0.7 + ph + q.s) * 0.12 - q.s * waveK * 0.35;
      }
    };
  };
  /* a plane far away or high up: one light mesh of the same shape, and the white trail it draws across the sky.
     opts: trail: false, size */
  MAKERS.skyplane = function (grp, u, o, rnd, seed) {
    const v = seed % LIVERY.length, liv = LIVERY[v], sc = o.size || 1;
    const m = mk('skyplane' + v, () => {
      const Z = [-12, -9.6, -5.5, 0, 6, 9.4, 11.2, 11.9], parts = [sweep(Z.map((z) => [0, fusY(z), z]), Z.map(fusR), (uu, a) => (Math.sin(a) < -0.42 ? liv.c : WHITE), 7, 1)];
      [1, -1].forEach((s) => {
        parts.push(slab(OFFW, [s * 1.0, WING_Y, 2.2, -2.4, 0.5], [s * 10.8, TIP_Y, -2.6, -4.0, 0.14]), slab(OFFW, [s * 0.3, 3.92, -8.8, -10.9, 0.3], [s * 4.6, 4.22, -10.9, -11.8, 0.1]));
        parts.push(gc(0.8, 0.6, 2.7, 6, liv.c, s * 4.4, 1.1, 1.2, PI / 2));
      });
      parts.push(hexa(liv.c, [[-0.18, 4.0, -7.4], [0.18, 4.0, -7.4], [0.18, 4.0, -11.4], [-0.18, 4.0, -11.4]], [[-0.07, 8.9, -10.6], [0.07, 8.9, -10.6], [0.07, 8.9, -12.2], [-0.07, 8.9, -12.2]]));
      parts.push(pane(GLASS_D, 9.5, 10.5, 0.5, PI - 0.5, 0.04));
      return parts.map((g) => { g.translate(0, -3, 0); return g; }); // its middle at the origin: it is always in the air
    });
    m.scale.setScalar(sc); grp.add(m);
    if (o.trail !== false) {
      const tg = geo('skytrail', () => K.merge([4.4, -4.4].flatMap((x) => [face(WHITE, [x - 0.5, -1.9, -2], [x + 0.5, -1.9, -2], [x + 0.15, -1.9, -90], [x - 0.15, -1.9, -90]), face(WHITE, [x, -2.4, -2], [x, -1.4, -2], [x, -1.75, -90], [x, -2.05, -90])])));
      const tr = new T.Mesh(tg, MAT.trail || (MAT.trail = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false })));
      tr.scale.setScalar(sc); grp.add(tr);
    }
    u.r = 12 * sc; u.h = 6 * sc; u.size = sc;
  };
  /* a little propeller plane, 7 m long: its propeller turns (userData.thrust 0…1). opts.banner: words on a long
     cloth that it pulls behind it (they read from its left side; opts.bannerBack for its right side) */
  const PROPS = [['#ff6b6b', '#ffffff'], ['#ffd54d', '#5aa9ff'], ['#7de3e0', '#ff8fc0']];
  MAKERS.propplane = function (grp, u, o, rnd, seed) {
    const v = seed % PROPS.length, c = PROPS[v], sc = o.size || 1, air = !!o.banner || o.air;
    const body = new T.Group();
    body.scale.setScalar(sc); grp.add(body);
    const y0 = air ? 0 : 1.25; // on the ground it stands on its wheels
    body.add(mk('prop' + v + (air ? 'a' : ''), () => {
      const Z = [-3.4, -2.6, -1.2, 0.3, 1.6, 2.5, 3.0], R = [0.12, 0.3, 0.52, 0.66, 0.62, 0.48, 0.3], Y = [0.3, 0.22, 0.08, 0, 0, -0.02, -0.04];
      const parts = [sweep(Z.map((z, i) => [0, y0 + Y[i], z]), R, (uu, a) => (Math.sin(a) < -0.3 ? c[1] : c[0]), 9, 2)];
      parts.push(gs(GLASS, 0, y0 + 0.5, 0.55, 0.46, 0.4, 0.8, 8, 5), gs(GLASS_L, 0, y0 + 0.56, 0.85, 0.36, 0.3, 0.45, 6, 4));
      [1, -1].forEach((s) => {
        parts.push(slab(c[1], [s * 0.2, y0 + 0.92, 1.0, -0.3, 0.16], [s * 4.3, y0 + 1.02, 0.8, -0.2, 0.08]), slab(c[0], [s * 0.1, y0 + 0.36, -2.5, -3.3, 0.1], [s * 1.5, y0 + 0.38, -2.8, -3.35, 0.05]));
        parts.push(tube([s * 0.5, y0 - 0.2, 0.5], [s * 1.9, y0 + 0.92, 0.45], 0.035, STEEL, 4));
        if (!air) parts.push(tube([s * 0.4, y0 - 0.4, 0.6], [s * 0.95, 0.3, 0.7], 0.05, STEEL, 5), disc(0.3, 0.16, 10, TYRE, s * 0.95, 0.3, 0.7), disc(0.14, 0.2, 6, c[1], s * 0.95, 0.3, 0.7));
      });
      parts.push(gb(0.5, 0.12, 1.2, c[1], 0, y0 + 0.86, 0.35));
      parts.push(hexa(c[1], [[-0.06, y0 + 0.4, -2.3], [0.06, y0 + 0.4, -2.3], [0.06, y0 + 0.4, -3.35], [-0.06, y0 + 0.4, -3.35]], [[-0.03, y0 + 1.5, -3.0], [0.03, y0 + 1.5, -3.0], [0.03, y0 + 1.5, -3.5], [-0.03, y0 + 1.5, -3.5]]));
      if (!air) parts.push(tube([0, y0 + 0.1, -2.7], [0, 0.16, -2.9], 0.035, STEEL, 4), disc(0.16, 0.1, 8, TYRE, 0, 0.16, -2.9));
      parts.push(K.g(new T.ConeGeometry(0.2, 0.4, 8), WHITE, 0, y0 - 0.04, 3.35, PI / 2));
      return parts;
    }));
    const prop = mk('propBlade', () => [gb(0.16, 2.0, 0.04, '#5b6478', 0, 0, 0), gb(2.0, 0.16, 0.04, '#5b6478', 0, 0, 0), gb(0.17, 0.3, 0.045, GOLD, 0, 0.85, 0), gb(0.17, 0.3, 0.045, GOLD, 0, -0.85, 0), gb(0.3, 0.17, 0.045, GOLD, 0.85, 0, 0), gb(0.3, 0.17, 0.045, GOLD, -0.85, 0, 0)]);
    prop.position.set(0, y0 - 0.04, 3.28); body.add(prop);
    let cloth = null, pos = null, base = null;
    if (o.banner) {
      // the rope, and the cloth: two plates back to back, cut into strips that ripple
      const plate = (txt) => K.sign(txt, { h: 1.5, bg: '#ffffff', fg: '#ff5fa2', border: c[0], pad: 0.5, radius: 0.12 });
      const a = plate(o.banner), w = a.userData.w, N = 14;
      cloth = new T.Group();
      [a, plate(o.bannerBack || o.banner)].forEach((m, i) => {
        const g = new T.PlaneGeometry(w, 1.5, N, 1); m.geometry.dispose(); m.geometry = g;
        m.rotation.y = i ? -PI / 2 : PI / 2; m.position.x = i ? -0.02 : 0.02; cloth.add(m);
      });
      cloth.position.set(0, 0, -(6.5 + w / 2));
      body.add(cloth, mk('propRope' + Math.round(w), () => [tube([0, 0.2, -3.3], [0, 0.6, -6.5], 0.02, WHITE, 3), tube([0, 0.2, -3.3], [0, -0.6, -6.5], 0.02, WHITE, 3), gc(0.04, 0.04, 1.6, 5, WHITE, 0, 0, -6.5)]));
      pos = cloth.children.map((m) => m.geometry.attributes.position); base = Array.from(pos[0].array);
      u.bannerW = w * sc;
    }
    if (!air) shadow(grp, 4.3 * sc, 3.6 * sc, 0, 0, 0.22);
    u.r = 4.3 * sc; u.h = (air ? 1.5 : 2.8) * sc; u.size = sc; u.thrust = o.thrust === undefined ? (air ? 1 : 0) : o.thrust;
    const ph = seed * 1.7;
    let a = ph;
    u.update = function (dt, t) {
      a += dt * (1.5 + u.thrust * 30); prop.rotation.z = a;
      if (air) { body.rotation.z = Math.sin(t * 0.8 + ph) * 0.06; body.position.y = Math.sin(t * 1.1 + ph) * 0.25 * sc; }
      if (cloth) for (let k = 0; k < 2; k++) {
        const p = pos[k];
        for (let i = 0; i < p.count; i++) { const x = base[i * 3], f = (x / (cloth.children[0].userData.w || 1) + 0.5); p.setZ(i, Math.sin(x * 1.3 - t * 7 + ph) * 0.22 * (0.3 + (k ? 1 - f : f)) * (k ? -1 : 1)); }
        p.needsUpdate = true;
      }
    };
  };

  /* =====================================================================================
     the buildings
     ===================================================================================== */
  /* The terminal: a long hall of glass under a white roof that rises in the middle, the doors under a pink canopy,
     the name over them, a board of flights and a clock. 60 m wide; its doors look along +Z.
     open(true | false): the doors slide open. opts: w, d, text (the name over the doors; '' = none) */
  MAKERS.terminal = function (grp, u, o, rnd, seed) {
    const W = o.w || 60, D = o.d || 16, zf = D / 2, NB = Math.round(W / 4), bw = W / NB, PW = 6; // PW: half the width of the porch
    const roofY = (x) => 9 + 3.4 * (1 - ((2 * x) / W) ** 2);
    const parts = [gb(W, 9, D - 1, WALL, 0, 4.5, -0.5), gb(W + 0.5, 0.6, 0.6, STONE, 0, 0.3, zf)];
    const ROWS = [[0.6, 3.3, GLASS], [3.3, 6.2, tint(GLASS, GLASS_L, 0.5)], [6.2, 0, GLASS_L]];
    for (let i = 0; i < NB; i++) {
      const x0 = -W / 2 + i * bw, x1 = x0 + bw, porch = Math.abs((x0 + x1) / 2) < PW;
      ROWS.forEach(([y0, y1, col], r) => {
        if (porch && r < 2) return;
        const c = (i + r) % 2 ? col : tint(col, WHITE, 0.14);
        parts.push(face(c, [x0, y0, zf], [x1, y0, zf], [x1, y1 || roofY(x1) + 0.05, zf], [x0, y1 || roofY(x0) + 0.05, zf]));
      });
      if (!porch && i % 3 === 1) parts.push(face('#e6f7fd', [x0 + 0.5, 3.6, zf + 0.04], [x0 + 1.2, 3.6, zf + 0.04], [x0 + 3.2, 6.0, zf + 0.04], [x0 + 2.5, 6.0, zf + 0.04])); // the sky in a pane
      if (!porch && i % 3 === 0) parts.push(face('#d6f1fa', [x0 + 1.6, 0.9, zf + 0.04], [x0 + 2.2, 0.9, zf + 0.04], [x0 + 3.6, 3.0, zf + 0.04], [x0 + 3.0, 3.0, zf + 0.04]));
    }
    for (let i = 0; i <= NB; i++) { const x = -W / 2 + i * bw, top = roofY(x), y0 = Math.abs(x) < PW - 0.1 ? 6.2 : 0.6; parts.push(gb(0.18, top - y0, 0.2, WHITE, x, (top + y0) / 2, zf + 0.06)); }
    [3.3, 6.2].forEach((y) => [-1, 1].forEach((s) => parts.push(gb(W / 2 - PW, 0.14, 0.16, WHITE, s * (W / 4 + PW / 2), y, zf + 0.06))));
    parts.push(gb(PW * 2, 0.14, 0.16, WHITE, 0, 6.2, zf + 0.06));
    // the roof: a white wing with a teal edge, hanging over the front on white branching columns
    const RN = 26, x0r = -W / 2 - 2.5, zF = zf + 3.6, zB = -zf - 0.8, TH = 0.55;
    for (let i = 0; i < RN; i++) {
      const xa = x0r + ((W + 5) * i) / RN, xb = x0r + ((W + 5) * (i + 1)) / RN, ya = roofY(xa), yb = roofY(xb);
      parts.push(face(WHITE, [xa, ya + TH, zF], [xb, yb + TH, zF], [xb, yb + TH, zB], [xa, ya + TH, zB]), face(TEAL, [xa, ya, zF], [xb, yb, zF], [xb, yb + TH, zF], [xa, ya + TH, zF]));
      parts.push(face('#eef3f7', [xa, ya, zf - 0.5], [xb, yb, zf - 0.5], [xb, yb, zF], [xa, ya, zF]), face(WALL, [xb, yb, zB], [xa, ya, zB], [xa, ya + TH, zB], [xb, yb + TH, zB]));
      parts.push(face(WALL, [xb, 9, zB + 0.3], [xa, 9, zB + 0.3], [xa, ya, zB + 0.3], [xb, yb, zB + 0.3]));
    }
    [-1, 1].forEach((s) => { const x = s * (W / 2 + 2.5), y = roofY(x); parts.push(s > 0 ? face(TEAL, [x, y, zF], [x, y, zB], [x, y + TH, zB], [x, y + TH, zF]) : face(TEAL, [x, y, zB], [x, y, zF], [x, y + TH, zF], [x, y + TH, zB])); });
    for (let x = -W / 2 + 6; x < W / 2 - 1; x += 8) {
      if (Math.abs(x) < PW + 1) continue;
      const z = zf + 2.7;
      parts.push(tube([x, 0, z], [x, 5.4, z], 0.2, WHITE, 6, 0.16), tube([x, 5.3, z], [x - 1.9, roofY(x - 1.9) + 0.05, z + 0.3], 0.14, WHITE, 5, 0.1), tube([x, 5.3, z], [x + 1.9, roofY(x + 1.9) + 0.05, z + 0.3], 0.14, WHITE, 5, 0.1), gc(0.34, 0.4, 0.3, 8, STONE, x, 0.15, z));
    }
    // the porch: a white frame, a pink canopy with a yellow edge, the light of the hall behind the doors
    const PZ = zf + 2.6;
    parts.push(gb(0.5, 5.6, 2.6, WHITE, -PW + 0.25, 2.8, zf + 1.3), gb(0.5, 5.6, 2.6, WHITE, PW - 0.25, 2.8, zf + 1.3), gb(PW * 2 + 1.6, 0.5, 3.8, '#ff8fc0', 0, 5.85, zf + 1.7), gb(PW * 2 + 1.7, 0.2, 3.9, GOLD, 0, 5.52, zf + 1.7));
    parts.push(face('#fff1c4', [-PW + 0.5, 0.05, zf - 0.3], [PW - 0.5, 0.05, zf - 0.3], [PW - 0.5, 5.6, zf - 0.3], [-PW + 0.5, 5.6, zf - 0.3]), face('#ffd9e8', [-2.2, 0.06, zf - 0.28], [2.2, 0.06, zf - 0.28], [1.6, 2.4, zf - 0.28], [-1.6, 2.4, zf - 0.28]));
    parts.push(gb(PW * 2 - 1, 2.2, 0.12, tint(GLASS, WHITE, 0.3), 0, 4.5, zf + 0.1), gb(PW * 2 - 1, 0.16, 0.2, WHITE, 0, 3.36, zf + 0.12));
    [-PW + 0.75, -0.25, 0.25, PW - 0.75].forEach((x, i) => parts.push(gb(i === 1 || i === 2 ? 0.5 : 0.5, 3.3, 0.2, WHITE, x, 1.7, zf + 0.1)));
    parts.push(lying(rrect(-PW - 1, -1.2, PW + 1, 4.6, 1.2), '#f3e6d2', 0.05, 0, PZ - 1.4), lying(rrect(-2.6, -1.2, 2.6, 6.5, 0.6), '#ffc2dc', 0.07, 0, PZ - 1.4));
    // a plane and the sun over the name, planters by the doors
    [-1, 1].forEach((s) => {
      for (let k = 0; k < 2; k++) { const x = s * (PW + 1.6 + k * 2.3), z = zf + 1.5; parts.push(gc(0.62, 0.5, 0.7, 8, '#ffffff', x, 0.35, z), gi(0.62, k ? '#6fc46a' : '#5cb86b', x, 1.0, z, 1, 0.85, 1, 1), gi(0.22, BAGS[(k + (s > 0 ? 2 : 0)) % 4], x - 0.3, 1.3, z + 0.3), gi(0.2, BAGS[(k + 3) % 4], x + 0.32, 1.25, z + 0.1), gi(0.2, GOLD, x, 1.5, z - 0.1)); }
    });
    // the board of flights (left of the doors) and the clock (right)
    const bx = -PW - 5.2, bz = zf + 0.14;
    parts.push(gb(5.6, 3.3, 0.14, '#39446e', bx, 4.75, bz), gb(5.9, 0.3, 0.2, WHITE, bx, 6.5, bz), gb(5.9, 0.16, 0.2, WHITE, bx, 3.05, bz));
    for (let r = 0; r < 5; r++) { const y = 5.95 - r * 0.6, wd = [1.7, 2.3, 1.4, 2.0, 1.6][r]; parts.push(gb(0.34, 0.3, 0.05, BAGS[r], bx - 2.35, y, bz + 0.08), gb(wd, 0.2, 0.05, '#fff6d8', bx - 1.9 + wd / 2, y, bz + 0.08), gb(0.7, 0.2, 0.05, r % 2 ? '#8ff0b0' : GOLD, bx + 2.2, y, bz + 0.08)); }
    const kx = PW + 5.2;
    parts.push(K.g(new T.CylinderGeometry(1.45, 1.45, 0.16, 20), '#ff8fc0', kx, 4.9, bz, PI / 2), K.g(new T.CylinderGeometry(1.25, 1.25, 0.2, 20), WHITE, kx, 4.9, bz, PI / 2), gb(0.1, 0.78, 0.06, INK, kx - 0.26, 5.14, bz + 0.12, 0, 0, 0.82), gb(0.08, 1.05, 0.06, INK, kx + 0.32, 5.22, bz + 0.12, 0, 0, -0.78), gc(0.11, 0.11, 0.1, 8, '#ff5fa2', kx, 4.9, bz + 0.12, PI / 2));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; parts.push(gb(0.07, i % 3 ? 0.14 : 0.26, 0.05, i % 3 ? STEEL : INK, kx + Math.sin(a) * 1.02, 4.9 + Math.cos(a) * 1.02, bz + 0.11, 0, 0, -a)); }
    grp.add(new T.Mesh(K.merge(parts), K.vmat()));
    // the doors: two pairs of glass leaves. One mesh holds the two leaves that slide to the left, the other the two that slide to the right
    const leaves = [[-3.875, 1.625], [-1.625, 3.875]].map((xs, i) => { const m = mk('termLeaf' + i, () => xs.flatMap(doorLeaf)); m.position.z = zf + 0.06; grp.add(m); return m; });
    const text = o.text === undefined ? 'נמל התעופה' : o.text;
    if (text) { // the name stands on the canopy, between two suns with a plane in each
      const sign = K.sign(text, { h: 1.7, bg: '#ffffff', fg: '#2f6fd6', border: '#ffd35a', pad: 0.5 }), hw = sign.userData.w / 2, sz = zf + 3.4;
      sign.position.set(0, 7.75, sz + 0.1); grp.add(sign);
      const more = [gb(hw * 2 + 5.6, 0.2, 0.2, WHITE, 0, 6.75, sz), gb(0.16, 0.8, 0.16, WHITE, -hw - 1.5, 6.45, sz), gb(0.16, 0.8, 0.16, WHITE, hw + 1.5, 6.45, sz)];
      [-1, 1].forEach((s) => more.push(K.g(new T.CylinderGeometry(0.98, 0.98, 0.12, 18), GOLD, s * (hw + 1.5), 7.75, sz, PI / 2), flat(planeShape(), '#2f6fd6', s * (hw + 1.5), 7.75, sz + 0.08, 0.72, -0.9)));
      grp.add(new T.Mesh(K.merge(more), K.vmat()));
    }
    shadow(grp, W * 0.56, D * 0.9, 0, 0.5, 0.2);
    u.r = Math.hypot(W, D) / 2 + 2; u.h = 13.2; u.w = W; u.d = D; u.doorZ = zf;
    let want = o.open ? 1 : 0, k = want;
    u.open = function (on) { want = on === false ? 0 : 1; };
    u.update = function (dt) { k = damp(k, want, 3, dt); leaves[0].position.x = -k * 1.1; leaves[1].position.x = k * 1.1; };
    u.update(0);
  };
  /* one leaf of a glass door, 2.25 m wide, its middle at cx */
  function doorLeaf(cx) {
    return [gb(2.25, 3.1, 0.07, tint(GLASS_L, WHITE, 0.25), cx, 1.6, 0), gb(2.25, 0.12, 0.1, WHITE, cx, 3.14, 0), gb(2.25, 0.14, 0.1, WHITE, cx, 0.1, 0), gb(0.1, 3.1, 0.1, WHITE, cx - 1.08, 1.6, 0), gb(0.1, 3.1, 0.1, WHITE, cx + 1.08, 1.6, 0)];
  }
  /* the long low hall where the planes stand at their gates: a band of glass, a white roof with a teal edge, a yellow
     round sign over every gate. opts.len (along x), opts.gates (how many). Its glass looks along +Z */
  MAKERS.concourse = function (grp, u, o) {
    const L = o.len || 90, D = o.d || 10, H = 6.4, zf = D / 2, n = Math.round(L / 5), bw = L / n, gates = o.gates || Math.max(1, Math.round(L / 30));
    grp.add(mk('concourse' + L + '_' + gates, () => {
      const parts = [gb(L, H, D - 0.6, WALL, 0, H / 2, -0.3), gb(L + 0.4, 0.5, 0.5, STONE, 0, 0.25, zf), gb(L, 1.6, 0.4, WALL, 0, 1.3, zf - 0.1)];
      for (let i = 0; i < n; i++) { const x0 = -L / 2 + i * bw; parts.push(face(i % 2 ? GLASS : tint(GLASS, WHITE, 0.16), [x0, 2.1, zf], [x0 + bw, 2.1, zf], [x0 + bw, H - 0.2, zf], [x0, H - 0.2, zf])); if (i % 2) parts.push(face('#e0f5fc', [x0 + 0.8, 2.5, zf + 0.04], [x0 + 1.5, 2.5, zf + 0.04], [x0 + 3.6, 5.6, zf + 0.04], [x0 + 2.9, 5.6, zf + 0.04])); }
      for (let i = 0; i <= n; i++) parts.push(gb(0.16, H - 2.1, 0.18, WHITE, -L / 2 + i * bw, (H + 2.1) / 2, zf + 0.05));
      parts.push(gb(L + 2.4, 0.45, D + 2.6, WHITE, 0, H + 0.2, 0.5), gb(L + 2.5, 0.2, 0.2, TEAL, 0, H + 0.1, zf + 1.85));
      for (let k = 0; k < gates; k++) { const x = ((k + 0.5) / gates - 0.5) * L; parts.push(K.g(new T.CylinderGeometry(0.85, 0.85, 0.14, 14), GOLD, x, H + 1.35, zf + 0.9, PI / 2), K.g(new T.CylinderGeometry(0.62, 0.62, 0.18, 14), WHITE, x, H + 1.35, zf + 0.9, PI / 2), gb(0.14, 0.7, 0.14, WHITE, x, H + 0.7, zf + 0.9), flat(planeShape(), '#2f6fd6', x, H + 1.35, zf + 1.0, 0.42, -0.9)); }
      return parts;
    }));
    shadow(grp, L * 0.54, D * 0.8, 0, 0, 0.18);
    u.r = Math.hypot(L, D) / 2; u.h = H + 2.2; u.len = L; u.d = D; u.roof = H;
  };
  /* the bridge from a gate to the door of a plane: a round turret on a column, a tunnel with a row of windows on legs
     with wheels, a head that turns to the plane. It runs along +Z; opts.len, opts.turn (the head: -π/2 = it looks to +x).
     userData.floor = the height of its floor (the sill of an airliner's door is at 2.35) */
  MAKERS.jetbridge = function (grp, u, o, rnd, seed) {
    const L = o.len || 12, turn = o.turn === undefined ? -PI / 2 : o.turn, F = 2.3, cy = F + 1.25;
    grp.add(mk('jetbridge' + L + '_' + Math.round(turn * 100), () => {
      const parts = [gc(0.5, 0.6, F, 8, STEEL, 0, F / 2, 0), gc(1.9, 1.9, 2.6, 12, WHITE, 0, cy + 0.05, 0), gc(2.05, 2.05, 0.22, 12, TEAL, 0, cy + 1.4, 0), gc(2.0, 2.0, 0.18, 12, STEEL, 0, F - 0.1, 0)];
      const tun = (z0, z1, w, h, col) => { const zc = (z0 + z1) / 2, len = z1 - z0; parts.push(gb(w, h, len, col, 0, cy, zc), gb(w + 0.04, 0.24, len, TEAL, 0, cy - h / 2 + 0.3, zc), face(GLASS, [w / 2 + 0.02, cy - 0.1, z1 - 0.4], [w / 2 + 0.02, cy - 0.1, z0 + 0.4], [w / 2 + 0.02, cy + 0.7, z0 + 0.4], [w / 2 + 0.02, cy + 0.7, z1 - 0.4]), face(GLASS, [-w / 2 - 0.02, cy - 0.1, z0 + 0.4], [-w / 2 - 0.02, cy - 0.1, z1 - 0.4], [-w / 2 - 0.02, cy + 0.7, z1 - 0.4], [-w / 2 - 0.02, cy + 0.7, z0 + 0.4])); };
      tun(1.5, L * 0.55, 2.5, 2.5, WHITE); tun(L * 0.5, L - 1.2, 2.25, 2.25, OFFW);
      // the legs with their wheels, under the far end
      const lz = L - 3.2;
      parts.push(gb(3.4, 0.3, 0.5, STEEL, 0, F - 0.2, lz), gb(0.3, F - 0.5, 0.4, STEEL, 1.5, (F - 0.1) / 2 + 0.2, lz), gb(0.3, F - 0.5, 0.4, STEEL, -1.5, (F - 0.1) / 2 + 0.2, lz), gb(3.6, 0.3, 0.7, '#8a94a4', 0, 0.55, lz), disc(0.42, 0.3, 10, TYRE, 1.5, 0.42, lz), disc(0.42, 0.3, 10, TYRE, -1.5, 0.42, lz), disc(0.2, 0.34, 6, GOLD, 1.5, 0.42, lz), disc(0.2, 0.34, 6, GOLD, -1.5, 0.42, lz));
      // the head: a round cab, and the soft dark hood that meets the plane
      const head = [gc(1.75, 1.75, 2.6, 10, WHITE, 0, 0, 0), gc(1.88, 1.88, 0.22, 10, TEAL, 0, 1.35, 0), gb(2.5, 2.4, 0.9, '#5a6379', 0, -0.05, 1.75), gb(2.1, 2.0, 0.94, '#fff1c4', 0, -0.1, 1.76), gb(2.7, 0.3, 1.0, GOLD, 0, -1.25, 1.75)];
      moved(head, 0, cy + 0.05, L, turn).forEach((g) => parts.push(g));
      return parts;
    }));
    shadow(grp, 2.0, L * 0.6, 0, L / 2, 0.18);
    u.r = L / 2 + 2; u.h = cy + 1.6; u.len = L; u.floor = F;
  };
  /* The control tower: a white shaft, a glass cab with a walkway round it, a striped mast with a red light that blinks,
     a small radar that turns on its roof. 37 m to the tip of the mast. */
  MAKERS.tower = function (grp, u, o, rnd, seed) {
    const H = o.h || 24, cabY = H + 3.4;
    grp.add(mk('tower' + H, () => {
      const parts = [gc(2.3, 3.3, H, 8, WALL, 0, H / 2, 0), gc(3.7, 4.1, 1.0, 8, STONE, 0, 0.5, 0), gc(4.9, 2.3, 2.6, 8, WHITE, 0, H + 1.3, 0), gc(5.6, 5.6, 0.3, 12, WHITE, 0, H + 2.7, 0)];
      parts.push(K.g(new T.TorusGeometry(5.5, 0.07, 4, 16), TEAL, 0, H + 3.7, 0, PI / 2));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; parts.push(gc(0.05, 0.05, 0.9, 4, WHITE, Math.cos(a) * 5.5, H + 3.25, Math.sin(a) * 5.5)); }
      // the cab: twelve panes that lean out, between white posts
      const R0 = 4.3, R1 = 5.1, y0 = H + 2.85, y1 = H + 6.0;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, pt = (ang, r, y) => [Math.sin(ang) * r, y, Math.cos(ang) * r];
        parts.push(face(i % 2 ? GLASS : tint(GLASS, GLASS_L, 0.6), pt(a, R0, y0), pt(b, R0, y0), pt(b, R1, y1), pt(a, R1, y1)), tube(pt(a, R0 + 0.03, y0), pt(a, R1 + 0.03, y1), 0.09, WHITE, 4));
      }
      parts.push(gc(5.7, 5.3, 0.5, 12, WHITE, 0, y1 + 0.25, 0), gc(5.75, 5.75, 0.16, 12, '#ff8fc0', 0, y1 + 0.08, 0), gc(2.4, 5.0, 0.9, 12, OFFW, 0, y1 + 0.95, 0), gc(0.9, 1.2, 0.8, 8, WHITE, 0, y1 + 1.8, 0));
      // a stripe of colour up the shaft, windows, a door
      for (let i = 0; i < 5; i++) parts.push(gb(1.0, 1.5, 0.12, i % 2 ? GLASS : GLASS_D, 0, 4 + i * 4.2, 3.12 - (4 + i * 4.2) * (1.0 / H) + 0.02, -0.04));
      parts.push(gb(1.5, 2.4, 0.2, TEAL, 0, 2.1, 3.38), gb(1.9, 0.2, 0.9, '#ff8fc0', 0, 3.45, 3.6));
      // the mast, in red and white
      for (let i = 0; i < 6; i++) parts.push(gc(0.1, 0.1, 1.0, 5, i % 2 ? WHITE : '#ff6b6b', 3.4, y1 + 1.0 + i * 1.0, -1.2));
      parts.push(gb(4.2, 3.0, 5.2, WALL, -5.6, 1.5, -1), gb(4.5, 0.3, 5.5, TEAL, -5.6, 3.15, -1), gb(0.1, 1.0, 1.4, GLASS, -3.47, 1.9, 0), gb(0.1, 1.0, 1.4, GLASS, -3.47, 1.9, -2.2));
      return parts;
    }));
    const y1 = H + 6.0;
    const dish = mk('towerDish', () => [gc(0.1, 0.1, 0.9, 5, STEEL, 0, 0.45, 0), gb(3.4, 0.9, 0.16, '#ff8a3d', 0, 1.2, 0, 0.25), gb(3.5, 0.12, 0.2, WHITE, 0, 1.68, 0.12), gb(0.5, 0.2, 0.2, STEEL, 0, 0.85, 0)]);
    dish.position.set(0, y1 + 2.2, 0); grp.add(dish);
    const lampOn = mk('towerLamp', () => [gs('#ff5a5a', 3.4, y1 + 7.2, -1.2, 0.3)], litMat()), glow = halo('#ff7a7a', 3.4, 0.8);
    glow.position.set(3.4, y1 + 7.2, -1.2); grp.add(lampOn, glow);
    shadow(grp, 5.5, 5.5, 0, 0, 0.24);
    u.r = 6; u.h = y1 + 7.6; u.cab = cabY;
    const ph = seed * 0.7;
    u.update = function (dt, t) { dish.rotation.y = t * 1.3 + ph; const on = (t * 0.7 + ph) % 1 < 0.35; lampOn.visible = glow.visible = on; };
  };
  /* The radar: a big curved dish that turns on its tower (seed 1: a white ball on a tower, the kind that hides a radar) */
  MAKERS.radar = function (grp, u, o, rnd, seed) {
    const dome = o.dome === undefined ? seed % 2 === 1 : !!o.dome;
    grp.add(mk('radarBase' + (dome ? 'd' : ''), () => {
      const parts = [gc(1.5, 2.3, 6, 8, WALL, 0, 3, 0), gc(2.8, 2.8, 0.3, 10, STEEL, 0, 6.15, 0), gc(2.6, 2.9, 0.8, 8, STONE, 0, 0.4, 0), gb(0.9, 1.9, 0.2, TEAL, 0, 1.75, 2.02, -0.13)];
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; parts.push(gc(0.04, 0.04, 0.8, 4, WHITE, Math.cos(a) * 2.7, 6.7, Math.sin(a) * 2.7)); }
      parts.push(K.g(new T.TorusGeometry(2.7, 0.05, 4, 14), '#ff8fc0', 0, 7.1, 0, PI / 2));
      for (let i = 0; i < 3; i++) parts.push(gc(1.62 + (2 - i) * 0.26, 1.64 + (2 - i) * 0.26, 0.3, 8, i % 2 ? WHITE : '#ff8fc0', 0, 1.6 + i * 1.7, 0));
      if (dome) parts.push(paintWhere(K.g(new T.IcosahedronGeometry(3.3, 1), WHITE, 0, 8.6, 0, 0, 0, 0, 1, 1, 1, true), (x, y, z) => (Math.round(x * 3.1 + y * 5.3 + z * 7.7) % 3 === 0 ? '#eaf0f6' : null)));
      return parts;
    }));
    let rotor = null;
    if (!dome) {
      rotor = mk('radarDish', () => {
        // the reflector: a wide sheet curved across and a little from top to bottom, its hollow to +Z, in stripes of orange and white
        const NX = 10, NY = 3, W = 7.2, Hd = 2.8, pos = [], col = [], c = new T.Color();
        const pt = (i, j) => { const a = (i / NX - 0.5) * (W / 6.2), v = j / NY - 0.5; return [Math.sin(a) * 6.2, 2.9 + v * Hd, 0.6 - (1 - Math.cos(a)) * 6.2 - v * v * 1.1 + v * 0.35]; };
        for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
          const a = pt(i, j), b = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1);
          c.set(i % 2 ? WHITE : '#ff9d4d');
          [a, b, d, a, d, e].forEach((p) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); });
        }
        const dish = new T.BufferGeometry();
        dish.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); dish.setAttribute('color', new T.Float32BufferAttribute(col, 3)); dish.computeVertexNormals();
        const rim = (j) => { const p = []; for (let i = 0; i <= NX; i += 2) p.push(pt(i, j)); return sweep(p, p.map(() => 0.09), WHITE, 5, 2); };
        return [dish, rim(0), rim(NY), gc(0.22, 0.3, 1.3, 6, STEEL, 0, 0.65, 0), gb(0.5, 1.9, 0.3, STEEL, 0, 2.0, 0.1), tube([0, 2.4, 0.4], [0, 2.9, 3.2], 0.07, STEEL, 4), tube([0, 1.6, 0.4], [0, 2.9, 3.2], 0.07, STEEL, 4), gs('#ff6b6b', 0, 2.95, 3.35, 0.26)];
      }, twoSided());
      rotor.position.y = 6.3; grp.add(rotor);
    }
    shadow(grp, 3.4, 3.4, 0, 0, 0.22);
    u.r = 3.6; u.h = 11.8;
    const ph = seed * 1.9;
    u.update = function (dt, t) { if (rotor) rotor.rotation.y = t * 0.9 + ph; };
  };
  /* a hangar: a round roof in two soft colours, its big door open (a small plane fits inside). 20 m wide, 16 deep */
  MAKERS.hangar = function (grp, u, o, rnd, seed) {
    const cols = [['#bfe9ee', '#e9f8fa'], ['#ffd9e8', '#fff2f7'], ['#ffe9b0', '#fff7de']][seed % 3], W = 20, D = 16, R = W / 2, HS = 0.82;
    grp.add(mk('hangar' + (seed % 3), () => {
      const parts = [], N = 10;
      for (let i = 0; i < N; i++) { // the roof: bands from one side over the top to the other
        const a = (i / N) * PI, b = ((i + 1) / N) * PI, pa = [-Math.cos(a) * R, Math.sin(a) * R * HS], pb = [-Math.cos(b) * R, Math.sin(b) * R * HS], col = cols[i % 2];
        parts.push(face(col, [pa[0], pa[1], D / 2], [pb[0], pb[1], D / 2], [pb[0], pb[1], -D / 2], [pa[0], pa[1], -D / 2]));
        parts.push(face(WALL, [pb[0], pb[1], -D / 2], [pa[0], pa[1], -D / 2], [0, 0, -D / 2]), face(WHITE, [pa[0], pa[1], D / 2 + 0.02], [0, 0.01, D / 2 + 0.02], [pb[0], pb[1], D / 2 + 0.02]));
      }
      // the open door: the dark of the inside, the two halves of the door pushed aside
      parts.push(flat(rrect(-6.6, 0, 6.6, 5.6, 0.5), '#4b5674', 0, 0.02, D / 2 + 0.05), flat(rrect(-6.2, 0, 6.2, 1.2, 0.2), '#6b7896', 0, 0.02, D / 2 + 0.07));
      parts.push(gb(2.6, 5.6, 0.25, cols[0], -7.7, 2.8, D / 2 + 0.3), gb(2.6, 5.6, 0.25, cols[0], 7.7, 2.8, D / 2 + 0.3), gb(14.2, 0.3, 0.5, STEEL, 0, 5.75, D / 2 + 0.25));
      [-7.7, 7.7].forEach((x) => { for (let i = 0; i < 3; i++) parts.push(gb(0.5, 0.9, 0.06, GLASS, x - 0.75 + i * 0.75, 3.9, D / 2 + 0.44)); });
      parts.push(gs('#ff6b6b', 0, R * HS + 0.4, D / 2 - 0.6, 0.3), gc(0.06, 0.06, 0.8, 4, STEEL, 0, R * HS + 0.1, D / 2 - 0.6));
      return parts;
    }));
    shadow(grp, R * 1.15, D * 0.65, 0, 0, 0.2);
    u.r = Math.hypot(W, D) / 2; u.h = R * HS + 0.8; u.w = W; u.d = D;
  };

  /* =====================================================================================
     the runway and what stands along it
     ===================================================================================== */
  /* the seven strokes of a digit, as rectangles in a box 1 wide and 2 tall */
  const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const SEGS = { a: [0, 1.85, 1, 0.3], b: [0.85, 1, 0.3, 2], c: [0.85, -1, 0.3, 2], d: [0, -1.85, 1, 0.3], e: [-0.85, -1, 0.3, 2], f: [-0.85, 1, 0.3, 2], g: [0, 0, 1, 0.3] }; // [x, y of its middle, w, h] in half-units
  /* The runway, lying flat: opts.len long (along z) and opts.w wide, with its white stripes, the "piano keys" at
     both ends and its number (opts.num, the end she rides towards; the other end gets the opposite one). */
  MAKERS.runway = function (grp, u, o) {
    const L = o.len || 420, W = o.w || 30, num = o.num === undefined ? 26 : o.num, other = (num + 18) % 36 || 36, key = 'runway' + L + '_' + W + '_' + num;
    // (long quads are cut every 25 m: a huge triangle that reaches far behind the camera is clipped badly on some GPUs)
    const q = (x0, z0, x1, z1) => { const g = new T.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0), 1, Math.max(1, Math.round(Math.abs(z1 - z0) / 25))); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); return g; };
    grp.add(mk(key + 'a', () => [K.paint(q(-W / 2 - 3, -L / 2 - 8, W / 2 + 3, L / 2 + 8), '#7d8696'), K.paint(q(-W / 2, -L / 2, W / 2, L / 2).translate(0, 0.02, 0), ASPHALT)], groundMat(1)));
    grp.add(mk(key + 'b', () => {
      const parts = [], w = (g) => parts.push(K.paint(g.translate(0, 0.05, 0), '#f7f3ea'));
      [-1, 1].forEach((s) => w(q(s * (W / 2 - 1.2) - 0.3, -L / 2 + 2, s * (W / 2 - 1.2) + 0.3, L / 2 - 2)));
      for (let z = -L / 2 + 62; z < L / 2 - 70; z += 26) w(q(-0.4, z, 0.4, z + 13)); // the middle line
      [-1, 1].forEach((e) => {
        for (let i = 0; i < 8; i++) { const x = (i - 3.5) * (W / 9.5); w(q(x - 0.75, e * (L / 2 - 4), x + 0.75, e * (L / 2 - 22))); } // the piano keys
        [-1, 1].forEach((s) => w(q(s * W * 0.2 - 1.4, e * (L / 2 - 78), s * W * 0.2 + 1.4, e * (L / 2 - 100))));
        // the number: it reads from the end it stands at
        const n = e < 0 ? num : other, ds = String(n < 10 ? '0' + n : n).split('');
        // (a pilot who lands there looks along −e·z: its right hand is +e·x, and the top of the digits is towards the far end)
        ds.forEach((d, k) => SEG7[d].split('').forEach((sg) => { const r = SEGS[sg], sc = 2.6, cx = (k - 0.5) * 6.4 * e, cz = e * (L / 2 - 40); w(q(cx + (r[0] - r[2] / 2) * sc * e, cz + (r[1] - r[3] / 2) * sc * -e, cx + (r[0] + r[2] / 2) * sc * e, cz + (r[1] + r[3] / 2) * sc * -e)); }));
      });
      return parts;
    }, groundMat(2)));
    u.r = L / 2; u.h = 0.1; u.len = L; u.w = W; u.flat = true;
  };
  /* a row of runway lights along z: opts.n lamps opts.gap apart, opts.color 'white' | 'blue' | 'green' | 'red' | 'amber'.
     A wave of light runs down the row towards +z (opts.chase: false = they glow steadily) */
  MAKERS.lights = function (grp, u, o, rnd, seed) {
    const n = o.n || 12, gap = o.gap || 10, base = new T.Color({ white: '#fff6d8', blue: '#7fbcff', green: '#6fe89a', red: '#ff7a7a', amber: '#ffc04d' }[o.color || 'white'] || o.color), chase = o.chase !== false, z0 = -((n - 1) * gap) / 2;
    grp.add(mk('lightStems' + n + '_' + gap, () => { const parts = []; for (let i = 0; i < n; i++) parts.push(gc(0.05, 0.08, 0.3, 5, '#e6eaf0', 0, 0.15, z0 + i * gap), gc(0.15, 0.11, 0.1, 6, '#8d97a6', 0, 0.34, z0 + i * gap)); return parts; }));
    const lens = [];
    for (let i = 0; i < n; i++) lens.push(K.g(new T.OctahedronGeometry(0.17), '#ffffff', 0, 0.46, z0 + i * gap, 0, 0, 0, 1, 0.8, 1));
    const lg = K.merge(lens), per = lg.attributes.position.count / n, lc = lg.attributes.color;
    grp.add(new T.Mesh(lg, litMat()));
    // a soft glow round every lamp: one cloud of points
    const pg = new T.BufferGeometry(), pp = new Float32Array(n * 3), pc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pp[i * 3 + 1] = 0.48; pp[i * 3 + 2] = z0 + i * gap; }
    pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3));
    const pts = new T.Points(pg, MAT.glowPts || (MAT.glowPts = new T.PointsMaterial({ size: 1.5, sizeAttenuation: true, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
    pts.frustumCulled = false; grp.add(pts);
    u.r = (n * gap) / 2; u.h = 0.6; u.len = (n - 1) * gap;
    const ph = seed * 0.37;
    u.update = function (dt, t) {
      const head = ((t * 9 + ph * 7) % (n + 6)) - 3;
      for (let i = 0; i < n; i++) {
        // (a lamp is never dim: in daylight a dark lamp reads as a hole; the wave only makes it shine brighter)
        const d = i - head, k = chase ? 0.78 + 0.22 * Math.max(0, 1 - (d * d) / 3.2) : 0.9 + 0.1 * Math.sin(t * 2 + i), g = chase ? 0.25 + 0.75 * Math.max(0, 1 - (d * d) / 3.2) : 0.6;
        for (let j = 0; j < per; j++) lc.setXYZ(i * per + j, Math.min(1, base.r * k + 0.12), Math.min(1, base.g * k + 0.12), Math.min(1, base.b * k + 0.12));
        pc[i * 3] = base.r * g; pc[i * 3 + 1] = base.g * g; pc[i * 3 + 2] = base.b * g;
      }
      lc.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    };
    u.update(0, 0);
  };
  /* a windsock on a striped pole: it swings and droops in the wind */
  MAKERS.windsock = function (grp, u, o, rnd, seed) {
    grp.add(mk('windsockPole', () => { const parts = [gc(0.13, 0.2, 0.3, 8, STONE, 0, 0.15, 0)]; for (let i = 0; i < 6; i++) parts.push(gc(0.065, 0.075, 1.0, 6, i % 2 ? '#ff6b6b' : WHITE, 0, 0.5 + i, 0)); return parts; }));
    const sock = mk('windsock', () => {
      const parts = [K.g(new T.TorusGeometry(0.46, 0.035, 4, 10), STEEL, 0, 0, 0.32), tube([0, 0, 0], [0, 0.44, 0.32], 0.02, STEEL, 3), tube([0, 0, 0], [0, -0.44, 0.32], 0.02, STEEL, 3)];
      for (let i = 0; i < 5; i++) parts.push(K.g(new T.CylinderGeometry(0.46 - (i + 1) * 0.055, 0.46 - i * 0.055, 0.66, 8, 1, true), i % 2 ? WHITE : '#ff8a3d', 0, 0, 0.65 + i * 0.66, PI / 2));
      return parts;
    }, twoSided());
    sock.position.y = 6.25; grp.add(sock);
    shadow(grp, 0.35, 0.35, 0, 0, 0.2);
    u.r = 0.4; u.h = 6.8;
    const ph = seed * 2.1;
    u.update = function (dt, t) { sock.rotation.y = Math.sin(t * 0.5 + ph) * 0.4 + Math.sin(t * 1.7 + ph) * 0.1; sock.rotation.x = 0.2 + Math.sin(t * 1.3 + ph) * 0.1 + Math.sin(t * 6.1 + ph) * 0.025; sock.scale.x = 1 + Math.sin(t * 7.3 + ph) * 0.05; };
  };
  /* a piece of the runway fence along z: white posts with teal caps, three wires. opts.len */
  MAKERS.fence = function (grp, u, o) {
    const L = o.len || 30, n = Math.max(1, Math.round(L / 3));
    grp.add(mk('fence' + L, () => {
      const parts = [];
      for (let i = 0; i <= n; i++) { const z = -L / 2 + (i * L) / n; parts.push(gb(0.1, 1.9, 0.1, WHITE, 0, 0.95, z), gb(0.14, 0.12, 0.14, TEAL, 0, 1.94, z)); }
      [0.5, 1.1, 1.7].forEach((y) => parts.push(gb(0.03, 0.03, L, STEEL, 0, y, 0)));
      return parts;
    }));
    u.r = L / 2; u.h = 2; u.len = L;
  };

  /* =====================================================================================
     what drives about on the apron
     ===================================================================================== */
  /* a suitcase standing at (x, y, z): w wide, h tall, d thick, turned by ry → parts */
  function bagParts(col, w, h, d, x, y, z, ry) {
    const dk = shade(col, 0.8);
    return moved([gb(w, h, d, col, 0, h / 2, 0), gb(w + 0.02, h * 0.09, d + 0.02, dk, 0, h * 0.28, 0), gb(w + 0.02, h * 0.09, d + 0.02, dk, 0, h * 0.72, 0),
      gb(w * 0.36, 0.035, 0.04, '#4b4664', 0, h + 0.06, 0), gb(0.035, 0.07, 0.04, '#4b4664', -w * 0.17, h + 0.03, 0), gb(0.035, 0.07, 0.04, '#4b4664', w * 0.17, h + 0.03, 0)], x, y, z, ry);
  }
  /* someone sitting at a wheel: body, head, cap. Built with the seat at the origin, looking along +z */
  function driverParts(v, vest) {
    const skn = SKIN[v % SKIN.length], hair = HAIR[(v * 3 + 2) % HAIR.length];
    return [gs(vest, 0, 0.36, 0, 0.2, 0.3, 0.17, 8, 5), gb(0.42, 0.07, 0.36, '#ffe14d', 0, 0.3, 0), gs(NAVY, 0, 0.06, 0.12, 0.2, 0.11, 0.26, 7, 4),
      gs(skn, 0, 0.83, 0.02, 0.19, 0.2, 0.19, 9, 7), gs(INK, 0.07, 0.85, 0.185, 0.026, 0.034, 0.02, 5, 3), gs(INK, -0.07, 0.85, 0.185, 0.026, 0.034, 0.02, 5, 3), gb(0.07, 0.016, 0.014, '#b0575f', 0, 0.76, 0.2),
      gs(BLUSH, 0.12, 0.79, 0.15, 0.035, 0.025, 0.02, 4, 3), gs(BLUSH, -0.12, 0.79, 0.15, 0.035, 0.025, 0.02, 4, 3),
      K.g(new T.SphereGeometry(0.205, 9, 5, 0, TAU, 0, PI * 0.5), '#ffd54d', 0, 0.87, 0.01), gb(0.3, 0.025, 0.14, '#ffd54d', 0, 0.9, 0.22, 0.15), gs(hair, 0, 0.8, -0.05, 0.19, 0.16, 0.17, 7, 4),
      tube([-0.19, 0.5, 0.02], [-0.14, 0.42, 0.42], 0.05, vest, 5, 0.045), gs(skn, -0.14, 0.42, 0.44, 0.055)];
  }
  /* The baggage train: a little tractor with its driver, and opts.n carts of suitcases behind it (4).
     drive(dt, speed): the wheels of the tractor turn and the carts snake a little · wave(seconds): the driver waves */
  MAKERS.baggagetrain = function (grp, u, o, rnd, seed) {
    const n = o.n === undefined ? 4 : o.n, v = seed % 5;
    const tug = new T.Group();
    tug.add(mk('tug' + v, () => {
      const parts = [gb(1.5, 0.5, 2.7, TEAL, 0, 0.62, 0), gb(1.5, 0.42, 0.95, TEAL, 0, 1.05, 0.85, 0.12), gb(1.52, 0.1, 2.72, WHITE, 0, 0.84, 0), gb(1.5, 0.75, 0.5, TEAL, 0, 1.1, -1.08),
        gb(1.6, 0.22, 0.16, '#4b5674', 0, 0.5, 1.38), gb(1.6, 0.22, 0.16, '#4b5674', 0, 0.5, -1.38), gs('#fff6c8', 0.5, 0.95, 1.33, 0.13, 0.13, 0.06), gs('#fff6c8', -0.5, 0.95, 1.33, 0.13, 0.13, 0.06),
        gb(0.9, 0.12, 0.6, '#4b5674', 0, 0.93, -0.25), gb(0.9, 0.6, 0.12, '#4b5674', 0, 1.2, -0.58), tube([0, 0.95, 0.42], [0, 1.32, 0.25], 0.03, '#4b5674', 4), K.g(new T.TorusGeometry(0.17, 0.03, 4, 10), '#4b5674', 0, 1.34, 0.24, -1.0),
        gc(0.035, 0.035, 0.7, 4, STEEL, 0.6, 1.8, -1.2), gb(0.14, 0.1, 0.5, '#4b5674', 0, 0.42, -1.6)];
      moved(driverParts(v, ORANGE), 0, 0.98, -0.28).forEach((g) => parts.push(g));
      return parts;
    }));
    const tw = [0.85, -0.85].map((z) => { const w = mk('tugWheel', () => [1, -1].flatMap((s) => [disc(0.36, 0.28, 10, TYRE, s * 0.72, 0, 0), disc(0.17, 0.32, 6, GOLD, s * 0.72, 0, 0), gb(0.34, 0.5, 0.09, '#f2b233', s * 0.72, 0, 0)])); w.position.set(0, 0.36, z); tug.add(w); return w; });
    const lampOn = mk('tugLamp', () => [gs('#ffb020', 0.6, 2.2, -1.2, 0.11)], litMat());
    tug.add(lampOn, mk('tugLampOff', () => [gs('#c98a2a', 0.6, 2.2, -1.2, 0.1)]));
    const arm = mk('tugArm' + v % SKIN.length, () => [gc(0.045, 0.05, 0.3, 5, ORANGE, 0, 0.15, 0), gc(0.04, 0.045, 0.24, 5, SKIN[v % SKIN.length], 0, 0.42, 0), gs(SKIN[v % SKIN.length], 0, 0.58, 0, 0.06)]);
    arm.position.set(0.2, 1.5, -0.26); tug.add(arm);
    grp.add(tug);
    const carts = [];
    for (let i = 0; i < n; i++) {
      const cv = (seed + i) % 4, c = mk('bagcart' + cv, () => {
        const r = K.rng(77 + cv * 13), parts = [gb(1.5, 0.12, 2.4, STEEL, 0, 0.52, 0), gb(1.56, 0.1, 0.1, TEAL, 0, 0.62, 1.16), gb(1.56, 0.1, 0.1, TEAL, 0, 0.62, -1.16), gb(0.08, 0.08, 0.9, '#4b5674', 0, 0.42, 1.6)];
        [[0.7, 1.15], [-0.7, 1.15], [0.7, -1.15], [-0.7, -1.15]].forEach(([x, z]) => parts.push(gb(0.07, 0.85, 0.07, WHITE, x, 1.0, z)));
        [-1, 1].forEach((s) => parts.push(gb(0.05, 0.05, 2.3, WHITE, s * 0.7, 1.4, 0), disc(0.24, 0.16, 8, TYRE, s * 0.68, 0.24, 0.8), disc(0.24, 0.16, 8, TYRE, s * 0.68, 0.24, -0.8), disc(0.1, 0.2, 6, WHITE, s * 0.68, 0.24, 0.8), disc(0.1, 0.2, 6, WHITE, s * 0.68, 0.24, -0.8)));
        // the suitcases: a row of big ones standing, smaller ones lying on them
        let z = -0.95;
        for (let k = 0; k < 4 && z < 0.8; k++) { const d = 0.36 + r() * 0.16, h = 0.62 + r() * 0.3, w = 0.95 + r() * 0.3; bagParts(BAGS[(cv * 3 + k * 2 + ((r() * 3) | 0)) % BAGS.length], w, h, d, (r() - 0.5) * 0.12, 0.58, z + d / 2, 0).forEach((g) => parts.push(g)); z += d + 0.07;
          if (k % 2 === 0) parts.push(gs(BAGS[(cv + k + 5) % BAGS.length], (r() - 0.5) * 0.5, 0.58 + h + 0.13, z - d / 2, 0.3, 0.15, 0.2, 7, 4)); }
        return parts;
      });
      c.position.z = -(3.25 + i * 3.25); grp.add(c); carts.push(c);
    }
    const len = 3 + n * 3.25;
    shadow(grp, 1.1, len * 0.56, 0, 1.5 - len / 2, 0.24);
    u.r = 1.2; u.h = 2.3; u.len = len; u.n = n;
    const ph = seed * 1.1;
    let dist = 0, sp = 0, waveT = 0, waveK = 0;
    u.drive = function (dt, speed) { sp = speed || 0; dist += sp * dt; for (const w of tw) w.rotation.x += (sp * dt) / 0.36; };
    u.wave = function (secs) { waveT = secs || 2.4; };
    u.update = function (dt, t) {
      lampOn.visible = (t * 1.4 + ph) % 1 < 0.5;
      const k = clamp(Math.abs(sp) / 3, 0, 1);
      carts.forEach((c, i) => { const a = dist * 0.55 - i * 0.9; c.rotation.y = Math.sin(a) * 0.05 * k; c.position.x = Math.sin(a - 0.5) * 0.07 * k; c.position.y = Math.abs(Math.sin(dist * 2.3 + i * 1.7)) * 0.02 * k; });
      waveT = Math.max(0, waveT - dt); waveK = damp(waveK, waveT > 0 ? 1 : 0, 8, dt);
      arm.rotation.set(0.5 * (1 - waveK), 0, -waveK * (0.5 + 0.35 * Math.sin(t * 11)));
      arm.visible = waveK > 0.02;
      sp = 0;
    };
  };
  /* the fuel truck, parked: a yellow tank with a blue drop on it */
  MAKERS.fueltruck = function (grp, u, o, rnd, seed) {
    grp.add(mk('fueltruck', () => {
      const parts = [gb(2.1, 0.3, 7.6, '#4b5674', 0, 0.75, -0.2), gc(1.15, 1.15, 4.6, 12, '#ffd54d', 0, 2.05, -1.3, PI / 2), gs('#ffd54d', 0, 2.05, 1.0, 1.15, 1.15, 0.45, 12, 5), gs('#ffd54d', 0, 2.05, -3.6, 1.15, 1.15, 0.45, 12, 5),
        gc(1.17, 1.17, 0.5, 12, WHITE, 0, 2.05, -1.3, PI / 2), gb(0.7, 0.08, 4.2, STEEL, 0, 3.24, -1.3), gc(0.3, 0.3, 0.14, 8, STEEL, 0, 3.26, -0.2), gc(0.3, 0.3, 0.14, 8, STEEL, 0, 3.26, -2.4),
        // the cab
        gb(2.3, 1.5, 1.9, WHITE, 0, 1.65, 2.75), gb(2.32, 0.6, 1.92, TEAL, 0, 1.2, 2.75), gb(2.1, 0.75, 0.1, GLASS, 0, 2.0, 3.68, -0.12), gb(0.08, 0.6, 1.0, GLASS, 1.16, 2.0, 2.9), gb(0.08, 0.6, 1.0, GLASS, -1.16, 2.0, 2.9),
        gb(2.4, 0.26, 0.2, '#4b5674', 0, 0.8, 3.72), gs('#fff6c8', 0.75, 1.15, 3.71, 0.15, 0.15, 0.06), gs('#fff6c8', -0.75, 1.15, 3.71, 0.15, 0.15, 0.06), gs('#ffb020', 0, 2.5, 2.6, 0.13),
        // the hose on its reel at the back
        K.g(new T.TorusGeometry(0.42, 0.13, 5, 12), '#4b5674', 1.0, 1.25, -3.85, 0, PI / 2, 0), gb(0.5, 0.9, 0.8, STEEL, -0.6, 1.35, -3.9), gb(0.06, 1.9, 0.06, STEEL, -1.0, 2.0, -3.7), gb(0.06, 1.9, 0.06, STEEL, -0.7, 2.0, -3.7)];
      for (let i = 0; i < 5; i++) parts.push(gb(0.34, 0.05, 0.05, STEEL, -0.85, 1.25 + i * 0.36, -3.7));
      [2.7, -1.6, -2.9].forEach((z) => [-1, 1].forEach((s) => parts.push(disc(0.5, 0.36, 10, TYRE, s * 0.98, 0.5, z), disc(0.24, 0.4, 6, WHITE, s * 0.98, 0.5, z))));
      // the drop
      const drop = new T.Shape(); drop.moveTo(0, 0.5); drop.bezierCurveTo(0.12, 0.2, 0.36, 0, 0.36, -0.2); drop.bezierCurveTo(0.36, -0.62, -0.36, -0.62, -0.36, -0.2); drop.bezierCurveTo(-0.36, 0, -0.12, 0.2, 0, 0.5);
      [1, -1].forEach((s) => { const g = flat(drop, '#5aa9ff', 0, 0, 0, 1.3, 0, 8); g.rotateY((s * PI) / 2); g.translate(s * 1.19, 2.05, -1.3); parts.push(g); });
      return parts;
    }));
    shadow(grp, 1.6, 4.6, 0, 0, 0.26);
    u.r = 4.2; u.h = 3.4; u.len = 8; u.wid = 2.4;
  };
  /* a luggage trolley somebody left on the way: soft to bump into (it rocks, and its bags hop). bump(side) */
  MAKERS.trolley = function (grp, u, o, rnd, seed) {
    const v = seed % 4, body = new T.Group();
    body.add(mk('trolley' + v, () => {
      const parts = [gb(0.7, 0.05, 0.95, STEEL, 0, 0.3, 0), tube([-0.33, 0.3, -0.45], [-0.33, 1.08, -0.56], 0.025, STEEL, 5), tube([0.33, 0.3, -0.45], [0.33, 1.08, -0.56], 0.025, STEEL, 5), tube([-0.36, 1.08, -0.56], [0.36, 1.08, -0.56], 0.035, TEAL, 6),
        tube([-0.33, 0.72, -0.51], [0.33, 0.72, -0.51], 0.02, STEEL, 4), gb(0.74, 0.1, 0.05, TEAL, 0, 0.34, 0.48)];
      [[0.3, -0.4], [-0.3, -0.4], [0, 0.42]].forEach(([x, z]) => parts.push(disc(0.11, 0.06, 8, TYRE, x, 0.11, z), gb(0.03, 0.2, 0.03, STEEL, x, 0.21, z)));
      bagParts(BAGS[v * 2 % BAGS.length], 0.62, 0.74, 0.3, 0, 0.33, -0.22, 0).forEach((g) => parts.push(g));
      bagParts(BAGS[(v * 2 + 3) % BAGS.length], 0.5, 0.46, 0.26, 0.02, 0.33, 0.14, 0.12).forEach((g) => parts.push(g));
      return parts;
    }));
    const top = mk('trolleyTop' + v, () => [gs(BAGS[(v + 5) % BAGS.length], 0, 0.14, 0, 0.27, 0.14, 0.17, 8, 5), gb(0.18, 0.03, 0.04, '#4b4664', 0, 0.29, 0), gs(WHITE, 0.12, 0.2, 0.13, 0.045, 0.045, 0.02)]);
    top.position.set(0, 0.8, 0.14); body.add(top);
    body.scale.setScalar(1.2);
    grp.add(body); shadow(grp, 0.55, 0.7, 0, 0, 0.24);
    u.r = 0.52; u.h = 1.35; u.soft = true;
    let jt = -1;
    const wob = wobbler(u, body, { amp: 0.2, freq: 12, damp: 4, hop: 0.06, onBump: () => { jt = 0; } });
    u.update = function (dt) {
      wob(dt);
      if (jt >= 0) { jt += dt; const k = jt / 0.5; top.position.y = 0.8 + Math.max(0, 4 * k * (1 - k)) * 0.3; top.rotation.y += dt * 5 * Math.max(0, 1 - k); if (k >= 1) { jt = -1; top.position.y = 0.8; } }
    };
  };
  /* a bike rack with five hoops and a round blue sign. Bikes stand across it (front = +Z) at userData.slots (x) */
  MAKERS.bikerack = function (grp, u, o) {
    const n = o.n || 5, gap = 0.9, w = n * gap + 0.4;
    grp.add(mk('bikerack' + n, () => {
      const parts = [gb(w, 0.08, 1.0, STONE, 0, 0.04, 0)];
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap - gap / 2 + 0.1; parts.push(K.g(new T.TorusGeometry(0.3, 0.035, 5, 10, PI), TEAL, x, 0.62, 0, 0, PI / 2, 0), gc(0.035, 0.035, 0.56, 5, TEAL, x, 0.34, 0.3), gc(0.035, 0.035, 0.56, 5, TEAL, x, 0.34, -0.3)); }
      // the sign: a white bike on blue
      const sx = w / 2 + 0.35, sy = 2.25, z = 0.07, B = '#ffffff';
      parts.push(gc(0.045, 0.055, 2.3, 6, WHITE, sx, 1.15, 0), K.g(new T.CylinderGeometry(0.5, 0.5, 0.06, 18), WHITE, sx, sy, 0.02, PI / 2), K.g(new T.CylinderGeometry(0.44, 0.44, 0.08, 18), '#2f6fd6', sx, sy, 0.02, PI / 2));
      parts.push(K.g(new T.TorusGeometry(0.115, 0.022, 4, 10), B, sx - 0.19, sy - 0.1, z), K.g(new T.TorusGeometry(0.115, 0.022, 4, 10), B, sx + 0.19, sy - 0.1, z),
        tube([sx - 0.19, sy - 0.1, z], [sx - 0.06, sy + 0.1, z], 0.018, B, 3), tube([sx - 0.06, sy + 0.1, z], [sx + 0.12, sy + 0.1, z], 0.018, B, 3), tube([sx + 0.12, sy + 0.14, z], [sx + 0.19, sy - 0.1, z], 0.018, B, 3), tube([sx - 0.06, sy + 0.1, z], [sx + 0.02, sy - 0.1, z], 0.018, B, 3), tube([sx - 0.19, sy - 0.1, z], [sx + 0.02, sy - 0.1, z], 0.018, B, 3), tube([sx - 0.11, sy + 0.15, z], [sx - 0.01, sy + 0.15, z], 0.02, B, 3));
      return parts;
    }));
    shadow(grp, w * 0.55, 0.7, 0, 0, 0.16);
    u.r = w / 2 + 0.5; u.h = 2.8; u.slots = []; for (let i = 0; i < n; i++) u.slots.push((i - (n - 1) / 2) * gap);
  };

  /* =====================================================================================
     signs and flags
     ===================================================================================== */
  /* a road sign with a white plane on blue: opts.dir 'up' (straight on) | 'left' | 'right' — the way its nose points,
     seen by whoever reads the sign. The plate looks along +Z */
  MAKERS.roadsign = function (grp, u, o) {
    const dir = o.dir || 'up', rz = dir === 'left' ? PI / 2 : dir === 'right' ? -PI / 2 : 0;
    grp.add(mk('roadsign' + dir, () => [gc(0.06, 0.07, 2.6, 6, '#e6eaf0', 0, 1.3, 0), gc(0.16, 0.2, 0.12, 8, STONE, 0, 0.06, 0),
      K.g(new T.ShapeGeometry(rrect(-0.92, -0.92, 0.92, 0.92, 0.24), 4), WHITE, 0, 2.95, 0.05), K.g(new T.ShapeGeometry(rrect(-0.82, -0.82, 0.82, 0.82, 0.18), 4), '#2f6fd6', 0, 2.95, 0.07), flat(planeShape(), WHITE, 0, 2.95, 0.09, 0.68, rz),
      gb(1.84, 1.84, 0.04, '#c9d0da', 0, 2.95, 0.02)]));
    shadow(grp, 0.3, 0.3, 0, 0, 0.2);
    u.r = 0.3; u.h = 3.9;
  };
  /* The big sign over the road where the way to the airport begins: a plane, an arrow and the name.
     It reads from +Z. opts: text, dir 'up' | 'left' | 'right' (the arrow), width (the road between its posts, ≥ 8) */
  MAKERS.bigsign = function (grp, u, o) {
    const W = Math.max(8, o.width || 9), A = W / 2 + 0.5, dir = o.dir || 'up', text = o.text === undefined ? 'נמל התעופה' : o.text, BH = 2.7, BY = 5.3, BW = Math.min(W + 1, 9.4);
    const rz = dir === 'left' ? PI / 2 : dir === 'right' ? -PI / 2 : 0;
    grp.add(mk('bigsign' + W + dir, () => {
      const parts = [];
      [-1, 1].forEach((s) => parts.push(gc(0.16, 0.2, BY + BH / 2, 8, '#e6eaf0', s * A, (BY + BH / 2) / 2, 0), gc(0.34, 0.4, 0.3, 8, STONE, s * A, 0.15, 0), gs(GOLD, s * A, BY + BH / 2 + 0.12, 0, 0.2)));
      parts.push(gb(A * 2, 0.16, 0.16, '#e6eaf0', 0, BY + BH / 2 - 0.2, -0.08), gb(A * 2, 0.16, 0.16, '#e6eaf0', 0, BY - BH / 2 + 0.2, -0.08));
      parts.push(gb(BW + 0.3, BH + 0.3, 0.1, WHITE, 0, BY, 0), gb(BW, BH, 0.14, '#2f6fd6', 0, BY, 0), gb(BW + 0.3, BH + 0.3, 0.06, '#c9d0da', 0, BY, -0.05));
      // the plane in a sun, and the arrow, at the left end of the board
      const px = -BW / 2 + 1.35;
      parts.push(K.g(new T.CircleGeometry(1.0, 20), GOLD, px, BY, 0.08), flat(planeShape(), WHITE, px, BY, 0.1, 0.78, rz - 0.0));
      const ax = -BW / 2 + 3.25, arrow = poly([[0, 0.9], [0.62, 0.15], [0.24, 0.15], [0.24, -0.9], [-0.24, -0.9], [-0.24, 0.15], [-0.62, 0.15]]);
      parts.push(flat(arrow, WHITE, ax, BY, 0.08, 1, rz));
      return parts;
    }));
    if (text) {
      const s = K.sign(text, { h: 1.25, bg: '#2f6fd6', fg: '#ffffff', pad: 0.2, radius: 0.1 }), maxW = BW - 4.5;
      if (s.userData.w > maxW) s.scale.setScalar(maxW / s.userData.w);
      s.position.set(BW / 2 - 0.3 - Math.min(s.userData.w, maxW) / 2, BY, 0.09); grp.add(s);
    }
    shadow(grp, 0.6, 0.6, -A, 0, 0.2); shadow(grp, 0.6, 0.6, A, 0, 0.2);
    u.r = W / 2; u.h = BY + BH / 2 + 0.4; u.inner = W; u.clear = BY - BH / 2 - 0.2; u.gate = true;
  };

  /* the flags of the countries she can fly to, drawn as they are (all on a cloth of 3 : 2) */
  const COUNTRIES = ['cyprus', 'england', 'france', 'japan', 'china', 'ukraine', 'romania'];
  const CYPRUS = [[0.02, 0.5], [0.08, 0.47], [0.13, 0.42], [0.2, 0.4], [0.26, 0.42], [0.3, 0.36], [0.34, 0.28], [0.4, 0.27], [0.5, 0.27], [0.62, 0.25], [0.72, 0.2], [0.82, 0.13], [0.92, 0.05], [0.99, 0], [0.97, 0.04], [0.88, 0.13], [0.8, 0.21], [0.74, 0.28],
    [0.72, 0.36], [0.74, 0.44], [0.78, 0.5], [0.72, 0.52], [0.66, 0.5], [0.61, 0.55], [0.6, 0.62], [0.52, 0.66], [0.44, 0.72], [0.41, 0.8], [0.36, 0.76], [0.3, 0.73], [0.22, 0.72], [0.14, 0.7], [0.09, 0.62], [0.07, 0.55]]; // the island, west to east
  const FLAG_DRAW = {
    cyprus(c) {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 3, 2);
      c.fillStyle = '#d57800'; c.beginPath(); CYPRUS.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](0.62 + p[0] * 1.78, 0.36 + p[1] * 0.98)); c.closePath(); c.fill();
      // two olive branches, crossed under it
      c.strokeStyle = '#4e5b31'; c.fillStyle = '#4e5b31'; c.lineWidth = 0.03; c.lineCap = 'round';
      [-1, 1].forEach((s) => {
        const pt = (t) => [1.5 + s * (-0.1 + t * 0.62), 1.66 - Math.sin(t * 1.5) * 0.36];
        c.beginPath(); for (let i = 0; i <= 10; i++) { const p = pt(i / 10); c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } c.stroke();
        for (let i = 1; i <= 6; i++) [-1, 1].forEach((k) => { const p = pt(i / 6.4); c.save(); c.translate(p[0], p[1] + k * 0.045); c.rotate(s * (-0.6 - i * 0.05) + k * s * 0.5); c.beginPath(); c.ellipse(0.05 * s, 0, 0.075, 0.028, 0, 0, TAU); c.fill(); c.restore(); });
      });
    },
    england(c) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 3, 2); c.fillStyle = '#ce1124'; c.fillRect(1.3, 0, 0.4, 2); c.fillRect(0, 0.8, 3, 0.4); },
    france(c) { ['#0055a4', '#ffffff', '#ef4135'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i, 0, 1.01, 2); }); },
    japan(c) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 3, 2); c.fillStyle = '#bc002d'; c.beginPath(); c.arc(1.5, 1, 0.6, 0, TAU); c.fill(); },
    china(c) {
      c.fillStyle = '#de2910'; c.fillRect(0, 0, 3, 2); c.fillStyle = '#ffde00';
      const star = (x, y, r, rot) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + (i * PI) / 5, rad = i % 2 ? r * 0.382 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * rad, y - Math.cos(a) * rad); } c.closePath(); c.fill(); };
      star(0.5, 0.5, 0.3, 0);
      [[1.0, 0.2], [1.2, 0.4], [1.2, 0.7], [1.0, 0.9]].forEach(([x, y]) => star(x, y, 0.1, Math.atan2(0.5 - x, -(0.5 - y)))); // each small star points at the big one
    },
    ukraine(c) { c.fillStyle = '#0057b7'; c.fillRect(0, 0, 3, 1.01); c.fillStyle = '#ffd700'; c.fillRect(0, 1, 3, 1); },
    romania(c) { ['#002b7f', '#fcd116', '#ce1126'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i, 0, 1.01, 2); }); },
  };
  S.COUNTRIES = COUNTRIES;
  /* one picture that holds all the flags, four to a row */
  function flagTex() {
    return TEX.flags || (TEX.flags = K.canvasTex(1024, 512, (c) => {
      COUNTRIES.forEach((id, i) => { c.save(); c.setTransform(256 / 3, 0, 0, 256 / 2, (i % 4) * 256, Math.floor(i / 4) * 256); c.beginPath(); c.rect(0, 0, 3, 2); c.clip(); FLAG_DRAW[id](c); c.restore(); });
    }, { anisotropy: 4 }));
  }
  const flagMat = () => MAT.flag || (MAT.flag = new T.MeshLambertMaterial({ map: flagTex(), side: T.DoubleSide }));
  /* flags on poles in a row along x, opts.gap apart: opts.list = the countries (all seven when left out).
     The cloths are one mesh and fly towards +x; seen from +Z each flag is the right way round. */
  function flagRow(grp, u, o, seed, list) {
    const n = list.length, gap = o.gap || 3.4, H = o.h || 7.2, FW = 2.5, FH = FW / 1.5, NX = 8, NY = 3, x0 = -((n - 1) * gap) / 2;
    grp.add(mk('flagPoles' + n + '_' + gap + '_' + H, () => { const parts = []; for (let i = 0; i < n; i++) { const x = x0 + i * gap; parts.push(gc(0.045, 0.07, H, 6, WHITE, x, H / 2, 0), gs(GOLD, x, H + 0.1, 0, 0.12), gc(0.2, 0.26, 0.2, 8, STONE, x, 0.1, 0)); } return parts; }));
    const per = (NX + 1) * (NY + 1), pos = new Float32Array(n * per * 3), uv = new Float32Array(n * per * 2), idx = [];
    list.forEach((id, f) => {
      const ci = Math.max(0, COUNTRIES.indexOf(id)), u0 = (ci % 4) / 4, v1 = 1 - Math.floor(ci / 4) / 2;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
        const k = f * per + j * (NX + 1) + i;
        pos[k * 3] = x0 + f * gap + 0.05 + (i / NX) * FW; pos[k * 3 + 1] = H - 0.12 - (j / NY) * FH; pos[k * 3 + 2] = 0;
        uv[k * 2] = u0 + (i / NX) * 0.25 * 0.998 + 0.0003; uv[k * 2 + 1] = v1 - (j / NY) * 0.5 * 0.996 - 0.001;
        if (i < NX && j < NY) idx.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    const rest = Float32Array.from(pos), cloth = new T.Mesh(g, flagMat());
    cloth.frustumCulled = false; grp.add(cloth);
    shadows(grp, list.map((id, i) => [x0 + i * gap, 0, 0.3]), 0.18);
    u.r = (n * gap) / 2; u.h = H + 0.3; u.list = list.slice();
    const ph = seed * 1.3;
    u.update = function (dt, t) {
      for (let f = 0; f < n; f++) for (let j = 0; j <= NY; j++) for (let i = 1; i <= NX; i++) {
        const k = (f * per + j * (NX + 1) + i) * 3, a = i / NX, w = t * 5.2 - a * 5.5 + f * 1.9 + ph;
        pos[k + 2] = Math.sin(w) * 0.2 * a + Math.sin(w * 1.7 + j) * 0.05 * a;
        pos[k + 1] = rest[k + 1] - a * a * 0.16 + Math.cos(w) * 0.04 * a;
        pos[k] = rest[k] - a * 0.1 + Math.cos(w) * 0.025 * a;
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    };
    u.update(0, 0);
  }
  MAKERS.flags = function (grp, u, o, rnd, seed) { flagRow(grp, u, o, seed, (o.list || COUNTRIES).filter((id) => FLAG_DRAW[id])); };
  MAKERS.flag = function (grp, u, o, rnd, seed) { const id = FLAG_DRAW[o.country] ? o.country : COUNTRIES[seed % COUNTRIES.length]; flagRow(grp, u, o, seed, [id]); u.country = id; };

  /* =====================================================================================
     the people who work here: opts.role 'pilot' | 'attendant' | 'marshal' (the one with the two wands who shows the
     planes where to go). wave(seconds), cheer(true | false); the marshal also signal(true | false)
     ===================================================================================== */
  MAKERS.crew = function (grp, u, o, rnd, seed) {
    const role = o.role || ['pilot', 'attendant', 'marshal'][seed % 3], v = seed % 6, key = 'crew' + role + v;
    const skn = SKIN[(v * 2 + 1) % SKIN.length], hair = HAIR[(v * 5 + 2) % HAIR.length];
    const leg = 0.8, tor = 0.52, hr = 0.172, tr = 0.165, hipY = leg, shY = leg + tor, hy = shY + hr * 0.92 + 0.03, L = tor * 0.95;
    const suit = role === 'pilot' ? NAVY : role === 'attendant' ? TEAL : NAVY, top = role === 'marshal' ? ORANGE : suit, sleeve = role === 'marshal' ? '#e9edf2' : suit;
    const fig = new T.Group();
    fig.add(mk(key, () => {
      const parts = [gs(skn, 0, hy, 0, hr, hr, hr, 9, 6), gs(INK, hr * 0.37, hy + hr * 0.04, hr * 0.9, 0.024, 0.03, 0.015, 5, 3), gs(INK, -hr * 0.37, hy + hr * 0.04, hr * 0.9, 0.024, 0.03, 0.015, 5, 3),
        gb(0.06, 0.014, 0.012, '#b0575f', 0, hy - hr * 0.36, hr * 0.92), gs(BLUSH, hr * 0.6, hy - hr * 0.2, hr * 0.76, 0.028, 0.02, 0.014, 4, 2), gs(BLUSH, -hr * 0.6, hy - hr * 0.2, hr * 0.76, 0.028, 0.02, 0.014, 4, 2),
        gc(0.05, 0.055, 0.07, 5, skn, 0, shY + 0.03, 0), gs(top, 0, shY - 0.012, 0, tr * 0.93, tr * 0.5, tr * 0.93, 8, 3)];
      const shoes = (c) => [-1, 1].forEach((s) => parts.push(gs(c, s * 0.085, 0.045, 0.035, 0.066, 0.05, 0.12, 6, 3)));
      if (role === 'attendant') {
        const DL = tor + leg * 0.42;
        parts.push(gc(tr * 0.84, tr * 1.6, DL, 9, TEAL, 0, shY - DL / 2, 0), gc(tr * 1.62, tr * 1.62, 0.05, 9, TEAL_D, 0, shY - DL + 0.03, 0), gc(tr * 0.92, tr * 0.98, 0.06, 9, GOLD, 0, hipY + 0.14, 0));
        [-1, 1].forEach((s) => parts.push(gc(0.05, 0.045, leg * 0.6, 5, skn, s * 0.085, leg * 0.3 + 0.04, 0)));
        shoes(NAVY);
        parts.push(gs('#ff8fc0', 0, shY + 0.015, tr * 0.55, 0.1, 0.045, 0.07, 6, 3), gs('#ff8fc0', 0.09, shY - 0.05, tr * 0.8, 0.045, 0.07, 0.03, 5, 3));
        parts.push(K.g(new T.SphereGeometry(hr * 1.07, 10, 5, 0, TAU, 0, PI * 0.52), hair, 0, hy + 0.005, -hr * 0.04, -0.42), gs(hair, 0, hy - hr * 0.2, -hr * 0.3, hr * 1.02, hr * 0.85, hr * 0.85, 8, 5), gs(hair, 0, hy + hr * 0.75, -hr * 0.75, hr * 0.42, hr * 0.42, hr * 0.42, 6, 4));
        parts.push(gc(hr * 0.52, hr * 0.6, 0.075, 8, TEAL, hr * 0.25, hy + hr * 0.95, hr * 0.1, 0.1, 0, -0.25), gs(GOLD, hr * 0.34, hy + hr * 0.98, hr * 0.62, 0.02));
      } else {
        parts.push(gc(tr * 0.9, tr, tor, 8, top, 0, hipY + tor / 2, 0), gs(suit, 0, hipY, 0, tr, tr * 0.5, tr, 8, 3));
        [-1, 1].forEach((s) => parts.push(gc(0.07, 0.064, leg - 0.05, 5, NAVY, s * 0.085, (leg - 0.05) / 2 + 0.05, 0)));
        shoes('#2a2640');
        if (role === 'pilot') {
          parts.push(gb(0.1, 0.2, 0.02, WHITE, 0, shY - 0.11, tr * 0.86), gb(0.04, 0.18, 0.024, '#ff8fc0', 0, shY - 0.14, tr * 0.9), gs(GOLD, 0.06, hipY + 0.24, tr * 0.93, 0.016), gs(GOLD, 0.06, hipY + 0.12, tr * 0.97, 0.016), gs(GOLD, -0.07, shY - 0.1, tr * 0.86, 0.03, 0.02, 0.012));
          parts.push(K.g(new T.SphereGeometry(hr * 1.1, 10, 5, 0, TAU, 0, PI * 0.5), NAVY, 0, hy + hr * 0.2, 0), gc(hr * 1.12, hr * 1.12, 0.05, 10, NAVY_D, 0, hy + hr * 0.32, 0), gb(hr * 1.5, 0.022, hr * 0.8, NAVY_D, 0, hy + hr * 0.36, hr * 1.02, 0.14), gs(GOLD, 0, hy + hr * 0.62, hr * 1.0, 0.035, 0.04, 0.02));
          parts.push(gs(hair, 0, hy - hr * 0.2, -hr * 0.22, hr * 1.03, hr * 0.78, hr * 0.9, 8, 5));
          if (v % 2) parts.push(gs(hair, 0, hy - hr * 0.5, -hr * 1.1, hr * 0.3, hr * 0.7, hr * 0.3, 6, 4));
        } else {
          parts.push(gc(tr * 1.0, tr * 1.08, 0.07, 8, '#ffe14d', 0, hipY + tor * 0.36, 0), gc(tr * 0.96, tr * 1.0, 0.07, 8, '#ffe14d', 0, hipY + tor * 0.7, 0));
          parts.push(K.g(new T.SphereGeometry(hr * 1.07, 10, 5, 0, TAU, 0, PI * 0.52), hair, 0, hy + 0.005, -hr * 0.04, -0.42));
          parts.push(gs('#ffd54d', hr * 1.02, hy, 0, 0.05, 0.085, 0.085, 6, 4), gs('#ffd54d', -hr * 1.02, hy, 0, 0.05, 0.085, 0.085, 6, 4), K.g(new T.TorusGeometry(hr * 1.06, 0.022, 4, 10, PI), '#4b5674', 0, hy, 0));
        }
      }
      return parts;
    }));
    const arm = (s) => {
      const m = mk(key + 'arm' + (role === 'marshal' ? s : ''), () => {
        const short = role === 'attendant' ? 0.4 : 1, parts = [gs(sleeve, 0, 0, 0, 0.058, 0.058, 0.058, 6, 3), gc(0.052, 0.049, L * short, 5, sleeve, 0, (-L * short) / 2, 0), gs(skn, 0, -L - 0.01, 0, 0.054, 0.054, 0.054, 6, 3)];
        if (short < 1) parts.push(gc(0.045, 0.041, L * (1 - short), 5, skn, 0, -L * short - (L * (1 - short)) / 2, 0));
        if (role === 'pilot') parts.push(gc(0.054, 0.054, 0.03, 5, GOLD, 0, -L * 0.82, 0), gc(0.054, 0.054, 0.03, 5, GOLD, 0, -L * 0.9, 0));
        if (role === 'marshal') parts.push(gc(0.03, 0.03, 0.16, 5, '#4b5674', 0, -L - 0.06, 0), gc(0.06, 0.045, 0.42, 6, '#ff7a2e', 0, -L - 0.35, 0), gs('#ffb46b', 0, -L - 0.57, 0, 0.06));
        return parts;
      });
      m.position.set(s * (tr + 0.048), shY - 0.04, 0); fig.add(m); return m;
    };
    const armL = arm(1), armR = arm(-1);
    grp.add(fig); shadow(grp, tr * 2.0, tr * 1.7, 0, 0, 0.24);
    u.r = 0.3; u.h = hy + hr * 1.3; u.role = role;
    const ph = seed * 1.3;
    let waveT = 0, waveK = 0, cheerOn = false, cheerK = 0, sigOn = role === 'marshal' && o.signal !== false, sigK = sigOn ? 1 : 0;
    u.wave = function (secs) { waveT = secs || 2.4; };
    u.cheer = function (on) { cheerOn = on !== false; };
    u.signal = function (on) { sigOn = on !== false; };
    u.update = function (dt, t) {
      waveT = Math.max(0, waveT - dt);
      waveK = damp(waveK, waveT > 0 ? 1 : 0, 9, dt); cheerK = damp(cheerK, cheerOn ? 1 : 0, 9, dt); sigK = damp(sigK, sigOn ? 1 : 0, 6, dt);
      const up = Math.max(cheerK, sigK * 0.92), beat = cheerK > sigK ? Math.sin(t * 13) * 0.22 : Math.sin(t * 4.2 + ph) * 0.42;
      let lz = 0.1 + up * (2.6 + beat), rz = -0.1 - up * (2.6 + (cheerK > sigK ? Math.sin(t * 13 + 1.3) * 0.22 : beat));
      if (waveK > 0) rz += -waveK * (2.4 + 0.38 * Math.sin(t * 11)) * (1 - up);
      armL.rotation.set(Math.sin(t * 1.2 + ph) * 0.04, 0, lz); armR.rotation.set(Math.sin(t * 1.2 + ph + 2) * 0.04, 0, rz);
      fig.position.y = cheerK * Math.abs(Math.sin(t * 7.5 + ph)) * 0.22;
      fig.rotation.y = Math.sin(t * 0.6 + ph) * 0.06;
    };
    u.update(0, 0);
  };

  /* =====================================================================================
     her treasures (collect() and reset() like a star)
     ===================================================================================== */
  /* a boarding pass: a card with a coloured edge, a little plane, and the part that is torn off at the gate */
  MAKERS.boardingpass = function (grp, u, o, rnd, seed) {
    const col = ['#ff8fc0', '#4fc9c9', '#b99cff', '#ff9d4d'][seed % 4];
    const m = new T.Mesh(geo('pass' + col, () => {
      const parts = [K.g(new T.ExtrudeGeometry(rrect(-0.36, -0.19, 0.36, 0.19, 0.05), { depth: 0.03, bevelEnabled: false, curveSegments: 3 }), '#fffaf0', 0, 0, -0.015)];
      [1, -1].forEach((s) => {
        const z = s * 0.018, f = (g) => { if (s < 0) g.rotateY(PI); parts.push(g); return g; };
        f(K.g(new T.PlaneGeometry(0.72, 0.09), col, 0, 0.135, 0.018)); f(K.g(new T.PlaneGeometry(0.012, 0.3), '#c9bfae', 0.17, -0.02, 0.018));
        f(flat(planeShape(), '#2f6fd6', -0.2, -0.03, 0.018, 0.105, -PI / 2)); f(K.g(new T.PlaneGeometry(0.2, 0.025), '#c9bfae', 0.0, 0.0, 0.018)); f(K.g(new T.PlaneGeometry(0.14, 0.025), '#c9bfae', -0.03, -0.07, 0.018));
        for (let i = 0; i < 5; i++) f(K.g(new T.PlaneGeometry(i % 2 ? 0.012 : 0.022, 0.16), INK, 0.215 + i * 0.03, -0.04, 0.018));
        f(K.g(new T.CircleGeometry(0.03, 8), GOLD, -0.3, 0.135, 0.019));
      });
      return K.merge(parts);
    }), glowMat('pass', '#ffb347', 0.2));
    m.rotation.z = 0.2; m.scale.setScalar(1.25);
    collectible(grp, u, o, m, '#fff3b0', 0.62, seed);
  };
  /* a little suitcase with stickers on it */
  MAKERS.suitcase = function (grp, u, o, rnd, seed) {
    const col = BAGS[seed % BAGS.length], dk = shade(col, 0.82);
    const m = new T.Mesh(geo('case' + col, () => {
      const parts = [K.g(new T.ExtrudeGeometry(rrect(-0.24, -0.2, 0.24, 0.2, 0.07), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 3 }), col, 0, 0, -0.08)];
      parts.push(gb(0.07, 0.445, 0.215, dk, -0.12, 0, 0), gb(0.07, 0.445, 0.215, dk, 0.12, 0, 0), K.g(new T.TorusGeometry(0.085, 0.02, 4, 8, PI), '#4b4664', 0, 0.225, 0), gs('#4b4664', -0.15, -0.245, 0, 0.035), gs('#4b4664', 0.15, -0.245, 0, 0.035));
      [1, -1].forEach((s) => { const f = (g) => { if (s < 0) g.rotateY(PI); parts.push(g); }; f(flat(heartShape(), WHITE, 0, 0.05, 0.105, 0.13, 0.2, 6)); f(flat(starShape(0.5, 0.22), GOLD, -0.005, -0.1, 0.105, 0.11, -0.3)); f(K.g(new T.CircleGeometry(0.035, 8), '#7de3e0', 0.19, 0.12, 0.105)); });
      return K.merge(parts);
    }), glowMat('case', '#ff9a00', 0.16));
    m.scale.setScalar(1.3);
    collectible(grp, u, Object.assign({ value: 3 }, o), m, '#ffe9c0', 0.7, seed);
  };
  /* a paper plane folded from coloured paper: it does not turn, it glides (the ride carries it across the road). opts.y */
  MAKERS.paperplane = function (grp, u, o, rnd, seed) {
    const col = ['#ff8fc0', '#4fc9c9', '#ffc94d', '#b99cff'][seed % 4], keel = shade(col, 0.86);
    const m = new T.Mesh(geo('paper' + col, () => {
      const N = [0, 0.02, 0.55], K0 = [0, -0.16, -0.4], parts = [];
      [1, -1].forEach((s) => {
        const W = [s * 0.42, 0.1, -0.45], M = [s * 0.07, 0.02, -0.45], fl = (c, a, b, d) => parts.push(s > 0 ? face(c, a, b, d) : face(c, a, d, b));
        fl(col, N, M, W); fl(WHITE, N, [s * 0.33, 0.088, -0.45], W); // the wing, and a white edge where the paper was folded (a hair above it)
        fl(keel, N, K0, M);
      });
      parts[1].translate(0, 0.004, 0); parts[4].translate(0, 0.004, 0);
      return K.merge(parts);
    }), MAT.paper || (MAT.paper = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: new T.Color('#ffffff'), emissiveIntensity: 0.18 })));
    m.scale.setScalar(1.5);
    collectible(grp, u, Object.assign({ glide: true, y: 1.15, value: 3 }, o), m, '#ffffff', 0.74, seed);
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant (the colours, the picture on a tail, a face)
     ---------------------------------------------------------------------------------
     airliner        roll(dt, speed), userData.thrust 0…1, gear(up), fly(height, pitch, bank), blink(seconds), wave(seconds);
                     opts.pilot: false, opts.lights: false, opts.size. userData.len / .span, .door (the sill of its front left door)
     skyplane        the same plane as one light mesh with a white trail, for high up; opts.trail: false, opts.size
     propplane       a little propeller plane; userData.thrust; opts.banner / opts.bannerBack (words it pulls), opts.air
     terminal        open(true | false) (its doors); opts.w, opts.d, opts.text; userData.w / .d / .doorZ
     concourse       opts.len (along x), opts.gates;  jetbridge  opts.len (along +z), opts.turn; userData.floor
     tower · radar · hangar     the control tower (its radar turns, its light blinks) · the big radar (opts.dome) · a hangar
     runway          opts.len (along z), opts.w, opts.num
     lights          a row of lamps along z: opts.n, opts.gap, opts.color, opts.chase
     windsock · fence (opts.len, along z) · fueltruck · bikerack (userData.slots)
     baggagetrain    drive(dt, speed), wave(seconds); opts.n carts
     trolley         bump(side); userData.soft
     roadsign        opts.dir 'up' | 'left' | 'right';   bigsign  opts.text, opts.dir, opts.width; reads from +Z
     flags · flag    opts.list / opts.country (DU.rideScene.airport.COUNTRIES), opts.gap, opts.h
     crew            opts.role 'pilot' | 'attendant' | 'marshal'; wave(seconds), cheer(on), signal(on)
     boardingpass · suitcase · paperplane     collect(), reset(); userData.gone, .value
     ===================================================================================== */
  S.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'airport-' + kind;
    if (!f) { console.warn('rideScene.airport: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 211), seed);
    if (!u.update) u.update = NOOP;
    return grp;
  };
  S.KINDS = Object.keys(MAKERS);
  /* the model standing still, as one geometry in its own coordinates (shadows, glows and plates of words are left out) */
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
})();
