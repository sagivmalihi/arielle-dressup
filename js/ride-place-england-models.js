/* ride-place-england-models.js — what stands, rolls and lives along the ride through London (the place: ride-place-england.js).
   Needs THREE + ride-kit.js (both loaded only when a ride starts).

     const guard = DU.rideScene.england.make('guard', { seed: 2 });   // a THREE.Group
     scene.add(guard); … every frame: guard.userData.update(dt, t);   … she rang: guard.userData.salute();

   The same conventions as ride-models.js: origin on the ground at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes on the ground), h (height), update(dt, t), …actions }.
   What stands still in a piece is one merged vertex-coloured mesh (one draw call); only what moves is separate.
   The fronts of the houses and of the palace are flat walls with ONE small texture drawn here (eight tiles: brick,
   stucco, palace stone, each with its window), as the city does it; doors, steps, railings and chimneys are real.
   The table at the bottom lists the kinds, their options and what they can do.

     DU.rideScene.england.still(kind, opts) → one BufferGeometry of the model standing still (for crowds and rows
                                              merged or instanced into the scenery; textured walls are left out) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const RS = (DU.rideScene = DU.rideScene || {}), S = (RS.england = RS.england || {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, UP, Va, Vb, Vd, Qa, Ea;
  let GEO = {}, MAT = {}, TEX = {}, auto = 0;
  const NOOP = function () {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  function ready() {
    if (K && T === window.THREE) return;
    T = window.THREE; K = DU.rideKit; GEO = {}; MAT = {}; TEX = {};
    UP = new T.Vector3(0, 1, 0); Va = new T.Vector3(); Vb = new T.Vector3(); Vd = new T.Vector3(); Qa = new T.Quaternion(); Ea = new T.Euler();
  }

  /* ---------- the colours of the place ---------- */
  const RED = '#e3463f', RED_D = '#c63a36', CREAM = '#fff3d6', WHITE = '#ffffff', INK = '#34344a', IRON = '#3d4154', GOLD = '#ffcf4a';
  const NAVY = '#2f3b63', FUR = '#2c2b3c', BLUSH = '#ffb1c9', GLASS = '#a9d4ec', GLASS_D = '#7fb4d6', TYRE = '#3c3f4a';
  const STONE = '#efe4cc', STONE_D = '#d9cbac', STONE_L = '#f9f3e3', SLATE = '#75829a', POT = '#d98a5f', BLUE = '#6fb1e6', BLUE_D = '#4a86c8';
  const LEAF = '#5cb86b', LEAF_L = '#7ccb6a', FLOWER = ['#ff8fc0', '#ffd54d', '#c79bff', '#ff6b6b', '#ffffff', '#ff9d4d'];
  const DOORS = ['#e3463f', '#2f6fd6', '#ffc93c', '#2f9a6a', '#ff8fc0', '#34344a', '#3fbfc0', '#8b6cf0'];
  const PASTEL = ['#ffd6e0', '#d3e9ff', '#fff0b3', '#d6f2da', '#e6dcff', '#ffe0c4'];
  const SKIN = ['#ffe0c8', '#f6cba3', '#e8ae7e', '#c98c5e', '#9b6642'];
  const shade = (col, k) => '#' + new T.Color(col).multiplyScalar(k).getHexString();
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();

  /* ---------- small helpers ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  const mk = (key, parts, mat) => new T.Mesh(geo(key, () => K.merge(parts())), mat || K.vmat());
  const gb = (w, h, d, col, x, y, z, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gc = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  /* a pipe without ends (posts, pots): half the triangles of gc */
  const gp = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg, 1, true), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gcone = (r, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.ConeGeometry(r, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  /* an ellipsoid */
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, 0, 0, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  /* a faceted blob (leaves, flowers, fur) */
  const gi = (r, col, x, y, z, sx = 1, sy = 1, sz = 1, det = 0) => K.g(new T.IcosahedronGeometry(r, det), col, x, y, z, 0, 0, 0, sx, sy, sz, true);
  /* a wheel-like disc whose axis is X; a round plate facing +Z */
  const disc = (r, w, seg, col, x, y, z) => K.g(new T.CylinderGeometry(r, r, w, seg), col, x, y, z, 0, 0, PI / 2);
  const plate = (r, d, seg, col, x, y, z) => K.g(new T.CylinderGeometry(r, r, d, seg), col, x, y, z, PI / 2, 0, 0);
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
  function rrect(x0, y0, x1, y1, r) {
    const q = Array.isArray(r) ? r : [r, r, r, r], s = new T.Shape();
    s.moveTo(x0 + q[0], y0); s.lineTo(x1 - q[1], y0); s.quadraticCurveTo(x1, y0, x1, y0 + q[1]);
    s.lineTo(x1, y1 - q[2]); s.quadraticCurveTo(x1, y1, x1 - q[2], y1);
    s.lineTo(x0 + q[3], y1); s.quadraticCurveTo(x0, y1, x0, y1 - q[3]);
    s.lineTo(x0, y0 + q[0]); s.quadraticCurveTo(x0, y0, x0 + q[0], y0);
    return s;
  }
  /* extrude a shape (in x/y) along z, centred on z */
  function ext(shape, depth, bevel, col, x, y, z, rx, ry, rz, bsegs, csegs) {
    const e = new T.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bsegs || 1, curveSegments: csegs || 3 });
    e.translate(0, 0, -depth / 2);
    return K.g(e, col, x || 0, y || 0, z || 0, rx || 0, ry || 0, rz || 0);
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
  /* a soft tapering tube through points (a tail, a smile). rads: one radius per point */
  function sweep(pts, rads, col, seg = 6, sub = 3) {
    const Pv = pts.map((p) => new T.Vector3(p[0], p[1], p[2])), curve = new T.CatmullRomCurve3(Pv, false, 'centripetal');
    const n = (Pv.length - 1) * sub, rings = [], pos = [], nor = [];
    const radAt = (k) => { const f = k * (rads.length - 1), i = Math.min(rads.length - 2, Math.floor(f)); return rads[i] + (rads[i + 1] - rads[i]) * (f - i); };
    for (let i = 0; i <= n; i++) {
      const k = i / n, p = curve.getPoint(k), tan = curve.getTangent(k).normalize(), ref = Math.abs(tan.x) > 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
      const B = new T.Vector3().crossVectors(tan, ref).normalize(), N = new T.Vector3().crossVectors(B, tan).normalize();
      rings.push({ p, B, N, r: radAt(k), tan });
    }
    const put = (ring, j, tip) => {
      const a = (j / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a), r = tip ? 0 : ring.r, off = tip ? ring.r * 0.55 * tip : 0;
      const dx = ring.N.x * ca + ring.B.x * sa, dy = ring.N.y * ca + ring.B.y * sa, dz = ring.N.z * ca + ring.B.z * sa;
      pos.push(ring.p.x + dx * r + ring.tan.x * off, ring.p.y + dy * r + ring.tan.y * off, ring.p.z + dz * r + ring.tan.z * off);
      if (tip) nor.push(ring.tan.x * tip, ring.tan.y * tip, ring.tan.z * tip); else nor.push(dx, dy, dz);
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const A = rings[i], Bn = rings[i + 1]; put(A, j); put(Bn, j + 1); put(Bn, j); put(A, j); put(A, j + 1); put(Bn, j + 1); }
    for (let j = 0; j < seg; j++) { put(rings[0], j + 1); put(rings[0], j); put(rings[0], j, -1); put(rings[n], j); put(rings[n], j + 1); put(rings[n], j, 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    return K.paint(g, col);
  }
  /* a big friendly eye looking along +Z (turned by yaw to the side): white, a large dark pupil, a sparkle */
  function eye(x, y, z, r, yaw = 0, col = INK) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (f, up, side) => [x + s * f * r + c * side * r, y + up * r, z + c * f * r - s * side * r];
    const p = at(0.42, 0.02, 0), h = at(0.86, 0.3, -0.26 * Math.sign(x || 1));
    return [gs(WHITE, x, y, z, r, r * 1.08, r, 8, 6), gs(col, p[0], p[1], p[2], r * 0.72, r * 0.8, r * 0.72, 7, 5), gs(WHITE, h[0], h[1], h[2], r * 0.24, r * 0.24, r * 0.2, 5, 3)];
  }
  const cheek = (x, y, z, r, yaw = 0) => K.g(new T.SphereGeometry(1, 6, 4), BLUSH, x, y, z, 0, yaw, 0, r, r * 0.72, r * 0.35);
  /* a smile drawn on a round muzzle: centre and radii of the ellipsoid, w = how wide (radians to each side), down = how far below its middle */
  function smileOn(cx, cy, cz, rx, ry, rz, w, down, r = 0.012, col = INK) {
    const pts = [];
    for (let i = -2; i <= 2; i++) { const f = (i / 2) * w, th = down * (1 - 0.5 * (i / 2) * (i / 2)); pts.push([cx + rx * Math.sin(f) * Math.cos(th) * 1.02, cy - ry * Math.sin(th) * 1.02, cz + rz * Math.cos(f) * Math.cos(th) * 1.02]); }
    return sweep(pts, [r * 0.6, r, r, r, r * 0.6], col, 4, 2);
  }
  function shadow(grp, rx, rz, op, x, z) {
    const b = K.blob(1, op === undefined ? 0.24 : op);
    b.scale.set(rx, rz === undefined ? rx : rz, 1); b.position.x = x || 0; b.position.z = z || 0;
    grp.add(b);
    return b;
  }
  /* a part of a body that can turn about a pivot: the geometry is drawn in body coordinates and stored moved by −pivot */
  function part(parent, key, build, pivot, mat) {
    const pv = pivot || [0, 0, 0];
    const g = geo(key, () => { const m = K.merge(build()); m.translate(-pv[0], -pv[1], -pv[2]); return m; });
    const m = new T.Mesh(g, mat || K.vmat()), pp = parent.userData.pivot || [0, 0, 0];
    m.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
    m.userData.pivot = pv;
    parent.add(m);
    return m;
  }
  /* materials of our own (the kit's shared one is K.vmat()) */
  const glowMat = (key, emissive, k, two) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(emissive), emissiveIntensity: k, side: two ? T.DoubleSide : T.FrontSide }));
  const litMat = () => MAT.lit || (MAT.lit = new T.MeshBasicMaterial({ vertexColors: true }));
  const twoSided = () => MAT.two || (MAT.two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  function halo(color, size, opacity) {
    const tex = TEX.halo || (TEX.halo = K.canvasTex(64, 64, (c) => {
      const gr = c.createRadialGradient(32, 32, 1, 32, 32, 31);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    }));
    const key = 'halo' + color + opacity, mat = MAT[key] || (MAT[key] = new T.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false }));
    const s = new T.Sprite(mat);
    s.scale.set(size, size, 1);
    return s;
  }
  /* a treasure, like the stars of the game: it floats, turns and glows; collect() pops and fades it (then userData.gone); reset() */
  function collectible(grp, u, o, mesh, haloCol, size, seed, value) {
    const y0 = o.y === undefined ? 0.95 : o.y, ph = seed * 1.7, hs = size * 2.5, tilt = mesh.rotation.z;
    const inner = new T.Group(), spin = new T.Group();
    inner.position.y = y0;
    const hl = o.halo === false ? null : halo(haloCol, hs, 0.45);
    if (hl) inner.add(hl);
    spin.add(mesh); inner.add(spin);
    const sh = o.shadow === false ? null : shadow(grp, size * 0.42, size * 0.42, 0.18);
    grp.add(inner);
    u.r = Math.round(size * 62) / 100; u.h = Math.round((y0 + size * 0.55) * 100) / 100; u.gone = false; u.value = value || 3;
    let ct = -1, own = false;
    const eachMat = (fn) => inner.traverse((c) => { if (c.material) fn(c); });
    u.collect = function () { if (ct >= 0 || u.gone) return; ct = 0; if (!own) { own = true; eachMat((c) => { c.material = c.material.clone(); c.material.transparent = true; }); } };
    u.reset = function () { ct = -1; u.gone = false; grp.visible = true; inner.scale.setScalar(1); if (own) eachMat((c) => { c.material.opacity = c.isSprite ? 0.45 : 1; }); if (sh) sh.material.opacity = 0.18; };
    u.update = function (dt, t) {
      if (u.gone) return;
      if (ct < 0) {
        spin.rotation.y = t * 1.9 + ph; mesh.rotation.z = tilt + Math.sin(t * 1.3 + ph) * 0.08;
        inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07;
        if (hl) hl.scale.setScalar(hs * (1 + 0.1 * Math.sin(t * 5 + ph)));
        return;
      }
      ct += dt;
      const k = Math.min(1, ct / 0.4), e = 1 - (1 - k) * (1 - k);
      spin.rotation.y += dt * 24; inner.scale.setScalar(1 + 0.9 * e); inner.position.y = y0 + 0.8 * e;
      eachMat((c) => { c.material.opacity = (c.isSprite ? 0.45 : 1) * (1 - k * k); });
      if (sh) sh.material.opacity = 0.18 * (1 - k);
      if (k >= 1) { u.gone = true; grp.visible = false; }
    };
  }

  /* ---------- the one texture of the fronts: eight tiles of 256 px, four in a row ----------
     0 red brick + sash window · 1 yellow brick + sash window · 2 stucco + sash window (white: the wall colour is the tint)
     3 ground floor, lined stucco (the door stands in front of it) · 4 ground floor + window
     5 palace stone + tall window over a little balustrade · 6 palace ground floor, an arched window · 7 red brick with a round blue plaque */
  function atlas() {
    if (TEX.atlas) return TEX.atlas;
    return (TEX.atlas = K.canvasTex(1024, 1024, (c) => {
      const tile = (i, draw) => { c.save(); c.translate((i % 4) * 256, Math.floor(i / 4) * 256); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); draw(); c.restore(); };
      const bricks = (base, dark, light, mortar, seed) => {
        c.fillStyle = mortar; c.fillRect(0, 0, 256, 256);
        const q = K.rng(seed);
        for (let row = 0; row < 16; row++) for (let i = -1; i < 7; i++) { const k = q(); c.fillStyle = k < 0.2 ? dark : k > 0.8 ? light : base; c.fillRect(i * 40 + (row % 2 ? 20 : 0) + 1, row * 16 + 1, 38, 14); }
      };
      const stucco = (lines) => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256);
        if (lines) { c.fillStyle = 'rgba(120,100,85,.17)'; for (let y = 29; y < 256; y += 32) c.fillRect(0, y, 256, 3); }
      };
      const sash = (x, y, w, h, cols, rows, arch) => {
        const shape = (gx, gy, gw, gh) => { c.beginPath(); if (arch) { c.moveTo(gx, gy + gh); c.lineTo(gx, gy + gw / 2); c.arc(gx + gw / 2, gy + gw / 2, gw / 2, PI, 0); c.lineTo(gx + gw, gy + gh); } else c.rect(gx, gy, gw, gh); c.closePath(); };
        c.fillStyle = 'rgba(70,55,60,.22)'; shape(x - 8, y - 8, w + 16, h + 13); c.fill();
        c.fillStyle = '#ffffff'; shape(x - 5, y - 5, w + 10, h + 10); c.fill();
        const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#b6def3'); gr.addColorStop(1, '#84b9da');
        c.save(); shape(x, y, w, h); c.clip();
        c.fillStyle = gr; c.fillRect(x, y, w, h);
        c.fillStyle = 'rgba(255,248,230,.85)'; // curtains, drawn back
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.3, y); c.quadraticCurveTo(x + w * 0.24, y + h * 0.34, x, y + h * 0.5); c.fill();
        c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w * 0.7, y); c.quadraticCurveTo(x + w * 0.76, y + h * 0.34, x + w, y + h * 0.5); c.fill();
        c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(x + w * 0.15, y + h); c.lineTo(x + w * 0.55, y); c.lineTo(x + w * 0.75, y); c.lineTo(x + w * 0.35, y + h); c.fill();
        c.fillStyle = '#ffffff';
        for (let i = 1; i < cols; i++) c.fillRect(x + (w * i) / cols - 1.5, y, 3, h);
        for (let i = 1; i < rows; i++) { const th = i * 2 === rows ? 7 : 3; c.fillRect(x, y + (h * i) / rows - th / 2, w, th); }
        c.restore();
        c.fillStyle = '#f7f2e8'; c.fillRect(x - 13, y + h + 5, w + 26, 9);
        c.fillStyle = 'rgba(70,55,60,.2)'; c.fillRect(x - 13, y + h + 14, w + 26, 3);
      };
      const lintel = (x, y, w, col, line) => { // a flat arch of bricks standing on end
        c.fillStyle = col; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x - 18, y - 24); c.lineTo(x + w + 18, y - 24); c.lineTo(x + w + 8, y); c.fill();
        c.strokeStyle = line; c.lineWidth = 1.5; for (let i = 0; i <= 12; i++) { const k = i / 12; c.beginPath(); c.moveTo(x - 8 + (w + 16) * k, y); c.lineTo(x - 18 + (w + 36) * k, y - 24); c.stroke(); }
      };
      tile(0, () => { bricks('#c8785c', '#b96a52', '#d68a6c', '#e7c3ae', 11); lintel(74, 39, 108, '#e39a78', 'rgba(255,255,255,.5)'); sash(74, 44, 108, 152, 3, 4); });
      tile(1, () => { bricks('#dfb880', '#d0a56c', '#ecc994', '#f3dfbf', 23); lintel(74, 39, 108, '#f0cf9a', 'rgba(255,255,255,.55)'); sash(74, 44, 108, 152, 3, 4); });
      tile(2, () => { stucco(false); c.fillStyle = 'rgba(120,100,85,.14)'; c.fillRect(0, 0, 256, 4); c.fillStyle = 'rgba(120,100,85,.22)'; c.fillRect(58, 22, 140, 7); c.fillStyle = '#ffffff'; c.fillRect(54, 15, 148, 8); sash(74, 44, 108, 152, 3, 4); });
      tile(3, () => { stucco(true); c.fillStyle = 'rgba(120,100,85,.14)'; for (let r = 0; r < 8; r++) for (let x = r % 2 ? 64 : 0; x < 256; x += 128) c.fillRect(x, r * 32 - 3, 3, 32); });
      tile(4, () => {
        stucco(false);
        c.fillStyle = 'rgba(130,110,80,.1)'; for (let y = 63; y < 256; y += 64) c.fillRect(0, y, 256, 2);
        c.fillStyle = 'rgba(130,110,80,.16)'; c.fillRect(0, 0, 20, 256); c.fillRect(236, 0, 20, 256);                      // pilasters at both edges
        c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(3, 0, 14, 256); c.fillRect(239, 0, 14, 256);
        c.fillStyle = 'rgba(130,110,80,.22)'; c.beginPath(); c.moveTo(62, 34); c.lineTo(128, 10); c.lineTo(194, 34); c.fill(); // a pediment over the window
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(70, 32); c.lineTo(128, 16); c.lineTo(186, 32); c.fill();
        sash(84, 44, 88, 150, 2, 4);
        c.fillStyle = 'rgba(130,110,80,.2)'; c.fillRect(66, 212, 124, 30);                                                  // the balustrade
        c.fillStyle = '#ffffff'; c.fillRect(66, 212, 124, 6); c.fillRect(66, 237, 124, 5); for (let x = 72; x < 186; x += 12) c.fillRect(x, 218, 7, 19);
      });
      tile(5, () => { stucco(true); c.fillStyle = 'rgba(130,110,80,.12)'; for (let r = 0; r < 8; r++) for (let x = r % 2 ? 64 : 0; x < 256; x += 128) c.fillRect(x, r * 32 - 3, 3, 32); sash(80, 52, 96, 160, 2, 4, true); });
      tile(6, () => {
        bricks('#c8785c', '#b96a52', '#d68a6c', '#e7c3ae', 37);
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 120, 34, 0, TAU); c.fill(); c.fillStyle = '#3f74d6'; c.beginPath(); c.arc(128, 120, 29, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.9)'; [[-14, 30], [-4, 38], [6, 26], [14, 20]].forEach(([dy, w]) => c.fillRect(128 - w / 2, 120 + dy - 2, w, 4));
      });
      tile(7, () => { bricks('#dfb880', '#d0a56c', '#ecc994', '#f3dfbf', 41); });
      PASTEL.forEach((col, i) => tile(8 + i, () => { // painted fronts: the paint is in the tile, so the window frames stay white
        c.fillStyle = col; c.fillRect(0, 0, 256, 256);
        c.fillStyle = 'rgba(120,100,85,.12)'; c.fillRect(0, 0, 256, 4); c.fillStyle = 'rgba(120,100,85,.2)'; c.fillRect(58, 22, 140, 7); c.fillStyle = '#ffffff'; c.fillRect(54, 15, 148, 8);
        sash(74, 44, 108, 152, 3, 4);
      }));
      // 14 + 15: the tea room, one front two tiles wide
      c.save(); c.translate(512, 768); c.beginPath(); c.rect(0, 0, 512, 256); c.clip();
      const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
      c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#34a391'; c.fillRect(10, 10, 492, 246); c.fillStyle = '#2b8a7a'; c.fillRect(10, 62, 492, 6); c.fillRect(10, 230, 492, 26);
      c.fillStyle = '#fff6e0'; rr(86, 18, 340, 38, 10); c.fill();
      c.font = `700 30px ${K.FONT}`; c.fillStyle = '#2b8a7a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText('תה ועוגות', 256, 38);
      c.fillStyle = '#ffffff'; rr(26, 78, 310, 146, 8); c.fill();                                              // the shop window
      const gw = c.createLinearGradient(0, 84, 0, 218); gw.addColorStop(0, '#c9e8f5'); gw.addColorStop(0.6, '#ffeecf'); gw.addColorStop(1, '#ffe2b0'); c.fillStyle = gw; rr(32, 84, 298, 134, 5); c.fill();
      ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ff9d4d', '#63c98a', '#ff8fc0', '#ffd54d', '#7de3e0'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(40 + i * 32, 86); c.lineTo(66 + i * 32, 86); c.lineTo(53 + i * 32, 106); c.fill(); }); // bunting
      c.fillStyle = '#f3d9a8'; c.fillRect(32, 196, 298, 22);                                                    // the shelf
      c.fillStyle = '#ff8fc0'; c.beginPath(); c.ellipse(96, 172, 34, 26, 0, 0, TAU); c.fill();                   // a teapot
      c.beginPath(); c.moveTo(126, 170); c.quadraticCurveTo(150, 168, 152, 146); c.lineTo(144, 146); c.quadraticCurveTo(140, 160, 124, 160); c.fill();
      c.strokeStyle = '#ff8fc0'; c.lineWidth = 7; c.beginPath(); c.arc(62, 172, 15, PI * 0.5, PI * 1.5); c.stroke();
      c.fillStyle = '#ff6fa8'; c.fillRect(74, 146, 44, 6); c.beginPath(); c.arc(96, 142, 6, 0, TAU); c.fill();
      c.fillStyle = '#ffffff'; [-10, 6].forEach((dx) => { c.beginPath(); c.arc(96 + dx, 170, 5, 0, TAU); c.fill(); });
      c.fillStyle = '#e9d3a8'; c.fillRect(224, 122, 6, 76); [[227, 196, 56], [227, 160, 42], [227, 128, 28]].forEach(([x, y, w]) => c.fillRect(x - w, y, w * 2, 5)); // a stand of cakes
      [[190, 186, '#ffffff'], [214, 186, '#ff8fc0'], [240, 186, '#ffd54d'], [264, 186, '#b99cff'], [204, 150, '#ffd54d'], [228, 150, '#ffffff'], [252, 150, '#ff8fc0'], [217, 119, '#b99cff'], [238, 119, '#ffffff']].forEach(([x, y, col]) => { c.fillStyle = '#e0a868'; c.fillRect(x - 9, y, 18, 10); c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, PI, 0); c.fill(); c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(x, y - 9, 3, 0, TAU); c.fill(); });
      c.fillStyle = '#ffffff'; rr(366, 78, 112, 178, 6); c.fill(); c.fillStyle = '#3fb8a5'; c.fillRect(374, 86, 96, 170);   // the door
      c.fillStyle = '#c9e8f5'; rr(384, 96, 76, 84, 5); c.fill(); c.fillStyle = '#fff6e0'; c.beginPath(); c.arc(422, 138, 20, 0, TAU); c.fill();
      c.fillStyle = '#ff8fc0'; c.beginPath(); c.arc(416, 135, 5, 0, TAU); c.arc(428, 135, 5, 0, TAU); c.fill(); c.beginPath(); c.moveTo(410, 138); c.lineTo(422, 152); c.lineTo(434, 138); c.fill(); // a heart on its sign
      c.fillStyle = '#ffcf4a'; c.beginPath(); c.arc(456, 196, 5, 0, TAU); c.fill();
      c.restore();
    }, { anisotropy: 8 }));
  }
  const atlasMat = () => MAT.atlas || (MAT.atlas = new T.MeshLambertMaterial({ map: atlas(), vertexColors: true }));
  /* where a tile is in the texture: [u0, v0, u1, v1], a little inside its edges so that its neighbours do not bleed in. wide = how many tiles side by side */
  const TILE = (i, wide = 1) => { const col = i % 4, row = Math.floor(i / 4), e = 2 / 1024; return [col / 4 + e, 1 - (row + 1) / 4 + e, (col + wide) / 4 - e, 1 - row / 4 - e]; };
  /* a wall of textured tiles: quad(a, b, c, d, tile, tint) with a, b the bottom corners (left, right seen from outside) and c, d the top ones */
  function Wall() {
    const pos = [], uv = [], col = [], cc = new T.Color();
    return {
      quad(a, b, c, d, tile, tn) {
        const [u0, v0, u1, v1] = tile; cc.set(tn || '#ffffff');
        [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]].forEach(([p, uu, vv]) => { pos.push(p[0], p[1], p[2]); uv.push(uu, vv); col.push(cc.r, cc.g, cc.b); });
      },
      geo() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
      },
    };
  }

  const MAKERS = {};

  /* =====================================================================================
     the street: a terrace of houses, and what stands on its pavement
     ===================================================================================== */
  /* a row of n houses side by side, 5.6 m each: steps up to a door in a bright colour under a fanlight, railings,
     a window box, chimney pots. style 'brick' (red or yellow brick over a white ground floor) or 'pastel' (painted fronts) */
  MAKERS.terrace = function (grp, u, o, rnd, seed) {
    const n = o.n || 4, W = 5.6, FH = 3.1, floors = o.floors || 3, B0 = 0.55, H = B0 + floors * FH, D = o.d || 8, zf = D / 2, total = n * W;
    const style = o.style || (seed % 3 === 2 ? 'pastel' : 'brick'), brick = seed % 2;
    const shop = o.shop === undefined ? (seed % 4 === 1 ? Math.min(n - 1, 1) : -1) : o.shop;        // which house is the tea room (−1: none)
    const plaque = style === 'brick' && !brick && seed % 4 === 0 ? Math.min(n - 1, 2) : -1;           // a round blue plaque: somebody famous lived here
    const G = geo('terrace' + [n, floors, D, style, seed, shop].join('_'), () => {
      const wall = Wall(), parts = [];
      for (let i = 0; i < n; i++) {
        const x0 = -total / 2 + i * W, cx = x0 + W / 2, sd = (i + seed) % 2 ? 1 : -1, dx = cx + (sd * W) / 4, wx = cx - (sd * W) / 4; // the door bay and the window bay
        const pi = (seed * 3 + i * 5) % PASTEL.length, paint = style === 'pastel' ? PASTEL[pi] : '#fffaf0', up = style === 'pastel' ? 8 + pi : brick;
        const wallC = style === 'pastel' ? paint : brick ? '#dcb47e' : '#c57a5e', door = DOORS[(seed * 5 + i * 3) % DOORS.length];
        const bay = (bx, y, t, tn) => wall.quad([bx - W / 4, y, zf], [bx + W / 4, y, zf], [bx + W / 4, y + FH, zf], [bx - W / 4, y + FH, zf], TILE(t), tn);
        for (let f = 1; f < floors; f++) { bay(dx, B0 + f * FH, f === 1 && i === plaque ? 6 : up); bay(wx, B0 + f * FH, up); }
        parts.push(gb(W, 0.16, 0.16, WHITE, cx, B0 + FH, zf + 0.05));                                                          // a band over the ground floor
        parts.push(gb(W, 0.3, 0.42, WHITE, cx, H + 0.1, zf + 0.12), gb(W, 0.6, 0.26, wallC, cx, H + 0.55, zf - 0.1));            // the cornice and the parapet
        parts.push(face('#8f98a8', [x0, H + 0.26, zf - 0.2], [x0 + W, H + 0.26, zf - 0.2], [x0 + W, H + 0.26, -zf], [x0, H + 0.26, -zf]));
        // a chimney stack on the wall it shares with the next house, four pots on it
        parts.push(gb(1.5, 1.7, 0.78, wallC, x0 + W - 0.1, H + 1.05, -0.6), gb(1.62, 0.12, 0.9, STONE_L, x0 + W - 0.1, H + 1.93, -0.6));
        for (let k = 0; k < 4; k++) parts.push(gp(0.12, 0.15, 0.44, 6, POT, x0 + W - 0.1 + (k - 1.5) * 0.34, H + 2.2, -0.6));
        if (i === shop) { // the tea room: its whole front is one picture; a striped blind over the window, a step at the door, a table outside
          wall.quad([x0, 0, zf], [x0 + W, 0, zf], [x0 + W, B0 + FH, zf], [x0, B0 + FH, zf], TILE(14, 2));
          const ax0 = x0 + 0.25, ax1 = x0 + 3.75, yw = B0 + FH - 0.9, yo = yw - 0.42, az = zf + 1.0, N = 7;
          for (let k = 0; k < N; k++) { const a = ax0 + ((ax1 - ax0) * k) / N, b = ax0 + ((ax1 - ax0) * (k + 1)) / N, col = k % 2 ? WHITE : '#ff8fc0'; parts.push(face(col, [a, yo, az], [b, yo, az], [b, yw, zf], [a, yw, zf]), face(shade(col, 0.86), [b, yo, az], [a, yo, az], [a, yw, zf], [b, yw, zf]), face(col, [a, yo - 0.18, az], [b, yo - 0.18, az], [b, yo, az], [a, yo, az])); }
          parts.push(gb(1.5, 0.14, 0.5, STONE_L, x0 + 4.62, 0.07, zf + 0.25));
          const tx = x0 + 1.5, tz = zf + 1.5;
          parts.push(gc(0.42, 0.42, 0.04, 10, WHITE, tx, 0.74, tz), gp(0.035, 0.05, 0.72, 5, IRON, tx, 0.36, tz), gc(0.22, 0.24, 0.03, 8, IRON, tx, 0.015, tz), gs('#ff8fc0', tx - 0.08, 0.86, tz, 0.11, 0.1, 0.11, 7, 5), gcone(0.035, 0.1, 5, '#ff8fc0', tx + 0.05, 0.88, tz, 0, 0, -1.1), gc(0.055, 0.045, 0.07, 7, WHITE, tx + 0.2, 0.8, tz + 0.12));
          [-1, 1].forEach((sg) => parts.push(gb(0.4, 0.04, 0.4, '#ffd54d', tx + sg * 0.78, 0.46, tz), gb(0.4, 0.5, 0.04, '#ffd54d', tx + sg * 0.96, 0.72, tz), gp(0.02, 0.02, 0.46, 4, IRON, tx + sg * 0.62, 0.23, tz - 0.16), gp(0.02, 0.02, 0.46, 4, IRON, tx + sg * 0.62, 0.23, tz + 0.16), gp(0.02, 0.02, 0.46, 4, IRON, tx + sg * 0.94, 0.23, tz - 0.16), gp(0.02, 0.02, 0.46, 4, IRON, tx + sg * 0.94, 0.23, tz + 0.16)));
          continue;
        }
        bay(dx, B0, 3, paint); bay(wx, B0, 3, paint);
        parts.push(gb(W, B0, 0.12, STONE_D, cx, B0 / 2, zf + 0.02));                                                            // the plinth
        // the door: three steps, a panelled door, a fanlight under a white arch, a brass knob and letter box
        for (let k = 0; k < 3; k++) parts.push(gb(1.74, (B0 / 3) * (k + 1), 0.32, STONE_L, dx, (B0 / 6) * (k + 1), zf + 0.16 + (2 - k) * 0.32));
        parts.push(gb(1.02, 2.15, 0.08, door, dx, B0 + 1.075, zf + 0.05));
        [-1, 1].forEach((sg) => parts.push(gb(0.34, 0.62, 0.03, shade(door, 0.84), dx + sg * 0.23, B0 + 1.62, zf + 0.1), gb(0.34, 0.8, 0.03, shade(door, 0.84), dx + sg * 0.23, B0 + 0.62, zf + 0.1), gb(0.2, 2.15, 0.18, WHITE, dx + sg * 0.68, B0 + 1.075, zf + 0.09)));
        parts.push(gi(0.055, GOLD, dx + 0.38, B0 + 1.08, zf + 0.13, 1, 1, 1, 1), gb(0.24, 0.045, 0.02, GOLD, dx, B0 + 1.12, zf + 0.1));
        parts.push(K.g(new T.CircleGeometry(0.78, 10, 0, PI), WHITE, dx, B0 + 2.15, zf + 0.06), K.g(new T.CircleGeometry(0.56, 10, 0, PI), GLASS, dx, B0 + 2.17, zf + 0.085));
        for (let k = 1; k < 4; k++) parts.push(gb(0.03, 0.54, 0.02, WHITE, dx, B0 + 2.44, zf + 0.09, 0, 0, (k - 2) * 0.8));       // the rays of the fanlight
        // black railings before the window bay, on a low kerb; a box of flowers under the window
        const rx0 = wx - W / 4 + 0.2, rx1 = wx + W / 4 - 0.2, rz = zf + 1.12, rl = rx1 - rx0;
        parts.push(gb(rl, 0.16, 0.2, STONE_D, wx, 0.08, rz), gb(rl, 0.05, 0.05, IRON, wx, 1.08, rz), gb(rl, 0.04, 0.04, IRON, wx, 0.3, rz));
        for (let k = 1; k < 9; k++) parts.push(gp(0.022, 0.022, 1.02, 3, IRON, rx0 + (rl * k) / 9, 0.65, rz));
        [rx0, rx1].forEach((x) => parts.push(gb(0.08, 1.14, 0.08, IRON, x, 0.65, rz), gi(0.07, IRON, x, 1.3, rz, 1, 1.4, 1)));
        // a bay window in white wood under a little lead roof, a box of flowers on its sill
        const by = B0 + 0.66, bw = 1.8, bd = 0.46, bz = zf + bd / 2;
        parts.push(gb(bw, by + 2.0 - B0, bd, WHITE, wx, (B0 + by + 2.0) / 2, bz), gb(bw + 0.16, 0.14, bd + 0.1, SLATE, wx, by + 2.07, bz + 0.02), gb(bw + 0.12, 0.08, bd + 0.08, STONE_L, wx, by, bz + 0.02));
        for (let k = -1; k <= 1; k++) parts.push(gb(0.5, 1.6, 0.02, GLASS, wx + k * 0.57, by + 1.0, zf + bd + 0.004));
        parts.push(gb(bw - 0.12, 0.04, 0.03, WHITE, wx, by + 1.25, zf + bd + 0.012), gb(0.02, 1.6, 0.3, GLASS, wx + bw / 2 + 0.004, by + 1.0, bz), gb(0.02, 1.6, 0.3, GLASS, wx - bw / 2 - 0.004, by + 1.0, bz));
        parts.push(gb(1.5, 0.18, 0.2, IRON, wx, by + 0.12, zf + bd + 0.12));
        for (let k = 0; k < 5; k++) parts.push(gi(0.15, k % 2 ? LEAF : FLOWER[(seed + i + k) % FLOWER.length], wx + (k - 2) * 0.31, by + 0.3, zf + bd + 0.14, 1, 0.85, 1));
      }
      // the two ends of the row and its back are plain walls
      const xl = -total / 2, xr = total / 2, top = H + 0.85, endC = style === 'pastel' ? '#f4ead8' : brick ? '#d4ab76' : '#bd7358';
      parts.push(face(endC, [xl, 0, -zf], [xl, 0, zf], [xl, top, zf], [xl, top, -zf]), face(endC, [xr, 0, zf], [xr, 0, -zf], [xr, top, -zf], [xr, top, zf]), face(endC, [xr, 0, -zf], [xl, 0, -zf], [xl, top, -zf], [xr, top, -zf]));
      parts.push(gb(1.5, 1.7, 0.78, endC, xl + 0.1, H + 1.05, -0.6));
      return { facade: wall.geo(), solid: K.merge(parts) };
    });
    const facade = new T.Mesh(G.facade, atlasMat()), solid = new T.Mesh(G.solid, K.vmat());
    grp.add(facade, solid);
    u.r = Math.hypot(total, D) / 2; u.h = H + 2.4; u.w = total; u.d = D; u.facade = facade; u.solid = solid;
  };

  /* a red telephone box */
  MAKERS.phonebox = function (grp, u, o, rnd, seed) {
    const body = new T.Group();
    body.add(mk('phonebox', () => {
      const parts = [gb(1.06, 0.14, 1.06, RED_D, 0, 0.07, 0), gb(0.92, 2.14, 0.92, RED, 0, 1.21, 0), gb(1.0, 0.3, 1.0, RED, 0, 2.42, 0)];
      parts.push(K.g(new T.SphereGeometry(1, 8, 3, 0, TAU, 0, PI / 2), RED, 0, 2.57, 0, 0, PI / 8, 0, 0.66, 0.24, 0.66));        // a shallow dome
      for (let s = 0; s < 4; s++) {
        const turn = (g) => { g.rotateY((s * PI) / 2); return g; };
        parts.push(turn(gb(0.68, 0.16, 0.02, CREAM, 0, 2.42, 0.505)), turn(gi(0.05, GOLD, 0, 2.62, 0.5, 1.3, 0.8, 0.5)));        // the white strip, a little crown
        if (s === 2) { parts.push(turn(gb(0.66, 1.74, 0.02, RED_D, 0, 1.33, 0.462))); continue; }                               // the back is a plain panel
        parts.push(turn(gb(0.66, 1.74, 0.02, GLASS, 0, 1.33, 0.462)));                                                         // glass in small panes
        for (let k = 1; k < 8; k++) parts.push(turn(gb(0.66, 0.03, 0.03, RED, 0, 0.46 + k * 0.2175, 0.475)));
        [-0.17, 0.17].forEach((x) => parts.push(turn(gb(0.03, 1.74, 0.03, RED, x, 1.33, 0.475))));
      }
      return parts;
    }));
    grp.add(body); shadow(grp, 0.8, 0.8, 0.26);
    u.r = 0.7; u.h = 2.85;
    /* ring(): somebody is calling: the box shakes for a moment (for when she rings her bell next to it) */
    let rt = -1;
    u.ring = function () { rt = 0; };
    u.update = function (dt) {
      if (rt < 0) return;
      rt += dt;
      const k = Math.max(0, 1 - rt / 1.1);
      body.rotation.z = Math.sin(rt * 46) * 0.035 * k; body.position.y = Math.abs(Math.sin(rt * 23)) * 0.03 * k;
      if (k <= 0) { rt = -1; body.rotation.z = 0; body.position.y = 0; }
    };
  };

  /* a red pillar box for letters */
  MAKERS.postbox = function (grp, u) {
    grp.add(mk('postbox', () => [
      gc(0.33, 0.35, 0.3, 12, INK, 0, 0.15, 0), gc(0.3, 0.3, 1.3, 12, RED, 0, 0.95, 0),
      gc(0.35, 0.35, 0.09, 12, RED_D, 0, 1.63, 0), K.g(new T.SphereGeometry(1, 12, 4, 0, TAU, 0, PI / 2), RED, 0, 1.67, 0, 0, 0, 0, 0.34, 0.17, 0.34),
      gb(0.3, 0.06, 0.04, INK, 0, 1.4, 0.285), gb(0.36, 0.035, 0.05, RED_D, 0, 1.46, 0.285), gb(0.22, 0.26, 0.02, WHITE, 0, 1.06, 0.296), gb(0.14, 0.03, 0.025, INK, 0, 1.12, 0.3), gb(0.14, 0.03, 0.025, INK, 0, 1.04, 0.3),
      gi(0.045, GOLD, 0, 1.3, 0.3, 1.2, 0.8, 0.5),
    ]));
    shadow(grp, 0.48, 0.48, 0.26);
    u.r = 0.4; u.h = 1.85;
  };

  /* a black lamp post with two baskets of flowers */
  MAKERS.lamp = function (grp, u, o, rnd, seed) {
    const v = seed % 3;
    grp.add(mk('lamp' + v, () => {
      const H = 4.3, parts = [
        gc(0.17, 0.24, 0.5, 8, IRON, 0, 0.25, 0), gc(0.1, 0.15, 0.5, 8, IRON, 0, 0.75, 0), gp(0.055, 0.08, H - 1.0, 6, IRON, 0, 1.0 + (H - 1.0) / 2, 0),
        gi(0.11, IRON, 0, 1.02, 0, 1, 0.6, 1, 1), gi(0.09, IRON, 0, H - 0.72, 0, 1, 0.6, 1, 1), tube([-0.62, H - 0.72, 0], [0.62, H - 0.72, 0], 0.03, IRON, 5),
        gc(0.2, 0.09, 0.08, 6, IRON, 0, H + 0.02, 0), gc(0.25, 0.15, 0.5, 6, '#fff3c0', 0, H + 0.31, 0), gcone(0.32, 0.26, 6, IRON, 0, H + 0.69, 0), gi(0.05, IRON, 0, H + 0.86, 0, 1, 1.7, 1),
      ];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; parts.push(tube([Math.cos(a) * 0.15, H + 0.06, Math.sin(a) * 0.15], [Math.cos(a) * 0.25, H + 0.56, Math.sin(a) * 0.25], 0.012, IRON, 3)); } // the ribs of the lantern
      [-1, 1].forEach((sg, j) => {
        const x = sg * 0.62, y = H - 1.36;
        parts.push(tube([x, H - 0.72, 0], [x, y + 0.1, 0], 0.012, IRON, 3), K.g(new T.SphereGeometry(0.28, 8, 4, 0, TAU, PI / 2, PI / 2), '#8a6a4a', x, y + 0.08, 0));
        for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU + j, rr = i < 6 ? 0.21 : 0; parts.push(gi(0.16, i % 3 === 2 ? LEAF : FLOWER[(i + j * 2 + v) % FLOWER.length], x + Math.cos(a) * rr, y + 0.15 + (i < 6 ? 0 : 0.12), Math.sin(a) * rr, 1, 0.85, 1)); }
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + j; parts.push(gi(0.09, LEAF_L, x + Math.cos(a) * 0.25, y - 0.1 - i * 0.05, Math.sin(a) * 0.25, 0.8, 1.7, 0.8)); } // leaves that trail down
      });
      return parts;
    }));
    shadow(grp, 0.4, 0.4, 0.22);
    u.r = 0.3; u.h = 5.2;
  };

  /* ---------- what rolls: drive(dt, speed) turns the wheels; whoever moves the group calls it ---------- */
  function axles(grp, key, r, w, half, zs, hub) {
    const g = geo(key, () => {
      const parts = [];
      [-1, 1].forEach((s) => parts.push(disc(r, w, 12, TYRE, s * half, 0, 0), disc(r * 0.56, w + 0.03, 8, hub, s * half, 0, 0), gb(w + 0.045, r * 0.9, r * 0.2, '#aab3bf', s * half, 0, 0), gb(w + 0.045, r * 0.2, r * 0.9, '#aab3bf', s * half, 0, 0)));
      return K.merge(parts);
    });
    const list = zs.map((z) => { const m = new T.Mesh(g, K.vmat()); m.position.set(0, r, z); grp.add(m); return m; });
    return function (dt, speed) { const a = ((speed || 0) * dt) / r; for (let i = 0; i < list.length; i++) list[i].rotation.x += a; };
  }
  /* the red bus with two floors, 8.6 m long. Its open platform is at the back on the left (+X): in London the kerb is on that side */
  MAKERS.bus = function (grp, u) {
    grp.add(mk('bus', () => {
      const HW = 1.25, L = 8.6, parts = [
        ext(rrect(-HW + 0.06, 0.42, HW - 0.06, 4.32, [0.1, 0.1, 0.34, 0.34]), L, 0.06, RED, 0, 0, 0, 0, 0, 0, 1, 3),
        gb(0.03, 0.26, L - 0.2, CREAM, HW + 0.012, 2.5, 0), gb(0.03, 0.26, L - 0.2, CREAM, -HW - 0.012, 2.5, 0), gb(HW * 2 - 0.3, 0.26, 0.03, CREAM, 0, 2.5, L / 2 + 0.062),
        gb(HW * 2 - 0.5, 0.1, L - 0.9, '#f0685c', 0, 4.36, 0),                                               // a lighter roof
        // the front: the driver's window, the radiator between two round lamps, the board that says where it goes
        gb(2.0, 0.86, 0.03, GLASS, 0, 1.82, L / 2 + 0.062), gb(0.06, 0.86, 0.04, RED, 0.2, 1.82, L / 2 + 0.066), gb(2.0, 0.78, 0.03, GLASS, 0, 3.3, L / 2 + 0.062), gb(0.06, 0.78, 0.04, RED, 0, 3.3, L / 2 + 0.066),
        gb(1.3, 0.3, 0.05, INK, 0, 2.5, L / 2 + 0.07), gb(1.1, 0.18, 0.05, '#ffe07a', 0, 2.5, L / 2 + 0.08),
        gb(0.8, 0.62, 0.06, '#d5dbe2', 0, 0.98, L / 2 + 0.06), plate(0.14, 0.06, 10, '#fff6c8', 0.8, 0.95, L / 2 + 0.06), plate(0.14, 0.06, 10, '#fff6c8', -0.8, 0.95, L / 2 + 0.06),
        gb(2.4, 0.16, 0.14, INK, 0, 0.5, L / 2 + 0.04), gb(2.4, 0.16, 0.14, INK, 0, 0.5, -L / 2 - 0.04),
        // the back: a window on each floor, red lamps
        gb(1.9, 0.7, 0.03, GLASS, 0, 3.3, -L / 2 - 0.062), gb(1.0, 0.7, 0.03, GLASS, -0.5, 1.85, -L / 2 - 0.062), gb(0.26, 0.12, 0.05, '#ff5a5a', -0.9, 0.95, -L / 2 - 0.062), gb(0.26, 0.12, 0.05, '#ffd54d', -0.9, 1.1, -L / 2 - 0.062),
        // the platform: an open corner with a white pole
        gb(0.06, 2.0, 1.2, '#7a2f33', HW + 0.004, 1.5, -L / 2 + 0.7), gb(1.1, 2.0, 0.06, '#7a2f33', 0.68, 1.5, -L / 2 - 0.036), gp(0.03, 0.03, 1.9, 5, WHITE, HW - 0.02, 1.5, -L / 2 + 0.06),
        disc(0.62, HW * 2 + 0.02, 12, '#8f2f30', 0, 0.52, 2.7), disc(0.62, HW * 2 + 0.02, 12, '#8f2f30', 0, 0.52, -2.3),
      ];
      for (let i = 0; i < 6; i++) { // windows down both sides, on both floors
        const z = -L / 2 + 1.0 + i * 1.32;
        [-1, 1].forEach((sg) => { parts.push(gb(0.03, 0.74, 1.14, GLASS, sg * (HW + 0.014), 3.3, z)); if (!(sg > 0 && i === 0) && i < 5) parts.push(gb(0.03, 0.8, 1.14, GLASS, sg * (HW + 0.014), 1.82, z + (i === 4 ? 0.1 : 0))); });
      }
      return parts;
    }));
    u.drive = axles(grp, 'busAxle', 0.5, 0.3, 1.14, [2.7, -2.3], '#f3d9a0');
    shadow(grp, 1.8, 5.0, 0.32);
    u.r = 1.5; u.h = 4.45; u.len = 8.8; u.wid = 2.5;
  };
  /* the black cab */
  MAKERS.cab = function (grp, u) {
    grp.add(mk('cab', () => {
      const body = '#3b3a52', cabin = new T.Shape(), glass = '#b9e0f2';
      cabin.moveTo(-1.5, 0.98); cabin.lineTo(1.0, 0.98); cabin.lineTo(0.62, 1.66); cabin.quadraticCurveTo(0.56, 1.78, 0.42, 1.78); cabin.lineTo(-1.22, 1.78); cabin.quadraticCurveTo(-1.42, 1.78, -1.46, 1.62); cabin.closePath();
      const parts = [
        ext(rrect(-2.1, 0.32, 2.1, 1.02, [0.18, 0.2, 0.34, 0.26]), 1.56, 0.1, body, 0, 0, 0, 0, -PI / 2, 0, 2),
        ext(cabin, 1.44, 0.05, body, 0, 0, 0, 0, -PI / 2, 0, 1),
        gb(1.3, 0.56, 0.04, glass, 0, 1.36, 0.83, -0.51), gb(1.3, 0.5, 0.04, glass, 0, 1.4, -1.47, 0.12),                 // the glass in front and behind
        disc(0.4, 1.78, 12, '#2b2a3c', 0, 0.37, 1.25), disc(0.4, 1.78, 12, '#2b2a3c', 0, 0.37, -1.25),
        gb(1.64, 0.14, 0.12, '#d5dbe2', 0, 0.38, 2.18), gb(1.64, 0.14, 0.12, '#d5dbe2', 0, 0.38, -2.18),
        gb(0.62, 0.36, 0.06, '#d5dbe2', 0, 0.74, 2.2), plate(0.13, 0.08, 10, '#fff6c8', 0.56, 0.78, 2.18), plate(0.13, 0.08, 10, '#fff6c8', -0.56, 0.78, 2.18),
        gb(0.3, 0.1, 0.06, '#ff5a5a', 0.56, 0.84, -2.2), gb(0.3, 0.1, 0.06, '#ff5a5a', -0.56, 0.84, -2.2),
        gb(0.46, 0.14, 0.2, '#ffd54d', 0, 1.9, 0.2), gb(0.52, 0.03, 0.26, INK, 0, 1.83, 0.2),                             // the lamp on the roof: it is free
        gb(0.1, 0.08, 0.07, body, 0.94, 1.08, 0.7), gb(0.1, 0.08, 0.07, body, -0.94, 1.08, 0.7),
      ];
      [-1, 1].forEach((sg) => parts.push(gb(0.03, 0.5, 0.86, glass, sg * 0.776, 1.4, 0.12), gb(0.03, 0.5, 0.86, glass, sg * 0.776, 1.4, -0.86), gb(0.035, 0.04, 0.2, '#d5dbe2', sg * 0.89, 0.92, -0.2), gb(0.035, 0.04, 0.2, '#d5dbe2', sg * 0.89, 0.92, 0.75)));
      for (let k = -2; k <= 2; k++) parts.push(gb(0.03, 0.3, 0.02, '#9aa3ad', k * 0.11, 0.74, 2.235));                     // the bars of the radiator
      return parts;
    }));
    u.drive = axles(grp, 'cabAxle', 0.34, 0.24, 0.8, [1.25, -1.25], '#d5dbe2');
    shadow(grp, 1.3, 2.6, 0.3);
    u.r = 1.05; u.h = 1.98; u.len = 4.5; u.wid = 1.8;
  };

  /* =====================================================================================
     the treasures of London: umbrellas and cups of tea (collect(), reset(), userData.gone, like a star)
     ===================================================================================== */
  const BROLLY = [['#ff6b6b', '#ffffff'], ['#ffd54d', '#ff9d4d'], ['#5aa9ff', '#ffffff'], ['#ff8fc0', '#b99cff'], ['#63c98a', '#fff3a8']];
  MAKERS.umbrella = function (grp, u, o, rnd, seed) {
    const v = seed % (BROLLY.length + 1), c = BROLLY[v % BROLLY.length], rainbow = ['#ff7b8a', '#ffab5e', '#ffe066', '#7fdc9a', '#6fb8ff', '#b79cff', '#ff9fcb', '#7de3e0'];
    const m = new T.Mesh(geo('umbrella' + v, () => {
      const top = K.g(new T.SphereGeometry(1, 8, 3, 0, TAU, 0, PI * 0.46), '#ffffff', 0, 0, 0, 0, 0, 0, 0.44, 0.3, 0.44, true);
      paintWhere(top, (x, y, z) => { const k = Math.floor(((Math.atan2(z, x) + TAU) % TAU) / (TAU / 8)) % 8; return v === BROLLY.length ? rainbow[k] : c[k % 2]; });
      const parts = [top, gcone(0.03, 0.12, 5, GOLD, 0, 0.35, 0), gp(0.014, 0.014, 0.62, 5, '#8a6a4a', 0, -0.02, 0), K.g(new T.TorusGeometry(0.06, 0.018, 5, 8, PI), '#8a6a4a', 0.06, -0.33, 0, 0, 0, PI)];
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; parts.push(gi(0.028, GOLD, Math.cos(a) * 0.435, 0.035, Math.sin(a) * 0.435)); } // the tips of its ribs
      return K.merge(parts);
    }), glowMat('brolly', '#ff9a7a', 0.16, true));
    m.rotation.z = 0.34;
    collectible(grp, u, o, m, '#ffe3ec', 0.72, seed, 3);
  };
  const CUPS = [['#ff8fc0', '#ffffff'], ['#5aa9ff', '#ffffff'], ['#ffd54d', '#fff8e0'], ['#b99cff', '#ffffff']];
  MAKERS.teacup = function (grp, u, o, rnd, seed) {
    const v = seed % CUPS.length, c = CUPS[v];
    const m = new T.Mesh(geo('teacup' + v, () => {
      const P2 = (list) => list.map(([x, y]) => new T.Vector2(x, y));
      const cup = K.g(new T.LatheGeometry(P2([[0.001, 0.04], [0.11, 0.04], [0.13, 0.07], [0.16, 0.14], [0.185, 0.21], [0.21, 0.29], [0.225, 0.34], [0.2, 0.34], [0.18, 0.26], [0.001, 0.26]]), 12), c[1]);
      paintWhere(cup, (x, y, z) => (Math.hypot(x, z) > 0.15 && ((y > 0.29 && y < 0.34) || (y > 0.14 && y < 0.21)) ? c[0] : null)); // a band round its middle and one under the rim
      const parts = [cup, K.g(new T.LatheGeometry(P2([[0.001, 0.0], [0.2, 0.0], [0.33, 0.05], [0.33, 0.07], [0.19, 0.035], [0.001, 0.035]]), 12), c[1]),
        K.g(new T.CircleGeometry(0.19, 12), '#d98a4a', 0, 0.3, 0, -PI / 2), K.g(new T.TorusGeometry(0.075, 0.022, 5, 8, PI * 1.2), c[1], 0.21, 0.2, 0, 0, 0, -PI * 0.6),
        K.g(new T.TorusGeometry(0.33, 0.012, 4, 14), GOLD, 0, 0.06, 0, PI / 2),
        gs(WHITE, 0.02, 0.5, 0, 0.05, 0.07, 0.05, 6, 4), gs(WHITE, -0.03, 0.63, 0.01, 0.065, 0.08, 0.065, 6, 4), gs(WHITE, 0.03, 0.78, 0, 0.045, 0.06, 0.045, 6, 4)];   // steam
      const all = K.merge(parts); all.translate(0, -0.3, 0);
      return all;
    }), glowMat('teacup', '#ffb46b', 0.14, true));
    m.rotation.z = 0.2;
    collectible(grp, u, o, m, '#fff3d0', 0.7, seed, 3);
  };

  /* =====================================================================================
     the guards of the palace, and the corgis
     ===================================================================================== */
  function guardGeo(v) {
    const skin = SKIN[v % SKIN.length], leg = 0.86, tor = 0.56, hr = 0.178, tr = 0.158, hipY = leg, shY = leg + tor, hy = shY + hr * 0.92 + 0.03, hatY = hy + hr * 0.38, L = 0.5, L1 = 0.27, L2 = 0.26;
    const ex = hr * 0.4, ey = hy - hr * 0.14, ez = hr * 0.88;
    const body = [
      gc(tr * 0.92, tr * 1.02, tor, 8, RED, 0, hipY + tor / 2, 0), gc(tr * 1.02, tr * 1.16, 0.18, 8, RED, 0, hipY - 0.07, 0),            // the red tunic and its skirt
      gs(RED, 0, shY - 0.012, 0, tr * 0.95, tr * 0.5, tr * 0.95, 8, 4),
      gc(tr * 1.06, tr * 1.06, 0.06, 8, WHITE, 0, hipY + 0.07, 0), gb(0.07, 0.075, 0.02, GOLD, 0, hipY + 0.07, tr * 1.06),              // a white belt, a gold buckle
      gc(0.066, 0.075, 0.07, 6, NAVY, 0, shY + 0.03, 0), gb(0.11, 0.03, 0.1, GOLD, tr * 0.82, shY + 0.012, 0), gb(0.11, 0.03, 0.1, GOLD, -tr * 0.82, shY + 0.012, 0),
      gs(skin, 0, hy, 0, hr, hr, hr, 10, 7),
      gs(INK, ex, ey, ez, 0.03, 0.036, 0.018, 6, 4), gs(INK, -ex, ey, ez, 0.03, 0.036, 0.018, 6, 4),
      gs(WHITE, ex + 0.01, ey + 0.013, ez + 0.014, 0.009, 0.009, 0.006, 4, 3), gs(WHITE, -ex + 0.01, ey + 0.013, ez + 0.014, 0.009, 0.009, 0.006, 4, 3),
      cheek(hr * 0.66, hy - hr * 0.38, hr * 0.7, 0.034, 0.7), cheek(-hr * 0.66, hy - hr * 0.38, hr * 0.7, 0.034, -0.7),
      sweep([[-0.05, hy - hr * 0.5, hr * 0.85], [0, hy - hr * 0.62, hr * 0.83], [0.05, hy - hr * 0.5, hr * 0.85]], [0.008, 0.012, 0.008], '#b0575f', 4, 2),
      // the bearskin: a tall dome of black fur down to his brows, a white plume, a gold chain under his chin
      K.g(new T.SphereGeometry(1, 10, 6, 0, TAU, 0, PI / 2), FUR, 0, hatY, -0.012, -0.05, 0, 0, hr * 1.14, 0.47, hr * 1.17),
      gc(hr * 1.14, hr * 1.12, 0.07, 10, FUR, 0, hatY - 0.035, -0.012), gs(WHITE, hr * 1.12, hatY + 0.2, 0, 0.03, 0.1, 0.055, 5, 4),
    ];
    [-1, 1].forEach((sg) => body.push(sweep([[sg * hr, hatY - 0.07, 0.02], [sg * hr * 0.86, hy - hr * 0.45, hr * 0.5], [0, hy - hr * 0.84, hr * 0.62]], [0.011, 0.011, 0.011], GOLD, 4, 2)));
    for (let k = 0; k < 4; k++) body.push(gi(0.024, GOLD, 0, hipY + 0.17 + k * 0.105, tr * (1.0 - k * 0.02), 1, 1, 0.6, 1));              // buttons
    const hand = (y) => [gc(0.056, 0.056, 0.05, 6, NAVY, 0, y + 0.06, 0), gs(WHITE, 0, y - 0.015, 0, 0.055, 0.065, 0.055, 6, 4)];        // a cuff and a white glove
    const armL = [gs(RED, 0, 0, 0, 0.062, 0.062, 0.062, 6, 4), gp(0.056, 0.05, L, 6, RED, 0, -L / 2, 0), ...hand(-L)];
    const armU = [gs(RED, 0, 0, 0, 0.062, 0.062, 0.062, 6, 4), gp(0.056, 0.052, L1, 6, RED, 0, -L1 / 2, 0)];
    const armF = [gs(RED, 0, 0, 0, 0.054, 0.054, 0.054, 6, 4), gp(0.052, 0.049, L2, 6, RED, 0, -L2 / 2, 0), ...hand(-L2)];
    const legP = [gp(0.08, 0.07, leg - 0.08, 6, NAVY, 0, -(leg - 0.08) / 2, 0), gb(0.018, leg - 0.16, 0.035, RED, 0.077, -(leg - 0.1) / 2, 0), gb(0.018, leg - 0.16, 0.035, RED, -0.077, -(leg - 0.1) / 2, 0), gs(FUR, 0, -leg + 0.055, 0.04, 0.078, 0.058, 0.135, 6, 4)];
    return { body: K.merge(body), armL: K.merge(armL), armU: K.merge(armU), armF: K.merge(armF), leg: K.merge(legP), d: { hipY, shY, L1, ax: tr + 0.05, lx: tr * 0.5, H: hatY + 0.47 } };
  }
  /* a guard in a red coat and a tall black hat, 2.1 m to the top of it. He stands at attention (three draws).
     salute(secs): his hand goes up to his hat. opts.march: true = his legs and his other arm move too: walk(dt, speed) */
  MAKERS.guard = function (grp, u, o, rnd, seed) {
    const v = seed % SKIN.length, F = geo('guard' + v, () => guardGeo(v)), d = F.d, fig = new T.Group(), march = !!o.march;
    const at = (g, x, y, parent) => { const m = new T.Mesh(g, K.vmat()); m.position.set(x, y, 0); (parent || fig).add(m); return m; };
    let legL = null, legR = null, armL = null;
    if (march) { at(F.body, 0, 0); armL = at(F.armL, d.ax, d.shY - 0.04); legL = at(F.leg, d.lx, d.hipY); legR = at(F.leg, -d.lx, d.hipY); }
    else at(geo('guardStand' + v, () => {
      const mv = (g, x, y, rz) => { const c = g.clone(); if (rz) c.rotateZ(rz); c.translate(x, y, 0); return c; };
      return K.merge([F.body, mv(F.armL, d.ax, d.shY - 0.04, 0.07), mv(F.leg, d.lx, d.hipY), mv(F.leg, -d.lx, d.hipY)]);
    }), 0, 0);
    const up = at(F.armU, -d.ax, d.shY - 0.04), fore = at(F.armF, 0, -d.L1, up);
    grp.add(fig); shadow(grp, 0.34, 0.3, 0.24);
    u.r = 0.32; u.h = d.H; u.variant = v;
    let ph = seed * 1.3, amp = 0, walked = false, st = 0, k = 0;
    u.salute = function (secs) { st = secs || 2.6; };
    u.saluting = () => st > 0;
    u.walk = u.march = function (dt, speed) { const s = Math.abs(speed || 0); ph += dt * s * 3.4; amp = damp(amp, Math.min(1, s / 1.1), 8, dt); walked = true; };
    u.update = function (dt, t) {
      st = Math.max(0, st - dt); k = damp(k, st > 0 ? 1 : 0, 11, dt);
      if (!walked) amp = damp(amp, 0, 8, dt);
      walked = false;
      const sw = Math.sin(ph) * 0.6 * amp;
      up.rotation.set(sw * 0.8 * (1 - k) - k * 0.3, 0, -0.07 - k * 1.68); fore.rotation.set(0, 0, -k * 2.42);
      if (march) { legL.rotation.x = -sw; legR.rotation.x = sw; armL.rotation.set(-sw * 0.8, 0, 0.07); }
      fig.position.y = Math.abs(Math.cos(ph)) * 0.03 * amp + k * 0.015;
      fig.rotation.z = Math.sin(t * 0.9 + seed) * 0.006;
    };
    u.update(0, 0);
  };
  /* the little house a guard stands in front of */
  MAKERS.sentrybox = function (grp, u) {
    grp.add(mk('sentrybox', () => [
      gb(1.5, 0.12, 1.5, STONE_D, 0, 0.06, 0), gb(1.3, 2.5, 0.08, NAVY, 0, 1.37, -0.61), gb(0.08, 2.5, 1.3, NAVY, -0.61, 1.37, 0), gb(0.08, 2.5, 1.3, NAVY, 0.61, 1.37, 0),
      gb(0.26, 2.5, 0.08, NAVY, -0.52, 1.37, 0.61), gb(0.26, 2.5, 0.08, NAVY, 0.52, 1.37, 0.61), gb(1.3, 0.42, 0.08, NAVY, 0, 2.41, 0.61), gb(1.22, 0.03, 1.22, '#26304f', 0, 0.135, 0),
      gb(1.46, 0.1, 1.46, WHITE, 0, 2.67, 0), K.g(new T.ConeGeometry(1.1, 0.85, 4), '#26304f', 0, 3.14, 0, 0, PI / 4, 0), gi(0.1, GOLD, 0, 3.62, 0, 1, 1, 1, 1),
      gb(0.05, 2.5, 0.1, WHITE, -0.41, 1.37, 0.615), gb(0.05, 2.5, 0.1, WHITE, 0.41, 1.37, 0.615), gi(0.1, GOLD, 0, 2.42, 0.66, 1.3, 0.9, 0.45, 1),
    ]));
    shadow(grp, 1.0, 1.0, 0.24);
    u.r = 0.9; u.h = 3.7;
  };

  const CORGI = [{ c: '#f2a65a', d: '#e08c3e' }, { c: '#ecbd7c', d: '#d19a55' }, { c: '#e09450', d: '#4d4760' }]; // red · fawn · black on its back
  /* a corgi: short legs, big ears, a happy face. 0.85 m to the tips of its ears at the usual size (opts.size, 1.3: a little bigger than life).
     It crosses the road like the game's cat: mode('walk' | 'sit') + userData.speed, or walk(dt, speed); turn(rad); bump(); bark(secs) = it hops and wags */
  MAKERS.corgi = function (grp, u, o, rnd, seed) {
    const v = seed % CORGI.length, c = CORGI[v], crown = !!o.crown, k = 'corgi' + v, sc = o.size || 1.3, W = '#fffaf0';
    const all = new T.Group(), bodyG = new T.Group();
    all.scale.setScalar(sc); grp.add(all); all.add(bodyG); bodyG.userData.pivot = [0, 0, 0];
    const body = part(bodyG, k + 'B', () => [
      paintWhere(gs(c.c, 0, 0.31, -0.03, 0.17, 0.165, 0.35, 10, 8), (x, y) => (y > 0.4 ? c.d : null)),                                  // a darker saddle on its back
      gs(W, 0, 0.26, 0.04, 0.135, 0.12, 0.3, 8, 5), gs(W, 0, 0.32, 0.25, 0.14, 0.16, 0.13, 8, 6),                                      // belly and chest
      gs('#fff0d6', 0, 0.31, -0.33, 0.165, 0.16, 0.12, 8, 6), gs(c.c, 0, 0.42, -0.43, 0.05, 0.05, 0.06, 6, 4),                          // fluffy trousers, a stub of a tail
      gc(0.127, 0.132, 0.045, 10, RED, 0, 0.41, 0.265, 0.95), gi(0.03, GOLD, 0, 0.335, 0.375, 1, 1, 0.5, 1),                            // a red collar, a gold tag
    ]);
    const head = part(bodyG, k + 'H' + (crown ? 'c' : ''), () => {
      const ear = (sg) => [K.g(new T.ConeGeometry(0.09, 0.25, 6), v === 2 ? c.d : c.c, sg * 0.125, 0.735, 0.33, -0.12, 0, -sg * 0.32, 1, 1, 0.5), K.g(new T.ConeGeometry(0.052, 0.17, 5), '#ffc9d6', sg * 0.122, 0.722, 0.352, -0.12, 0, -sg * 0.32, 1, 1, 0.4)];
      const parts = [
        gs(c.c, 0, 0.53, 0.38, 0.17, 0.155, 0.165, 10, 8), gs(W, 0, 0.475, 0.52, 0.088, 0.078, 0.115, 8, 6), gs(W, 0, 0.575, 0.48, 0.036, 0.1, 0.07, 6, 5),   // head, muzzle, the white stripe between its eyes
        gs(W, 0.115, 0.46, 0.44, 0.07, 0.06, 0.07, 6, 4), gs(W, -0.115, 0.46, 0.44, 0.07, 0.06, 0.07, 6, 4),
        gs(INK, 0, 0.5, 0.63, 0.032, 0.026, 0.024, 6, 4), smileOn(0, 0.475, 0.52, 0.088, 0.078, 0.115, 0.9, 0.55, 0.008), gs('#ff8fa8', 0, 0.42, 0.575, 0.03, 0.014, 0.05, 6, 3),
        cheek(0.145, 0.485, 0.465, 0.035, 0.9), cheek(-0.145, 0.485, 0.465, 0.035, -0.9), ...ear(1), ...ear(-1),
      ];
      if (v === 2) parts.push(gs(c.d, 0.09, 0.6, 0.36, 0.085, 0.09, 0.12, 6, 4), gs(c.d, -0.09, 0.6, 0.36, 0.085, 0.09, 0.12, 6, 4));
      if (crown) { parts.push(gc(0.075, 0.066, 0.05, 8, GOLD, 0, 0.705, 0.37)); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + PI / 2; parts.push(gcone(0.022, 0.07, 4, GOLD, Math.cos(a) * 0.062, 0.76, 0.37 + Math.sin(a) * 0.062), gi(0.014, i % 2 ? RED : '#7de3e0', Math.cos(a) * 0.062, 0.8, 0.37 + Math.sin(a) * 0.062)); } }
      return parts;
    }, [0, 0.4, 0.27]);
    const eyes = part(head, 'corgiE', () => [...eye(0.078, 0.555, 0.5, 0.043, 0.3), ...eye(-0.078, 0.555, 0.5, 0.043, -0.3)], [0, 0.555, 0.5]);
    const pair = (key, list) => part(bodyG, k + 'L' + key, () => list.flatMap(([x, z]) => [gc(0.058, 0.05, 0.17, 7, c.c, x, 0.105, z), gs(W, x, 0.035, z + 0.025, 0.062, 0.037, 0.085, 6, 4)]));
    const legsA = pair('a', [[0.11, 0.2], [-0.11, -0.25]]), legsB = pair('b', [[-0.11, 0.2], [0.11, -0.25]]);
    shadow(grp, 0.24 * sc, 0.46 * sc, 0.24);
    u.r = 0.34 * sc; u.h = 0.86 * sc; u.size = sc; u.speed = 1.9;
    let ph = seed * 1.3, amp = 0, walked = false, md = o.mode === 'walk' ? 'walk' : 'sit', hop = 0, cheerOn = false, ck = 0;
    u.walk = function (dt, speed) { const s = Math.abs(speed || 0); ph += dt * s * 11; amp = damp(amp, Math.min(1, s / 0.8), 8, dt); walked = true; };
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.turn = function (rad) { all.rotation.y = rad; };
    u.cheer = function (on) { cheerOn = on !== false; };
    u.bark = function (secs) { hop = secs || 1.2; };
    u.bump = function () { u.bumped = true; hop = 0.9; }; // it is not hurt: it hops and wags
    u.update = function (dt, t) {
      if (md === 'walk') u.walk(dt, u.speed);
      if (!walked) amp = damp(amp, 0, 8, dt);
      walked = false;
      hop = Math.max(0, hop - dt); ck = damp(ck, cheerOn || hop > 0 ? 1 : 0, 9, dt);
      const a = Math.sin(ph), b = Math.cos(ph);
      legsA.position.set(0, Math.max(0, b) * 0.035 * amp, a * 0.06 * amp); legsB.position.set(0, Math.max(0, -b) * 0.035 * amp, -a * 0.06 * amp);
      bodyG.position.y = Math.abs(a) * 0.012 * amp + ck * Math.abs(Math.sin(t * 9 + seed)) * 0.16;
      bodyG.rotation.z = a * 0.04 * amp;
      body.rotation.y = a * 0.08 * amp + Math.sin(t * 15) * 0.1 * ck + Math.sin(t * 5 + seed) * 0.025;                                 // its bottom wiggles
      head.rotation.set(-ck * 0.25 + Math.sin(t * 1.1 + seed) * 0.04, Math.sin(t * 0.7 + seed) * 0.15, Math.sin(t * 0.9 + seed * 2) * 0.08 + a * 0.05 * amp);
      eyes.scale.y = (t * 0.31 + seed * 0.37) % 1 > 0.965 ? 0.12 : 1;
    };
  };

  /* the flag on a white pole; it waves. opts.h = the height of the pole (7), opts.w = the width of the cloth (2.4); opts.pole: false = the cloth alone, hung by its edge */
  function flagTex() {
    return TEX.flag || (TEX.flag = K.canvasTex(128, 64, (c) => {
      c.fillStyle = '#3b5bb5'; c.fillRect(0, 0, 128, 64);
      c.strokeStyle = '#ffffff'; c.lineWidth = 13; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 64); c.moveTo(128, 0); c.lineTo(0, 64); c.stroke();
      c.strokeStyle = RED; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 64); c.moveTo(128, 0); c.lineTo(0, 64); c.stroke();
      c.fillStyle = '#ffffff'; c.fillRect(52, 0, 24, 64); c.fillRect(0, 21, 128, 22);
      c.fillStyle = RED; c.fillRect(57, 0, 14, 64); c.fillRect(0, 26, 128, 12);
    }));
  }
  MAKERS.flag = function (grp, u, o, rnd, seed) {
    const H = o.h || 7, w = o.w || 2.4, h = w / 2;
    if (o.pole !== false) grp.add(mk('flagpole' + H, () => [gp(0.05, 0.075, H, 6, WHITE, 0, H / 2, 0), gi(0.11, GOLD, 0, H + 0.08, 0, 1, 1, 1, 1), gc(0.2, 0.26, 0.2, 8, STONE_D, 0, 0.1, 0)]));
    const g = new T.PlaneGeometry(w, h, 8, 3);
    g.translate(w / 2 + 0.05, 0, 0);
    const cloth = new T.Mesh(g, MAT.flag || (MAT.flag = new T.MeshLambertMaterial({ map: flagTex(), side: T.DoubleSide })));
    cloth.position.y = o.pole === false ? 0 : H - h / 2 - 0.1;
    grp.add(cloth);
    const pos = g.attributes.position, p0 = Float32Array.from(pos.array), ph = seed * 1.7;
    u.r = 0.3; u.h = H + 0.3;
    u.update = function (dt, t) {
      for (let i = 0; i < pos.count; i++) { const x = p0[i * 3], kx = x / w; pos.array[i * 3 + 2] = Math.sin(x * 2.6 - t * 5 + ph) * 0.16 * kx; pos.array[i * 3 + 1] = p0[i * 3 + 1] + Math.sin(x * 1.9 - t * 4 + ph) * 0.05 * kx - kx * kx * 0.1; }
      pos.needsUpdate = true;
    };
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant (colours, the face…)
     ===================================================================================== */
  S.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'england-' + kind;
    if (!f) { console.warn('rideScene.england: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 211), seed);
    if (!u.update) u.update = NOOP;
    return grp;
  };
  Object.defineProperty(S, 'KINDS', { get: () => Object.keys(MAKERS), configurable: true });
  /* the model standing still, as one geometry in its own coordinates (shadows, glows and textured walls are left out) */
  S.still = function (kind, opts) {
    ready();
    const o = opts || {};
    return geo('still|' + kind + '|' + JSON.stringify(o), () => {
      const grp = S.make(kind, o), list = [];
      grp.userData.update(0, o.t || 0);
      grp.updateMatrixWorld(true);
      grp.traverse((m) => { if (!m.isMesh || !m.visible || !m.geometry.attributes.color || !m.geometry.attributes.normal || m.material.transparent || m.material.map) return; const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); list.push(g); });
      const out = K.merge(list);
      list.forEach((g) => g.dispose());
      return out;
    });
  };
})();
