/* ride-east.js — the modelling tools that the two places in the far east share: Japan (ride-place-japan-models.js)
   and China (ride-place-china-models.js). Curved roofs with turned-up corners, soft tubes, friendly faces, cloth that
   blows in the wind, treasures that float, and the little airport she lands at. Needs THREE + ride-kit.js.

     const X = DU.rideEast.tools();         // once per models file (and again when THREE was loaded anew)
     X.gbox(col, x, y, z, w, h, d) …         painted primitives, as in ride-sky-models.js
     const kinds = X.kinds('japan', MAKERS); // → { make(kind, opts), still(kind, opts), KINDS }

   Every tools object has caches of its own (geometry, materials), so the two places may use the same names.
   The conventions are those of ride-models.js and ride-sky-models.js: origin on the ground at its centre, front = +Z,
   y up, metres; group.userData = { kind, r, h, update(dt, t), …actions }; a model never moves its own group. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const E = (DU.rideEast = DU.rideEast || {});
  const PI = Math.PI, TAU = PI * 2;
  const NOOP = function () {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  const INK = '#3b3560', BLUSH = '#ffb1c9', CREAM = '#fff6dc', GOLD = '#ffd35a', WHITE = '#ffffff', SOOT = '#3d3548';
  const UPV = [0, 1, 0], DOWNV = [0, -1, 0];
  const SIZES = { s: 0.6, m: 1, l: 1.6, xl: 2.6 };

  E.tools = function () {
    const T = window.THREE, K = DU.rideKit, GEO = {}, MAT = {}, TEX = {};
    const X = { T, K, PI, TAU, NOOP, clamp, damp, INK, BLUSH, CREAM, GOLD, WHITE, SOOT, UPV, DOWNV, GEO, MAT };

    /* ---------- painted primitives ---------- */
    const geo = (X.geo = (key, build) => GEO[key] || (GEO[key] = build()));
    X.tint = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
    X.gbox = (col, x, y, z, w, h, d, rx, ry, rz) => K.g(new T.BoxGeometry(w, h, d), col, x, y, z, rx || 0, ry || 0, rz || 0);
    X.gcyl = (col, x, y, z, rt, rb, h, seg, rx, ry, rz, open) => K.g(new T.CylinderGeometry(rt, rb, h, seg || 7, 1, !!open), col, x, y, z, rx || 0, ry || 0, rz || 0);
    X.gcone = (col, x, y, z, r, h, seg, rx, ry, rz) => K.g(new T.ConeGeometry(r, h, seg || 6), col, x, y, z, rx || 0, ry || 0, rz || 0);
    /* an ellipsoid */
    const gs = (X.gs = (col, x, y, z, rx, ry, rz, ws = 8, hs = 6, rotX = 0, rotZ = 0) => K.g(new T.SphereGeometry(1, ws, hs), col, x, y, z, rotX, 0, rotZ, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz));
    /* a faceted blob */
    X.gico = (col, x, y, z, sx, sy, sz, det, ry) => K.g(new T.IcosahedronGeometry(1, det || 0), col, x, y, z, 0, ry || 0, 0, sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz, true);
    /* a rod from p1 to p2 (radius r at p1, r2 at p2); open = without its two ends */
    X.tube = function (p1, p2, r, col, seg, r2, open) {
      const a = new T.Vector3(p1[0], p1[1], p1[2]), d = new T.Vector3(p2[0], p2[1], p2[2]).sub(a), len = d.length();
      const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
      return K.g(new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 5, 1, !!open), col, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2, e.x, e.y, e.z);
    };
    /* a soft tapering tube through points (a neck, a tail, a branch). rads: one radius per point.
       col: a colour, or fn(u 0…1 along, a angle round) → colour */
    const sweep = (X.sweep = function (pts, rads, col, seg = 7, sub = 4) {
      const P = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
      const curve = new T.CatmullRomCurve3(P, false, 'centripetal');
      const n = (P.length - 1) * sub, rings = [], c = new T.Color(), ref = new T.Vector3();
      const radAt = (u) => { const f = u * (rads.length - 1), i = Math.min(rads.length - 2, Math.floor(f)); return rads[i] + (rads[i + 1] - rads[i]) * (f - i); };
      for (let i = 0; i <= n; i++) {
        const u = i / n, p = curve.getPoint(u), tan = curve.getTangent(u).normalize();
        if (Math.abs(tan.x) > 0.9) ref.set(0, 1, 0); else ref.set(1, 0, 0);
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
    });
    /* recolour the triangles whose centre fn(x, y, z, face) gives a colour for (null = keep) */
    const paintWhere = (X.paintWhere = function (g, fn) {
      const c = new T.Color(), a = g.attributes.color.array, p = g.attributes.position.array;
      for (let f = 0; f < p.length / 9; f++) {
        const i = f * 9, col = fn((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3, f);
        if (!col) continue;
        c.set(col);
        for (let k = 0; k < 3; k++) { a[i + k * 3] = c.r; a[i + k * 3 + 1] = c.g; a[i + k * 3 + 2] = c.b; }
      }
      return g;
    });
    /* some of the faces in a second colour: light on blossom, on leaves */
    X.speckle = (g, col, share, rnd) => paintWhere(g, () => (rnd() < share ? col : null));

    /* loose flat triangles → one geometry. tri(a, b, c, col, out): out = a direction the face must look to
       (so nobody has to count which way round the corners go); out === 2: seen from both sides */
    const soup = (X.soup = function () {
      const pos = [], col = [], c = new T.Color();
      const S = {
        tri(a, b, d, colr, out) {
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          if (nx * nx + ny * ny + nz * nz < 1e-12) return S; // no area: a corner of a roof that came to a point
          if (out && out !== 2 && nx * out[0] + ny * out[1] + nz * out[2] < 0) { const t = b; b = d; d = t; }
          c.set(colr);
          pos.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b);
          if (out === 2) { pos.push(a[0], a[1], a[2], d[0], d[1], d[2], b[0], b[1], b[2]); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); }
          return S;
        },
        quad(a, b, d, e, colr, out) { S.tri(a, b, d, colr, out); S.tri(a, d, e, colr, out); return S; },
        geo() {
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
          g.computeVertexNormals();
          return g;
        },
      };
      return S;
    });
    /* a roof with hollow slopes and turned-up corners, drawn into the soup S.
       pts = the corners of the eave [[x, z], …] round the middle (o.cx, o.cz); y0 = the height of the eave; h = how
       high the roof rises; k = [kx, kz]: how small the top is (0 = a point, [0.5, 0] = a ridge along x).
       o: col or cols (one per course of tiles, from the eave up), edge (the rim), under + wall [kx, kz] (the boards
       under the eave, in to where the wall is), lift (how far the corners turn up), curve, rows, div, thick, cap */
    X.roof = function (S, pts, y0, h, k, o) {
      const n = pts.length, D = o.div || 4, M = o.rows || 3, pw = o.curve || 1.7, lift = o.lift || 0, th = o.thick === undefined ? 0.16 : o.thick, cx = o.cx || 0, cz = o.cz || 0;
      const rim = [];
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; for (let d = 0; d < D; d++) { const t = d / D; rim.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (2 * t - 1) * (2 * t - 1)]); } }
      const N = rim.length;
      const P = (i, u, dy) => { const q = rim[i % N]; return [cx + (q[0] - cx) * (1 + (k[0] - 1) * u), y0 + h * Math.pow(u, pw) + lift * q[2] * Math.pow(1 - u, 3) + (dy || 0), cz + (q[1] - cz) * (1 + (k[1] - 1) * u)]; };
      for (let j = 0; j < M; j++) {
        const u0 = j / M, u1 = (j + 1) / M, colr = o.cols ? o.cols[j % o.cols.length] : o.col;
        for (let i = 0; i < N; i++) S.quad(P(i, u0), P(i + 1, u0), P(i + 1, u1), P(i, u1), colr, UPV);
      }
      for (let i = 0; i < N; i++) {
        const a = P(i, 0), b = P(i + 1, 0), a2 = P(i, 0, -th), b2 = P(i + 1, 0, -th);
        if (th) S.quad(a, b, b2, a2, o.edge || o.col || o.cols[0], [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz]);
        if (o.wall) { const w = (q) => [cx + (q[0] - cx) * o.wall[0], y0 - th + (o.tuck || 0), cz + (q[1] - cz) * o.wall[1]]; S.quad(a2, b2, w(rim[(i + 1) % N]), w(rim[i]), o.under || o.edge, DOWNV); }
      }
      if (o.cap) { const top = []; for (let i = 0; i < N; i++) top.push(P(i, 1)); for (let i = 1; i + 1 < N; i++) S.tri(top[0], top[i], top[i + 1], o.cap, UPV); }
      return S;
    };
    X.rect = (hx, hz, cx, cz) => [[(cx || 0) - hx, (cz || 0) - hz], [(cx || 0) + hx, (cz || 0) - hz], [(cx || 0) + hx, (cz || 0) + hz], [(cx || 0) - hx, (cz || 0) + hz]];
    X.ngon = (n, r, a0) => { const q = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (a0 || 0); q.push([Math.cos(a) * r, Math.sin(a) * r]); } return q; };

    /* ---------- faces ---------- */
    /* a big friendly eye looking along +Z (turned by yaw to the side): white, a large dark pupil, a sparkle */
    X.eye = function (x, y, z, r, yaw = 0, col = INK) {
      const s = Math.sin(yaw), c = Math.cos(yaw), at = (f, up, side) => [x + s * f * r + c * side * r, y + up * r, z + c * f * r - s * side * r];
      const p = at(0.42, 0.02, 0), h = at(0.86, 0.3, -0.26 * Math.sign(x || 1)), h2 = at(0.9, -0.18, 0.2 * Math.sign(x || 1));
      return [
        gs(WHITE, x, y, z, r, r * 1.08, r, 8, 6),
        gs(col, p[0], p[1], p[2], r * 0.72, r * 0.8, r * 0.72, 8, 6),
        gs(WHITE, h[0], h[1], h[2], r * 0.24, r * 0.24, r * 0.2, 5, 4),
        gs(WHITE, h2[0], h2[1], h2[2], r * 0.11, r * 0.11, r * 0.1, 4, 3),
      ];
    };
    X.cheek = (x, y, z, r, yaw = 0) => K.g(new T.SphereGeometry(1, 6, 4), BLUSH, x, y, z, 0, yaw, 0, r, r * 0.72, r * 0.35);
    /* a smile drawn on a round muzzle: centre and radii of the ellipsoid, w = how wide (radians to each side),
       down = how far below its middle (radians), r = how thick the line is */
    X.smileOn = function (cx, cy, cz, rx, ry, rz, w, down, r = 0.022) {
      const pts = [];
      for (let i = -2; i <= 2; i++) { const f = (i / 2) * w, th = down * (1 - 0.5 * (i / 2) * (i / 2)); pts.push([cx + rx * Math.sin(f) * Math.cos(th) * 1.02, cy - ry * Math.sin(th) * 1.02, cz + rz * Math.cos(f) * Math.cos(th) * 1.02]); }
      return sweep(pts, [r * 0.6, r, r, r, r * 0.6], INK, 4, 2);
    };

    /* ---------- materials, shadows, glow ---------- */
    X.shadow = function (grp, rx, rz, op) {
      const b = K.blob(1, op === undefined ? 0.24 : op);
      b.scale.set(rx, rz === undefined ? rx : rz, 1);
      grp.add(b);
      return b;
    };
    X.glowMat = (key, emissive, k) => MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(emissive), emissiveIntensity: k }));
    /* far things that must not fade into the mist of the place (a mountain on the horizon) */
    X.farMat = () => MAT.far || (MAT.far = new T.MeshLambertMaterial({ vertexColors: true, fog: false }));
    X.twoSided = () => MAT.two || (MAT.two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    X.halo = function (color, size, opacity) {
      const tex = TEX.halo || (TEX.halo = K.canvasTex(64, 64, (c) => {
        const gr = c.createRadialGradient(32, 32, 1, 32, 32, 31);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
      }));
      const key = 'halo' + color + opacity;
      const s = new T.Sprite(MAT[key] || (MAT[key] = new T.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false })));
      s.scale.set(size, size, 1);
      return s;
    };
    /* a soft round puff of white for mist and steam (a texture that fades to nothing at its edge) */
    X.puffTex = () => TEX.puff || (TEX.puff = K.canvasTex(128, 128, (c) => {
      const gr = c.createRadialGradient(64, 64, 2, 64, 64, 63);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    }));

    /* ---------- moving parts ---------- */
    /* a part of a body that can turn about a pivot: the geometry is drawn in body coordinates and stored moved by −pivot */
    X.part = function (parent, key, build, pivot, mat) {
      const pv = pivot || [0, 0, 0];
      const g = geo(key, () => { const m = K.merge(build()); m.translate(-pv[0], -pv[1], -pv[2]); return m; });
      const m = new T.Mesh(g, mat || K.vmat());
      const pp = parent.userData.pivot || [0, 0, 0];
      m.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
      m.userData.pivot = pv; m.userData.home = m.position.clone();
      parent.add(m);
      return m;
    };
    X.sizeOf = (o, def) => (typeof o.size === 'number' ? o.size : SIZES[o.size] || def || 1);
    /* cloth in the wind without moving a single vertex by hand: two morph targets, the sine and the cosine of one
       wave; blown(mesh, phase) mixes them, and the wave runs along the cloth. fn(x, y, z) → [ax, ay, az, phase]:
       how far that point swings, and where in the wave it is */
    X.flutter = function (g, fn) {
      const p = g.attributes.position, a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const q = fn(p.getX(i), p.getY(i), p.getZ(i)), s = Math.sin(q[3]), c = Math.cos(q[3]);
        a[i * 3] = q[0] * s; a[i * 3 + 1] = q[1] * s; a[i * 3 + 2] = q[2] * s;
        b[i * 3] = -q[0] * c; b[i * 3 + 1] = -q[1] * c; b[i * 3 + 2] = -q[2] * c;
      }
      g.morphAttributes.position = [new T.BufferAttribute(a, 3), new T.BufferAttribute(b, 3)];
      g.morphTargetsRelative = true;
      return g;
    };
    X.blown = (mesh, ph) => { mesh.morphTargetInfluences[0] = Math.cos(ph); mesh.morphTargetInfluences[1] = Math.sin(ph); };

    /* what every animal does by itself: it breathes, blinks, and turns its head to look at something.
       P = { body, head, eyes, headYaw, at (where its head is, if not the pivot of the head) }.
       Adds u.look(x, y, z) (a place in the world to look at; nothing = lets go).
       → step(dt, t, nod, shut, roll): nod = added to the pitch of the head, shut = the eyes are closed, roll = a tilt */
    X.alive = function (grp, u, P, seed) {
      const ph = seed * 1.7, at = new T.Vector3(), v = new T.Vector3();
      let looking = false, yaw = 0, pitch = 0;
      const maxYaw = P.headYaw === undefined ? 0.9 : P.headYaw, rx0 = P.head ? P.head.rotation.x : 0;
      u.look = function (x, y, z) { looking = x !== undefined; if (looking) at.set(x, y, z); };
      return function (dt, t, nod, shut, roll) {
        if (P.body) { const b = 1 + Math.sin(t * 1.9 + ph) * 0.012; P.body.scale.set(1 / Math.sqrt(b), b, 1 / Math.sqrt(b)); }
        let wy = Math.sin(t * 0.7 + ph) * 0.14, wp = Math.sin(t * 1.1 + ph * 2) * 0.05;
        if (looking) {
          grp.updateWorldMatrix(true, false);
          v.copy(at); grp.worldToLocal(v);
          const hp = P.at || P.head.userData.pivot, sc = u.size || 1, dx = v.x - hp[0] * sc, dy = v.y - hp[1] * sc, dz = v.z - hp[2] * sc;
          wy = clamp(Math.atan2(dx, dz), -maxYaw, maxYaw);
          wp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.5) * 0.7;
        }
        yaw = damp(yaw, wy, 4, dt); pitch = damp(pitch, wp, 4, dt);
        P.head.rotation.set(rx0 + pitch + (nod || 0), yaw, Math.sin(t * 0.9 + ph) * 0.05 + (roll || 0));
        if (P.eyes) P.eyes.scale.y = shut || (t * 0.31 + ph * 0.37) % 1 > 0.965 ? 0.12 : 1;
      };
    };
    /* a treasure floats, turns and glows; collect() pops and fades (userData.gone when it is over); reset() brings it
       back. u.tick(dt, t), if a maker sets it, runs while it floats */
    X.treasure = function (grp, u, o, mesh, haloCol, size, seed, spin) {
      const y0 = o.y === undefined ? 0.95 : o.y, ph = seed * 1.7, hs = size * 2.5;
      const inner = new T.Group(), hl = X.halo(haloCol, hs, 0.5), sh = X.shadow(grp, size * 0.4, size * 0.4, 0.18);
      inner.position.y = y0; inner.add(hl, mesh); grp.add(inner);
      u.r = Math.round(size * 62) / 100; u.h = Math.round((y0 + size * 0.55) * 100) / 100; u.gone = false; u.value = 3;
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
          mesh.rotation.y = t * spin + ph;
          inner.position.y = y0 + Math.sin(t * 2.6 + ph) * 0.07;
          hl.scale.setScalar(hs * (1 + 0.1 * Math.sin(t * 5 + ph)));
          if (u.tick) u.tick(dt, t);
          return;
        }
        ct += dt;
        const k = Math.min(1, ct / 0.4), e = 1 - (1 - k) * (1 - k);
        mesh.rotation.y += dt * 22;
        inner.scale.setScalar(1 + 0.9 * e); inner.position.y = y0 + 0.8 * e;
        eachMat((c) => { c.material.opacity = (c.isSprite ? 0.5 : 1) * (1 - k * k); });
        sh.material.opacity = 0.18 * (1 - k);
        if (k >= 1) { u.gone = true; grp.visible = false; }
      };
    };
    /* a soft heap on the path (petals, leaves): half a metre high, userData.soft. bump(): it bursts into a whirl of
       what it is made of and comes to rest again. key: the cache name; cols: three colours; piece(col, x, y, z, ry, rz, s) */
    X.softHeap = function (grp, u, o, key, cols, piece, sc) {
      const body = new T.Group();
      body.scale.setScalar(sc); grp.add(body);
      const heap = new T.Mesh(geo(key + 'Heap', () => {
        const r = K.rng(77 + key.length), parts = [X.speckle(gs(cols[0], 0, 0.14, 0, 0.74, 0.32, 0.62, 9, 5), cols[1], 0.35, r), X.speckle(gs(cols[2], 0.32, 0.1, 0.2, 0.44, 0.24, 0.38, 7, 4), cols[1], 0.3, r), X.speckle(gs(cols[0], -0.36, 0.1, -0.14, 0.42, 0.22, 0.38, 7, 4), cols[2], 0.3, r)];
        for (let i = 0; i < 14; i++) { const a = r() * TAU, d = 0.5 + r() * 0.6; parts.push(piece(cols[i % 3], Math.cos(a) * d, 0.02 + (d < 0.75 ? 0.14 : 0), Math.sin(a) * d * 0.85, r() * 3, (r() - 0.5) * 0.5, 1.1)); }
        return K.merge(parts);
      }), K.vmat());
      const whirl = new T.Mesh(geo(key + 'Whirl', () => { const r = K.rng(31 + key.length), parts = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, y = r() * 0.9; parts.push(piece(cols[i % 3], Math.cos(a) * (0.5 + r() * 0.5), y, Math.sin(a) * (0.5 + r() * 0.5), r() * 3, r() * 3, 1.3)); } return K.merge(parts); }), K.vmat());
      whirl.visible = false;
      body.add(heap, whirl);
      const sh = X.shadow(grp, 0.8 * sc, 0.68 * sc, 0.16);
      u.r = 0.62 * sc; u.h = 0.5 * sc; u.size = sc; u.soft = true;
      let bt = -1;
      u.bump = function () { bt = 0; whirl.visible = true; u.bumped = true; };
      u.reset = function () { bt = -1; whirl.visible = false; heap.scale.set(1, 1, 1); u.bumped = false; };
      u.update = function (dt) {
        if (bt < 0) return;
        bt += dt;
        const k = bt / 1.1;
        if (k >= 1) { bt = -1; whirl.visible = false; heap.scale.set(1, 1, 1); return; }
        heap.scale.set(1 + 0.25 * Math.sin(k * PI), 1 - 0.55 * Math.sin(Math.min(1, k * 1.6) * PI), 1 + 0.25 * Math.sin(k * PI));
        whirl.rotation.y = k * 5; whirl.scale.set(0.6 + k * 1.5, 0.4 + Math.sin(k * PI) * 1.6, 0.6 + k * 1.5); whirl.position.y = Math.sin(k * PI) * 0.7;
        sh.material.opacity = 0.16;
      };
    };

    /* ---------- the little airport she has just landed at ----------
       a gate over the way (8.4 m between its posts, 4.9 m under its beam) with the words of welcome, the flag on its
       pole, a small terminal with her suitcases outside, the tower, and the aeroplane that brought her. The words read
       from the +Z side: turn the group so that +Z looks at her as she sets off.
       look: { flag(S, W, H) draws the flag into a soup (W × H, its pole side at x = 0), red, tiles: [3 greys], text, fg } */
    X.airport = function (grp, u, o, seed, look) {
      const red = look.red, glass = '#9fd6ee', TL = look.tiles, PL = '#fdf8ee';
      grp.add(new T.Mesh(geo('airport', () => {
        const S = soup(), parts = [];
        [-1, 1].forEach((s) => parts.push(X.gbox(PL, s * 4.8, 2.5, 0, 1.2, 5.0, 1.2), X.gbox(red, s * 4.8, 0.4, 0, 1.32, 0.8, 1.32), X.gbox(red, s * 4.8, 4.55, 0, 1.32, 0.3, 1.32)));
        parts.push(X.gbox(PL, 0, 5.55, 0, 11.6, 1.3, 1.0), X.gbox(TL[2], 0, 7.5, 0, 10.6, 0.22, 0.34));
        X.roof(S, X.rect(6.7, 1.5), 6.2, 1.25, [0.8, 0.04], { cols: [TL[0], TL[1]], edge: WHITE, under: PL, wall: [0.86, 0.33], lift: 0.5, rows: 2 });
        // the terminal: glass along its front, a curved roof, a canopy over the door
        parts.push(X.gbox(PL, -12.4, 2.3, 2.5, 9.4, 4.6, 7), X.gbox(glass, -12.4, 2.5, 6.02, 8.2, 2.6, 0.06), X.gbox(glass, -7.68, 2.5, 2.5, 0.06, 2.6, 5.4), X.gbox(red, -12.4, 4.2, 6.3, 5, 0.16, 1.4));
        for (let i = -2; i <= 2; i++) parts.push(X.gbox(WHITE, -12.4 + i * 1.64, 2.5, 6.05, 0.1, 2.6, 0.08));
        X.roof(S, X.rect(5.4, 4.2, -12.4, 2.5), 4.6, 1.5, [0.6, 0.05], { cols: TL, edge: WHITE, under: PL, wall: [0.87, 0.83], lift: 0.6, cx: -12.4, cz: 2.5 });
        // her suitcases on a trolley
        parts.push(X.gbox('#b9c2cc', -6.3, 0.3, 4.2, 1.5, 0.08, 0.9), X.gbox('#ff8fc0', -6.6, 0.75, 4.2, 0.7, 0.8, 0.5), X.gbox('#ffd35a', -5.9, 0.6, 4.25, 0.55, 0.5, 0.6), X.gbox('#7fd6e6', -6.55, 1.33, 4.2, 0.55, 0.34, 0.42),
          X.gcyl(SOOT, -6.9, 0.14, 4.6, 0.12, 0.12, 0.08, 8, PI / 2), X.gcyl(SOOT, -5.7, 0.14, 4.6, 0.12, 0.12, 0.08, 8, PI / 2), X.tube([-7.05, 0.3, 4.2], [-7.35, 1.2, 4.2], 0.035, '#b9c2cc', 4));
        // the tower: a glass room on a white shaft, a red cap, a mast
        parts.push(X.gcyl(PL, 13.5, 4.6, -1, 1.15, 1.5, 9.2, 10), X.gcyl(red, 13.5, 8.8, -1, 1.25, 1.2, 0.5, 10), X.gcyl(glass, 13.5, 10.1, -1, 2.3, 1.8, 1.8, 10), X.gcyl(WHITE, 13.5, 11.1, -1, 2.45, 2.45, 0.2, 10), X.gcone(red, 13.5, 11.7, -1, 2.3, 1.0, 10),
          X.gcyl('#b9c2cc', 13.5, 13.0, -1, 0.05, 0.05, 1.8, 4), gs(red, 13.5, 13.95, -1, 0.16, 0.16, 0.16, 6, 4));
        // the aeroplane, parked: round and white, a pink tail
        const pl = [];
        pl.push(gs(WHITE, 0, 2.3, 0, 1.45, 1.45, 6.4, 12, 8), gs('#5f7fd0', 0, 2.72, 5.0, 1.0, 0.62, 1.2, 8, 5), X.gbox(WHITE, 0, 1.9, 0.4, 13.5, 0.22, 2.6), X.gbox('#ff8fc0', 0, 2.05, 0.4, 13.5, 0.08, 0.7),
          X.gbox('#ff8fc0', 0, 4.4, -5.0, 0.24, 3.0, 2.0, -0.35), X.gbox(WHITE, 0, 3.0, -5.3, 5.0, 0.18, 1.4), X.gbox('#ff8fc0', 0, 2.3, 0, 2.96, 0.3, 9.8));
        [-1, 1].forEach((s) => {
          pl.push(X.gcyl('#b9c2cc', s * 3.4, 1.45, 0.9, 0.5, 0.5, 1.8, 8, PI / 2), X.gcyl(SOOT, s * 3.4, 1.45, 1.82, 0.4, 0.4, 0.06, 8, PI / 2), X.gcyl(SOOT, s * 1.5, 0.35, -0.2, 0.35, 0.35, 0.3, 8, 0, 0, PI / 2), X.gbox('#b9c2cc', s * 1.5, 0.9, -0.2, 0.1, 0.9, 0.1));
          for (let i = 0; i < 6; i++) pl.push(gs('#8fd0ec', s * 1.42, 2.62, 3.2 - i * 1.25, 0.06, 0.24, 0.3, 6, 4));
        });
        pl.push(X.gcyl(SOOT, 0, 0.3, 4.4, 0.3, 0.3, 0.26, 8, 0, 0, PI / 2), X.gbox('#b9c2cc', 0, 0.8, 4.4, 0.1, 0.8, 0.1));
        const plane = K.merge(pl); plane.rotateY(-2.3); plane.translate(13.5, 0, 10);
        parts.push(plane, X.gcyl(WHITE, -6.6, 3.6, 0.2, 0.06, 0.09, 7.2, 6), gs(GOLD, -6.6, 7.3, 0.2, 0.14, 0.14, 0.14, 6, 4), S.geo());
        return K.merge(parts);
      }), K.vmat()));
      // the flag on its pole, in the wind
      const flag = new T.Mesh(geo('flag', () => { const S = soup(); look.flag(S, 2.4, 1.6); return X.flutter(S.geo(), (x) => [0, 0, x * 0.07, x * 2.6]); }), K.vmat());
      flag.position.set(-6.52, 5.5, 0.2); grp.add(flag);
      const text = o.text === undefined ? look.text : o.text;
      if (text) {
        const plate = (txt, back) => { const b = K.sign(txt, { h: 0.86, bg: '#ffffff', fg: look.fg || red, border: GOLD, pad: 0.5 }); if (b.userData.w > 8) b.scale.setScalar(8 / b.userData.w); b.position.set(0, 5.55, back ? -0.52 : 0.52); if (back) b.rotation.y = PI; return b; };
        grp.add(plate(text, false));
        if (o.back) grp.add(plate(o.back, true));
      }
      u.r = 4.2; u.h = 7.7; u.inner = 8.4; u.clear = 4.9; u.gate = true;
      u.update = function (dt, t) { X.blown(flag, t * 4.6 + seed); };
      u.update(0, 0);
    };

    /* ---------- make, KINDS, still ---------- */
    X.kinds = function (name, MAKERS) {
      let auto = 0;
      const make = function (kind, opts) {
        const grp = new T.Group(), u = grp.userData, o = opts || {}, f = MAKERS[kind];
        const seed = o.seed === undefined ? ++auto : Math.abs(o.seed | 0);
        u.kind = kind; u.r = 0.4; u.h = 1;
        grp.name = name + '-' + kind;
        if (!f) { console.warn('rideScene.' + name + ': unknown kind', kind); u.update = NOOP; return grp; }
        f(grp, u, o, K.rng(seed * 7919 + 131), seed);
        if (!u.update) u.update = NOOP;
        if (!u.look) u.look = NOOP;
        if (!u.hello) u.hello = NOOP;
        return grp;
      };
      /* the model standing still, as one geometry in its own coordinates (shadows, glows, plates with words and
         anything see-through are left out): for crowds, and for what is drawn hundreds of times by instancing */
      const still = function (kind, opts) {
        const o = opts || {}, key = 'still|' + kind + '|' + JSON.stringify(o);
        return geo(key, () => {
          const grp = make(kind, o), list = [];
          grp.userData.update(0, o.t || 0);
          grp.updateMatrixWorld(true);
          grp.traverse((m) => { if (!m.isMesh || !m.visible || !m.geometry.attributes.color || !m.geometry.attributes.normal || m.material.transparent || m.material.map) return; const g = m.geometry.clone(); g.morphAttributes = {}; g.applyMatrix4(m.matrixWorld); list.push(g); });
          const out = K.merge(list);
          list.forEach((g) => g.dispose());
          return out;
        });
      };
      return { make, still, KINDS: Object.keys(MAKERS) };
    };
    return X;
  };
})();
