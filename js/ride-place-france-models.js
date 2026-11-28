/* ride-place-france-models.js — what stands, sails and lives along the ride through Paris (the place: ride-place-france.js).
   Needs THREE + ride-kit.js (both loaded only when a ride starts).

     const tower = DU.rideScene.france.make('tower');          // a THREE.Group
     scene.add(tower); … every frame: tower.userData.update(dt, t);   … she rang: carousel.userData.bob(); pigeons.userData.fly();

   The same conventions as ride-models.js: origin on the ground at its centre, front = +Z, y up, metres.
   group.userData = { kind, r (the radius it takes on the ground), h (height), update(dt, t), …actions }.
   What stands still in a piece is one merged vertex-coloured mesh (one draw call); only what moves is separate.
   The fronts of the buildings are flat walls with ONE texture drawn here (sixteen tiles: cream stone with tall French
   windows, the shops of the ground floor, the grey roofs with their little windows), as the city does it; balconies,
   awnings, cornices and chimneys are real. The iron lace of the balconies and the lattice of the tower are two small
   see-through textures. The table at the bottom lists the kinds, their options and what they can do.

     DU.rideScene.france.still(kind, opts) → one BufferGeometry of the model standing still (for crowds; no textures)
     DU.rideScene.france.merged(list)      → a Group with ONE mesh per material for many still models at once */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const RS = (DU.rideScene = DU.rideScene || {}), S = (RS.france = RS.france || {});
  const PI = Math.PI, TAU = PI * 2;
  let T, K, UP, Va, Vb, Vd, Qa, Ea, M4;
  let GEO = {}, MAT = {}, TEX = {}, auto = 0;
  const NOOP = function () {};
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  function ready() {
    if (K && T === window.THREE) return;
    T = window.THREE; K = DU.rideKit; GEO = {}; MAT = {}; TEX = {};
    UP = new T.Vector3(0, 1, 0); Va = new T.Vector3(); Vb = new T.Vector3(); Vd = new T.Vector3(); Qa = new T.Quaternion(); Ea = new T.Euler(); M4 = new T.Matrix4();
  }

  /* ---------- the colours of the place ---------- */
  const CREAM = '#f6ecd8', STONE_D = '#ddcfb2', STONE_L = '#fdf8ee', ZINC = '#8e9bb0', IRON = '#2f3a3a', GOLD = '#ffcf4a', WHITE = '#ffffff';
  const INK = '#34344a', BLUSH = '#ffb1c9', GLASS = '#a9d4ec', TYRE = '#3c3f4a', NAVY = '#2f3b63', RED = '#e8524a', BLUE_F = '#3b5bb5';
  const LEAF = '#5cb86b', LEAF_D = '#3f8a52', FLOWER = ['#ff6b7a', '#ff8fc0', '#ffd54d', '#ffffff', '#c79bff', '#ff9d4d'];
  const BRONZE = '#a57a58', BRONZE_D = '#8a6448', SKIN = ['#ffe0c8', '#f6cba3', '#e8ae7e', '#c98c5e', '#9b6642'];
  const tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const shade = (col, k) => '#' + new T.Color(col).multiplyScalar(k).getHexString();

  /* ---------- small helpers (the same as in ride-place-england-models.js) ---------- */
  const geo = (key, build) => GEO[key] || (GEO[key] = build());
  const mk = (key, parts, mat) => new T.Mesh(geo(key, () => K.merge(parts())), mat || K.vmat());
  const gb = (w, h, d, col, x, y, z, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gc = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gp = (rt, rb, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.CylinderGeometry(rt, rb, h, seg, 1, true), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gcone = (r, h, seg, col, x, y, z, rx, ry, rz) => K.g(new T.ConeGeometry(r, h, seg), col, x, y, z, rx || 0, ry || 0, rz || 0);
  const gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, 0, 0, 0, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
  const gi = (r, col, x, y, z, sx = 1, sy = 1, sz = 1, det = 0) => K.g(new T.IcosahedronGeometry(r, det), col, x, y, z, 0, 0, 0, sx, sy, sz, true);
  const disc = (r, w, seg, col, x, y, z) => K.g(new T.CylinderGeometry(r, r, w, seg), col, x, y, z, 0, 0, PI / 2);
  const plate = (r, d, seg, col, x, y, z) => K.g(new T.CylinderGeometry(r, r, d, seg), col, x, y, z, PI / 2, 0, 0);
  function tube(p1, p2, r, col, seg, r2) {
    Va.set(p1[0], p1[1], p1[2]); Vb.set(p2[0], p2[1], p2[2]); Vd.subVectors(Vb, Va);
    const len = Vd.length(); Vd.normalize(); Qa.setFromUnitVectors(UP, Vd); Ea.setFromQuaternion(Qa);
    return K.g(new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 5), col, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2, Ea.x, Ea.y, Ea.z);
  }
  function face(col, ...p) {
    const v = p.length === 4 ? [p[0], p[1], p[2], p[0], p[2], p[3]] : p, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([].concat(...v), 3));
    g.computeVertexNormals();
    return K.paint(g, col);
  }
  function ext(shape, depth, bevel, col, x, y, z, rx, ry, rz, bsegs, csegs) {
    const e = new T.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bsegs || 1, curveSegments: csegs || 3 });
    e.translate(0, 0, -depth / 2);
    return K.g(e, col, x || 0, y || 0, z || 0, rx || 0, ry || 0, rz || 0);
  }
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
  function eye(x, y, z, r, yaw = 0, col = INK) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (f, up, side) => [x + s * f * r + c * side * r, y + up * r, z + c * f * r - s * side * r];
    const p = at(0.42, 0.02, 0), h = at(0.86, 0.3, -0.26 * Math.sign(x || 1));
    return [gs(WHITE, x, y, z, r, r * 1.08, r, 8, 6), gs(col, p[0], p[1], p[2], r * 0.72, r * 0.8, r * 0.72, 7, 5), gs(WHITE, h[0], h[1], h[2], r * 0.24, r * 0.24, r * 0.2, 5, 3)];
  }
  const cheek = (x, y, z, r, yaw = 0) => K.g(new T.SphereGeometry(1, 6, 4), BLUSH, x, y, z, 0, yaw, 0, r, r * 0.72, r * 0.35);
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
  function part(parent, key, build, pivot, mat) {
    const pv = pivot || [0, 0, 0];
    const g = geo(key, () => { const m = K.merge(build()); m.translate(-pv[0], -pv[1], -pv[2]); return m; });
    const m = new T.Mesh(g, mat || K.vmat()), pp = parent.userData.pivot || [0, 0, 0];
    m.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
    m.userData.pivot = pv;
    parent.add(m);
    return m;
  }
  const glowMat = (key, emissive, k, two) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(emissive), emissiveIntensity: k, side: two ? T.DoubleSide : T.FrontSide }));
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

  /* ---------- the one texture of the fronts: sixteen tiles of 256 px, four in a row ----------
     0 cream stone + a tall French window with an iron balconette · 1 the same window down to the floor (over a balcony)
     2 a shorter window (the floor under the roof) · 3 café · 4 bakery · 5 cakes and macarons · 6 flowers (the shops: frame,
     sign in Hebrew, a window full of good things) · 7 a tall carriage door in lined stone · 8 the grey roof with a little
     window (its own colour: the quad stays white) · 9 lined stone · 10 a stone balustrade (the bridge) · 11 a frieze of
     garlands and rosettes · 12 a panel with a wreath of leaves · 13 the band of the carousel (pastel panels, gold, little
     mirrors) · 14 + 15 free. White in a tile takes the colour of the wall (the vertex colour). */
  function atlas() {
    if (TEX.atlas) return TEX.atlas;
    return (TEX.atlas = K.canvasTex(1024, 1024, (c) => {
      const tile = (i, draw) => { c.save(); c.translate((i % 4) * 256, Math.floor(i / 4) * 256); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); draw(); c.restore(); };
      const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
      const stone = () => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(150,125,90,.11)'; for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 256, 2); };
      const lined = () => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(140,115,80,.2)'; for (let y = 28; y < 256; y += 32) c.fillRect(0, y, 256, 5); c.fillStyle = 'rgba(255,255,255,.8)'; for (let y = 33; y < 256; y += 32) c.fillRect(0, y, 256, 2); };
      const glassG = (x, y, w, h) => { const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#b3d9ee'); gr.addColorStop(1, '#78a9cc'); return gr; };
      /* a tall French window: a stone surround and a little cornice, two casements of small panes, curtains drawn back */
      const french = (x, y, w, h, rail) => {
        c.fillStyle = 'rgba(120,95,60,.2)'; c.fillRect(x - 13, y - 9, w + 26, h + 12);
        c.fillStyle = '#fffaf0'; c.fillRect(x - 10, y - 7, w + 20, h + 9);
        c.fillStyle = 'rgba(120,95,60,.24)'; c.fillRect(x - 18, y - 24, w + 36, 9); c.fillStyle = '#ffffff'; c.fillRect(x - 20, y - 31, w + 40, 8);
        c.fillStyle = 'rgba(120,95,60,.22)'; c.beginPath(); c.moveTo(x + w / 2 - 9, y - 7); c.lineTo(x + w / 2 + 9, y - 7); c.lineTo(x + w / 2 + 6, y + 6); c.lineTo(x + w / 2 - 6, y + 6); c.fill(); // the keystone
        c.fillStyle = glassG(x, y, w, h); c.fillRect(x, y, w, h);
        c.fillStyle = 'rgba(255,248,232,.88)';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.3, y); c.quadraticCurveTo(x + w * 0.22, y + h * 0.3, x, y + h * 0.46); c.fill();
        c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w * 0.7, y); c.quadraticCurveTo(x + w * 0.78, y + h * 0.3, x + w, y + h * 0.46); c.fill();
        c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x + w * 0.1, y + h); c.lineTo(x + w * 0.55, y); c.lineTo(x + w * 0.78, y); c.lineTo(x + w * 0.33, y + h); c.fill();
        c.fillStyle = '#ffffff'; c.fillRect(x + w / 2 - 2.5, y, 5, h); for (let k = 1; k < 4; k++) c.fillRect(x, y + (h * k) / 4 - 1.5, w, 3);
        if (rail) { // the black iron balconette across its lower part, with little circles
          const ry = y + h * 0.63, bh = h * 0.37 + 4;
          c.fillStyle = '#2d3240'; c.fillRect(x - 12, ry, w + 24, 5); c.fillRect(x - 12, ry + bh - 5, w + 24, 5);
          for (let k = 0; k <= 10; k++) c.fillRect(x - 10 + (k * (w + 20)) / 10, ry, 2.5, bh);
          c.strokeStyle = '#2d3240'; c.lineWidth = 2.5; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(x - 10 + ((k + 0.5) * (w + 20)) / 10, ry + bh / 2, 4, 0, TAU); c.stroke(); }
        }
      };
      /* a shop: its painted frame, a sign with its name, a window, and what is in the window */
      const shop = (col, name, fill) => {
        lined();
        c.fillStyle = col; c.fillRect(10, 14, 236, 242);
        c.fillStyle = shade(col, 0.82); c.fillRect(10, 60, 236, 5); c.fillRect(10, 236, 236, 20);
        c.fillStyle = '#fff6e0'; rr(36, 20, 184, 36, 8); c.fill();
        c.font = `700 27px ${K.FONT}`; c.fillStyle = shade(col, 0.75); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(name, 128, 39);
        c.fillStyle = '#ffffff'; rr(24, 74, 208, 158, 6); c.fill();
        const gw = c.createLinearGradient(0, 80, 0, 226); gw.addColorStop(0, '#fff3dc'); gw.addColorStop(1, '#ffd9a8'); c.fillStyle = gw; rr(30, 80, 196, 146, 4); c.fill();
        c.save(); rr(30, 80, 196, 146, 4); c.clip(); fill(); c.restore();
        c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(60, 226); c.lineTo(130, 80); c.lineTo(160, 80); c.lineTo(90, 226); c.fill();
      };
      tile(0, () => { stone(); french(88, 56, 80, 172, true); });
      tile(1, () => { stone(); french(88, 56, 80, 200, false); });
      tile(2, () => { stone(); french(92, 80, 72, 130, true); });
      tile(3, () => shop('#2f6b5a', 'קפה', () => { // round tables, a lamp, a cup of coffee on the counter
        c.fillStyle = '#c98b5a'; c.fillRect(30, 196, 196, 30); c.fillStyle = '#e8b27a'; c.fillRect(30, 190, 196, 8);
        [[70, 170], [180, 170]].forEach(([x, y]) => { c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(x, y, 26, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#6b4b3a'; c.fillRect(x - 2, y, 4, 22); c.fillStyle = '#ffffff'; c.fillRect(x - 6, y - 12, 12, 10); c.fillStyle = '#ff8fc0'; c.fillRect(x - 6, y - 10, 12, 3); });
        c.strokeStyle = '#6b4b3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(128, 80); c.lineTo(128, 110); c.stroke(); c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(128, 118, 11, PI, 0); c.fill();
      }));
      tile(4, () => shop('#3e5aa8', 'מאפייה', () => { // baguettes standing in baskets, croissants and round loaves on the shelves
        c.fillStyle = '#e8c79a'; c.fillRect(30, 150, 196, 6); c.fillRect(30, 108, 196, 6);
        for (let i = 0; i < 5; i++) { c.fillStyle = '#e2a65e'; c.save(); c.translate(48 + i * 9, 216); c.rotate(-0.25 + i * 0.12); rr(-5, -78, 10, 78, 5); c.fill(); c.restore(); }
        c.fillStyle = '#b98a5a'; c.fillRect(34, 196, 64, 30);
        for (let i = 0; i < 4; i++) { const x = 122 + i * 26; c.fillStyle = '#e9a85a'; c.beginPath(); c.arc(x, 146, 12, PI, 0); c.fill(); c.strokeStyle = '#c47f3a'; c.lineWidth = 2; c.beginPath(); c.arc(x, 146, 7, PI * 1.1, PI * 1.9); c.stroke(); }
        for (let i = 0; i < 4; i++) { const x = 122 + i * 26; c.fillStyle = i % 2 ? '#d9954e' : '#c98448'; c.beginPath(); c.ellipse(x, 102, 12, 8, 0, PI, 0); c.fill(); }
        for (let i = 0; i < 3; i++) { c.fillStyle = '#e9a85a'; c.beginPath(); c.ellipse(126 + i * 34, 206, 15, 10, 0, 0, TAU); c.fill(); c.strokeStyle = '#fff0d0'; c.lineWidth = 2; c.beginPath(); c.moveTo(118 + i * 34, 202); c.lineTo(134 + i * 34, 206); c.stroke(); }
      }));
      tile(5, () => shop('#ff8fc0', 'עוגות', () => { // towers of macarons and a cake with a cherry
        const mac = ['#ff9fc4', '#b8ecd0', '#d6c4ff', '#ffe58a', '#ffc79e', '#a9dcff'];
        [[76, 7], [176, 6]].forEach(([cx, rows]) => { for (let r = 0; r < rows; r++) for (let k = 0; k <= r; k++) { const x = cx - r * 8 + k * 16, y = 104 + r * 17; c.fillStyle = mac[(r + k) % mac.length]; rr(x - 8, y - 6, 16, 12, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x - 7, y - 1, 14, 2); } });
        c.fillStyle = '#fff6ea'; c.fillRect(110, 196, 36, 26); c.fillStyle = '#ff8fc0'; c.fillRect(110, 192, 36, 8); c.fillStyle = '#e8343f'; c.beginPath(); c.arc(128, 188, 5, 0, TAU); c.fill();
      }));
      tile(6, () => shop('#4f9a5c', 'פרחים', () => { // buckets of flowers
        const fl = ['#ff6b7a', '#ffd54d', '#ff8fc0', '#ffffff', '#c79bff', '#ff9d4d'];
        for (let i = 0; i < 6; i++) { const x = 46 + i * 33; c.fillStyle = '#9aa7b8'; c.fillRect(x - 12, 196, 24, 30); c.fillStyle = '#5cb86b'; c.fillRect(x - 10, 168, 3, 30); c.fillRect(x + 6, 172, 3, 26); for (let k = 0; k < 6; k++) { c.fillStyle = fl[(i + k) % fl.length]; c.beginPath(); c.arc(x - 10 + (k % 3) * 10, 158 + Math.floor(k / 3) * 14, 7, 0, TAU); c.fill(); } }
        c.fillStyle = '#5cb86b'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(40 + i * 22, 96, 12, 0, TAU); c.fill(); } c.fillStyle = '#ff8fc0'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(46 + i * 22, 92, 5, 0, TAU); c.fill(); }
      }));
      tile(7, () => { // a tall carriage door under an arch, in panels, with brass knobs
        lined();
        c.fillStyle = 'rgba(120,95,60,.22)'; c.beginPath(); c.moveTo(48, 256); c.lineTo(48, 92); c.arc(128, 92, 80, PI, 0); c.lineTo(208, 256); c.fill();
        c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(54, 256); c.lineTo(54, 94); c.arc(128, 94, 74, PI, 0); c.lineTo(202, 256); c.fill();
        c.fillStyle = '#2f5d6b'; c.beginPath(); c.moveTo(64, 256); c.lineTo(64, 98); c.arc(128, 98, 64, PI, 0); c.lineTo(192, 256); c.fill();
        c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = PI + (i / 8) * PI; c.beginPath(); c.moveTo(128, 98); c.lineTo(128 + Math.cos(a) * 60, 98 + Math.sin(a) * 60); c.stroke(); }
        c.fillStyle = '#244a56'; c.fillRect(126, 98, 4, 158); [[72, 120], [136, 120], [72, 190], [136, 190]].forEach(([x, y]) => { c.fillStyle = '#3a7080'; rr(x, y, 48, 56, 4); c.fill(); });
        c.fillStyle = '#ffcf4a'; c.beginPath(); c.arc(118, 180, 6, 0, TAU); c.arc(138, 180, 6, 0, TAU); c.fill();
      });
      tile(8, () => { // zinc and slate, standing seams, a little window with a round top
        c.fillStyle = '#8e9bb0'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 8; x < 256; x += 21) c.fillRect(x, 0, 3, 256);
        c.fillStyle = 'rgba(40,50,70,.18)'; c.fillRect(0, 0, 256, 10);
        c.fillStyle = '#f3e7cf'; c.beginPath(); c.moveTo(78, 236); c.lineTo(78, 92); c.arc(128, 92, 50, PI, 0); c.lineTo(178, 236); c.fill();
        c.fillStyle = 'rgba(120,95,60,.25)'; c.fillRect(70, 230, 116, 10);
        c.fillStyle = glassG(92, 92, 72, 136); c.beginPath(); c.moveTo(92, 228); c.lineTo(92, 96); c.arc(128, 96, 36, PI, 0); c.lineTo(164, 228); c.fill();
        c.fillStyle = '#ffffff'; c.fillRect(126, 64, 4, 166); c.fillRect(92, 150, 72, 4);
        c.fillStyle = '#ff6b7a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(98 + i * 15, 226, 7, 0, TAU); c.fill(); } // geraniums on the sill
      });
      tile(9, () => lined());
      tile(10, () => { // a stone balustrade: a rail, little vases of stone with shadows between them
        c.fillStyle = 'rgba(110,95,75,.5)'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 44); c.fillRect(0, 212, 256, 44);
        c.fillStyle = 'rgba(120,95,60,.25)'; c.fillRect(0, 40, 256, 6); c.fillRect(0, 212, 256, 4);
        for (let x = 16; x < 256; x += 32) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - 7, 46); c.quadraticCurveTo(x - 14, 110, x - 4, 150); c.quadraticCurveTo(x - 16, 185, x - 10, 212); c.lineTo(x + 10, 212); c.quadraticCurveTo(x + 16, 185, x + 4, 150); c.quadraticCurveTo(x + 14, 110, x + 7, 46); c.fill(); c.fillStyle = 'rgba(120,95,60,.18)'; c.fillRect(x + 2, 60, 5, 140); }
      });
      tile(11, () => { // a frieze: garlands between rosettes
        stone(); c.fillStyle = 'rgba(120,95,60,.18)'; c.fillRect(0, 70, 256, 6); c.fillRect(0, 184, 256, 6);
        for (let x = 0; x <= 256; x += 128) { c.fillStyle = 'rgba(120,95,60,.22)'; c.beginPath(); c.arc(x, 130, 26, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 2, 128, 20, 0, TAU); c.fill(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.fillStyle = 'rgba(120,95,60,.2)'; c.beginPath(); c.arc(x + Math.cos(a) * 11, 130 + Math.sin(a) * 11, 5, 0, TAU); c.fill(); } }
        c.strokeStyle = 'rgba(120,95,60,.3)'; c.lineWidth = 9; c.beginPath(); c.moveTo(26, 118); c.quadraticCurveTo(64, 176, 102, 118); c.moveTo(154, 118); c.quadraticCurveTo(192, 176, 230, 118); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.moveTo(26, 115); c.quadraticCurveTo(64, 172, 102, 115); c.moveTo(154, 115); c.quadraticCurveTo(192, 172, 230, 115); c.stroke();
      });
      tile(12, () => { // a framed panel with a wreath of leaves
        stone(); c.strokeStyle = 'rgba(120,95,60,.28)'; c.lineWidth = 6; c.strokeRect(26, 26, 204, 204); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(32, 32, 192, 192);
        for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; c.fillStyle = 'rgba(120,95,60,.24)'; c.beginPath(); c.ellipse(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58, 14, 7, a + PI / 2.6, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(126 + Math.cos(a) * 57, 126 + Math.sin(a) * 57, 11, 5, a + PI / 2.6, 0, TAU); c.fill(); }
      });
      tile(13, () => { // the band of the carousel: pastel panels in gold frames, a little round mirror in each
        const cols = ['#ffc2d9', '#c9f0dc', '#d9ccff', '#fff0b0'];
        for (let i = 0; i < 4; i++) { c.fillStyle = cols[i]; c.fillRect(i * 64, 0, 64, 256); c.strokeStyle = '#e9b737'; c.lineWidth = 7; rr(i * 64 + 7, 18, 50, 220, 10); c.stroke(); c.fillStyle = '#cfefff'; c.beginPath(); c.arc(i * 64 + 32, 128, 15, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(i * 64 + 27, 123, 5, 0, TAU); c.fill(); }
        c.fillStyle = '#ffcf4a'; c.fillRect(0, 0, 256, 10); c.fillRect(0, 246, 256, 10);
      });
    }, { anisotropy: 8 }));
  }
  const atlasMat = () => MAT.atlas || (MAT.atlas = new T.MeshLambertMaterial({ map: atlas(), vertexColors: true }));
  const TILE = (i) => { const col = i % 4, row = Math.floor(i / 4), e = 2 / 1024; return [col / 4 + e, 1 - (row + 1) / 4 + e, (col + 1) / 4 - e, 1 - row / 4 - e]; };
  /* a wall of textured tiles: quad(a, b, c, d, tile, tint), a and b its bottom corners (left, right seen from outside) */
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
  function panel(wall, o, ux, uz, w, h, nu, nv, tile, tn) {
    const cw = w / nu, ch = h / nv, tl = TILE(tile);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const x0 = o[0] + ux * cw * i, z0 = o[2] + uz * cw * i, x1 = x0 + ux * cw, z1 = z0 + uz * cw, y0 = o[1] + ch * j, y1 = y0 + ch;
      wall.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], tl, tn);
    }
  }
  /* the see-through iron: 'lace' (the railings of the balconies) and 'lattice' (the tower); both repeat */
  function seeThrough(kind) {
    return TEX[kind] || (TEX[kind] = K.canvasTex(kind === 'lace' ? 128 : 64, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      if (kind === 'lace') {
        c.fillStyle = '#2d3240'; c.fillRect(0, 0, w, 12); c.fillRect(0, h - 10, w, 10); c.fillRect(0, 40, w, 4);
        for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 4, h);
        c.strokeStyle = '#2d3240'; c.lineWidth = 4;
        for (let x = 8; x < w; x += 32) { c.beginPath(); c.arc(x + 2, 24, 8, 0, TAU); c.stroke(); c.beginPath(); c.arc(x + 2, 86, 18, PI * 0.15, PI * 0.85); c.stroke(); c.beginPath(); c.arc(x + 18, 86, 18, PI * 1.15, PI * 1.85); c.stroke(); }
        return;
      }
      c.fillStyle = '#ffffff'; // the lattice: a frame, two crosses, a bar across: about half of it is iron, so it stays whole from far away
      c.fillRect(0, 0, w, 9); c.fillRect(0, h / 2 - 4, w, 8); c.fillRect(0, 0, 9, h); c.fillRect(w - 9, 0, 9, h);
      c.strokeStyle = '#ffffff'; c.lineWidth = 7;
      [[0, 0, w, h / 2], [w, 0, 0, h / 2], [0, h / 2, w, h], [w, h / 2, 0, h]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
      c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
    }, { repeat: true }));
  }
  const laceMat = () => MAT.lace || (MAT.lace = new T.MeshLambertMaterial({ map: seeThrough('lace'), alphaTest: 0.5, side: T.DoubleSide }));
  const latticeMat = () => MAT.lattice || (MAT.lattice = new T.MeshLambertMaterial({ map: seeThrough('lattice'), color: BRONZE, alphaTest: 0.3, side: T.DoubleSide }));
  /* a flat strip of lace facing +z: x from x0 to x1, y from y0 up h; it repeats every 0.8 m */
  function laceStrip(x0, x1, y0, h, z) {
    const g = new T.PlaneGeometry(x1 - x0, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ((x1 - x0) / 0.8));
    g.translate((x0 + x1) / 2, y0 + h / 2, z);
    return g;
  }

  const MAKERS = {};

  /* =====================================================================================
     the boulevard: the cream buildings, cafés, plane trees, lamps
     ===================================================================================== */
  const SHOPTILE = { cafe: 3, bakery: 4, cakes: 5, flowers: 6, door: 7, wall: 9 };
  const SHOPROWS = [['door', 'cafe', 'cafe', 'bakery', 'wall', 'flowers'], ['cakes', 'door', 'wall', 'cafe', 'cafe', 'cafe'], ['flowers', 'bakery', 'door', 'cakes', 'cafe', 'cafe'], ['cafe', 'cafe', 'wall', 'door', 'bakery', 'cakes']];
  /* the shops on the ground floor of a building of n bays (by its seed): so a street can put café tables before its cafés */
  S.shopsOf = (seed, n) => SHOPROWS[seed % SHOPROWS.length].slice(0, n).concat(SHOPROWS[(seed + 1) % SHOPROWS.length]).slice(0, n);
  const AWNING = [['#e8524a', '#ffffff'], ['#2f6b5a', '#ffffff'], ['#3e5aa8', '#ffffff'], ['#ff8fc0', '#ffffff']];
  /* a Paris building of cream stone, opts.bays wide (3 m each; 6), its front along +Z: shops on the ground floor (opts.shops:
     a list of cafe · bakery · cakes · flowers · door · wall, one per bay), four floors of tall windows with iron balconies
     on the first and the last, a grey roof with little windows, chimneys. Cafés get a striped awning. */
  MAKERS.block = function (grp, u, o, rnd, seed) {
    const n = o.bays || 6, BW = 3, W = n * BW, D = o.d || 12, zf = D / 2, G0 = 4.4, FH = 3.15, NF = 4, YC = G0 + NF * FH, MH = 3.3, IN = 1.4;
    const shops = o.shops || S.shopsOf(seed, n), wallC = ['#f6ecd8', '#f2e4c8', '#f8f0e0', '#efe0c4'][seed % 4];
    const G = geo('block' + [n, D, seed, shops.join('')].join('_'), () => {
      const wall = Wall(), parts = [], x0 = -W / 2, aw = AWNING[seed % AWNING.length];
      parts.push(gb(W, YC + 0.3, D, wallC, 0, (YC + 0.3) / 2, 0));
      for (let i = 0; i < n; i++) {
        const bx = x0 + i * BW;
        panel(wall, [bx, 0, zf + 0.03], 1, 0, BW, G0, 1, 1, SHOPTILE[shops[i]] || 9, shops[i] === 'door' || shops[i] === 'wall' ? wallC : '#ffffff');
        for (let f = 0; f < NF; f++) panel(wall, [bx, G0 + f * FH, zf + 0.03], 1, 0, BW, FH, 1, 1, f === 0 || f === NF - 1 ? 1 : f === 1 ? 0 : 2, wallC);
        // the roof: a steep slope of zinc with a little window in each bay
        const yb = YC + 0.35, yt = YC + MH, zb = zf - 0.25, zt = zf - 0.25 - IN;
        wall.quad([bx, yb, zb], [bx + BW, yb, zb], [bx + BW, yt, zt], [bx, yt, zt], TILE(8), '#ffffff');
        if (shops[i] === 'cafe') { // a striped awning over the café, sloping out over the pavement
          const ya = G0 - 0.45, yo = G0 - 1.15, az = zf + 1.5, N = 6;
          for (let k = 0; k < N; k++) { const a = bx + 0.1 + ((BW - 0.2) * k) / N, b = bx + 0.1 + ((BW - 0.2) * (k + 1)) / N, col = aw[k % 2]; parts.push(face(col, [a, yo, az], [b, yo, az], [b, ya, zf], [a, ya, zf]), face(shade(col, 0.85), [b, yo, az], [a, yo, az], [a, ya, zf], [b, ya, zf]), face(col, [a, yo - 0.26, az], [b, yo - 0.26, az], [b, yo, az], [a, yo, az])); }
        }
      }
      // the cornice over the shops, the balconies (a slab on brackets; the lace is the other mesh), the big cornice, the roof
      parts.push(gb(W + 0.1, 0.32, 0.45, STONE_D, 0, G0, zf + 0.1));
      [G0, G0 + (NF - 1) * FH].forEach((y) => {
        parts.push(gb(W - 0.3, 0.16, 0.8, STONE_L, 0, y + 0.08, zf + 0.4), gb(W - 0.3, 0.06, 0.06, IRON, 0, y + 1.02, zf + 0.78));
        for (let i = 0; i <= n; i++) parts.push(gb(0.22, 0.34, 0.6, STONE_D, x0 + 0.2 + i * ((W - 0.4) / n), y - 0.15, zf + 0.3));
        for (let i = 0; i < n; i++) if (rnd() < 0.55) for (let k = 0; k < 3; k++) parts.push(gi(0.16, k === 1 ? LEAF : FLOWER[Math.floor(rnd() * FLOWER.length)], x0 + i * BW + 0.9 + k * 0.6, y + 0.3, zf + 0.62, 1, 0.85, 0.8));
      });
      parts.push(gb(W + 0.5, 0.42, 1.0, STONE_D, 0, YC + 0.12, zf - 0.05), gb(W + 0.3, 0.14, 0.7, STONE_L, 0, YC + 0.38, zf - 0.1));
      const zt = zf - 0.25 - IN;
      parts.push(face('#7d8aa0', [x0, YC + MH, zt], [x0 + W, YC + MH, zt], [x0 + W, YC + MH, -zf + 1.2], [x0, YC + MH, -zf + 1.2]));
      parts.push(face('#7d8aa0', [x0, YC + 0.35, -zf], [x0, YC + 0.35, zf - 0.25], [x0, YC + MH, zt], [x0, YC + MH, -zf + 1.2]), face('#7d8aa0', [x0 + W, YC + 0.35, zf - 0.25], [x0 + W, YC + 0.35, -zf], [x0 + W, YC + MH, -zf + 1.2], [x0 + W, YC + MH, zt]));
      parts.push(face('#7d8aa0', [x0 + W, YC + 0.35, -zf], [x0, YC + 0.35, -zf], [x0, YC + MH, -zf + 1.2], [x0 + W, YC + MH, -zf + 1.2]));
      // chimneys on the walls it shares with the next building, a row of pots on each
      [x0 + 0.5, x0 + W - 0.5].forEach((x) => { parts.push(gb(0.9, 1.5, 2.4, wallC, x, YC + MH + 0.7, -0.6), gb(1.0, 0.12, 2.5, STONE_L, x, YC + MH + 1.5, -0.6)); for (let k = 0; k < 5; k++) parts.push(gp(0.11, 0.14, 0.42, 6, '#d98a5f', x, YC + MH + 1.76, -0.6 - 1.0 + k * 0.5)); });
      return { facade: wall.geo(), solid: K.merge(parts), lace: K.merge([laceStrip(x0 + 0.15, x0 + W - 0.15, G0 + 0.16, 0.9, zf + 0.79), laceStrip(x0 + 0.15, x0 + W - 0.15, G0 + (NF - 1) * FH + 0.16, 0.9, zf + 0.79)]) };
    });
    grp.add(new T.Mesh(G.facade, atlasMat()), new T.Mesh(G.solid, K.vmat()), new T.Mesh(G.lace, laceMat()));
    u.r = Math.hypot(W, D) / 2; u.h = YC + MH + 2; u.w = W; u.d = D; u.shops = shops;
  };

  /* a café table on the pavement: a round marble top, two bistro chairs, two cups and a croissant */
  MAKERS.cafe = function (grp, u, o, rnd, seed) {
    const v = seed % 3, seat = ['#e8524a', '#2f6b5a', '#3e5aa8'][v];
    grp.add(mk('cafe' + v, () => {
      const parts = [gc(0.36, 0.36, 0.04, 14, '#fbf8f2', 0, 0.74, 0), gc(0.37, 0.37, 0.02, 14, '#c9bda8', 0, 0.715, 0), gp(0.03, 0.045, 0.7, 6, IRON, 0, 0.36, 0), gc(0.2, 0.24, 0.04, 10, IRON, 0, 0.02, 0)];
      parts.push(gc(0.05, 0.04, 0.07, 8, WHITE, -0.13, 0.8, 0.08), gc(0.075, 0.075, 0.01, 10, WHITE, -0.13, 0.765, 0.08), gc(0.05, 0.04, 0.07, 8, WHITE, 0.16, 0.8, -0.05), gc(0.075, 0.075, 0.01, 10, WHITE, 0.16, 0.765, -0.05), gc(0.13, 0.13, 0.012, 12, WHITE, 0.02, 0.765, -0.14));
      for (let k = 0; k < 4; k++) parts.push(gs(k % 2 ? '#e9a85a' : '#d9954e', 0.02 + (k - 1.5) * 0.045, 0.79, -0.14 + Math.abs(k - 1.5) * 0.02, 0.035, 0.028, 0.04, 6, 4)); // a croissant
      [-1, 1].forEach((sg) => { // the chairs face the table
        const x = sg * 0.62, seatG = paintWhere(K.g(new T.CylinderGeometry(0.21, 0.21, 0.05, 10), WHITE, x, 0.46, 0), (fx, fy, fz) => (Math.floor((fx - x + 0.3) / 0.075) % 2 ? seat : '#fff6e6'));
        parts.push(seatG, tube([x + sg * 0.15, 0.48, -0.17], [x + sg * 0.22, 0.95, -0.2], 0.02, IRON, 4), tube([x + sg * 0.15, 0.48, 0.17], [x + sg * 0.22, 0.95, 0.2], 0.02, IRON, 4), K.g(new T.TorusGeometry(0.2, 0.025, 4, 10, PI), IRON, x + sg * 0.22, 0.95, 0, 0, sg > 0 ? -PI / 2 : PI / 2, 0, 1, 0.7, 1));
        [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([dx, dz]) => parts.push(gp(0.016, 0.02, 0.46, 4, IRON, x + dx, 0.23, dz)));
      });
      return parts;
    }));
    shadow(grp, 1.0, 0.6, 0.2);
    u.r = 0.9; u.h = 0.95;
  };

  /* a plane tree of the boulevards: a tall trunk in patches of cream, olive and grey, a big round crown. opts.h (9) */
  MAKERS.platane = function (grp, u, o, rnd, seed) {
    const h = o.h || 9, v = seed % 3;
    grp.add(mk('platane' + h + '_' + v, () => {
      const r = K.rng(seed + 31), trunk = paintWhere(K.g(new T.CylinderGeometry(0.2, 0.3, h * 0.62, 7, 5), '#c9bf9e', 0, h * 0.31, 0), () => { const k = r(); return k < 0.33 ? '#a9a27c' : k < 0.55 ? '#e2dcc3' : null; });
      const cols = [['#6cbf6a', '#58ad5e', '#86cf74'], ['#74c46c', '#5fb262', '#8fd47a'], ['#66b968', '#52a65a', '#7fcb70']][v], cr = h * 0.3;
      return [trunk, gp(0.07, 0.11, h * 0.3, 5, '#bdb390', h * 0.07, h * 0.66, 0, 0, 0, -0.45), gp(0.07, 0.11, h * 0.3, 5, '#bdb390', -h * 0.07, h * 0.68, 0.05, 0, 0, 0.45),
        gi(1, cols[0], 0, h * 0.8, 0, cr, cr * 0.82, cr, 1), gi(1, cols[1], cr * 0.7, h * 0.7, cr * 0.15, cr * 0.62, cr * 0.55, cr * 0.62, 1), gi(1, cols[2], -cr * 0.66, h * 0.72, -cr * 0.2, cr * 0.64, cr * 0.56, cr * 0.64, 1), gi(1, cols[1], 0.2, h * 0.92, -cr * 0.3, cr * 0.55, cr * 0.45, cr * 0.55, 0)];
    }));
    shadow(grp, h * 0.32, h * 0.32, 0.2);
    u.r = 0.4; u.h = h * 1.06; u.crown = h * 0.3;
  };

  /* a clipped tree of the gardens: opts.shape 'cone' · 'ball' (on a stem) · 'box' (a low hedge, opts.len along x); in a
     white wooden planter when opts.pot */
  MAKERS.topiary = function (grp, u, o, rnd, seed) {
    const sh = o.shape || ['cone', 'ball', 'cone'][seed % 3], len = o.len || 3, pot = !!o.pot, G = '#4f9a5c', GL = '#63b06a';
    grp.add(mk('topiary' + sh + (sh === 'box' ? len : '') + pot, () => {
      const y0 = pot ? 0.9 : 0, parts = [];
      if (pot) { parts.push(gb(0.9, 0.8, 0.9, WHITE, 0, 0.4, 0), gb(1.0, 0.1, 1.0, '#e9e4da', 0, 0.85, 0)); [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => parts.push(gi(0.07, '#e9e4da', sx * 0.45, 0.92, sz * 0.45, 1, 1, 1, 0)))); }
      if (sh === 'cone') parts.push(gp(0.07, 0.09, 0.4, 5, '#8f6d52', 0, y0 + 0.2, 0), K.g(new T.ConeGeometry(pot ? 0.6 : 0.95, pot ? 1.9 : 3.2, 10, 3), G, 0, y0 + (pot ? 1.25 : 2.0), 0, 0, 0, 0, 1, 1, 1, true));
      else if (sh === 'ball') parts.push(gp(0.06, 0.08, pot ? 0.8 : 1.4, 5, '#8f6d52', 0, y0 + (pot ? 0.4 : 0.7), 0), gi(pot ? 0.55 : 0.85, G, 0, y0 + (pot ? 1.2 : 2.1), 0, 1, 1, 1, 1));
      else { parts.push(gb(len, 0.9, 0.9, G, 0, 0.45, 0), gb(len - 0.1, 0.06, 0.8, GL, 0, 0.92, 0)); }
      return parts;
    }));
    shadow(grp, sh === 'box' ? len * 0.55 : 0.8, sh === 'box' ? 0.6 : 0.8, 0.2);
    u.r = sh === 'box' ? len / 2 : 0.7; u.h = sh === 'cone' ? (pot ? 3.1 : 3.6) : sh === 'ball' ? (pot ? 2.3 : 3.0) : 1.0;
  };

  /* a street lamp of Paris: a dark green post, a lantern of four warm panes (seed % 2: two lanterns on a bar) */
  MAKERS.lamp = function (grp, u, o, rnd, seed) {
    const v = seed % 2, P = '#2c3d38';
    grp.add(mk('lamp' + v, () => {
      const H = 4.2, parts = [gc(0.2, 0.28, 0.6, 8, P, 0, 0.3, 0), gc(0.12, 0.2, 0.5, 8, P, 0, 0.85, 0), gp(0.06, 0.08, H - 1.1, 6, P, 0, 1.1 + (H - 1.1) / 2, 0), gi(0.1, P, 0, 1.15, 0, 1.2, 0.6, 1.2, 1)];
      const lantern = (x, y) => [gc(0.13, 0.08, 0.1, 4, P, x, y, 0, 0, PI / 4, 0), gc(0.24, 0.14, 0.55, 4, '#fff1b8', x, y + 0.33, 0, 0, PI / 4, 0), gc(0.3, 0.3, 0.06, 4, P, x, y + 0.63, 0, 0, PI / 4, 0), gcone(0.26, 0.28, 4, P, x, y + 0.8, 0, 0, PI / 4, 0), gi(0.05, GOLD, x, y + 0.97, 0, 1, 1.4, 1, 0)];
      if (v) parts.push(tube([-0.7, H - 0.1, 0], [0.7, H - 0.1, 0], 0.035, P, 5), K.g(new T.TorusGeometry(0.2, 0.025, 4, 10, PI), P, -0.35, H - 0.3, 0, 0, 0, PI), K.g(new T.TorusGeometry(0.2, 0.025, 4, 10, PI), P, 0.35, H - 0.3, 0, 0, 0, PI), ...lantern(-0.7, H - 0.05), ...lantern(0.7, H - 0.05), gi(0.07, GOLD, 0, H + 0.05, 0, 1, 1.3, 1, 0));
      else parts.push(...lantern(0, H));
      return parts;
    }));
    shadow(grp, 0.35, 0.35, 0.22);
    u.r = 0.3; u.h = 5.2;
  };
  /* the lamps of the stone bridge: a pedestal, a bronze column, three white globes on curling arms, gold on top */
  MAKERS.bridgelamp = function (grp, u) {
    grp.add(mk('bridgelamp', () => {
      const parts = [gb(1.0, 1.3, 1.0, CREAM, 0, 0.65, 0), gb(1.15, 0.14, 1.15, STONE_D, 0, 1.33, 0), gc(0.2, 0.3, 0.6, 8, BRONZE_D, 0, 1.7, 0), gp(0.09, 0.12, 2.6, 8, BRONZE, 0, 3.2, 0), gi(0.16, GOLD, 0, 2.3, 0, 1.2, 0.7, 1.2, 1), gi(0.14, GOLD, 0, 4.35, 0, 1.3, 0.7, 1.3, 1)];
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + PI / 2, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; parts.push(tube([0, 4.3, 0], [x * 0.7, 4.6, z * 0.7], 0.04, BRONZE, 4), tube([x * 0.7, 4.6, z * 0.7], [x, 4.45, z], 0.035, BRONZE, 4), gc(0.08, 0.05, 0.12, 6, BRONZE, x, 4.5, z), gs('#fffaf0', x, 4.72, z, 0.2, 0.22, 0.2, 10, 8)); }
      parts.push(gs('#fffaf0', 0, 4.95, 0, 0.23, 0.25, 0.23, 10, 8), gcone(0.08, 0.3, 6, GOLD, 0, 5.3, 0));
      return parts;
    }));
    shadow(grp, 0.7, 0.7, 0.22);
    u.r = 0.6; u.h = 5.5;
  };

  /* =====================================================================================
     the treasures of Paris: croissants, baguettes and macarons (collect(), reset(), userData.gone, like a star)
     ===================================================================================== */
  MAKERS.croissant = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('croissant', () => {
      const parts = [], n = 7;
      for (let i = 0; i < n; i++) { const k = i / (n - 1), a = -1.15 + k * 2.3, mid = 1 - Math.abs(k - 0.5) * 2, r = 0.07 + mid * 0.09; parts.push(gs(i % 2 ? '#e9a85a' : '#d48a42', Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24 - 0.12, r * 1.1, r, r * 0.95, 9, 6)); }
      parts.push(gs('#f6d08e', 0, 0.06, 0.1, 0.1, 0.05, 0.08, 6, 4));
      return K.merge(parts);
    }), glowMat('bread', '#ffb46b', 0.14));
    m.rotation.x = 0.35; m.rotation.z = 0.15;
    collectible(grp, u, o, m, '#fff0d0', 0.68, seed, 3);
  };
  MAKERS.baguette = function (grp, u, o, rnd, seed) {
    const m = new T.Mesh(geo('baguette', () => {
      const parts = [gs('#e2a65e', 0, 0, 0, 0.075, 0.07, 0.5, 10, 6), gc(0.083, 0.083, 0.24, 10, '#fffaf0', 0, 0, -0.18, PI / 2), gc(0.085, 0.085, 0.03, 10, '#e8524a', 0, 0, -0.1, PI / 2)];
      for (let i = 0; i < 4; i++) parts.push(K.g(new T.SphereGeometry(1, 6, 3), '#f6d08e', 0, 0.06, 0.02 + i * 0.1, 0, 0.5, 0, 0.03, 0.016, 0.06)); // the cuts on its top
      return K.merge(parts);
    }), glowMat('bread', '#ffb46b', 0.14));
    m.rotation.z = 0.5; m.rotation.x = 0.1;
    collectible(grp, u, o, m, '#fff0d0', 0.75, seed, 3);
  };
  const MACS = [['#ff9fc4', '#b8ecd0', '#d6c4ff'], ['#ffe58a', '#ffc79e', '#a9dcff'], ['#b8ecd0', '#ff9fc4', '#ffe58a']];
  MAKERS.macaron = function (grp, u, o, rnd, seed) {
    const v = seed % MACS.length;
    const m = new T.Mesh(geo('macaron' + v, () => {
      const parts = [];
      MACS[v].forEach((col, i) => {
        const y = (i - 1) * 0.15, x = (i - 1) * 0.025;
        parts.push(K.g(new T.SphereGeometry(1, 12, 6), col, x, y + 0.035, 0, 0, 0, 0, 0.17, 0.045, 0.17), K.g(new T.SphereGeometry(1, 12, 6), col, x, y - 0.035, 0, 0, 0, 0, 0.17, 0.045, 0.17), gc(0.155, 0.155, 0.04, 12, '#fff8ee', x, y, 0));
      });
      return K.merge(parts);
    }), glowMat('mac', '#ff9fc4', 0.12));
    m.rotation.z = 0.25;
    collectible(grp, u, o, m, '#ffe3ec', 0.66, seed, 3);
  };

  /* =====================================================================================
     who lives on the boulevard: painters at their easels, pigeons, a poodle
     ===================================================================================== */
  const PAINTS = ['#ff6b7a', '#ffd54d', '#5aa9ff', '#63c98a', '#c79bff', '#ff9d4d'];
  /* a painter: a smock with dabs of paint, a hat (a beret, a straw hat, or her hair in a bun), a palette in one hand.
     The arm with the brush is a mesh of its own. → { body, arm, d } */
  function painterGeo(v) {
    const skin = SKIN[(v * 2 + 1) % SKIN.length], hair = ['#5a3a2a', '#2f2a3a', '#c98a4a', '#e8c06a', '#8a4a3a'][v % 5];
    const smock = ['#fff6e6', '#cfe8ff', '#ffe3ec', '#e6f7e6'][v % 4], pants = ['#3e5aa8', '#6b4b3a', '#2f3b63', '#8a6448'][v % 4], hat = v % 3;
    const leg = 0.8, tor = 0.52, hr = 0.172, tr = 0.152, hipY = leg, shY = leg + tor, hy = shY + hr * 0.92 + 0.03;
    const ex = hr * 0.4, ey = hy - hr * 0.08, ez = hr * 0.88;
    const body = [
      gc(tr * 0.9, tr * 1.45, tor + 0.32, 9, smock, 0, hipY + (tor - 0.32) / 2, 0), gs(smock, 0, shY - 0.012, 0, tr * 0.95, tr * 0.5, tr * 0.95, 8, 4),
      gc(0.05, 0.056, 0.07, 6, skin, 0, shY + 0.03, 0), gs(skin, 0, hy, 0, hr, hr, hr, 10, 7),
      gs(INK, ex, ey, ez, 0.028, 0.034, 0.018, 6, 4), gs(INK, -ex, ey, ez, 0.028, 0.034, 0.018, 6, 4),
      gs(WHITE, ex + 0.01, ey + 0.012, ez + 0.014, 0.009, 0.009, 0.006, 4, 3), gs(WHITE, -ex + 0.01, ey + 0.012, ez + 0.014, 0.009, 0.009, 0.006, 4, 3),
      cheek(hr * 0.64, hy - hr * 0.3, hr * 0.72, 0.032, 0.7), cheek(-hr * 0.64, hy - hr * 0.3, hr * 0.72, 0.032, -0.7),
      sweep([[-0.045, hy - hr * 0.42, hr * 0.88], [0, hy - hr * 0.54, hr * 0.86], [0.045, hy - hr * 0.42, hr * 0.88]], [0.008, 0.012, 0.008], '#b0575f', 4, 2),
      K.g(new T.SphereGeometry(hr * 1.06, 10, 5, 0, TAU, 0, PI * 0.5), hair, 0, hy + 0.01, -hr * 0.06, -0.38, 0, 0), gs(hair, 0, hy - hr * 0.25, -hr * 0.3, hr * 1.0, hr * 0.8, hr * 0.85, 8, 5),
    ];
    for (let k = 0; k < 4; k++) body.push(gs(PAINTS[(v + k) % PAINTS.length], (k % 2 ? 1 : -1) * tr * 0.6, hipY + 0.06 + k * 0.12, tr * (1.15 - k * 0.08), 0.03, 0.03, 0.012, 5, 3)); // dabs of paint on the smock
    if (hat === 0) body.push(K.g(new T.SphereGeometry(1, 10, 4, 0, TAU, 0, PI / 2), ['#e8524a', '#2f3b63', '#8b6cf0'][v % 3], 0.03, hy + hr * 0.62, -0.01, -0.25, 0, -0.2, hr * 1.18, hr * 0.42, hr * 1.12), gi(0.022, INK, 0.03, hy + hr * 1.06, 0, 1, 1.4, 1, 0)); // a beret
    else if (hat === 1) body.push(gc(hr * 1.9, hr * 1.9, 0.02, 14, '#f3d68a', 0, hy + hr * 0.62, 0, -0.12, 0, 0), gc(hr * 0.9, hr * 1.0, hr * 0.5, 12, '#f3d68a', 0, hy + hr * 0.86, -0.01, -0.12, 0, 0), gc(hr * 1.01, hr * 1.01, 0.05, 12, '#ff8fc0', 0, hy + hr * 0.7, -0.01, -0.12, 0, 0)); // a straw hat with a ribbon
    else body.push(gs(hair, 0, hy + hr * 0.95, -hr * 0.35, hr * 0.45, hr * 0.42, hr * 0.45, 7, 5)); // a bun
    // legs and shoes; the left arm holds the palette in front
    [-1, 1].forEach((sg) => body.push(gc(0.068, 0.062, leg - 0.06, 6, pants, sg * tr * 0.5, (leg - 0.06) / 2 + 0.04, 0), gs('#5a4a40', sg * tr * 0.5, 0.045, 0.04, 0.07, 0.05, 0.12, 6, 3)));
    body.push(tube([tr + 0.04, shY - 0.04, 0], [tr + 0.08, shY - 0.3, 0.12], 0.052, smock, 6, 0.048), tube([tr + 0.08, shY - 0.3, 0.12], [tr - 0.02, shY - 0.36, 0.34], 0.046, smock, 6, 0.044), gs(skin, tr - 0.03, shY - 0.37, 0.37, 0.05, 0.05, 0.05, 6, 4));
    const pal = K.g(new T.CylinderGeometry(0.17, 0.17, 0.02, 12), '#e8c79a', tr - 0.06, shY - 0.33, 0.42, 0.25, 0, 0, 1, 1, 0.75);
    body.push(pal); for (let k = 0; k < 5; k++) { const a = -0.6 + k * 0.4; body.push(gs(PAINTS[(k + v) % PAINTS.length], tr - 0.06 + Math.cos(a) * 0.11, shY - 0.31 + Math.sin(0.25) * 0.02, 0.42 + Math.sin(a) * 0.08, 0.03, 0.015, 0.03, 5, 3)); }
    // the right arm with the brush: drawn hanging from its shoulder (its origin), it is turned up towards the canvas
    const arm = [gs(smock, 0, 0, 0, 0.058, 0.058, 0.058, 6, 4), gp(0.052, 0.046, 0.5, 6, smock, 0, -0.25, 0), gs(skin, 0, -0.52, 0, 0.05, 0.05, 0.05, 6, 4), gp(0.012, 0.01, 0.32, 4, '#c98a4a', 0, -0.6, 0.12, -1.0, 0, 0), gs(PAINTS[v % PAINTS.length], 0, -0.66, 0.26, 0.02, 0.03, 0.02, 5, 3)];
    return { body: K.merge(body), arm: K.merge(arm), d: { shY, ax: -(tr + 0.04), H: hy + hr * 1.3 } };
  }
  /* a painter at an easel. The canvas looks along +Z (her painting: the tower, flowers, or boats at sunset, by seed);
     the painter stands beside it, half turned to the road. paint (by itself): the brush goes up and down.
     wave(secs): the painter waves the brush at her */
  MAKERS.painter = function (grp, u, o, rnd, seed) {
    const v = seed % 6, F = geo('painter' + v, () => painterGeo(v)), d = F.d, pic = seed % 3;
    grp.add(mk('easel' + pic, () => {
      const W8 = '#b98d5e', parts = [tube([-0.34, 0, 0.16], [0, 1.95, 0], 0.025, W8, 4), tube([0.34, 0, 0.16], [0, 1.95, 0], 0.025, W8, 4), tube([0, 0, -0.5], [0, 1.75, -0.03], 0.022, W8, 4), gb(0.84, 0.05, 0.1, W8, 0, 0.88, 0.09)];
      parts.push(gb(0.8, 0.62, 0.035, WHITE, 0, 1.22, 0.07, -0.08));
      const at = (w, h, col, x, y, dz) => gb(w, h, 0.01, col, x, 1.22 + y, 0.09 + (dz || 0) - y * 0.08, -0.08);
      if (pic === 0) parts.push(at(0.72, 0.54, '#bfe6ff', 0, 0), at(0.72, 0.16, '#8fd47a', 0, -0.19, 0.003), K.g(new T.ConeGeometry(0.09, 0.4, 4), '#8a6448', 0.12, 1.32, 0.115, -0.08, PI / 4, 0, 1, 1, 0.2), gs('#ffd54d', -0.22, 1.42, 0.105, 0.06, 0.06, 0.01, 8, 4));
      else if (pic === 1) parts.push(at(0.72, 0.54, '#fff0b0', 0, 0), at(0.16, 0.2, '#5aa9ff', 0, -0.12, 0.003), ...[[-0.08, 0.02, '#ff6b7a'], [0.06, 0.05, '#ff8fc0'], [0, 0.12, '#ffffff'], [0.11, -0.02, '#ff9d4d'], [-0.12, 0.1, '#c79bff']].map(([x, y, col]) => gs(col, x, 1.22 + y, 0.105 - y * 0.08, 0.055, 0.055, 0.01, 8, 4)));
      else parts.push(at(0.72, 0.3, '#ffb48f', 0, 0.12), at(0.72, 0.24, '#7fc4e4', 0, -0.15, 0.003), gs('#ffd54d', 0.15, 1.3, 0.105, 0.07, 0.07, 0.01, 8, 4), at(0.24, 0.05, '#ffffff', -0.1, -0.1, 0.006), at(0.14, 0.05, '#3e5aa8', -0.1, -0.06, 0.006));
      return parts;
    }));
    const fig = new T.Group();
    fig.position.set(0.78, 0, 0.42); fig.rotation.y = -1.05;
    fig.add(new T.Mesh(F.body, K.vmat()));
    const arm = new T.Mesh(F.arm, K.vmat());
    arm.position.set(d.ax, d.shY - 0.04, 0); fig.add(arm);
    grp.add(fig);
    shadow(grp, 0.75, 0.55, 0.22, 0.35, 0.2);
    u.r = 0.8; u.h = 2.0;
    const ph = seed * 1.7;
    let wt = 0, wk = 0;
    u.wave = u.hello = function (secs) { wt = secs || 2.2; }; // (hello: what the land kit calls when she rings her bell nearby)
    u.update = function (dt, t) {
      wt = Math.max(0, wt - dt); wk = damp(wk, wt > 0 ? 1 : 0, 8, dt);
      const stroke = Math.sin(t * 3.1 + ph) * 0.18 * (1 - wk);
      arm.rotation.set(-1.1 - stroke - wk * 1.4, 0, -0.25 - wk * (0.6 + 0.3 * Math.sin(t * 11)));
      fig.rotation.y = -1.05 + wk * 0.6;
    };
    u.update(0, 0);
  };

  /* four poses of one pigeon (standing, pecking, wings up, wings down), feet at y = 0, looking along +z */
  function pigeonPoses() {
    return geo('pigeonPoses', () => {
      const base = '#a3acbf', dark = '#727d95', light = '#dde2ea';
      const body = (down) => {
        const hy = down ? 0.2 : 0.33, hz = down ? 0.21 : 0.125;
        return [gs(base, 0, 0.19, -0.01, 0.105, 0.1, 0.17, 8, 5), gs(light, 0, 0.165, 0.07, 0.085, 0.075, 0.09, 6, 4), gb(0.1, 0.02, 0.14, dark, 0, 0.19, -0.2, 0.25),
          gs('#7fd0b0', 0, (0.275 + hy) / 2 - 0.02, (0.1 + hz) / 2, 0.06, 0.07, 0.06, 6, 4), gs(dark, 0, hy, hz, 0.062, 0.062, 0.062, 7, 5),
          K.g(new T.ConeGeometry(0.02, 0.06, 5), '#f2a35c', 0, hy - 0.008, hz + 0.075, PI / 2 + (down ? 0.6 : 0), 0, 0), gs(INK, 0.045, hy + 0.01, hz + 0.03, 0.014, 0.014, 0.014, 4, 3), gs(INK, -0.045, hy + 0.01, hz + 0.03, 0.014, 0.014, 0.014, 4, 3),
          gc(0.01, 0.01, 0.1, 4, '#f08a8a', 0.035, 0.05, 0), gc(0.01, 0.01, 0.1, 4, '#f08a8a', -0.035, 0.05, 0)];
      };
      const folded = () => [gs(dark, 0.085, 0.2, -0.03, 0.03, 0.07, 0.13, 6, 4), gs(dark, -0.085, 0.2, -0.03, 0.03, 0.07, 0.13, 6, 4)];
      const wings = (a) => [-1, 1].flatMap((s) => [K.g(new T.SphereGeometry(1, 6, 4), base, s * (0.07 + Math.cos(a) * 0.2), 0.25 + Math.sin(a) * 0.2, -0.02, 0, 0, s * a, 0.2, 0.014, 0.1), K.g(new T.SphereGeometry(1, 5, 3), dark, s * (0.07 + Math.cos(a) * 0.34), 0.25 + Math.sin(a) * 0.34, -0.03, 0, 0, s * a, 0.08, 0.016, 0.085)]);
      return { stand: K.merge(body(false).concat(folded())), peck: K.merge(body(true).concat(folded())), up: K.merge(body(false).concat(wings(0.85))), down: K.merge(body(false).concat(wings(-0.35))) };
    });
  }
  /* a little flock of pigeons on the pavement (opts.n, 7), pecking. fly(): they flap up, circle overhead and settle
     back where they were (about 4.5 s; again and again). One instanced mesh per pose: four draws for the flock */
  MAKERS.pigeons = function (grp, u, o, rnd, seed) {
    const n = o.n || 7, R = o.radius || 1.5, P = pigeonPoses(), NAMES = ['stand', 'peck', 'up', 'down'], FT = 4.6;
    const meshes = NAMES.map((p) => { const m = new T.InstancedMesh(P[p], K.vmat(), n); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); grp.add(m); return m; });
    const birds = [];
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = R * Math.sqrt(rnd()); birds.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, yaw: rnd() * TAU, ph: rnd() * 10, delay: i * 0.09 + rnd() * 0.15, a0: a, H: 4.2 + rnd() * 1.6, rc: 3.6 + rnd() * 1.5 }); }
    const sc = new T.Vector3(1.3, 1.3, 1.3), pos = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    const path = (b, f, out) => { const s = f < 0.2 ? f / 0.2 : f > 0.78 ? (1 - f) / 0.22 : 1, k = s * s * (3 - 2 * s), a = b.a0 + f * TAU * 1.15; out.x = b.x + (Math.cos(a) * b.rc - b.x) * k; out.z = b.z + (Math.sin(a) * b.rc - b.z) * k; out.y = b.H * k; return out; };
    const p0 = {}, p1 = {};
    let ft = -1;
    u.r = R; u.h = 0.5;
    u.fly = u.hello = function () { if (ft < 0) ft = 0; };
    u.flying = () => ft >= 0;
    const cnt = [0, 0, 0, 0];
    u.update = function (dt, t) {
      if (ft >= 0) { ft += dt; if (ft > FT + 1.5) ft = -1; }
      cnt[0] = cnt[1] = cnt[2] = cnt[3] = 0;
      birds.forEach((b, i) => {
        const k = ft < 0 ? -1 : (ft - b.delay) / FT;
        let pose;
        if (k <= 0 || k >= 1) {
          const c = (t * 0.7 + b.ph) % 3.2;
          pose = c < 0.7 && Math.sin(c * 9) > 0 ? 1 : 0;
          pos.set(b.x, 0, b.z); e.set(0, b.yaw + Math.sin(t * 0.5 + b.ph) * 0.5, 0);
        } else {
          path(b, k, p0); path(b, Math.min(1, k + 0.01), p1);
          pose = Math.floor(t * 13 + i * 0.7) % 2 ? 2 : 3;
          pos.set(p0.x, p0.y, p0.z); e.set(k > 0.8 ? 0.3 : -0.25, Math.atan2(p1.x - p0.x, p1.z - p0.z), 0);
        }
        q.setFromEuler(e); M4.compose(pos, q, sc);
        meshes[pose].setMatrixAt(cnt[pose]++, M4); // (each pose draws only the birds in it)
      });
      meshes.forEach((m, k) => { m.count = cnt[k]; m.visible = cnt[k] > 0; m.instanceMatrix.needsUpdate = true; });
    };
    u.update(0, 0);
  };

  const POODLE = [{ c: '#fffaf6', d: '#f1e8e4', bow: '#ff6fa8' }, { c: '#f6c9a0', d: '#ebb588', bow: '#5aa9ff' }, { c: '#ffc6dc', d: '#f6b0cb', bow: '#ffffff' }]; // white · apricot · pink
  /* a poodle with pompoms (on its head, its tail and its ankles) and a bow; about 1 m to the top of its head at the usual
     size (opts.size, 1.2). It crosses the road like the game's cat: mode('walk' | 'sit') + userData.speed, or walk(dt, speed);
     turn(rad); bark(secs) = it hops and wags; bump(); cheer(on) */
  MAKERS.poodle = function (grp, u, o, rnd, seed) {
    const v = seed % POODLE.length, c = POODLE[v], k = 'poodle' + v, sc = o.size || 1.2;
    const all = new T.Group(), bodyG = new T.Group();
    all.scale.setScalar(sc); grp.add(all); all.add(bodyG); bodyG.userData.pivot = [0, 0, 0];
    const body = part(bodyG, k + 'B', () => [
      gi(0.18, c.c, 0, 0.46, 0.1, 1, 1.05, 1.15, 1), K.g(new T.CylinderGeometry(0.075, 0.085, 0.28, 8), c.d, 0, 0.45, -0.1, PI / 2, 0, 0), gi(0.115, c.c, 0, 0.46, -0.24, 1, 1, 1, 1),
      tube([0, 0.5, -0.3], [0, 0.66, -0.37], 0.025, c.d, 4), gi(0.065, c.c, 0, 0.7, -0.38, 1, 1, 1, 1),
      tube([0, 0.56, 0.2], [0, 0.73, 0.27], 0.058, c.d, 6), gc(0.07, 0.074, 0.035, 10, '#e8524a', 0, 0.6, 0.22, 0.55, 0, 0), gi(0.022, GOLD, 0, 0.56, 0.29, 1, 1, 0.6, 0),
    ]);
    const head = part(bodyG, k + 'H', () => [
      gs(c.c, 0, 0.79, 0.28, 0.1, 0.095, 0.1, 10, 8), gs(c.d, 0, 0.76, 0.39, 0.052, 0.048, 0.09, 8, 6), gs(INK, 0, 0.775, 0.475, 0.022, 0.018, 0.016, 6, 4),
      smileOn(0, 0.76, 0.39, 0.052, 0.048, 0.09, 0.8, 0.5, 0.006), gs('#ff8fa8', 0, 0.72, 0.445, 0.018, 0.009, 0.03, 6, 3),
      gi(0.105, c.c, 0, 0.91, 0.25, 1, 0.85, 1, 1), gi(0.08, c.c, 0.105, 0.72, 0.25, 0.65, 1.35, 0.8, 1), gi(0.08, c.c, -0.105, 0.72, 0.25, 0.65, 1.35, 0.8, 1),
      gcone(0.04, 0.09, 5, c.bow, 0.05, 0.99, 0.2, 0, 0, -PI / 2), gcone(0.04, 0.09, 5, c.bow, -0.05, 0.99, 0.2, 0, 0, PI / 2), gs(c.bow, 0, 0.99, 0.2, 0.025, 0.025, 0.025, 6, 4),
      cheek(0.07, 0.76, 0.35, 0.025, 0.7), cheek(-0.07, 0.76, 0.35, 0.025, -0.7),
    ], [0, 0.72, 0.26]);
    const eyes = part(head, k + 'E', () => [...eye(0.045, 0.81, 0.355, 0.03, 0.35), ...eye(-0.045, 0.81, 0.355, 0.03, -0.35)], [0, 0.81, 0.355]);
    const pair = (key, list) => part(bodyG, k + 'L' + key, () => list.flatMap(([x, z]) => [gc(0.03, 0.026, 0.34, 6, c.d, x, 0.2, z), gi(0.052, c.c, x, 0.07, z, 1, 0.9, 1, 1), gs(c.d, x, 0.02, z + 0.02, 0.035, 0.022, 0.05, 6, 3)]));
    const legsA = pair('a', [[0.07, 0.13], [-0.07, -0.25]]), legsB = pair('b', [[-0.07, 0.13], [0.07, -0.25]]);
    shadow(grp, 0.22 * sc, 0.42 * sc, 0.24);
    u.r = 0.3 * sc; u.h = 1.02 * sc; u.size = sc; u.speed = 1.6;
    let ph = seed * 1.3, amp = 0, walked = false, md = o.mode === 'walk' ? 'walk' : 'sit', hop = 0, cheerOn = false, ck = 0;
    u.walk = function (dt, speed) { const s = Math.abs(speed || 0); ph += dt * s * 12; amp = damp(amp, Math.min(1, s / 0.8), 8, dt); walked = true; };
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.turn = function (rad) { all.rotation.y = rad; };
    u.cheer = function (on) { cheerOn = on !== false; };
    u.bark = function (secs) { hop = secs || 1.2; };
    u.hello = function () { u.bark(1.4); };
    u.bump = u.hop = function () { u.bumped = true; hop = 0.9; };
    u.update = function (dt, t) {
      if (md === 'walk') u.walk(dt, u.speed);
      if (!walked) amp = damp(amp, 0, 8, dt);
      walked = false;
      hop = Math.max(0, hop - dt); ck = damp(ck, cheerOn || hop > 0 ? 1 : 0, 9, dt);
      const a = Math.sin(ph), b = Math.cos(ph);
      legsA.position.set(0, Math.max(0, b) * 0.04 * amp, a * 0.07 * amp); legsB.position.set(0, Math.max(0, -b) * 0.04 * amp, -a * 0.07 * amp);
      bodyG.position.y = Math.abs(a) * 0.014 * amp + ck * Math.abs(Math.sin(t * 9 + seed)) * 0.16;
      body.rotation.z = a * 0.04 * amp + Math.sin(t * 15) * 0.05 * ck;
      head.rotation.set(-ck * 0.25 + Math.sin(t * 1.1 + seed) * 0.04, Math.sin(t * 0.7 + seed) * 0.18, Math.sin(t * 0.9 + seed * 2) * 0.08 + a * 0.05 * amp);
      eyes.scale.y = (t * 0.31 + seed * 0.37) % 1 > 0.965 ? 0.12 : 1;
    };
  };

  /* =====================================================================================
     the river: the stone bridge, the book stalls on its wall, the boats, and the great arch
     ===================================================================================== */
  /* the stone bridge over the river. The way runs along z over it; y = 0 is the top of the deck (the kit lays the road,
     8.6 m wide; the footways are ours). opts.len (96) over opts.arches round arches (3) down to the water 9 m below;
     balustrades, a lamp of bronze and gold over each pier and at each end, gold wreaths on its sides */
  MAKERS.pont = function (grp, u, o) {
    const len = o.len || 96, nA = o.arches || 3, Wd = 16, span = len / nA, SC = '#eddcc0';
    const G = geo('pont' + len + '_' + nA, () => {
      const wall = Wall(), parts = [], sh = new T.Shape();
      sh.moveTo(-len / 2, -14); sh.lineTo(len / 2, -14); sh.lineTo(len / 2, -0.25); sh.lineTo(-len / 2, -0.25); sh.closePath();
      for (let i = 0; i < nA; i++) { const zc = -len / 2 + span * (i + 0.5), hw = span / 2 - 2.6, hole = new T.Path(); hole.moveTo(zc - hw, -13.9); hole.lineTo(zc - hw, -6.4); hole.absellipse(zc, -6.4, hw, 4.2, PI, 0, true); hole.lineTo(zc + hw, -13.9); hole.closePath(); sh.holes.push(hole); }
      parts.push(ext(sh, Wd, 0, SC, 0, 0, 0, 0, -PI / 2, 0, 1, 10));
      [-1, 1].forEach((sg) => {
        const xo = sg * (Wd / 2), xi = sg * (Wd / 2 - 0.5);
        parts.push(gb(0.5, 1.1, len, CREAM, sg * (Wd / 2 - 0.25), 0.55, 0), gb(0.66, 0.14, len, STONE_L, sg * (Wd / 2 - 0.25), 1.17, 0));
        panel(wall, sg > 0 ? [xo + 0.02, 0, len / 2] : [xo - 0.02, 0, -len / 2], 0, -sg, len, 1.1, Math.round(len / 2.4), 1, 10, CREAM);
        panel(wall, sg > 0 ? [xi - 0.02, 0, -len / 2] : [xi + 0.02, 0, len / 2], 0, sg, len, 1.1, Math.round(len / 2.4), 1, 10, CREAM);
        parts.push(gb(3.2, 0.22, len, '#e6ddd0', sg * 5.9, -0.11, 0), gb(0.3, 0.32, len, STONE_D, sg * 4.42, 0.02, 0), gb(0.6, 0.7, len, STONE_D, sg * (Wd / 2 + 0.1), -0.7, 0));
        for (let i = 0; i <= nA; i++) {
          const z = Math.max(-len / 2 + 0.6, Math.min(len / 2 - 0.6, -len / 2 + span * i));
          const lamp = S.still('bridgelamp').clone(); lamp.translate(sg * (Wd / 2 - 0.25), 0, z); parts.push(lamp);
          if (i > 0 && i < nA) parts.push(K.g(new T.TorusGeometry(1.2, 0.2, 5, 18), GOLD, sg * (Wd / 2 + 0.06), -3.2, z, 0, PI / 2, 0), gi(0.5, GOLD, sg * (Wd / 2 + 0.1), -3.2, z, 0.5, 1, 1, 1), gb(5, 8, 5, SC, sg * (Wd / 2 + 1.0), -10, z, 0, PI / 4, 0));
        }
      });
      return { facade: wall.geo(), solid: K.merge(parts) };
    });
    grp.add(new T.Mesh(G.facade, atlasMat()), new T.Mesh(G.solid, K.vmat()));
    u.r = len / 2; u.h = 6; u.len = len;
  };

  /* a stall of old books on the wall by the river: a stretch of the stone wall (2.4 m along x, its front +Z to the road),
     a green box on it with its lid open, books in rows, little pictures inside the lid (seed % 3 === 2: shut for the day) */
  MAKERS.bookstall = function (grp, u, o, rnd, seed) {
    const v = seed % 3, open = v !== 2;
    grp.add(mk('bookstall' + v, () => {
      const G = '#2f7a5a', GD = '#25624a', parts = [gb(2.4, 1.0, 0.7, CREAM, 0, 0.5, 0), gb(2.5, 0.12, 0.8, STONE_L, 0, 1.06, 0), gb(2.0, 0.55, 0.62, G, 0, 1.39, 0), gb(2.04, 0.06, 0.66, GD, 0, 1.39, 0)];
      const r = K.rng(400 + v), books = ['#e8524a', '#3e5aa8', '#ffcf4a', '#63c98a', '#ff8fc0', '#8b6cf0', '#fff6e6', '#ff9d4d'];
      if (open) {
        parts.push(gb(2.0, 0.66, 0.05, G, 0, 1.98, -0.34, -0.3), gb(1.9, 0.58, 0.02, '#fff6e6', 0, 1.98, -0.31, -0.3));
        for (let i = 0; i < 4; i++) parts.push(gb(0.34, 0.26, 0.02, books[(i * 3 + v) % books.length], -0.66 + i * 0.44, 2.0, -0.29, -0.3), gb(0.24, 0.16, 0.022, '#bfe6ff', -0.66 + i * 0.44, 2.02, -0.285, -0.3));
        for (let row = 0; row < 2; row++) for (let x = -0.92; x < 0.9; ) { const w = 0.05 + r() * 0.05, h = 0.2 + r() * 0.12; parts.push(gb(w, h, 0.24, books[Math.floor(r() * books.length)], x + w / 2, 1.67 + h / 2, -0.12 + row * 0.28)); x += w + 0.01; }
      } else parts.push(gb(2.04, 0.08, 0.66, GD, 0, 1.7, 0), gb(0.08, 0.1, 0.04, GOLD, 0, 1.55, 0.33));
      return parts;
    }));
    u.r = 1.2; u.h = 2.3;
  };

  /* a long boat for sightseeing, white and blue under a roof of glass, a little flag at its stern (24 m; front = +Z,
     the water line y = 0). It rocks by itself; whoever sails it moves the group */
  MAKERS.boat = function (grp, u, o, rnd, seed) {
    const L = 24, HW = 2.7, rock = new T.Group();
    rock.add(mk('bateau', () => {
      const s = new T.Shape(), b = L / 2, nb = b - 5, top = 1.1, parts = [];
      s.moveTo(-HW * 0.85, -b); s.quadraticCurveTo(-HW, -b, -HW, -b + 1.2); s.lineTo(-HW, nb); s.quadraticCurveTo(-HW, b - 0.8, 0, b); s.quadraticCurveTo(HW, b - 0.8, HW, nb); s.lineTo(HW, -b + 1.2); s.quadraticCurveTo(HW, -b, HW * 0.85, -b); s.closePath();
      [[-0.7, 0.1, NAVY], [0.1, 0.85, WHITE], [0.85, top, '#5aa9ff']].forEach(([y0, y1, col]) => parts.push(ext(s, y1 - y0, 0, col, 0, (y0 + y1) / 2, 0, PI / 2, 0, 0, 1, 6)));
      parts.push(ext(s, 0.1, 0.05, '#e8d4b0', 0, top + 0.05, 0, PI / 2, 0, 0, 1, 6));
      const cl = L - 9, cz = 0.5, ch = 1.9;
      parts.push(gb(HW * 2 - 0.5, 0.5, cl, WHITE, 0, top + 0.3, cz), gb(HW * 2 - 0.46, ch - 0.5, cl - 0.1, '#bfe6f7', 0, top + 0.55 + (ch - 0.5) / 2, cz));
      for (let z = cz - cl / 2; z <= cz + cl / 2 + 0.01; z += 1.5) parts.push(gb(HW * 2 - 0.4, ch - 0.45, 0.1, WHITE, 0, top + 0.55 + (ch - 0.5) / 2, z));
      [-1, 1].forEach((sg) => parts.push(gb(HW - 0.15, 0.08, cl + 0.3, '#d8f0fb', sg * (HW / 2 - 0.12), top + ch + 0.12, cz, 0, 0, -sg * 0.14), gb(0.1, 0.1, cl + 0.3, WHITE, sg * (HW - 0.25), top + ch, cz)));
      parts.push(gb(0.2, 0.12, cl + 0.3, WHITE, 0, top + ch + 0.3, cz));
      for (let z = -b + 1.2; z < cz - cl / 2 - 0.3; z += 0.9) parts.push(gb(HW * 2 - 1.4, 0.3, 0.36, '#e8524a', 0, top + 0.3, z));
      [-1, 1].forEach((sg) => { parts.push(gb(0.06, 0.06, 4, WHITE, sg * (HW - 0.2), top + 0.85, -b + 2.2)); for (let z = -b + 0.4; z < -b + 4.3; z += 0.8) parts.push(gp(0.03, 0.03, 0.8, 3, WHITE, sg * (HW - 0.2), top + 0.45, z)); });
      parts.push(gp(0.03, 0.03, 1.8, 4, WHITE, 0, top + 0.9, -b + 0.5), gb(0.02, 0.36, 0.18, BLUE_F, 0, top + 1.6, -b + 0.18), gb(0.02, 0.36, 0.18, WHITE, 0, top + 1.6, -b + 0.0), gb(0.02, 0.36, 0.18, RED, 0, top + 1.6, -b - 0.18));
      return parts;
    }));
    grp.add(rock);
    u.r = HW; u.h = 3.4; u.len = L; u.wid = HW * 2;
    const ph = seed * 1.9;
    u.update = function (dt, t) { rock.position.y = Math.sin(t * 1.1 + ph) * 0.05; rock.rotation.z = Math.sin(t * 0.9 + ph) * 0.02; rock.rotation.x = Math.sin(t * 0.7 + ph * 2) * 0.01; };
  };

  /* the great arch to ride through: 22 m wide, 11 m deep, 26 m high; its opening is 11.6 m wide and 15.8 m high
     (userData.clear). Plain panels with wreaths, a frieze of garlands, a little arch on each side. The way runs along z */
  MAKERS.arc = function (grp, u, o) {
    const W = 22, D = 11, ow = 5.8, sp = 10, YC = 19, H = 26, SC = '#efe2c8';
    const G = geo('arc', () => {
      const wall = Wall(), parts = [], sh = new T.Shape();
      sh.moveTo(-W / 2, 0); sh.lineTo(-ow, 0); sh.lineTo(-ow, sp); sh.absarc(0, sp, ow, PI, 0, true); sh.lineTo(ow, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, YC); sh.lineTo(-W / 2, YC); sh.closePath();
      parts.push(ext(sh, D, 0, SC, 0, 0, 0, 0, 0, 0, 1, 14));
      [-1, 1].forEach((sg) => {
        const px = (sg * (ow + W / 2)) / 2, pw = W / 2 - ow;
        parts.push(gb(pw + 0.4, 1.4, D + 0.4, STONE_D, px, 0.7, 0), gb(pw + 0.3, 0.5, D + 0.3, STONE_D, px, sp, 0));
        [-1, 1].forEach((sz) => { panel(wall, sz > 0 ? [px - pw / 2 + 0.4, 1.8, D / 2 + 0.03] : [px + pw / 2 - 0.4, 1.8, -D / 2 - 0.03], sz, 0, pw - 0.8, 7.2, 1, 1, 12, SC); panel(wall, sz > 0 ? [px - pw / 2 + 0.4, 11, D / 2 + 0.03] : [px + pw / 2 - 0.4, 11, -D / 2 - 0.03], sz, 0, pw - 0.8, 5.2, 1, 1, 12, SC); });
        const side = new T.Shape(); side.moveTo(-2.3, 1.4); side.lineTo(2.3, 1.4); side.lineTo(2.3, 6.8); side.absarc(0, 6.8, 2.3, 0, PI, false); side.closePath();
        parts.push(ext(side, 0.12, 0, '#cdbd9c', sg * (W / 2 + 0.04), 0, 0, 0, PI / 2, 0, 1, 10));
      });
      // the frieze all round, the cornice, the attic, the top
      panel(wall, [-W / 2, YC - 2.6, D / 2 + 0.03], 1, 0, W, 2.4, 8, 1, 11, SC); panel(wall, [W / 2, YC - 2.6, -D / 2 - 0.03], -1, 0, W, 2.4, 8, 1, 11, SC);
      panel(wall, [W / 2 + 0.03, YC - 2.6, D / 2], 0, -1, D, 2.4, 4, 1, 11, SC); panel(wall, [-W / 2 - 0.03, YC - 2.6, -D / 2], 0, 1, D, 2.4, 4, 1, 11, SC);
      parts.push(gb(W + 0.9, 0.9, D + 0.9, STONE_D, 0, YC + 0.45, 0), gb(W, 5.4, D, SC, 0, YC + 3.6, 0), gb(W + 0.5, 0.6, D + 0.5, STONE_D, 0, H - 0.3, 0), gb(W + 0.1, 0.3, D + 0.1, STONE_L, 0, YC + 1.2, 0));
      for (let i = 0; i < 9; i++) { const x = -W / 2 + 1.6 + i * ((W - 3.2) / 8); [-1, 1].forEach((sz) => parts.push(K.g(new T.CylinderGeometry(0.55, 0.55, 0.12, 12), STONE_L, x, YC + 3.4, sz * (D / 2 + 0.04), PI / 2, 0, 0), gi(0.22, STONE_D, x, YC + 3.4, sz * (D / 2 + 0.12), 1, 1, 0.5, 0))); } // rosettes on the attic
      parts.push(gb(1.3, 1.8, D + 0.24, STONE_L, 0, sp + ow + 0.5, 0)); // the keystone
      return { facade: wall.geo(), solid: K.merge(parts) };
    });
    grp.add(new T.Mesh(G.facade, atlasMat()), new T.Mesh(G.solid, K.vmat()));
    shadow(grp, W / 2 + 2, D / 2 + 2, 0.2);
    u.r = W / 2; u.h = H; u.clear = { half: ow, h: sp + ow };
  };

  /* =====================================================================================
     the tower, and the gardens at its feet: the carousel, a fountain
     ===================================================================================== */
  /* the iron tower: 100 m high, its four legs 41 m apart at the foot. She rides between the legs, under the arches and
     the first floor (19 m up). The legs and the shaft are see-through lattice; the floors and the top are solid */
  MAKERS.tower = function (grp, u, o) {
    const G = geo('tower', () => {
      const pos = [], uv = [], parts = [];
      const quad = (a, b, c, d, v0, v1) => { // a, b at the bottom; the lattice repeats every 3 m across, 4 m up
        const wb = Math.hypot(b[0] - a[0], b[2] - a[2]) / 3, wt = Math.hypot(c[0] - d[0], c[2] - d[2]) / 3;
        [[a, 0, v0], [b, wb, v0], [c, wt, v1], [a, 0, v0], [c, wt, v1], [d, 0, v1]].forEach(([p, uu, vv]) => { pos.push(p[0], p[1], p[2]); uv.push(uu, vv); });
      };
      const ring = (cx, cz, hs, y) => [[cx - hs, y, cz - hs], [cx + hs, y, cz - hs], [cx + hs, y, cz + hs], [cx - hs, y, cz + hs]];
      const tubeOf = (rings) => { for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 4; k++) { const A = rings[i], B = rings[i + 1], k1 = (k + 1) % 4; quad(A[k], A[k1], B[k1], B[k], A[k][1] / 4, B[k][1] / 4); } };
      const LY = [0, 6, 12, 19, 26, 32, 38], LW = [20.5, 17.8, 15.4, 13.0, 10.8, 9.0, 7.6], LI = [13.2, 11.4, 9.8, 8.0, 6.3, 5.0, 3.9];
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
        tubeOf(LY.map((y, i) => { const c = (LW[i] + LI[i]) / 2; return ring(sx * c, sz * c, (LW[i] - LI[i]) / 2, y); }));
        parts.push(gb(8.6, 1.0, 8.6, CREAM, sx * 16.9, 0.5, sz * 16.9), gb(7.6, 0.4, 7.6, STONE_D, sx * 16.9, 1.15, sz * 16.9));
      }));
      const SY = [40, 50, 60, 70, 80, 88], SW = [7.6, 5.7, 4.3, 3.1, 2.2, 1.55];
      tubeOf(SY.map((y, i) => ring(0, 0, SW[i], y)));
      // the arches between the legs, the first and the second floor, the top with its little house and mast
      for (let s = 0; s < 4; s++) { const g = K.g(new T.TorusGeometry(1, 0.05, 4, 28, PI), BRONZE_D, 0, 2.6, 13.4, 0, 0, 0, 11.6, 14.6, 5); g.rotateY((s * PI) / 2); parts.push(g); }
      const floor = (y, ho, hi, h, col) => { const w = ho - hi; [-1, 1].forEach((sg) => parts.push(gb(ho * 2, h, w, col, 0, y, sg * (ho - w / 2)), gb(w, h, hi * 2, col, sg * (ho - w / 2), y, 0))); parts.push(gb(ho * 2 + 0.4, 0.3, 0.3, '#d9b98f', 0, y + h / 2 + 0.15, ho + 0.05), gb(ho * 2 + 0.4, 0.3, 0.3, '#d9b98f', 0, y + h / 2 + 0.15, -ho - 0.05), gb(0.3, 0.3, ho * 2 + 0.4, '#d9b98f', ho + 0.05, y + h / 2 + 0.15, 0), gb(0.3, 0.3, ho * 2 + 0.4, '#d9b98f', -ho - 0.05, y + h / 2 + 0.15, 0)); };
      floor(20.3, 13.9, 7.2, 2.6, BRONZE_D); floor(39.2, 8.6, 4.2, 1.8, BRONZE_D); floor(70, 3.4, 2.6, 0.6, BRONZE_D);
      parts.push(gb(3.4, 3.0, 3.4, '#c9a27a', 0, 89.5, 0), gb(3.5, 0.9, 3.5, '#fff0c4', 0, 89.6, 0), gb(3.9, 0.3, 3.9, BRONZE_D, 0, 91.1, 0), gcone(1.4, 2.2, 8, BRONZE, 0, 92.4, 0), gp(0.12, 0.2, 6, 6, '#e9e4da', 0, 96.2, 0), gs('#ff6b6b', 0, 99.4, 0, 0.3, 0.3, 0.3, 8, 6));
      const lat = new T.BufferGeometry();
      lat.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lat.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); lat.computeVertexNormals();
      return { lattice: lat, solid: K.merge(parts) };
    });
    grp.add(new T.Mesh(G.lattice, latticeMat()), new T.Mesh(G.solid, K.vmat()));
    u.r = 21; u.h = 100; u.clear = { half: 13.2, h: 17 }; u.legs = 16.9;
  };

  const HORSE = ['#ffffff', '#ffd6e6', '#e6dcff', '#d6f2e0', '#fff0c4', '#cfe8ff', '#ffffff', '#ffd6e6'], MANE = ['#ffcf4a', '#ff8fc0', '#b99cff', '#7de3e0'];
  /* one carousel horse, prancing, facing +z; its saddle at y = 0 (the pole passes through it) */
  function horseParts(i, x, y, z, ry) {
    const col = HORSE[i % HORSE.length], mane = MANE[i % MANE.length], sad = ['#e8524a', '#5aa9ff', '#ff8fc0', '#63c98a'][i % 4], dk = shade(col, 0.86);
    const parts = [gs(col, 0, 0, 0, 0.2, 0.22, 0.52, 9, 6), tube([0, 0.05, 0.36], [0, 0.5, 0.6], 0.13, col, 7, 0.1), K.g(new T.SphereGeometry(1, 8, 6), col, 0, 0.58, 0.76, 0.55, 0, 0, 0.1, 0.12, 0.24), gs(dk, 0, 0.48, 0.92, 0.085, 0.08, 0.1, 7, 5),
      gcone(0.04, 0.13, 4, col, 0.06, 0.8, 0.64, -0.3, 0, 0), gcone(0.04, 0.13, 4, col, -0.06, 0.8, 0.64, -0.3, 0, 0), gs(INK, 0.085, 0.62, 0.8, 0.025, 0.03, 0.025, 5, 4), gs(INK, -0.085, 0.62, 0.8, 0.025, 0.03, 0.025, 5, 4),
      cheek(0.08, 0.53, 0.86, 0.03, 0.8), cheek(-0.08, 0.53, 0.86, 0.03, -0.8),
      sweep([[0, 0.1, -0.5], [0, -0.05, -0.7], [0, -0.45, -0.78]], [0.06, 0.07, 0.03], mane, 5, 3),
      gb(0.36, 0.07, 0.42, sad, 0, 0.22, 0), gb(0.38, 0.03, 0.44, GOLD, 0, 0.18, 0), gb(0.03, 0.2, 0.03, GOLD, 0.2, 0.08, 0.05), gb(0.03, 0.2, 0.03, GOLD, -0.2, 0.08, 0.05)];
    for (let k = 0; k < 5; k++) parts.push(gi(0.07, mane, 0, 0.22 + k * 0.12, 0.44 + k * 0.06, 0.8, 1, 1, 0));
    [-1, 1].forEach((sg) => parts.push(tube([sg * 0.1, -0.1, 0.36], [sg * 0.1, -0.32, 0.62], 0.05, col, 5), tube([sg * 0.1, -0.32, 0.62], [sg * 0.1, -0.56, 0.52], 0.045, col, 5), gs(GOLD, sg * 0.1, -0.58, 0.5, 0.05, 0.04, 0.06, 5, 3),
      tube([sg * 0.1, -0.1, -0.38], [sg * 0.1, -0.66, -0.5], 0.05, col, 5), gs(GOLD, sg * 0.1, -0.7, -0.5, 0.05, 0.04, 0.06, 5, 3)));
    parts.forEach((p) => { p.rotateY(ry); p.translate(x, y, z); });
    return parts;
  }
  /* the carousel at the foot of the tower: eight horses that go up and down on gold poles, a striped roof with lights.
     It turns slowly by itself. bob(secs): the horses bob higher, it turns faster and the lights flash (her bell) */
  MAKERS.carousel = function (grp, u, o, rnd, seed) {
    const R = 4.6, H = 4.3, n = 8, HR = 3.3;
    grp.add(mk('carouselBase', () => [gc(R + 0.5, R + 0.6, 0.45, 24, CREAM, 0, 0.22, 0), gc(R + 1.0, R + 1.1, 0.2, 24, STONE_D, 0, 0.1, 0), K.g(new T.TorusGeometry(R + 0.52, 0.06, 4, 32), GOLD, 0, 0.45, 0, PI / 2, 0, 0)]));
    const spin = new T.Group();
    spin.position.y = 0.45; grp.add(spin);
    spin.add(mk('carouselTop', () => {
      const roof = K.g(new T.ConeGeometry(R + 0.5, 2.2, 16, 1, true), WHITE, 0, H + 1.4, 0);
      paintWhere(roof, (x, y, z) => (Math.floor((((Math.atan2(z, x) + TAU) % TAU) / TAU) * 16) % 2 ? '#ff8fc0' : null));
      const parts = [gc(R, R, 0.14, 24, '#ffe9d6', 0, 0.07, 0), K.g(new T.TorusGeometry(R, 0.08, 4, 32), GOLD, 0, 0.12, 0, PI / 2, 0, 0), roof, K.g(new T.ConeGeometry(R + 0.5, 2.2, 16, 1, true), '#f6e2ea', 0, H + 1.38, 0, PI, 0, 0, 1, 0.05, 1),
        gc(0.75, 0.85, H - 0.1, 12, '#ffd6e6', 0, H / 2, 0), gc(0.9, 0.9, 0.3, 12, GOLD, 0, H - 0.1, 0), gc(0.9, 0.9, 0.3, 12, GOLD, 0, 0.3, 0), gs(GOLD, 0, H + 2.6, 0, 0.3, 0.3, 0.3, 8, 6), gcone(0.18, 0.7, 6, '#ff8fc0', 0, H + 3.1, 0)];
      for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; parts.push(gs(i % 2 ? '#ff8fc0' : GOLD, Math.cos(a) * (R + 0.42), H - 0.05, Math.sin(a) * (R + 0.42), 0.32, 0.24, 0.1, 6, 4)); }
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; parts.push(gp(0.035, 0.035, H, 6, GOLD, Math.cos(a) * HR, H / 2, Math.sin(a) * HR)); }
      return parts;
    }));
    // the band under the roof: pastel panels with gold and little mirrors (a tile of the texture), all round
    spin.add(new T.Mesh(geo('carouselBand', () => { const wall = Wall(), N = 16, r = R + 0.48; for (let i = 0; i < N; i++) { const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU; wall.quad([Math.cos(a0) * r, H, -Math.sin(a0) * r], [Math.cos(a1) * r, H, -Math.sin(a1) * r], [Math.cos(a1) * r, H + 0.75, -Math.sin(a1) * r], [Math.cos(a0) * r, H + 0.75, -Math.sin(a0) * r], TILE(13), '#ffffff'); } return wall.geo(); }), atlasMat()));
    const bulbs = new T.Mesh(geo('carouselBulbs', () => { const parts = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; parts.push(gs('#fff3b0', Math.cos(a) * (R + 0.5), H + 0.85, Math.sin(a) * (R + 0.5), 0.09, 0.09, 0.09, 6, 4), gs('#fff3b0', Math.cos(a + 0.13) * (R + 0.5), H - 0.05, Math.sin(a + 0.13) * (R + 0.5), 0.07, 0.07, 0.07, 5, 3)); } return K.merge(parts); }), glowMat('bulbs', '#ffe28a', 0.6));
    spin.add(bulbs);
    const sets = [0, 1].map((s) => { const m = new T.Mesh(geo('carouselHorses' + s, () => { const parts = []; for (let i = s; i < n; i += 2) { const a = (i / n) * TAU; parts.push(...horseParts(i, Math.cos(a) * HR, 1.35, Math.sin(a) * HR, -a + PI)); } return K.merge(parts); }), K.vmat()); spin.add(m); return m; });
    shadow(grp, R + 1.2, R + 1.2, 0.2);
    u.r = R + 1.1; u.h = H + 3.6;
    let bt = 0, bk = 0, ang = 0;
    u.bob = function (secs) { bt = secs || 4; };
    u.hello = function () { u.bob(4.5); };
    u.bobbing = () => bt > 0;
    u.update = function (dt, t) {
      bt = Math.max(0, bt - dt); bk = damp(bk, bt > 0 ? 1 : 0, 3, dt);
      ang += dt * (0.4 + bk * 0.5); spin.rotation.y = ang;
      const amp = 0.2 + bk * 0.28, p = t * (2.0 + bk * 1.4);
      sets[0].position.y = Math.sin(p) * amp; sets[1].position.y = -Math.sin(p) * amp;
      bulbs.material.emissiveIntensity = 0.6 + bk * (0.4 + 0.4 * Math.sin(t * 14));
    };
  };

  /* a round fountain of the gardens: a stone basin, two bowls, water that springs up and falls back, rings on the water.
     opts.r (the basin, 4.5) */
  MAKERS.fountain = function (grp, u, o, rnd, seed) {
    const R = o.r || 4.5, WA = '#8fd3f2';
    grp.add(mk('fountain' + R, () => [
      gp(R, R + 0.05, 0.6, 32, CREAM, 0, 0.3, 0), K.g(new T.TorusGeometry(R, 0.28, 6, 32), STONE_L, 0, 0.6, 0, PI / 2, 0, 0), gc(R - 0.05, R - 0.05, 0.05, 32, WA, 0, 0.42, 0),
      gc(0.45, 0.7, 1.8, 10, CREAM, 0, 1.2, 0), K.g(new T.SphereGeometry(1.4, 14, 4, 0, TAU, PI / 2, PI / 2), CREAM, 0, 2.3, 0, 0, 0, 0, 1, 0.38, 1), gc(1.33, 1.33, 0.05, 14, WA, 0, 2.27, 0),
      gc(0.18, 0.28, 0.8, 8, CREAM, 0, 2.7, 0), K.g(new T.SphereGeometry(0.7, 12, 3, 0, TAU, PI / 2, PI / 2), CREAM, 0, 3.15, 0, 0, 0, 0, 1, 0.4, 1), gc(0.64, 0.64, 0.04, 12, WA, 0, 3.13, 0), gi(0.16, GOLD, 0, 3.3, 0, 1, 1.4, 1, 1),
    ]));
    const wmat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false });
    const water = new T.Mesh(geo('fountainWater' + R, () => {
      const parts = [K.g(new T.CylinderGeometry(0.06, 0.2, 2.4, 8, 1, true), '#e6f7ff', 0, 4.4, 0), K.g(new T.CylinderGeometry(1.38, 1.5, 1.85, 18, 1, true), '#cdeeff', 0, 1.4, 0), K.g(new T.CylinderGeometry(0.66, 0.74, 0.8, 14, 1, true), '#cdeeff', 0, 2.75, 0)];
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); parts.push(sweep([[c * (R - 0.25), 0.75, s * (R - 0.25)], [c * (R * 0.74), 2.5, s * (R * 0.74)], [c * (R * 0.5), 0.5, s * (R * 0.5)]], [0.09, 0.12, 0.07], '#bfeaff', 6, 5), gs('#e6f7ff', c * R * 0.5, 0.5, s * R * 0.5, 0.28, 0.08, 0.28, 8, 3)); } // arcs of water, each with its splash
      return K.merge(parts);
    }), wmat);
    grp.add(water);
    const rmat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
    const rings = [0, 1].map(() => { const m = new T.Mesh(geo('ripple', () => new T.RingGeometry(0.9, 1.0, 24).rotateX(-PI / 2)), rmat.clone()); m.position.y = 0.47; grp.add(m); return m; });
    shadow(grp, R + 0.6, R + 0.6, 0.18);
    u.r = R + 0.3; u.h = 5.6;
    u.update = function (dt, t) {
      water.scale.y = 1 + Math.sin(t * 3.2 + seed) * 0.04;
      rings.forEach((m, i) => { const k = (t * 0.45 + i * 0.5) % 1; m.scale.setScalar(1.6 + k * (R - 1.9)); m.material.opacity = 0.5 * (1 - k); });
    };
  };

  /* =====================================================================================
     the little airport where she lands, a plane, the flag, the balloon cart
     ===================================================================================== */
  function flagTex() {
    return TEX.flag || (TEX.flag = K.canvasTex(96, 64, (c) => { c.fillStyle = BLUE_F; c.fillRect(0, 0, 32, 64); c.fillStyle = '#ffffff'; c.fillRect(32, 0, 32, 64); c.fillStyle = RED; c.fillRect(64, 0, 32, 64); }));
  }
  /* the flag on a white pole; it waves. opts.h (pole, 7), opts.w (cloth, 2.4), opts.pole: false = the cloth alone */
  MAKERS.flag = function (grp, u, o, rnd, seed) {
    const H = o.h || 7, w = o.w || 2.4, h = w / 1.5;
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
  /* a terminal of glass and white under a roof that hangs over, a control tower, the flag, the welcome on a plate.
     Its front looks along +Z (beside the way, facing it). opts.text = the words on the plate */
  MAKERS.airport = function (grp, u, o) {
    const W = 28, D = 12, H = 6.5, tx = W / 2 - 3.2, tz = -2.5;
    grp.add(mk('airport', () => {
      const parts = [gb(W, H, D, '#f6f3ec', 0, H / 2, 0), gb(W + 0.4, 0.4, D + 0.4, '#d9d2c4', 0, 0.2, 0), gb(W - 4, H - 1.8, 0.08, GLASS, 0, (H - 1.8) / 2 + 0.4, D / 2 + 0.03)];
      for (let x = -W / 2 + 2; x <= W / 2 - 2 + 0.01; x += 2) parts.push(gb(0.16, H - 1.8, 0.14, WHITE, x, (H - 1.8) / 2 + 0.4, D / 2 + 0.06));
      parts.push(gb(W - 4, 0.14, 0.12, WHITE, 0, 2.9, D / 2 + 0.06), gb(W + 2.4, 0.45, D + 4, WHITE, 0, H + 0.22, 1.4, -0.05), gb(W + 2.5, 0.3, 0.3, '#5aa9ff', 0, H + 0.12, D / 2 + 3.4, -0.05));
      parts.push(gb(4.2, 2.8, 0.1, '#bfe6f7', 0, 1.8, D / 2 + 0.12), gb(0.1, 2.8, 0.14, WHITE, 0, 1.8, D / 2 + 0.16));
      parts.push(gc(1.3, 1.7, 14, 10, '#f6f3ec', tx, 7, tz), gc(2.9, 2.9, 0.4, 10, WHITE, tx, 14.2, tz), gc(2.7, 2.3, 2.4, 10, '#8fcbea', tx, 15.6, tz), gc(3.1, 2.7, 0.5, 10, '#5aa9ff', tx, 17.05, tz), gp(0.05, 0.05, 2, 4, IRON, tx, 18.3, tz), gs('#ff6b6b', tx, 19.3, tz, 0.3, 0.3, 0.3, 8, 6));
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; parts.push(gb(0.12, 2.4, 0.12, WHITE, tx + Math.cos(a) * 2.55, 15.6, tz + Math.sin(a) * 2.55)); }
      parts.push(gp(0.05, 0.06, 5, 5, IRON, -W / 2 - 6, 2.5, -3), K.g(new T.CylinderGeometry(0.32, 0.16, 1.8, 8, 1, true), '#ff9d4d', -W / 2 - 5.1, 4.7, -3, 0, 0, PI / 2 + 0.25));
      paintWhere(parts[parts.length - 1], (x) => (Math.floor((x + W / 2 + 6) / 0.45) % 2 ? WHITE : null));
      return parts;
    }));
    const fl = S.make('flag', { h: 9, w: 2.6, seed: 2 });
    fl.position.set(-W / 2 - 2.5, 0, D / 2 + 1); grp.add(fl);
    const sign = K.sign(o.text || 'ברוכה הבאה לפריז!', { h: 1.15, bg: '#2f6fd6', fg: '#ffffff', border: '#ffffff' });
    if (sign.userData.w > W - 6) sign.scale.setScalar((W - 6) / sign.userData.w);
    sign.position.set(0, H + 1.15, D / 2 + 3.25); sign.rotation.x = -0.05; grp.add(sign);
    shadow(grp, W / 2 + 2, D / 2 + 2, 0.18);
    u.r = W / 2 + 4; u.h = 19.6; u.w = W; u.d = D;
    u.update = fl.userData.update;
  };
  /* her plane, parked: white with a sky-blue line and a pink tail with a white star, 25 m long. Front = +Z */
  MAKERS.plane = function (grp, u) {
    grp.add(mk('plane', () => {
      const Y = 2.7, nose = gs(WHITE, 0, Y, 9, 1.55, 1.55, 2.7, 14, 8);
      paintWhere(nose, (x, y, z) => (z > 9.7 && z < 10.9 && y > Y + 0.4 && y < Y + 1.3 ? '#34507a' : null));
      const parts = [gc(1.55, 1.55, 18, 14, WHITE, 0, Y, 0, PI / 2), nose, K.g(new T.CylinderGeometry(0.4, 1.55, 5.6, 14), WHITE, 0, Y + 0.35, -11.8, -PI / 2, 0, 0)];
      [-1, 1].forEach((sg) => {
        parts.push(gb(0.06, 0.24, 17, '#5aa9ff', sg * 1.53, Y - 0.25, 0));
        for (let z = -7; z <= 7.01; z += 1.0) parts.push(gb(0.06, 0.34, 0.24, '#34507a', sg * 1.53, Y + 0.3, z));
        const wing = new T.Shape(); wing.moveTo(sg * 1.2, 2.6); wing.lineTo(sg * 12, -2.4); wing.lineTo(sg * 12, -3.9); wing.lineTo(sg * 1.2, -2.4); wing.closePath();
        parts.push(ext(wing, 0.28, 0.04, '#e9eef4', 0, Y - 0.8, 0, PI / 2, 0, 0), gb(0.14, 1.3, 1.3, '#ff8fc0', sg * 12.05, Y - 0.2, -3.4));
        const st = new T.Shape(); st.moveTo(sg * 0.4, -11.2); st.lineTo(sg * 4.8, -13.5); st.lineTo(sg * 4.8, -14.4); st.lineTo(sg * 0.4, -13.7); st.closePath();
        parts.push(ext(st, 0.18, 0.03, '#e9eef4', 0, Y + 0.7, 0, PI / 2, 0, 0));
        parts.push(gc(0.72, 0.62, 2.9, 12, '#dfe5ec', sg * 4.8, Y - 1.25, 0.6, PI / 2), plate(0.56, 0.06, 12, '#4a5a70', sg * 4.8, Y - 1.25, 2.06), gb(0.2, 0.8, 1.8, '#dfe5ec', sg * 4.8, Y - 0.75, 0.2));
        parts.push(gb(0.16, 1.6, 0.16, '#9aa3ad', sg * 2.3, 1.1, -1.2), disc(0.42, 0.3, 10, TYRE, sg * 2.3, 0.42, -1.0), disc(0.42, 0.3, 10, TYRE, sg * 2.3, 0.42, -1.6));
      });
      const fin = new T.Shape(); fin.moveTo(-9.4, Y + 1.0); fin.lineTo(-14.2, Y + 1.0); fin.lineTo(-15.2, Y + 5.6); fin.lineTo(-13.1, Y + 5.6); fin.closePath();
      parts.push(ext(fin, 0.3, 0.05, '#ff8fc0', 0, 0, 0, 0, -PI / 2, 0));
      const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5, r = i % 2 ? 0.38 : 0.9; star[i ? 'lineTo' : 'moveTo'](-13.2 + Math.sin(a) * r, Y + 3.5 + Math.cos(a) * r); } star.closePath();
      parts.push(ext(star, 0.42, 0, WHITE, 0, 0, 0, 0, -PI / 2, 0));
      parts.push(gb(0.06, 1.8, 0.9, '#d5dbe2', -1.53, Y - 0.1, 7.4), gb(0.16, 1.7, 0.16, '#9aa3ad', 0, 1.0, 8.2), disc(0.34, 0.24, 10, TYRE, 0, 0.34, 8.2));
      return parts;
    }));
    shadow(grp, 9, 12, 0.2);
    u.r = 12.5; u.h = 8.4; u.len = 25;
  };
  /* a little cart that sells balloons: a striped box on wheels and a big bunch of balloons over it that sways */
  MAKERS.balloonstand = function (grp, u, o, rnd, seed) {
    grp.add(mk('balloonCart', () => {
      const parts = [gb(1.4, 0.8, 0.8, WHITE, 0, 0.75, 0), gb(1.5, 0.08, 0.9, '#ffcf4a', 0, 1.19, 0), disc(0.3, 0.08, 12, '#ff8fc0', 0.72, 0.3, 0), disc(0.3, 0.08, 12, '#ff8fc0', -0.72, 0.3, 0), disc(0.1, 0.1, 8, GOLD, 0.76, 0.3, 0), disc(0.1, 0.1, 8, GOLD, -0.76, 0.3, 0), gp(0.03, 0.03, 1.6, 5, WHITE, 0.55, 1.9, 0), tube([-0.7, 0.9, 0.4], [-1.2, 1.0, 0.6], 0.025, IRON, 4)];
      for (let i = 0; i < 7; i++) parts.push(gb(0.2, 0.78, 0.82, i % 2 ? '#ff8fc0' : WHITE, -0.6 + i * 0.2, 0.75, 0.005));
      return parts;
    }));
    const sway = new T.Group();
    sway.position.set(0.55, 2.7, 0); grp.add(sway);
    sway.add(mk('balloonBunch' + (seed % 3), () => {
      const r = K.rng(77 + (seed % 3)), parts = [], cols = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ffffff', '#ff9d4d', '#8fd3ff', '#ff6b7a'];
      for (let i = 0; i < 16; i++) { const a = r() * TAU, e = r() * 0.9, d = 0.5 + r() * 0.55, x = Math.cos(a) * Math.sin(e) * d, y = 0.9 + Math.cos(e) * d + r() * 0.3, z = Math.sin(a) * Math.sin(e) * d, col = cols[i % cols.length]; parts.push(gs(col, x, y, z, 0.24, 0.28, 0.24, 9, 7), K.g(new T.ConeGeometry(0.04, 0.07, 5), col, x, y - 0.3, z), tube([0, 0, 0], [x, y - 0.32, z], 0.006, WHITE, 3)); }
      return parts;
    }));
    shadow(grp, 0.9, 0.6, 0.22);
    u.r = 0.9; u.h = 4.6;
    const ph = seed * 1.3;
    u.update = function (dt, t) { sway.rotation.z = Math.sin(t * 1.4 + ph) * 0.07; sway.rotation.x = Math.cos(t * 1.1 + ph) * 0.05; };
  };

  /* =====================================================================================
     make(kind, opts) → THREE.Group      opts.seed picks the variant
     ---------------------------------------------------------------------------------
     block       a Paris building: opts.bays (3 m each, 6), opts.shops [cafe · bakery · cakes · flowers · door · wall], opts.d;
                 userData.w / .d / .shops. Its front looks along +Z, centred on x
     cafe        a table with two chairs, cups and a croissant          platane  a plane tree (opts.h)
     topiary     opts.shape 'cone' · 'ball' · 'box' (opts.len), opts.pot     lamp (seed % 2: two lanterns) · bridgelamp
     croissant · baguette · macaron     treasures: collect(), reset(), userData.gone / .value (3); opts.y, opts.halo, opts.shadow
     (hello() on the painter, the pigeons, the poodle and the carousel is what the land kit calls when she rings nearby)
     painter     at an easel (three paintings, by seed); paints by itself; wave(secs)
     pigeons     a little flock (opts.n, opts.radius); fly() → up, round and back (userData.flying())
     poodle      mode('walk' | 'sit') + userData.speed, or walk(dt, speed); turn(rad), bark(secs), cheer(on), bump(); opts.size (1.2)
     pont        the stone bridge (the way along z, y = 0 = the deck); opts.len, opts.arches; userData.len
     bookstall   a stretch of the river wall with a stall of books (2.4 m along x)
     boat        a long boat with a glass roof; rocks by itself; userData.len
     arc         the great arch to ride through (the way along z); userData.clear { half, h }
     tower       the iron tower to ride under (the way along z through its middle); userData.clear, .legs
     carousel    turns by itself; bob(secs) (the bell), bobbing()       fountain  opts.r
     flag        it waves; opts.h, opts.w, opts.pole: false            airport  opts.text; the flag waves     plane  parked, 25 m
     balloonstand   a cart with a bunch of balloons that sways
     ===================================================================================== */
  S.make = function (kind, opts) {
    ready();
    const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
    const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
    u.kind = kind; u.r = 0.4; u.h = 1;
    grp.name = 'france-' + kind;
    if (!f) { console.warn('rideScene.france: unknown kind', kind); u.update = NOOP; return grp; }
    f(grp, u, o, K.rng(seed * 7919 + 307), seed);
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
      grp.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.geometry.attributes.color || !m.geometry.attributes.normal || m.material.transparent || m.material.map) return; const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); list.push(g); });
      const out = K.merge(list);
      list.forEach((g) => g.dispose());
      return out;
    });
  };
  /* many models standing still, merged: one mesh per material (shadows and glows are left out).
     list = [{ kind, opts, x, y, z, ry }] in the coordinates of the group it returns. What moves in them stands still. */
  S.merged = function (list) {
    ready();
    const byMat = new Map(), grp = new T.Group();
    list.forEach((e) => {
      const m = S.make(e.kind, e.opts || {});
      m.position.set(e.x || 0, e.y || 0, e.z || 0); m.rotation.y = e.ry || 0;
      m.userData.update(0, 0); m.updateMatrixWorld(true);
      m.traverse((c) => {
        if (!c.isMesh || c.isInstancedMesh || !c.visible || (c.material.transparent && !c.material.alphaTest) || !c.geometry.attributes.normal) return;
        const g = c.geometry.clone(); g.applyMatrix4(c.matrixWorld);
        if (!byMat.has(c.material)) byMat.set(c.material, []);
        byMat.get(c.material).push(g);
      });
    });
    byMat.forEach((geoms, mat) => { grp.add(new T.Mesh(K.merge(geoms), mat)); geoms.forEach((g) => g.dispose()); });
    grp.userData = { kind: 'merged', r: 0, h: 0, update: NOOP };
    return grp;
  };
})();
