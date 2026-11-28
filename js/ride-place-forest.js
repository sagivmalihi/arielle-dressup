/* ride-place-forest.js — the forest as a place to ride to (DU.RIDE_PLACE.forest), made with the land kit (ride-land.js).
   Needs ride.js and the kit (ride-land.js, ride-land-models.js, ride-land-world.js; ride-data.js for her street).

   She starts on her own street; after 100 m a wooden gate "ליער", and the city gives way to trees.
     שביל האורנים   a dirt path under tall pines, light falling between the trunks, ferns and mushrooms; an owl on a
                    stump, deer that lift their heads when she rings her bell, squirrels and hedgehogs that cross the path
     הנחל           a stream beside the path, then under a wooden bridge and along a boardwalk; stepping stones, frogs
                    that hop when she rings, dragonflies, fireflies in the shade
     הגבעה          a climb through birches and a fast downhill with long curves; butterflies, rabbits
     הקרחת          a sunny clearing: a tree house, a picnic, and the animals of the forest waiting for her
   Treasures instead of traffic: acorns (1 star), berries (5), mushrooms (5); logs and puddles to hop over.
   The animals here are all round, soft-coloured and smiling, like the dinosaurs of Dinosaur City.
   Its models: DU.rideScene.forest.make(kind, opts): deer { fawn, alert } · squirrel · hedgehog · rabbit { col } · owl ·
   frog { pad } · butterflies { n, cols } · dragonfly { col } · treeHouse · picnic · stump. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand;
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  const tone = (f, o) => { if (DU.sound && DU.sound.tone) DU.sound.tone(f, o); };
  const INK = '#3b3560', BLUSH = '#ffb1c9';

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M24 3L13 18H18L9 30H17L8 41H40L31 30H39L30 18H35Z" fill="#63c98a"/><path d="M21 41V46H27V41" fill="#b98d66"/>'
    + '<circle cx="20" cy="25" r="2" fill="#ffd35a" stroke="none"/><circle cx="29" cy="33" r="2" fill="#ff8fc0" stroke="none"/></g></svg>';

  /* ---------- the models of the forest (geometry cached, one shared material) ---------- */
  let T, K, GEO = {}, P;
  function ready() { if (T !== window.THREE) { T = window.THREE; GEO = {}; } K = DU.rideKit; P = L.prim; }
  const geo = (key, parts) => GEO[key] || (GEO[key] = K.merge(parts()));
  const mesh = (key, parts, mat) => new T.Mesh(geo(key, parts), mat || K.vmat());
  /* an ellipsoid turned by rx, ry, rz */
  const egg = (col, x, y, z, sx, sy, sz, rx, ry, rz, ws, hs) => K.g(new T.SphereGeometry(1, ws || 7, hs || 5), col, x, y, z, rx || 0, ry || 0, rz || 0, sx, sy, sz);
  /* an eye looking along +z: dark, with a sparkle */
  const eye = (x, y, z, r) => [egg(INK, x, y, z, r, r * 1.2, r * 0.55, 0, 0, 0, 8, 6), egg('#ffffff', x + r * 0.25, y + r * 0.45, z + r * 0.42, r * 0.34, r * 0.34, r * 0.2, 0, 0, 0, 6, 4)];

  /* the deer: she grazes, head down; when she hears the bell she lifts her head and looks (and hops a little) */
  function deer(o) {
    ready(); o = o || {};
    const fawn = !!o.fawn, k = fawn ? 0.68 : 1, BR = fawn ? '#dca06a' : '#c98a55', CR = '#f7e4cc', SP = '#fff8ee';
    const g = new T.Group(), u = g.userData, body = new T.Group(), neck = new T.Group(), head = new T.Group();
    g.add(body); body.add(neck); neck.add(head);
    body.scale.setScalar(k);
    body.add(mesh('deerBody' + fawn, () => {
      const parts = [egg(BR, 0, 0.98, 0, 0.3, 0.29, 0.55), egg(CR, 0, 0.88, 0.04, 0.22, 0.19, 0.43), egg(SP, 0, 1.07, -0.55, 0.07, 0.09, 0.05)];
      [[0.13, 1.18, 0.12], [-0.12, 1.19, -0.04], [0.15, 1.13, -0.24], [-0.15, 1.14, 0.24], [0.03, 1.26, 0.32], [-0.04, 1.26, -0.3], [0.08, 1.25, -0.08]].forEach(([x, y, z]) => parts.push(egg(SP, x, y, z, 0.05, 0.025, 0.05, 0, 0, 0, 6, 4)));
      [[0.15, 0.36], [-0.15, 0.36], [0.15, -0.36], [-0.15, -0.36]].forEach(([x, z]) => parts.push(P.cyl(0.05, 0.04, 0.8, 6, BR, x, 0.42, z), P.cyl(0.045, 0.052, 0.08, 6, '#6a4a3a', x, 0.04, z)));
      return parts;
    }));
    neck.position.set(0, 1.08, 0.36); neck.rotation.order = 'YXZ';
    neck.add(mesh('deerNeck' + fawn, () => [P.cyl(0.1, 0.15, 0.48, 7, BR, 0, 0.22, 0), egg(CR, 0, 0.22, 0.08, 0.07, 0.18, 0.05)]));
    head.position.set(0, 0.46, 0);
    head.add(mesh('deerHead' + fawn, () => [
      egg(BR, 0, 0.08, 0.06, 0.19, 0.17, 0.2), egg(CR, 0, 0.01, 0.22, 0.1, 0.09, 0.11), egg(INK, 0, 0.05, 0.32, 0.042, 0.034, 0.028),
      ...eye(0.095, 0.12, 0.2, 0.05), ...eye(-0.095, 0.12, 0.2, 0.05),
      egg(BLUSH, 0.11, 0.03, 0.18, 0.035, 0.024, 0.02), egg(BLUSH, -0.11, 0.03, 0.18, 0.035, 0.024, 0.02),
      egg(BR, 0.17, 0.22, 0.02, 0.05, 0.13, 0.03, 0, 0, -0.9), egg(BR, -0.17, 0.22, 0.02, 0.05, 0.13, 0.03, 0, 0, 0.9),
      egg('#ffc9cf', 0.172, 0.222, 0.035, 0.03, 0.09, 0.012, 0, 0, -0.9), egg('#ffc9cf', -0.172, 0.222, 0.035, 0.03, 0.09, 0.012, 0, 0, 0.9),
    ].concat(fawn ? [] : [P.cyl(0.02, 0.03, 0.14, 5, '#e8d2b0', 0.07, 0.24, 0.02, 0, 0, -0.3), P.cyl(0.02, 0.03, 0.14, 5, '#e8d2b0', -0.07, 0.24, 0.02, 0, 0, 0.3)])));
    const sh = K.blob(0.75 * k, 0.22); sh.scale.set(0.7, 1.3, 1); g.add(sh);
    u.kind = 'deer'; u.r = 0.6 * k; u.h = 1.5 * k;
    let up = 0, hop = -1, yaw = 0, tx = 0, tz = 0, has = false, ph = (o.seed || 0) * 1.9;
    u.hello = function () { up = 6 + Math.random() * 2; hop = 0; };
    u.cheer = function (on) { if (on) u.hello(); };
    u.look = function (x, y, z) { tx = x; tz = z; has = true; };
    u.update = function (dt, t) {
      if (up > 0) up -= dt;
      const lifted = up > 0 || o.alert;
      // where she is, seen from the deer
      let want = 0;
      if (lifted && has) { const a = Math.atan2(tx - g.position.x, tz - g.position.z) - g.rotation.y; want = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.3, 1.3); }
      yaw = damp(yaw, want, 4, dt);
      neck.rotation.y = yaw;
      neck.rotation.x = damp(neck.rotation.x, lifted ? 0.5 : 2.15 + Math.sin(t * 4 + ph) * 0.06, 5, dt); // grazing: a little nibble
      head.rotation.x = damp(head.rotation.x, lifted ? -0.45 : -0.9, 5, dt);
      body.rotation.z = Math.sin(t * 0.8 + ph) * 0.01;
      if (hop >= 0) { hop += dt; const k2 = hop / 0.45; body.position.y = k2 < 1 ? Math.sin(k2 * PI) * 0.22 : 0; if (k2 >= 1) hop = -1; }
    };
    neck.rotation.x = o.alert ? 0.5 : 2.15; head.rotation.x = o.alert ? -0.45 : -0.9;
    return g;
  }

  /* a squirrel: hops across the path with its big tail; sits up when it stops */
  function squirrel(o) {
    ready(); o = o || {};
    const C1 = o.col || '#e07b45', C2 = '#ffe3c4', g = new T.Group(), u = g.userData, body = new T.Group(), tail = new T.Group();
    g.add(body); body.add(tail);
    body.add(mesh('sqBody' + C1, () => [
      egg(C1, 0, 0.17, 0, 0.1, 0.11, 0.15), egg(C2, 0, 0.15, 0.06, 0.07, 0.08, 0.09),
      egg(C1, 0, 0.3, 0.13, 0.085, 0.08, 0.085), egg(C2, 0, 0.27, 0.19, 0.05, 0.04, 0.04), egg(INK, 0, 0.29, 0.225, 0.016, 0.014, 0.012),
      ...eye(0.045, 0.32, 0.19, 0.02), ...eye(-0.045, 0.32, 0.19, 0.02),
      P.cone(0.028, 0.07, 4, C1, 0.05, 0.39, 0.11), P.cone(0.028, 0.07, 4, C1, -0.05, 0.39, 0.11),
      egg(C1, 0.06, 0.05, 0.08, 0.03, 0.05, 0.04), egg(C1, -0.06, 0.05, 0.08, 0.03, 0.05, 0.04), egg(C1, 0.07, 0.05, -0.08, 0.04, 0.05, 0.06), egg(C1, -0.07, 0.05, -0.08, 0.04, 0.05, 0.06),
      egg('#c98a4e', 0, 0.2, 0.21, 0.035, 0.042, 0.035), // the acorn she holds
    ]));
    tail.position.set(0, 0.18, -0.13);
    tail.add(mesh('sqTail' + C1, () => [egg('#ef9a62', 0, 0.06, -0.06, 0.08, 0.13, 0.07, -0.4), egg('#ef9a62', 0, 0.22, -0.1, 0.1, 0.1, 0.08), egg('#f5b07c', 0, 0.3, 0.0, 0.08, 0.07, 0.07)]));
    const sh = K.blob(0.25, 0.2); g.add(sh);
    u.kind = 'squirrel'; u.r = 0.3; u.h = 0.4;
    let md = o.mode || 'sit', hopT = -1, wt = (o.seed || 0) * 0.7;
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.hop = u.hello = function () { hopT = 0; };
    u.update = function (dt, t) {
      wt += dt;
      if (md === 'walk') { body.position.y = Math.abs(Math.sin(wt * 11)) * 0.09; body.rotation.x = Math.sin(wt * 11) * 0.15; }
      else { body.position.y = damp(body.position.y, 0, 10, dt); body.rotation.x = damp(body.rotation.x, -0.35, 6, dt); }
      tail.rotation.x = Math.sin(wt * 3) * 0.15; tail.rotation.z = Math.sin(wt * 2.1) * 0.12;
      if (hopT >= 0) { hopT += dt; const k = hopT / 0.5; body.position.y += k < 1 ? Math.sin(k * PI) * 0.45 : 0; if (k >= 1) hopT = -1; }
    };
    return g;
  }

  /* a hedgehog: a round spiky ball with a smiling face; it waddles */
  function hedgehog(o) {
    ready(); o = o || {};
    const g = new T.Group(), u = g.userData, body = new T.Group();
    g.add(body);
    body.add(mesh('hedgehog', () => {
      const parts = [egg('#8a6a50', 0, 0.15, -0.03, 0.19, 0.15, 0.23)];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) {
        const e = 0.3 + i * 0.32, a = (j / 9) * TAU + i * 0.35;
        if (Math.cos(a) > 0.55 && e < 0.9) continue; // the face stays clear
        const c = P.cone(0.04, 0.13, 4, (i + j) % 2 ? '#6b4e3a' : '#a07c5e', 0, 0, 0);
        c.rotateX(PI / 2 - e); c.rotateY(a); c.translate(Math.sin(a) * Math.cos(e) * 0.18, 0.15 + Math.sin(e) * 0.15, -0.03 + Math.cos(a) * Math.cos(e) * 0.2 - 0.04);
        parts.push(c);
      }
      parts.push(egg('#f3dcc0', 0, 0.12, 0.17, 0.1, 0.09, 0.1), egg(INK, 0, 0.12, 0.27, 0.03, 0.028, 0.025), ...eye(0.05, 0.17, 0.225, 0.02), ...eye(-0.05, 0.17, 0.225, 0.02));
      parts.push(egg(BLUSH, 0.075, 0.11, 0.21, 0.024, 0.016, 0.012), egg(BLUSH, -0.075, 0.11, 0.21, 0.024, 0.016, 0.012), egg('#f3dcc0', 0.08, 0.23, 0.13, 0.03, 0.03, 0.015), egg('#f3dcc0', -0.08, 0.23, 0.13, 0.03, 0.03, 0.015));
      [[0.09, 0.1], [-0.09, 0.1], [0.09, -0.12], [-0.09, -0.12]].forEach(([x, z]) => parts.push(egg('#6b4e3a', x, 0.03, z, 0.035, 0.03, 0.045)));
      return parts;
    }));
    g.add(K.blob(0.3, 0.2));
    u.kind = 'hedgehog'; u.r = 0.32; u.h = 0.32;
    let md = o.mode || 'sit', hopT = -1, wt = (o.seed || 0) * 1.3;
    u.mode = function (m) { md = m === 'walk' ? 'walk' : 'sit'; };
    u.hop = u.hello = function () { hopT = 0; };
    u.update = function (dt, t) {
      wt += dt;
      body.rotation.z = md === 'walk' ? Math.sin(wt * 9) * 0.12 : damp(body.rotation.z, 0, 6, dt);
      body.position.y = md === 'walk' ? Math.abs(Math.sin(wt * 9)) * 0.025 : 0;
      if (hopT >= 0) { hopT += dt; const k = hopT / 0.45; body.position.y += k < 1 ? Math.sin(k * PI) * 0.3 : 0; if (k >= 1) hopT = -1; }
    };
    return g;
  }

  /* a rabbit: ears up, a little hop now and then */
  function rabbit(o) {
    ready(); o = o || {};
    const C1 = o.col || '#f6f1ea', g = new T.Group(), u = g.userData, body = new T.Group();
    g.add(body);
    body.add(mesh('rabbit' + C1, () => [
      egg(C1, 0, 0.2, -0.04, 0.15, 0.15, 0.19), egg('#ffffff', 0, 0.22, -0.23, 0.06, 0.06, 0.05), egg(C1, 0, 0.36, 0.1, 0.11, 0.1, 0.11),
      egg(C1, 0.045, 0.54, 0.06, 0.035, 0.13, 0.025, 0, 0, -0.15), egg(C1, -0.045, 0.54, 0.06, 0.035, 0.13, 0.025, 0, 0, 0.15),
      egg('#ffc3d0', 0.047, 0.54, 0.08, 0.02, 0.09, 0.01, 0, 0, -0.15), egg('#ffc3d0', -0.047, 0.54, 0.08, 0.02, 0.09, 0.01, 0, 0, 0.15),
      ...eye(0.05, 0.39, 0.18, 0.022), ...eye(-0.05, 0.39, 0.18, 0.022), egg('#ff9fb4', 0, 0.35, 0.21, 0.018, 0.014, 0.012),
      egg(BLUSH, 0.07, 0.33, 0.17, 0.024, 0.016, 0.012), egg(BLUSH, -0.07, 0.33, 0.17, 0.024, 0.016, 0.012),
      egg(C1, 0.07, 0.04, 0.1, 0.035, 0.04, 0.05), egg(C1, -0.07, 0.04, 0.1, 0.035, 0.04, 0.05), egg(C1, 0.09, 0.05, -0.1, 0.05, 0.05, 0.09), egg(C1, -0.09, 0.05, -0.1, 0.05, 0.05, 0.09),
    ]));
    g.add(K.blob(0.3, 0.2));
    u.kind = 'rabbit'; u.r = 0.3; u.h = 0.6;
    let hopT = -1, next = 1 + ((o.seed || 0) % 5);
    u.hello = u.hop = function () { hopT = 0; };
    u.cheer = function (on) { if (on) u.hello(); };
    u.update = function (dt) {
      next -= dt;
      if (next <= 0) { next = 2 + Math.random() * 4; if (hopT < 0) hopT = 0; }
      if (hopT >= 0) { hopT += dt; const k = hopT / 0.42; body.position.y = k < 1 ? Math.sin(k * PI) * 0.25 : 0; body.rotation.x = k < 1 ? -Math.sin(k * TAU) * 0.2 : 0; if (k >= 1) hopT = -1; }
    };
    return g;
  }

  /* the owl: big round eyes that blink, its head turns to watch her; it flaps its wings when she rings */
  function owl(o) {
    ready(); o = o || {};
    const BR = '#b98a68', g = new T.Group(), u = g.userData, head = new T.Group(), wl = new T.Group(), wr = new T.Group(), lids = new T.Group();
    g.add(mesh('owlBody', () => {
      const parts = [egg(BR, 0, 0.35, 0, 0.22, 0.28, 0.2), egg('#f3e2c8', 0, 0.31, 0.08, 0.16, 0.21, 0.13)];
      for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) parts.push(egg('#c9a98a', j * 0.06, 0.38 - i * 0.07, 0.2 - Math.abs(j) * 0.02 - i * 0.005, 0.022, 0.012, 0.01));
      parts.push(egg('#ff9d4d', 0.06, 0.06, 0.08, 0.05, 0.03, 0.06), egg('#ff9d4d', -0.06, 0.06, 0.08, 0.05, 0.03, 0.06));
      return parts;
    }));
    head.position.set(0, 0.62, 0); g.add(head);
    head.add(mesh('owlHead', () => [
      egg(BR, 0, 0.05, 0, 0.2, 0.17, 0.18), egg('#f6e6d0', 0.075, 0.05, 0.12, 0.09, 0.095, 0.05), egg('#f6e6d0', -0.075, 0.05, 0.12, 0.09, 0.095, 0.05),
      egg('#ffd35a', 0.075, 0.06, 0.158, 0.06, 0.06, 0.02), egg('#ffd35a', -0.075, 0.06, 0.158, 0.06, 0.06, 0.02),
      ...eye(0.075, 0.06, 0.168, 0.036), ...eye(-0.075, 0.06, 0.168, 0.036),
      P.cone(0.03, 0.07, 4, '#ff9d4d', 0, -0.01, 0.17, PI, 0, 0), P.cone(0.045, 0.12, 4, BR, 0.12, 0.2, 0, 0, 0, -0.35), P.cone(0.045, 0.12, 4, BR, -0.12, 0.2, 0, 0, 0, 0.35),
      egg(BLUSH, 0.13, 0.0, 0.11, 0.03, 0.02, 0.015), egg(BLUSH, -0.13, 0.0, 0.11, 0.03, 0.02, 0.015),
    ]));
    lids.add(mesh('owlLids', () => [egg(BR, 0.075, 0.06, 0.165, 0.062, 0.062, 0.025), egg(BR, -0.075, 0.06, 0.165, 0.062, 0.062, 0.025)]));
    lids.visible = false; head.add(lids);
    [[wl, 1], [wr, -1]].forEach(([w, sd]) => { w.position.set(sd * 0.19, 0.48, -0.02); w.add(mesh('owlWing', () => [egg('#9a6e52', 0, -0.13, 0, 0.06, 0.18, 0.14)])); w.scale.x = sd; g.add(w); });
    u.kind = 'owl'; u.r = 0.3; u.h = 0.8;
    let flap = -1, blink = 2, yaw = 0, tx = 0, tz = 0, has = false;
    u.hello = function () { flap = 0; tone(392, { dur: 0.25, type: 'sine', vol: 0.06, slide: 330 }); tone(392, { at: 0.35, dur: 0.35, type: 'sine', vol: 0.06, slide: 300 }); };
    u.look = function (x, y, z) { tx = x; tz = z; has = true; };
    u.update = function (dt, t) {
      blink -= dt; lids.visible = blink < 0.12 && blink > 0; if (blink <= 0) blink = 2.5 + Math.random() * 3;
      let want = Math.sin(t * 0.4) * 0.5;
      if (has) { const a = Math.atan2(tx - g.position.x, tz - g.position.z) - g.rotation.y; want = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.6, 1.6); }
      yaw = damp(yaw, want, 3, dt); head.rotation.y = yaw;
      if (flap >= 0) { flap += dt; const a = flap < 1.6 ? Math.abs(Math.sin(flap * 11)) * 1.1 : 0; wl.rotation.z = a; wr.rotation.z = a; head.position.y = 0.62 + (flap < 1.6 ? Math.abs(Math.sin(flap * 11)) * 0.03 : 0); if (flap > 1.6) flap = -1; }
    };
    return g;
  }

  /* a frog on a lily pad or a stone: it hops and says ribbit when she rings */
  function frog(o) {
    ready(); o = o || {};
    const G1 = '#7fd66a', g = new T.Group(), u = g.userData, body = new T.Group();
    g.add(body);
    body.add(mesh('frog', () => [
      egg(G1, 0, 0.11, 0, 0.14, 0.1, 0.15), egg('#e8f7c0', 0, 0.09, 0.06, 0.11, 0.07, 0.1),
      egg(G1, 0.07, 0.2, 0.07, 0.055, 0.05, 0.05), egg(G1, -0.07, 0.2, 0.07, 0.055, 0.05, 0.05),
      egg('#ffffff', 0.07, 0.22, 0.1, 0.04, 0.04, 0.03), egg('#ffffff', -0.07, 0.22, 0.1, 0.04, 0.04, 0.03), ...eye(0.07, 0.225, 0.125, 0.022), ...eye(-0.07, 0.225, 0.125, 0.022),
      egg('#e8607a', 0, 0.115, 0.15, 0.06, 0.011, 0.01), egg(BLUSH, 0.1, 0.13, 0.11, 0.025, 0.016, 0.012), egg(BLUSH, -0.1, 0.13, 0.11, 0.025, 0.016, 0.012),
      egg(G1, 0.13, 0.05, -0.05, 0.06, 0.045, 0.11), egg(G1, -0.13, 0.05, -0.05, 0.06, 0.045, 0.11), egg(G1, 0.08, 0.03, 0.12, 0.03, 0.03, 0.04), egg(G1, -0.08, 0.03, 0.12, 0.03, 0.03, 0.04),
    ]));
    if (o.pad !== false) g.add(mesh('lilypad', () => [K.g(new T.CylinderGeometry(0.42, 0.42, 0.03, 12, 1, false, 0.3, TAU - 0.6), '#5fb56a', 0, 0.0, 0), egg('#ffd9ea', 0.28, 0.06, -0.18, 0.08, 0.05, 0.08, 0, 0, 0, 6, 3), egg('#ffe680', 0.28, 0.08, -0.18, 0.03, 0.02, 0.03, 0, 0, 0, 5, 3)]));
    u.kind = 'frog'; u.r = 0.25; u.h = 0.3;
    let hopT = -1;
    u.hello = function () { hopT = 0; const f = 300 + Math.random() * 80; tone(f, { dur: 0.09, type: 'square', vol: 0.03, slide: f * 0.7 }); tone(f * 1.1, { at: 0.13, dur: 0.11, type: 'square', vol: 0.03, slide: f * 0.75 }); };
    u.update = function (dt, t) {
      body.scale.y = 1 + Math.sin(t * 5 + (o.seed || 0)) * 0.04; // breathing
      if (hopT >= 0) { hopT += dt; const k = hopT / 0.55; body.position.y = k < 1 ? Math.sin(k * PI) * 0.4 : 0; body.rotation.x = k < 1 ? -Math.sin(k * PI) * 0.4 : 0; if (k >= 1) hopT = -1; }
    };
    return g;
  }

  /* butterflies: a few that flutter round a patch of flowers. One mesh for the whole flock: every frame each
     butterfly's corners are moved, and its wings fold by squeezing them toward its body (one draw call) */
  function butterflies(o) {
    ready(); o = o || {};
    const n = o.n || 4, cols = o.cols || ['#ff9fcb', '#ffe066', '#b79cff', '#7fd0ff', '#ffab5e'];
    const one = (col) => K.merge([
      K.g(new T.CircleGeometry(1, 8), col, 0.075, 0, 0.02, -PI / 2, 0, 0, 0.075, 0.065, 1), K.g(new T.CircleGeometry(1, 8), col, -0.075, 0, 0.02, -PI / 2, 0, 0, 0.075, 0.065, 1),
      K.g(new T.CircleGeometry(1, 7), P.tint(col, '#ffffff', 0.35), 0.05, 0.001, -0.06, -PI / 2, 0, 0, 0.05, 0.045, 1), K.g(new T.CircleGeometry(1, 7), P.tint(col, '#ffffff', 0.35), -0.05, 0.001, -0.06, -PI / 2, 0, 0, 0.05, 0.045, 1),
      K.g(new T.CircleGeometry(1, 6), '#ffffff', 0.085, 0.002, 0.03, -PI / 2, 0, 0, 0.02, 0.02, 1), K.g(new T.CircleGeometry(1, 6), '#ffffff', -0.085, 0.002, 0.03, -PI / 2, 0, 0, 0.02, 0.02, 1),
      egg(INK, 0, 0, 0, 0.012, 0.012, 0.07, 0, 0, 0, 5, 3),
    ]);
    const parts = [], list = [];
    for (let i = 0; i < n; i++) { const g1 = one(cols[(i + (o.seed || 0)) % cols.length]); parts.push(g1); list.push({ ph: i * 1.7 + (o.seed || 0), r: 0.8 + (i % 3) * 0.5, sp: 0.5 + (i % 2) * 0.25, n: g1.attributes.position.count }); }
    const geom = K.merge(parts); parts.forEach((x) => x.dispose());
    const base = geom.attributes.position.array.slice(), pa = geom.attributes.position;
    geom.attributes.position.setUsage(T.DynamicDrawUsage);
    geom.computeBoundingSphere(); geom.boundingSphere.radius = 4; // (they fly round in about 2 m)
    const m = new T.Mesh(geom, K.vmat({ side: T.DoubleSide }));
    const g = new T.Group(); g.add(m);
    g.userData.kind = 'butterflies';
    g.userData.update = function (dt, t) {
      let o0 = 0;
      const A = pa.array;
      list.forEach((q) => {
        const a = t * q.sp + q.ph, x = Math.sin(a) * q.r, z = Math.cos(a * 1.3) * q.r * 0.8, y = 0.7 + Math.sin(a * 2.1) * 0.35 + (q.ph % 1) * 0.6;
        const ry = Math.atan2(Math.cos(a) * q.r, -Math.sin(a * 1.3) * q.r * 1.04), c = Math.cos(ry), sn = Math.sin(ry), fold = 0.2 + 0.8 * Math.abs(Math.cos(t * 13 + q.ph * 3));
        for (let v = o0; v < o0 + q.n; v++) {
          const bx = base[v * 3] * fold, by = base[v * 3 + 1] + Math.abs(base[v * 3]) * (1 - fold) * 0.9, bz = base[v * 3 + 2]; // (folding wings rise as they close)
          A[v * 3] = x + bx * c + bz * sn; A[v * 3 + 1] = y + by; A[v * 3 + 2] = z - bx * sn + bz * c;
        }
        o0 += q.n;
      });
      pa.needsUpdate = true;
    };
    g.userData.update(0, 0);
    return g;
  }

  /* a dragonfly hovering over the water, darting now and then */
  function dragonfly(o) {
    ready(); o = o || {};
    const col = o.col || '#38c0c8', g = new T.Group(), body = new T.Group(), wings = new T.Group();
    g.add(body);
    body.add(mesh('dfly' + col, () => [P.cyl(0.012, 0.02, 0.34, 5, col, 0, 0, -0.12, PI / 2, 0, 0), egg(col, 0, 0, 0.04, 0.035, 0.03, 0.05), egg(P.tint(col, '#2a5a80', 0.3), 0, 0.01, 0.1, 0.035, 0.03, 0.03), ...eye(0.022, 0.02, 0.115, 0.014), ...eye(-0.022, 0.02, 0.115, 0.014)]));
    wings.position.set(0, 0.02, 0.03); body.add(wings);
    wings.add(mesh('dflyWings', () => [egg('#e6f8ff', 0.13, 0, 0.02, 0.13, 0.004, 0.03, 0, 0.15), egg('#e6f8ff', -0.13, 0, 0.02, 0.13, 0.004, 0.03, 0, -0.15), egg('#d8f2ff', 0.12, 0, -0.04, 0.12, 0.004, 0.028, 0, -0.2), egg('#d8f2ff', -0.12, 0, -0.04, 0.12, 0.004, 0.028, 0, 0.2)]));
    const ph = (o.seed || 0) * 2.3;
    g.userData.kind = 'dragonfly';
    g.userData.update = function (dt, t) {
      const a = t * 0.7 + ph, dart = Math.max(0, Math.sin(t * 0.9 + ph)) ** 8;
      body.position.set(Math.sin(a) * 1.2 + dart * 1.5, 0.9 + Math.sin(a * 2.3) * 0.25, Math.cos(a * 0.8) * 1.0);
      body.rotation.y = Math.cos(a) * 0.9;
      wings.rotation.z = Math.sin(t * 60) * 0.25;
    };
    return g;
  }

  /* ---------- landmarks ---------- */
  /* the tree house of the clearing: a big tree, a little house round its trunk, a ladder, a swing and bunting */
  function treeHouse() {
    ready();
    const WOOD = '#b98d66', DARK = '#8f6a48';
    const g = new T.Group();
    g.add(mesh('treehouse', () => {
      const parts = [P.cyl(0.55, 0.85, 7.4, 9, '#8f6a4e', 0, 3.7, 0)];
      [0, 1.4, 2.6, 3.9, 5.1].forEach((a) => parts.push(P.cone(0.35, 1.1, 5, '#8f6a4e', Math.sin(a) * 0.8, 0.25, Math.cos(a) * 0.8, Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1)));
      // the crown
      [[0, 9.2, 0, 3.4], [2.6, 8.2, 0.8, 2.4], [-2.5, 8.4, -0.6, 2.5], [0.6, 8.0, -2.4, 2.3], [-0.4, 8.1, 2.4, 2.2], [0.3, 10.6, 0.2, 2.0]].forEach(([x, y, z, r], i) => parts.push(P.ico(['#5cb86b', '#46a45e', '#7ccb6a'][i % 3], x, y, z, r, r * 0.85, r, 1, i)));
      [[2.2, 6.6, 0.4, 0.35, -0.7], [-2.1, 6.8, -0.3, 0.3, 0.7]].forEach(([x, y, z, r, rz]) => parts.push(P.cyl(r * 0.6, r, 3.2, 6, '#8f6a4e', x * 0.5, y, z, 0, 0, rz)));
      // the platform and its railing
      parts.push(P.box(5, 0.28, 5, WOOD, 0, 3.3, 0), P.box(5.1, 0.12, 5.1, DARK, 0, 3.12, 0));
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => parts.push(P.cyl(0.12, 0.14, 3.2, 6, DARK, x, 1.6, z)));
      for (let i = -2; i <= 2; i++) { if (i === 0) continue; parts.push(P.box(0.08, 0.8, 0.08, WOOD, i * 1.2, 3.85, 2.4), P.box(0.08, 0.8, 0.08, WOOD, 2.4, 3.85, i * 1.2), P.box(0.08, 0.8, 0.08, WOOD, -2.4, 3.85, i * 1.2)); }
      parts.push(P.box(4.9, 0.1, 0.1, WOOD, 0, 4.25, 2.4), P.box(0.1, 0.1, 4.9, WOOD, 2.4, 4.25, 0), P.box(0.1, 0.1, 4.9, WOOD, -2.4, 4.25, 0));
      // the little house: walls, a red roof, a round window, a door with a heart
      parts.push(P.box(3, 2.1, 2.4, '#f2cf9a', 0, 4.5, -0.9), P.box(3.1, 0.12, 2.5, '#e2b67e', 0, 3.5, -0.9));
      const roof = K.g(new T.CylinderGeometry(1, 1, 1, 3), '#ef7a6a', 0, 0, 0, 0, 0, PI / 2, 1, 1, 1, true); roof.rotateX(-PI / 2); roof.scale(3.5, 0.9, 2.9 / 1.732); roof.translate(0, 5.85, -0.9); roof.computeVertexNormals(); parts.push(roof);
      parts.push(P.box(0.8, 1.35, 0.08, '#c98f5e', -0.6, 4.15, 0.32), P.ball('#ffd54d', -0.35, 4.15, 0.38, 0.05, 0.05, 0.05), P.ball('#ff8fc0', -0.6, 4.55, 0.37, 0.09, 0.08, 0.03));
      parts.push(K.g(new T.CylinderGeometry(0.34, 0.34, 0.08, 12), '#8fd3ff', 0.75, 4.75, 0.33, PI / 2, 0, 0), K.g(new T.TorusGeometry(0.36, 0.06, 5, 12), '#ffffff', 0.75, 4.75, 0.36));
      // the ladder down to the ground, at the front
      parts.push(P.box(0.08, 3.4, 0.08, WOOD, 0.95, 1.7, 2.75, 0.18, 0, 0), P.box(0.08, 3.4, 0.08, WOOD, 1.55, 1.7, 2.75, 0.18, 0, 0));
      for (let i = 0; i < 8; i++) parts.push(P.box(0.62, 0.06, 0.08, DARK, 1.25, 0.3 + i * 0.4, 3.0 - i * 0.072));
      // a swing on the branch to the right
      parts.push(P.cyl(0.015, 0.015, 4.2, 3, '#e8dcc8', 2.6, 4.4, 0.7), P.cyl(0.015, 0.015, 4.2, 3, '#e8dcc8', 2.6, 4.4, -0.1), P.box(0.3, 0.06, 0.95, '#ff8fc0', 2.6, 2.3, 0.3));
      // bunting from the roof to the branches
      const BUNT = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ff9d4d'];
      for (let i = 0; i < 9; i++) { const k = i / 8, x = -2.3 + k * 4.6, y = 6.2 - Math.sin(k * PI) * 0.6; const f = P.cone(0.13, 0.26, 3, BUNT[i % 5], x, y - 0.13, 1.3, PI, 0, 0); parts.push(f); }
      return parts;
    }));
    g.userData.r = 5;
    return g;
  }
  /* a picnic on a checked blanket: a basket, plates with cupcakes, apples, cushions */
  function picnic() {
    ready();
    const g = new T.Group();
    g.add(mesh('picnic', () => {
      const parts = [];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) parts.push(P.box(0.42, 0.02, 0.42, (i + j) % 2 ? '#ff7b8a' : '#ffffff', -1.05 + i * 0.42, 0.015, -1.05 + j * 0.42));
      parts.push(P.box(0.6, 0.34, 0.4, '#d9a066', 0.5, 0.19, -0.4), P.box(0.64, 0.05, 0.44, '#b98050', 0.5, 0.37, -0.4), K.g(new T.TorusGeometry(0.24, 0.025, 4, 10, PI), '#b98050', 0.5, 0.37, -0.4));
      [[-0.5, 0.3], [0.15, 0.55]].forEach(([x, z]) => { parts.push(P.cyl(0.17, 0.14, 0.03, 12, '#ffffff', x, 0.04, z), P.cyl(0.06, 0.05, 0.07, 8, '#ffd9a0', x, 0.09, z), P.ball('#ff9fcb', x, 0.14, z, 0.07, 0.05, 0.07), P.ball('#ff5f7e', x, 0.19, z, 0.02, 0.02, 0.02)); });
      [[-0.2, -0.5, '#ff5f5f'], [-0.05, -0.62, '#ffd54d'], [-0.32, -0.66, '#7fd66a']].forEach(([x, z, c]) => parts.push(P.ball(c, x, 0.08, z, 0.07, 0.07, 0.07), P.cyl(0.008, 0.008, 0.05, 3, '#6b4a2e', x, 0.16, z)));
      parts.push(P.ball('#ffd9ea', -0.9, 0.1, -0.85, 0.28, 0.1, 0.24), P.ball('#c9f0ff', 0.95, 0.1, 0.85, 0.26, 0.1, 0.24));
      parts.push(P.cyl(0.07, 0.08, 0.26, 8, '#ffb347', 0.7, 0.15, 0.4), P.cyl(0.03, 0.03, 0.06, 6, '#ffffff', 0.7, 0.31, 0.4));
      return parts;
    }));
    g.userData.r = 1.5;
    return g;
  }
  /* a round stump for the owl */
  const stump = () => { ready(); return mesh('owlStump', () => [P.cyl(0.42, 0.5, 1.3, 8, '#9a7152', 0, 0.65, 0), P.cyl(0.36, 0.36, 0.02, 8, '#e8c9a0', 0, 1.31, 0), P.cyl(0.2, 0.2, 0.025, 8, '#d6b184', 0, 1.315, 0), P.ico('#5fb56a', 0.35, 1.0, 0.25, 0.18, 0.1, 0.14)]); };

  /* ---------- treasures and obstacles ---------- */
  function geos() {
    ready();
    return {
      acorn: geo('acorn', () => [P.ball('#d4945a', 0, -0.06, 0, 0.17, 0.21, 0.17, 8, 6), P.ball('#8a5a36', 0, 0.09, 0, 0.19, 0.11, 0.19, 8, 4), P.cyl(0.025, 0.03, 0.12, 5, '#6b4a2e', 0, 0.22, 0)]),
      berry: geo('berry', () => [P.ball('#ff5f7e', -0.1, -0.04, 0, 0.12, 0.12, 0.12, 7, 5), P.ball('#ff7b95', 0.1, -0.03, 0.03, 0.12, 0.12, 0.12, 7, 5), P.ball('#ff4f72', 0, 0.12, -0.02, 0.12, 0.12, 0.12, 7, 5), P.cone(0.13, 0.12, 5, '#5fb56a', 0, 0.25, 0)]),
      mush: geo('mushT', () => L.STOCK.mushroom({ size: 1.5, cap: '#ff6f6f' }).map((x) => x.translate(0, -0.25, 0))),
    };
  }
  const treasure = (kind, seed) => { const G = geos(); return L.collectible(G[kind], kind === 'acorn' ? { seed, glow: '#ffb347', glowK: 0.25 } : kind === 'berry' ? { seed, glow: '#ff6f8f', glowK: 0.3 } : { seed, glow: '#ff8f8f', size: 0.6, glowK: 0.3 }); };
  function log() { ready(); const m = mesh('logObst', () => L.STOCK.log({ len: 2.3, r: 0.28 })); const g = new T.Group(); g.add(m, K.blob(1.2, 0.2)); g.children[1].scale.set(1, 0.4, 1); g.userData.r = 0.85; g.userData.h = 0.6; g.userData.lie = true; return g; }

  /* the models of the forest, for anyone who wants one (and for looking at them) */
  const MAKERS = { deer, squirrel, hedgehog, rabbit, owl, frog, butterflies, dragonfly, treeHouse, picnic, stump };
  ((DU.rideScene = DU.rideScene || {}).forest = {}).make = (kind, opts) => (MAKERS[kind] ? MAKERS[kind](opts || {}) : null);

  /* ---------- the place ---------- */
  L.place('forest', {
    home: 100,
    seed: 5150,
    road: 'dirt',
    land: { ground: ['#9fd77f', '#86c96a'], verge: '#b4dc8e', roll: 1.2, width: 130 },
    base: { y: -1.5, color: '#86c26e' },
    backdrops: [{ kind: 'hills', dir: 10, span: 200, h: 90, color: '#7fb98a', haze: 0.45 }, { kind: 'trees', dir: -150, span: 140, h: 45, color: '#6aa87a', haze: 0.5 }],
    stretches: [
      { id: 'pines', name: 'שביל האורנים', sky: 'forest',
        path: [{ go: 60 }, { r: 130, turn: -25 }, { go: 50 }, { r: 100, turn: 35, mark: 'owl' }, { go: 60 }, { r: 140, turn: -15 }, { go: 30 }],
        land: { ground: ['#8fcf78', '#7cbf68'], roll: 1.6, slope: 0.04 },
        scatter: [
          { model: 'pine', opts: { h: 13, bare: 0.5 }, n: 120, lat: [6.5, 26], scale: [0.85, 1.25], near: true },
          { model: 'pine', opts: { h: 12, bare: 0.45 }, n: 140, lat: [26, 100], scale: [0.9, 1.4] },
          { model: 'fir', n: 30, lat: [12, 70] },
          { model: 'fern', n: 150, lat: [5, 26], clear: 5, scale: [0.9, 1.5] },
          { model: 'mushroom', opts: { cap: '#ff6f6f' }, n: 40, lat: [5, 16], clear: 5, scale: [0.8, 1.4] },
          { model: 'mushroom', opts: { cap: '#ffab5e', dot: '#fff3c4' }, n: 20, lat: [5, 16], clear: 5 },
          { model: 'stump', n: 12, lat: [6, 30] }, { model: 'rock', n: 16, lat: [6, 40], scale: [0.6, 1.3] },
        ],
        beats: ['acorns', 'squirrel', 'line', 'log', 'zig', 'mush', 'jumpstars', 'acorns', 'hedgehog', 'bigstar', 'berries'] },
      { id: 'stream', name: 'הנחל', sky: 'shade',
        path: [{ go: 50, mark: 'stones' }, { r: 110, turn: 25 }, { go: 30 }, { go: 18, road: 'bridge', mark: 'bridge' }, { go: 36 }, { go: 64, road: 'boardwalk', mark: 'boards' }, { r: 120, turn: -30, mark: 'bend' }, { go: 20 }],
        land: { ground: ['#86c873', '#74b765'], roll: 0.8 },
        fall: { kind: 'fireflies', n: 60 },
        scatter: [
          { model: 'broadleaf', opts: { h: 8 }, n: 110, lat: [7, 90], scale: [1, 1.5] },
          { model: 'pine', opts: { h: 12, bare: 0.5 }, n: 40, lat: [20, 90] },
          { model: 'reed', n: 90, lat: [5, 40], where: 'shore', clear: 5 },
          { model: 'bush', n: 50, lat: [6.5, 40] }, { model: 'fern', n: 70, lat: [5, 22], clear: 5 },
          { model: 'flowers', opts: { cols: ['#ffffff', '#b79cff', '#7fd0ff'] }, n: 50, lat: [5, 20], clear: 5 },
        ],
        beats: ['berries', 'puddle', 'line', 'hedgehog', 'heart', 'acorns', 'zig', 'gem', 'log'] },
      { id: 'hill', name: 'הגבעה', sky: 'meadow',
        path: [{ go: 30 }, { go: 120, rise: 12, mark: 'climb' }, { go: 26, mark: 'top' }, { r: 120, turn: 45, rise: -6, mark: 'down' }, { r: 120, turn: -55, rise: -6 }, { go: 40 }],
        land: { ground: ['#a7db84', '#94cf75'], roll: 2.2, slope: 0.05 },
        fall: { kind: 'leaves', n: 50, colors: ['#ffd36a', '#f5b44a', '#c9e06a'] },
        scatter: [
          { model: 'birch', opts: { h: 9 }, n: 150, lat: [6.5, 80], scale: [0.9, 1.3] },
          { model: 'broadleaf', n: 30, lat: [25, 90], scale: [1, 1.4] },
          { model: 'flowers', n: 150, lat: [5, 32], clear: 5 },
          { model: 'grass', n: 260, lat: [4.9, 40], clear: 4.9, scale: [1, 1.6] },
          { model: 'bush', opts: { cols: ['#7ccb6a', '#93d472', '#63b96b'] }, n: 30, lat: [7, 40] },
        ],
        beats: ['acorns', 'log', 'jumpstars', 'squirrel', 'mush', 'zig', 'bigstar', 'berries', 'line', 'hedgehog'] },
      { id: 'clearing', name: 'הקרחת', sky: 'meadow',
        path: [{ go: 110 }],
        land: { ground: ['#b2e08a', '#a2d67c'], roll: 0.5 },
        fall: { kind: 'petals', n: 60, colors: ['#ffffff', '#fff3a0', '#ffc1dd'] },
        scatter: [
          { model: 'flowers', n: 200, lat: [5, 40], clear: 5 }, { model: 'grass', n: 120, lat: [5, 40], clear: 5 },
          { model: 'pine', opts: { h: 13 }, n: 50, lat: [34, 100], scale: [1, 1.4] }, { model: 'broadleaf', n: 14, lat: [26, 60], scale: [1.1, 1.5] },
        ],
        beats: ['line', 'heart'] },
    ],
    water: [{ kind: 'stream', pts: [['stream-30', -42], ['stream+8', -16], ['bridge-25', -10.5], ['bridge+9', 0], ['bridge+40', 11], ['boards+30', 9.8], ['boards+70', 12], ['bend+50', 30], ['bend+90', 62]], w: 4.6, drop: 1.3 }],
    things: [
      { model: () => L.gate({ text: 'ליער', size: 1.0 }), s: 'start+10', gate: true },
      { model: () => L.signPost('לקרחת', { size: 0.42 }), s: 'clearing+6', lat: -6.2, face: 'back' },
      { model: stump, s: 'owl+8', lat: -7.4, pad: 2 },
      { model: treeHouse, s: 'end-24', lat: 15, face: 'road', pad: 7 },
      { model: picnic, s: 'end-30', lat: -9.5, face: 'road', turn: 20, pad: 3 },
    ],
    actors: [
      { make: () => owl({}), s: 'owl+8', lat: -7.4, y: 1.32, range: 120 },
      { make: () => deer({ seed: 1 }), s: 'pines+45', lat: 11, face: 'away', turn: 40 },
      { make: () => deer({ seed: 2 }), s: 'pines+200', lat: -12.5, face: 'along', turn: -30 },
      { make: () => deer({ seed: 3, fawn: true }), s: 'pines+204', lat: -14.5, face: 'road' },
      { make: () => deer({ seed: 4 }), s: 'stream+22', lat: 10, face: 'back', turn: 60 },
      { make: () => deer({ seed: 5 }), s: 'hill+60', lat: -12, face: 'along', turn: 30 },
      { make: () => deer({ seed: 6 }), s: 'down+40', lat: 13, face: 'road', turn: -50 },
      { make: () => dragonfly({ seed: 1 }), s: 'bridge-24', lat: -9, y: 0, range: 90, look: false },
      { make: () => dragonfly({ seed: 2, col: '#7f8cff' }), s: 'bridge+22', lat: 7, y: 0, range: 90 },
      { make: () => dragonfly({ seed: 3, col: '#ff7fb0' }), s: 'boards+30', lat: 9.5, y: 0, range: 90 },
      { make: () => butterflies({ seed: 1 }), s: 'climb+30', lat: 7.5, range: 100 },
      { make: () => butterflies({ seed: 2 }), s: 'top+10', lat: -8, range: 100 },
      { make: () => butterflies({ seed: 3 }), s: 'down+90', lat: 8, range: 100 },
      { make: () => butterflies({ seed: 4, n: 5 }), s: 'end-45', lat: -7, range: 100 },
      { make: () => butterflies({ seed: 5 }), s: 'end-16', lat: 9, range: 100 },
      { make: () => rabbit({ seed: 1 }), s: 'top+30', lat: 8.5, face: 'road' },
      { make: () => rabbit({ seed: 2, col: '#d8cdc4' }), s: 'top+33', lat: 10, face: 'road', turn: 30 },
      // the animals waiting in the clearing: they hop with her friends when she arrives. They stand at the edges of the
      // road, out of her way, close enough to be in the last picture (the camera looks back from beyond the end, and
      // only what is near the middle of its view shows)
      { make: () => deer({ seed: 7, alert: true }), s: 'end-12', lat: -3.5, face: 'back', turn: -20, cheer: true },
      { make: () => deer({ seed: 8, fawn: true, alert: true }), s: 'end-6', lat: -3.6, face: 'back', turn: -30, cheer: true },
      { make: () => rabbit({ seed: 3 }), s: 'end-5', lat: 3.4, face: 'back', turn: 30, cheer: true },
      { make: () => rabbit({ seed: 4, col: '#d8cdc4' }), s: 'end-13', lat: 3.5, face: 'back', turn: 20, cheer: true },
      { make: () => hedgehog({ seed: 5 }), s: 'end-6.5', lat: -4.6, face: 'back', turn: -25, cheer: true },
      { make: () => deer({ seed: 9, alert: true }), s: 'end-15', lat: 4.2, face: 'back', turn: 25, cheer: true },
      { make: () => squirrel({ seed: 6 }), s: 'end-28', lat: -9.2, y: 0.02, face: 'road', cheer: true },
      { make: () => owl({}), s: 'end-24', lat: 12.6, y: 3.45, face: 'road', range: 140 },
    ],
    beats: {
      acorns(s, h) { const l = h.kit.lane(); for (let i = 0; i < 5; i++) h.treasure(treasure('acorn', i), s + 3 + i * 3, l); },
      berries(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(treasure('berry', 1), s + 13, h.kit.other(l), 'heart'); },
      mush(s, h) { h.kit.line(s + 2, 3, 0); h.treasure(treasure('mush', 2), s + 11, h.kit.lane(), 'gem'); },
      log(s, h) { const l = h.kit.lane(); h.obstacle(log(), s + 11, l, 'log'); h.kit.arc(s + 11, l); h.kit.line(s + 2, 2, l); h.hint(s + 1, 'jump'); },
      squirrel(s, h) { const sd = h.kit.side(); h.crosser(squirrel({ mode: 'sit', seed: s | 0 }), s + 13, sd, { speed: 2.4, sorry: 'אופס! סליחה, סנאי!' }); h.kit.line(s + 3, 3, 0); },
      hedgehog(s, h) { const sd = h.kit.side(); h.crosser(hedgehog({ mode: 'sit', seed: s | 0 }), s + 14, sd, { speed: 1.5, sorry: 'אופס! סליחה, קיפוד!' }); h.kit.line(s + 3, 3, -sd * 1.75); },
    },
    /* the usual level, and the bell glows before the deer */
    level(api, h) {
      const items = h.fill();
      ['pines+30', 'pines+185', 'hill+45'].forEach((p) => h.hint(h.pos(p), 'bell'));
      return items;
    },
    /* the stream's stones, lily pads and frogs; light falling between the pines */
    build(kit) {
      const { T: T3, K: K3 } = kit, r = kit.rnd;
      ready();
      // stepping stones across the stream, and frogs on them and on lily pads
      // (where the stream runs close beside the path, just before the bridge, so she sees them)
      const stones = kit.pos('bridge') - 20;
      const stone = P.ico('#c9c4bb', 0, 0, 0, 1, 1, 1, 0);
      [-6.4, -7.9, -9.4, -10.9, -12.4].forEach((lat, i) => {
        const q = kit.at(stones + (i % 2 ? 0.5 : -0.4), lat), w = kit.waterAt(q.x, q.z), y = w ? w.level : kit.groundAt(q.x, q.z);
        kit.stamp(stone, q.x, y - 0.05, q.z, r() * 6, 0.55 + r() * 0.15, 0.22, 0.48, stones);
      });
      const frogAt = (s, lat, o, turn, y) => kit.actor({ make: () => frog(o), s, lat, float: true, y: y || 0.02, range: 90, turn });
      frogAt(stones + 0.5, -7.9, { seed: 1, pad: false }, 20, 0.16); // (on the stones)
      frogAt(stones - 0.4, -10.9, { seed: 2, pad: false }, -25, 0.16);
      frogAt(kit.pos('bridge') + 30, 9.5, { seed: 3 }, 10);
      frogAt(kit.pos('boards') + 46, 10.4, { seed: 4 }, -35);
      // lily pads along the slow water by the boardwalk
      for (let i = 0; i < 14; i++) {
        const s = kit.pos('boards') + 4 + r() * 60, lat = 9.6 + (r() - 0.5) * 3.2, q = kit.at(s, lat), w = kit.waterAt(q.x, q.z);
        if (!w || w.edge > -0.6) continue;
        kit.stamp(geo('pad', () => [K3.g(new T3.CylinderGeometry(0.36, 0.36, 0.02, 10, 1, false, 0.3, TAU - 0.6), '#5fb56a')]), q.x, w.level + 0.015, q.z, r() * TAU, 0.8 + r() * 0.6, 1, 0.8 + r() * 0.6, s);
        if (r() < 0.4) kit.stamp(geo('lily', () => [P.ball('#ffd9ea', 0, 0.04, 0, 0.09, 0.05, 0.09, 6, 3), P.ball('#ffe680', 0, 0.07, 0, 0.035, 0.02, 0.035, 5, 3)]), q.x + 0.1, w.level, q.z, 0, 1, 1, 1, s);
      }
      // light between the pines: soft slanting shafts (one see-through mesh, faded at its sides and at the ground)
      const pos = [], col = [], s0 = kit.pos('pines') + 20, s1 = kit.pos('stream') - 10;
      const sun = new T3.Vector3(0.52, 0.74, 0.43).normalize();
      for (let i = 0; i < 26; i++) {
        const s = s0 + r() * (s1 - s0), lat = (r() < 0.5 ? -1 : 1) * (7 + r() * 22), q = kit.at(s, lat), y0 = kit.groundAt(q.x, q.z) - 0.2, H = 11 + r() * 5, w = 0.9 + r() * 1.4;
        const tx = -sun.x / sun.y * H, tz = -sun.z / sun.y * H, ax = Math.cos(i), az = Math.sin(i); // the top leans away from the sun
        const A = [q.x - ax * w, y0, q.z - az * w], B = [q.x + ax * w, y0, q.z + az * w], M0 = [q.x, y0, q.z];
        const top = (p) => [p[0] - tx * 0.35 + (p[0] - q.x) * 0.6, y0 + H, p[2] - tz * 0.35 + (p[2] - q.z) * 0.6];
        const At = top(A), Bt = top(B), Mt = top(M0), a = 0.22 + r() * 0.12, c0 = [1, 0.97, 0.82, 0], cm = [1, 0.97, 0.82, a * 0.25], ct = [1, 0.97, 0.82, a];
        // two strips: edge → middle → edge (the middle bright, more so high up)
        [[A, M0, Mt, At, c0, cm, ct, c0], [M0, B, Bt, Mt, cm, c0, c0, ct]].forEach(([p0, p1, p2, p3, k0, k1, k2, k3]) => { pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); col.push(...k0, ...k1, ...k2, ...k0, ...k2, ...k3); });
      }
      const gShaft = kit.ownG(new T3.BufferGeometry());
      gShaft.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
      gShaft.setAttribute('color', new T3.Float32BufferAttribute(col, 4));
      gShaft.computeVertexNormals(); gShaft.computeBoundingSphere();
      const shafts = new T3.Mesh(gShaft, kit.own(new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T3.DoubleSide })));
      shafts.renderOrder = 2; shafts.name = 'forest-light';
      kit.add(shafts, (s0 + s1) / 2);
      kit.info.shafts = 26;
    },
    scenery(api) {
      api.std.arch(api); api.std.friends(api);
      // the animals of the clearing hop with her friends when she arrives
      ((api.world && api.world.actors) || []).forEach((a, i) => { if (a.def.cheer) api.friends.push({ obj: a.obj, ph: i * 0.9 }); });
    },
    /* she rang: if the deer answered, a happy little trill of birds as well */
    bell(api, k) { if (k) [1568, 1760, 2093].forEach((f, i) => api.tone(f, { at: 0.35 + i * 0.07, dur: 0.07, type: 'sine', vol: 0.05, slide: f * 1.15 })); },
    texts: { start: 'רוכבים ליער!', arrive: 'הגעת ליער!', row: 'הגעת ליער', arch: 'ברוכה הבאה ליער!', archBack: 'כל הכבוד!' },
    icon,
    /* arriving: birdsong, then a chime */
    sound(api) {
      [[2093, 2637], [2349, 1976], [2637, 3136], [1976, 2349], [2349, 2794]].forEach(([a, b], i) => api.tone(a, { at: i * 0.13, dur: 0.08, type: 'sine', vol: 0.07, slide: b }));
      [1047, 1319, 1568, 2093].forEach((f, i) => api.tone(f, { at: 0.75 + i * 0.12, dur: 0.32, type: 'triangle', vol: 0.08 }));
    },
  });
})();
