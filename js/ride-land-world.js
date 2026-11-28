/* ride-land-world.js — the world of a place on a generated way: DU.rideLand.build(scene, data, opts) → world.
   Needs THREE, ride-kit.js, ride-land.js, ride-land-models.js (and ride-world.js + ride-data.js for a way that starts at
   home). data = DU.rideLand.route(spec); everything it builds comes from that spec (the API is at the top of ride-land.js).

   What it makes, stretch by stretch of the way:
     the ground     a grid of 4 m that follows the road: flat beside it, then rising or falling (land.slope), rolling
                    (land.roll), sinking at the edge of the land (land.width) to the far ground, a wide disc under
                    everything (spec.base; { water: true } makes it a sea)
     the road       its surface (asphalt with a bike lane, dirt, boardwalk, cobbles, a wall top with parapets, a bridge)
     water          streams and rivers carved into the ground along a line, ponds; the water glints and flows
     sky            dome, sun, fog and light per stretch (DU.rideLand.SKY), blended over 50 m where stretches meet
     backdrops      mountain ranges, single peaks, hills, a tree line, a city skyline, far away and fog-free
     scatter        many copies of a model by rule, instanced per 120 m of the way, never in the corridor of the road
     things         single landmarks, gates to ride through (they flash and give stars), clearings around them
     actors         living models: moved and shown only near her, they answer her bell (world.hello)
     fall           petals, leaves, snow or fireflies around the camera
   Everything is merged or instanced per 120 m of the way, and what lies beyond the fog is not drawn.

   world = { group, sunDir, info, ready, update(dt, t, camera, s), dispose(), gates: [{ s, obj, stars }], hello(s),
             heightAt(s), at(s, lat, up, out), groundAt(x, z), parkOk (only with home), city (only with home) }

   spec.build(kit): a place's own scenery, run once while the world is built (after things and actors, before the
   scatter is planted, so pads it adds are kept clear). It may return { update(dt, t, s, camera), dispose() }.
     kit = { T, K, L, data, spec, low, HALF, CLEAR, C (hex → [r,g,b]), mix, rnd, root, info (merged into world.info),
             pos(name) → metres, at(s, lat, up) → { x, y, z, tx, tz, nx, nz, ry }, roadY(s), groundAt(x, z),
             distAt(x, z) → { s, lat, d } (the nearest point of the way), waterAt(x, z), kindAt(s) (the road there),
             stamp(geom, x, y, z, ry, sx, sy, sz, s, mat, tint)  merge a painted geometry into the mesh of the way near s
                                                                (the cheapest way to put down many still things)
             stampAt(geom, s, lat, y, ry, scale, mat, tint)      the same, standing on the ground (or the road) at s, lat
             thing(def), actor(def), scatter(rule)               as in the spec
             add(obj, s, update)                                 any Object3D of its own, hidden beyond the fog
             paint(s0, s1, lat0, lat1, colour, up)               a flat strip on the ground (a runway's stripes, a bed)
             own(material), ownG(geometry)                       freed with the world }
     mat: 'lam' (lit by the sun, the default), 'lit' (glowing: ignores the light), or a material of the place's own.

   On a way that starts at home the real city is built up to a line across her street (DU.rideWorld.home), its sky is
   replaced by ours (in the same colours), and it is switched off once it is behind the fog. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = (DU.rideLand = DU.rideLand || {});
  const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  L.CHUNK = 120; // metres of the way in one merged piece
  L.CELL = 4;    // the ground grid

  /* ---------- skies: the dome from the top down, the fog, the light, the sun (el: degrees up; az: degrees from the way
     ahead, left out = where the sun stands over her street) ---------- */
  L.SKY = {
    day:     { top: '#58b0ff', mid: '#a9dcff', hor: '#e6f5ff', fog: '#d9eeff', near: 85, far: 430, hemi: '#ffffff', ground: '#f6eee2', hemiK: 0.78, sun: '#fff3d6', sunK: 0.36, el: 47.6, glow: '#fff8e0', glowK: 0, cloud: '#ffffff', clouds: 1 },
    forest:  { top: '#5aaeff', mid: '#b2e0ff', hor: '#eaf7e6', fog: '#d6ecd2', near: 45, far: 250, hemi: '#fffbea', ground: '#cfe6b0', hemiK: 0.84, sun: '#fff0cc', sunK: 0.42, el: 52, glow: '#fff6d8', glowK: 0.15, cloud: '#ffffff', clouds: 1 },
    shade:   { top: '#69b6f0', mid: '#bde3ea', hor: '#dff0da', fog: '#c8e2c8', near: 24, far: 175, hemi: '#f0fbf4', ground: '#a6cf96', hemiK: 0.76, sun: '#fff0c4', sunK: 0.3, el: 56, glow: '#fff6d8', glowK: 0.1, cloud: '#ffffff', clouds: 0.6 },
    meadow:  { top: '#4fa8ff', mid: '#a6dbff', hor: '#f0faff', fog: '#e2f3ff', near: 110, far: 560, hemi: '#ffffff', ground: '#eaf2d8', hemiK: 0.8, sun: '#fff3d6', sunK: 0.44, el: 50, glow: '#fff8e0', glowK: 0.2, cloud: '#ffffff', clouds: 1 },
    sea:     { top: '#3f9cff', mid: '#98d4ff', hor: '#effaff', fog: '#dcf2ff', near: 150, far: 780, hemi: '#ffffff', ground: '#f2ecda', hemiK: 0.82, sun: '#fff4dc', sunK: 0.42, el: 55, glow: '#fff8e0', glowK: 0.25, cloud: '#ffffff', clouds: 1 },
    mist:    { top: '#7db4ee', mid: '#c4dcf1', hor: '#edf2f6', fog: '#e3eaf1', near: 50, far: 300, hemi: '#ffffff', ground: '#e4eae4', hemiK: 0.86, sun: '#fff6e2', sunK: 0.3, el: 40, glow: '#fff8ec', glowK: 0.2, cloud: '#ffffff', clouds: 0.7 },
    evening: { top: '#7a8fe8', mid: '#f2b6d8', hor: '#ffe0bc', fog: '#ffd8cc', near: 100, far: 520, hemi: '#fff0ea', ground: '#ffdfe2', hemiK: 0.9, sun: '#ffc08a', sunK: 0.48, el: 12, glow: '#ffcf80', glowK: 0.85, cloud: '#fff2ec', clouds: 0.8 },
  };
  const SKY_COLS = ['top', 'mid', 'hor', 'fog', 'hemi', 'ground', 'sun', 'glow', 'cloud'], SKY_NUMS = ['near', 'far', 'hemiK', 'sunK', 'el', 'az', 'glowK', 'clouds'];
  /* a sky by name or { base: name, …changes } → a full row */
  L.sky = function (v) {
    if (!v) return Object.assign({}, L.SKY.day);
    if (typeof v === 'string') return Object.assign({}, L.SKY[v] || L.SKY.day);
    return Object.assign({}, L.SKY[v.base] || L.SKY.day, v);
  };

  /* ---------- the road surfaces (a stretch or a piece of the way says road: 'dirt' or { kind: 'dirt', …options }) ---------- */
  L.ROAD = {
    asphalt:   { col: '#6b7384', col2: '#636b7b', lane: '#86cf9c', line: '#f7f3ea', kerb: '#dcd4c6' },
    dirt:      { col: '#dcbc8f', col2: '#d3b183', rut: '#c4a073', fringe: null, pebbles: true },
    boardwalk: { col: '#c99d6c', col2: '#b88b5c', beam: '#8f6a48', rail: '#a97d55', h: 0.5 },
    cobbles:   { col: '#cfc3ae', col2: '#bcb09a', col3: '#d9cfbc', kerb: '#b0a58f' },
    wall:      { col: '#d2c3a2', col2: '#c4b391', side: '#c2b08c', top: '#d9cbab', parapet: 1.05, merlon: true, deep: 14, drop: 3.5 },
    bridge:    { col: '#c99d6c', col2: '#b88b5c', beam: '#8f6a48', rail: '#a97d55', style: 'wood', h: 0.8 },
  };
  const RAISED = { boardwalk: 1, bridge: 1, wall: 1 };
  const roadCache = new Map();
  function roadDef(v) {
    if (roadCache.has(v)) return roadCache.get(v);
    const o = typeof v === 'string' ? { kind: v } : Object.assign({}, v);
    const r = Object.assign({}, L.ROAD[o.kind] || L.ROAD.asphalt, o.kind === 'bridge' && o.style === 'stone' ? { col: '#ddd2bb', col2: '#d0c4aa' } : {}, o);
    if (!L.ROAD[r.kind]) r.kind = 'asphalt';
    roadCache.set(v, r);
    return r;
  }

  L.build = function (scene, data, opts) {
    opts = opts || {};
    const T = window.THREE, K = DU.rideKit;
    const t0 = performance.now();
    const low = opts.quality === 'low';
    const land = data.land, spec = land.spec, HALF = land.half, Lw = data.length, ZONES = land.zones;
    const homeS = land.home || 0, CELL = low ? 5 : L.CELL, CHUNK = L.CHUNK;
    const P = K.path(data);
    const root = new T.Group();
    root.name = 'rideLand';
    scene.add(root);
    const owned = { geoms: [], mats: [], texs: [] };
    const own = (m) => { owned.mats.push(m); if (m.map) owned.texs.push(m.map); return m; };
    const ownG = (g) => { owned.geoms.push(g); return g; };
    const pos = (v) => L.pos(data, v);

    /* ---------- colours ---------- */
    const cc = {};
    const C = (hex) => cc[hex] || (cc[hex] = (() => { const c = new T.Color(hex); return [c.r, c.g, c.b]; })());
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const shade = (a, f) => [a[0] * f, a[1] * f, a[2] * f];

    /* ---------- noise (seeded, smooth, about −1…1) ---------- */
    const SEED = (spec.seed || 4242) | 0;
    const hash2 = (ix, iz, k) => { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(SEED + (k || 0), 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    function vnoise(x, z, k) {
      const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
      return lerp(lerp(hash2(ix, iz, k), hash2(ix + 1, iz, k), ux), lerp(hash2(ix, iz + 1, k), hash2(ix + 1, iz + 1, k), ux), uz) * 2 - 1;
    }
    const noise = (x, z, k) => vnoise(x / 38, z / 38, k) * 0.68 + vnoise(x / 13 + 31, z / 13 - 17, (k || 0) + 7) * 0.32;

    /* ---------- the home city: her real street up to a line across it ---------- */
    let hm = null, city = null, line = null;
    if (homeS > 0 && DU.rideWorld && DU.rideWorld.home) {
      hm = DU.rideWorld.home(scene, opts, { upTo: homeS });
      city = hm.city;
      if (city.sky) city.sky.visible = false; // our own sky takes over from the start, in the same colours
      const q = P.at(homeS);
      line = { x: q.x, z: q.z, tx: q.tx, tz: q.tz };
    }
    const ahead = (x, z) => (line ? (x - line.x) * line.tx + (z - line.z) * line.tz : 1e9); // metres beyond the line

    /* ---------- light and fog ---------- */
    let hemi, sun;
    const prevFog = scene.fog, prevBg = scene.background;
    if (hm) { hemi = hm.hemi; sun = hm.sun; }
    else {
      hemi = new T.HemisphereLight('#ffffff', '#f6eee2', 0.78);
      sun = new T.DirectionalLight('#fff3d6', 0.36);
      scene.fog = new T.Fog('#d9eeff', 85, 430);
      scene.background = new T.Color('#d9eeff');
    }
    root.add(hemi, sun); if (sun.target) root.add(sun.target); // (the lights of a hidden group go out: they live with us)
    if (!scene.fog) scene.fog = new T.Fog('#d9eeff', 85, 430);
    if (!scene.background || !scene.background.isColor) scene.background = new T.Color('#d9eeff');
    const CITY_DIR = hm ? hm.light.dir.clone() : new T.Vector3(0.52, 0.74, 0.43).normalize();
    const CITY_AZ = Math.atan2(CITY_DIR.x, CITY_DIR.z);
    const sunDir = CITY_DIR.clone();
    const q0 = P.at(homeS), q1 = P.at(Lw), HEADING = Math.atan2(q1.x - q0.x, q1.z - q0.z); // the general way she rides

    /* ---------- the way, sampled every 2 m (beyond both ends it goes on straight and level) ---------- */
    const S0 = hm ? homeS : -80, S1 = Lw + 110, NS = Math.ceil((S1 - S0) / 2) + 1;
    const SX = new Float32Array(NS), SZ = new Float32Array(NS), SY = new Float32Array(NS), STX = new Float32Array(NS), STZ = new Float32Array(NS);
    const tq = {};
    for (let i = 0; i < NS; i++) { P.at(S0 + i * 2, tq); SX[i] = tq.x; SZ[i] = tq.z; SY[i] = tq.y; STX[i] = tq.tx; STZ[i] = tq.tz; }
    const sIdx = (s) => clamp(Math.round((s - S0) / 2), 0, NS - 1);
    const roadY = (s) => { const f = clamp((s - S0) / 2, 0, NS - 1), i = Math.min(NS - 2, Math.floor(f)); return SY[i] + (SY[i + 1] - SY[i]) * (f - i); };
    const RL = land.road;
    const kindAt = (s) => roadDef(RL[clamp(Math.floor(s - homeS), 0, RL.length - 1)]);
    /* a point s metres along, lat to the right, up above the road → { x, y, z, tx, tz, nx, nz, ry } */
    function at(s, lat, up, out) {
      out = out || {};
      P.at(s, tq);
      out.s = s; out.x = tq.x + tq.nx * (lat || 0); out.z = tq.z + tq.nz * (lat || 0); out.y = tq.y + (up || 0);
      out.tx = tq.tx; out.tz = tq.tz; out.nx = tq.nx; out.nz = tq.nz; out.ry = Math.atan2(tq.tx, tq.tz);
      return out;
    }

    /* ---------- the stretches: land, sky and their blend where two meet ---------- */
    const zoneOf = (s) => { let i = 0; while (i < ZONES.length - 1 && s >= ZONES[i + 1].s0) i++; return i; };
    const BLEND = 50;
    const LAND0 = { ground: ['#9fd77f', '#8ccb6c'], verge: null, slope: 0, roll: 0, reach: 60, bank: 1.6, width: 140, earth: '#c9a77e', sand: '#ecdcae', bed: '#b8a98a' };
    const landOf = (z) => {
      const d = Object.assign({}, LAND0, spec.land || {}, z.def.land || {});
      const side = (o) => ({ slope: o && o.slope !== undefined ? o.slope : d.slope, roll: o && o.roll !== undefined ? o.roll : d.roll, reach: o && o.reach !== undefined ? o.reach : d.reach, width: o && o.width !== undefined ? o.width : d.width });
      return { gA: C(d.ground[0]), gB: C(d.ground[1] || d.ground[0]), verge: C(d.verge || d.ground[0]), earth: C(d.earth), sand: C(d.sand), bed: C(d.bed), bank: d.bank, width: d.width, L: side(d.left), R: side(d.right) };
    };
    const LANDS = ZONES.map(landOf);
    /* zone i, the next one, and how far over to it at s (for anything that blends) */
    function blendAt(s) {
      const i = zoneOf(s), z = ZONES[i];
      if (i > 0 && s < z.s0 + BLEND / 2) return [i - 1, i, smooth((s - (z.s0 - BLEND / 2)) / BLEND)];
      if (i < ZONES.length - 1 && s > z.s1 - BLEND / 2) return [i, i + 1, smooth((s - (z.s1 - BLEND / 2)) / BLEND)];
      return [i, i, 0];
    }
    /* per sample: the land around it */
    const LP = { slL: new Float32Array(NS), slR: new Float32Array(NS), roL: new Float32Array(NS), roR: new Float32Array(NS), reL: new Float32Array(NS), reR: new Float32Array(NS), bank: new Float32Array(NS), wiL: new Float32Array(NS), wiR: new Float32Array(NS), col: [] };
    let WMAX = 0;
    for (let i = 0; i < NS; i++) {
      const [a, b, t] = blendAt(S0 + i * 2), A = LANDS[a], B = LANDS[b];
      LP.slL[i] = lerp(A.L.slope, B.L.slope, t); LP.slR[i] = lerp(A.R.slope, B.R.slope, t);
      LP.roL[i] = lerp(A.L.roll, B.L.roll, t); LP.roR[i] = lerp(A.R.roll, B.R.roll, t);
      LP.reL[i] = lerp(A.L.reach, B.L.reach, t); LP.reR[i] = lerp(A.R.reach, B.R.reach, t);
      LP.bank[i] = lerp(A.bank, B.bank, t); LP.wiL[i] = lerp(A.L.width, B.L.width, t); LP.wiR[i] = lerp(A.R.width, B.R.width, t);
      LP.col[i] = { gA: mix(A.gA, B.gA, t), gB: mix(A.gB, B.gB, t), verge: mix(A.verge, B.verge, t), earth: mix(A.earth, B.earth, t), sand: mix(A.sand, B.sand, t), bed: mix(A.bed, B.bed, t) };
      WMAX = Math.max(WMAX, LP.wiL[i], LP.wiR[i]);
    }
    const widAt = (s, lat) => { const i = sIdx(s); return lat < 0 ? LP.wiL[i] : LP.wiR[i]; }; // how far the land reaches on that side
    const base = Object.assign({ y: hm ? -1 : -1.5, color: null, water: false }, spec.base || {});
    const BASE_Y = base.y;

    /* ---------- water: lines (stream, river) and ponds ---------- */
    const waters = [];
    (spec.water || []).forEach((w, wi) => {
      if (w.kind === 'pond') {
        const s = pos(w.s), c = at(s, w.lat || 0, 0, {}), r = w.r || 8;
        waters.push({ kind: 'pond', x: c.x, z: c.z, rx: w.rx || r, rz: w.rz || r * 0.78, rot: c.ry + (w.turn || 0) * RAD, level: w.y !== undefined ? w.y : roadY(s) - (w.drop === undefined ? 0.7 : w.drop), depth: w.depth || 1.1, bank: w.bank || 3, def: w, s });
      } else {
        // the line, resampled every 2 m through its points (given as [where, lat] or [where, lat, level])
        const pts = (w.pts || []).map((p) => { const s = pos(p[0]), q = at(s, p[1] || 0, 0, {}); return [q.x, q.z, p[2] !== undefined ? p[2] : roadY(s) - (w.drop === undefined ? 1.3 : w.drop), s]; });
        if (pts.length < 2) return;
        const cr = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal');
        const len = cr.getLength(), n = Math.max(2, Math.ceil(len / 2)), line2 = [];
        for (let i = 0; i <= n; i++) { const v = cr.getPointAt(i / n); line2.push([v.x, v.z, v.y]); }
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        line2.forEach((p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
        const hw = (w.w || 5) / 2, bank = w.bank || 3.2;
        waters.push({ kind: 'line', pts: line2, hw, bank, depth: w.depth || 1.0, box: [x0 - hw - bank, z0 - hw - bank, x1 + hw + bank, z1 + hw + bank], flow: w.flow === undefined ? 0.5 : w.flow, def: w, i: wi });
      }
    });
    /* how a point stands to the water: → { d (metres from its middle, relative: ≤ 1 = in it), level, w } or null */
    const wq = { d: 0, level: 0, w: null, edge: 0 };
    function waterAt(x, z) {
      let best = null;
      for (let k = 0; k < waters.length; k++) {
        const w = waters[k];
        if (w.kind === 'pond') {
          const dx = x - w.x, dz = z - w.z, c = Math.cos(w.rot), s = Math.sin(w.rot), u = dx * c - dz * s, v = dx * s + dz * c;
          const e = Math.hypot(u / w.rx, v / w.rz), r = Math.min(w.rx, w.rz), dm = (e - 1) * r; // metres outside the rim (−: inside)
          if (dm > w.bank) continue;
          if (!best || dm < best.edge) best = { edge: dm, level: w.level, w, depth: w.depth, bank: w.bank, hw: r };
        } else {
          if (x < w.box[0] || x > w.box[2] || z < w.box[1] || z > w.box[3]) continue;
          const p = w.pts;
          let bd = 1e18, bl = 0;
          for (let i = 0; i + 1 < p.length; i++) {
            const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
            const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), ex = ax + dx * t - x, ez = az + dz * t - z, d2 = ex * ex + ez * ez;
            if (d2 < bd) { bd = d2; bl = p[i][2] + (p[i + 1][2] - p[i][2]) * t; }
          }
          const dm = Math.sqrt(bd) - w.hw;
          if (dm > w.bank) continue;
          if (!best || dm < best.edge) best = { edge: dm, level: bl, w, depth: w.depth, bank: w.bank, hw: w.hw };
        }
      }
      return best;
    }

    /* ---------- patches: parts of the ground painted (and levelled) otherwise: fields, a beach, a runway ---------- */
    const patches = (spec.patches || []).map((p) => ({ s0: pos(p.s[0]), s1: pos(p.s[1]), l0: Math.min(p.lat[0], p.lat[1]), l1: Math.max(p.lat[0], p.lat[1]), cA: C(p.color || (p.colors && p.colors[0]) || '#e9d27a'), cB: C((p.colors && p.colors[1]) || p.color || '#e9d27a'), flat: p.flat, y: p.y || 0, edge: p.edge === undefined ? 2 : p.edge, k: p.stripes || 0 }));

    /* ---------- the distance from the way: for every point of the ground grid, the nearest point of the way ---------- */
    let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9;
    for (let i = 0; i < NS; i++) { bx0 = Math.min(bx0, SX[i]); bx1 = Math.max(bx1, SX[i]); bz0 = Math.min(bz0, SZ[i]); bz1 = Math.max(bz1, SZ[i]); }
    const GX0 = Math.floor((bx0 - WMAX - CELL) / CELL) * CELL, GZ0 = Math.floor((bz0 - WMAX - CELL) / CELL) * CELL;
    const NX = Math.ceil((bx1 + WMAX + CELL - GX0) / CELL) + 1, NZ = Math.ceil((bz1 + WMAX + CELL - GZ0) / CELL) + 1, NV = NX * NZ;
    const DD = new Float32Array(NV).fill(1e12), DS = new Float32Array(NV), DL = new Float32Array(NV);
    for (let i = 0; i + 2 < NS; i += 2) {
      const ax = SX[i], az = SZ[i], dx = SX[i + 2] - ax, dz = SZ[i + 2] - az, l2 = dx * dx + dz * dz || 1, ln = Math.sqrt(l2), nx = -dz / ln, nz = dx / ln, sa = S0 + i * 2;
      const R2 = (WMAX + CELL) * (WMAX + CELL);
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - WMAX - CELL - GX0) / CELL)), i1 = Math.min(NX - 1, Math.ceil((Math.max(ax, ax + dx) + WMAX + CELL - GX0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, az + dz) - WMAX - CELL - GZ0) / CELL)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(az, az + dz) + WMAX + CELL - GZ0) / CELL));
      for (let j = j0; j <= j1; j++) {
        const z = GZ0 + j * CELL;
        for (let ii = i0; ii <= i1; ii++) {
          const x = GX0 + ii * CELL, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), px = ax + dx * t, pz = az + dz * t, ex = x - px, ez = z - pz, d2 = ex * ex + ez * ez;
          const v = j * NX + ii;
          if (d2 < DD[v] && d2 < R2) { DD[v] = d2; DS[v] = sa + t * 4; DL[v] = ex * nx + ez * nz; }
        }
      }
    }
    for (let v = 0; v < NV; v++) DD[v] = DD[v] > 1e11 ? 1e6 : Math.sqrt(DD[v]);

    /* ---------- the height of the ground ---------- */
    const SINK = 0.05; // the ground under a road that lies on it
    function sinkOf(R) { return R.kind === 'boardwalk' ? R.h : R.kind === 'bridge' ? R.h + 0.4 : R.kind === 'wall' ? 0.3 : SINK; }
    const HV = new Float32Array(NV), WET = new Float32Array(NV); // the height, and how deep under water (− = dry)
    const hq = { wet: -9, wl: 0 };
    /* the ground at x, z with its nearest point of the way (s, lat, d) */
    function groundH(x, z, s, lat, d, out) {
      const i = sIdx(s), al = Math.abs(lat), right = lat >= 0, ry = roadY(s), R = kindAt(s);
      // flat beside the road (the grid is coarse: a bank that rose nearer would poke through it); beside a wall the
      // ground falls away at once, `drop` metres down
      const verge = R.kind === 'wall' ? HALF + 0.65 : HALF + LP.bank[i] + CELL * 0.9;
      let h;
      if (al <= verge) h = ry - SINK;
      else {
        const dd = al - verge, ds = dd < 4 ? (dd * dd) / 8 : dd - 2, slope = right ? LP.slR[i] : LP.slL[i], reach = right ? LP.reR[i] : LP.reL[i], roll = right ? LP.roR[i] : LP.roL[i];
        h = ry - SINK - (R.drop || 0) * smooth(dd / 3) + slope * Math.min(ds, reach) + (roll ? roll * noise(x, z) * smooth(dd / 14) : 0);
      }
      const W = right ? LP.wiR[i] : LP.wiL[i];
      if (d > W - 50) h = lerp(h, BASE_Y, smooth((d - (W - 50)) / 50));
      for (let k = 0; k < patches.length; k++) {
        const p = patches[k];
        if (p.flat === undefined || s < p.s0 - p.edge || s > p.s1 + p.edge || lat < p.l0 - p.edge || lat > p.l1 + p.edge) continue;
        const e = Math.min(s - p.s0, p.s1 - s, lat - p.l0, p.l1 - lat), kk = smooth(e / p.edge + 1);
        h = lerp(h, (p.flat === true ? ry - SINK : p.flat) + p.y, kk);
      }
      out.wet = -9; out.wl = 0;
      const w = waters.length ? waterAt(x, z) : null;
      if (w) {
        const k = smooth((w.edge + w.hw * 0.55) / (w.hw * 0.45 + w.bank)), bed = lerp(w.level - w.depth, Math.max(h, w.level + 0.3), k);
        if (bed < h) h = bed;
        out.wet = w.level - h; out.wl = w.level;
      }
      // the road itself: the ground stays under it (a bridge lets the water through, a boardwalk stands a little above it)
      if (al <= HALF + 0.8) { const top = ry - sinkOf(R); if (R.kind === 'bridge') h = Math.min(h, top); else h = top; if (out.wet > -9 && R.kind !== 'bridge') out.wet = -9; }
      return h;
    }
    const inLand = new Uint8Array(NV);
    for (let v = 0; v < NV; v++) {
      if (DD[v] > WMAX + CELL * 2) continue;
      const x = GX0 + (v % NX) * CELL, z = GZ0 + Math.floor(v / NX) * CELL;
      if (ahead(x, z) < -CELL * 2) continue;
      HV[v] = groundH(x, z, DS[v], DL[v], DD[v], hq); WET[v] = hq.wet;
      if (base.water && BASE_Y - HV[v] > WET[v]) WET[v] = BASE_Y - HV[v]; // (under the sea of base.water: wet too)
      inLand[v] = 1;
    }
    /* the ground anywhere (between the points of the grid, the way the triangles lie) */
    function groundAt(x, z) {
      const fx = (x - GX0) / CELL, fz = (z - GZ0) / CELL, i = Math.floor(fx), j = Math.floor(fz);
      if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return BASE_Y;
      const v = j * NX + i;
      if (!inLand[v] || !inLand[v + 1] || !inLand[v + NX] || !inLand[v + NX + 1]) return hm && ahead(x, z) < 0 ? 0 : BASE_Y;
      const ux = fx - i, uz = fz - j, h00 = HV[v], h10 = HV[v + 1], h01 = HV[v + NX], h11 = HV[v + NX + 1];
      return uz >= ux ? h00 + (h11 - h01) * ux + (h01 - h00) * uz : h00 + (h10 - h00) * ux + (h11 - h10) * uz;
    }
    /* the nearest point of the way to x, z, from the grid → { s, lat, d } (to about a metre) */
    const dq = { s: 0, lat: 0, d: 0, wet: -9 };
    function distAt(x, z, out) {
      out = out || dq;
      const i = clamp(Math.round((x - GX0) / CELL), 0, NX - 1), j = clamp(Math.round((z - GZ0) / CELL), 0, NZ - 1), v = j * NX + i;
      out.s = DS[v]; out.lat = DL[v]; out.d = DD[v]; out.wet = WET[v];
      // (a finer answer near the road, where it matters)
      if (DD[v] < 20) { const n = P.near(x, z); out.s = n.s; out.lat = n.lat; out.d = Math.abs(n.lat); }
      return out;
    }

    /* ---------- triangle soups, one per 120 m of the way and material ---------- */
    function Soup() { this.p = []; this.n = []; this.c = []; }
    const SPp = Soup.prototype;
    SPp.tri = function (a, b, c, col, colB, colC) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      const cb = colB || col, c3 = colC || col;
      this.c.push(col[0], col[1], col[2], cb[0], cb[1], cb[2], c3[0], c3[1], c3[2]);
    };
    /* a, b, c, d going round (counter-clockwise seen from the side it faces); col for a, b and col2 for c, d */
    SPp.quad = function (a, b, c, d, col, col2) { this.tri(a, b, c, col, col, col2 || col); this.tri(a, c, d, col, col2 || col, col2 || col); };
    /* stamp a painted geometry: scaled, turned by ry, moved to x, y, z (tint: [r,g,b] multiplies its colours) */
    SPp.add = function (geom, x, y, z, ry, sx, sy, sz, tint) {
      const pa = geom.attributes.position.array, na = geom.attributes.normal.array, ca = geom.attributes.color ? geom.attributes.color.array : null;
      sx = sx === undefined ? 1 : sx; sy = sy === undefined ? sx : sy; sz = sz === undefined ? sx : sz;
      const c = Math.cos(ry || 0), s = Math.sin(ry || 0), Pp = this.p, N = this.n, Cc = this.c;
      for (let i = 0; i < pa.length; i += 3) {
        const px = pa[i] * sx, py = pa[i + 1] * sy, pz = pa[i + 2] * sz;
        Pp.push(x + px * c + pz * s, y + py, z - px * s + pz * c);
        let nx = na[i] / sx, ny = na[i + 1] / sy, nz = na[i + 2] / sz;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        N.push(nx * c + nz * s, ny, -nx * s + nz * c);
        const r = ca ? ca[i] : 1, g = ca ? ca[i + 1] : 1, b = ca ? ca[i + 2] : 1;
        if (tint) Cc.push(r * tint[0], g * tint[1], b * tint[2]); else Cc.push(r, g, b);
      }
    };
    /* the same with a whole Matrix4 (scatter: turned, tilted, stretched) */
    SPp.addM = function (geom, m, tint) {
      const pa = geom.attributes.position.array, na = geom.attributes.normal.array, ca = geom.attributes.color ? geom.attributes.color.array : null, e = m.elements;
      const Pp = this.p, N = this.n, Cc = this.c;
      for (let i = 0; i < pa.length; i += 3) {
        const x = pa[i], y = pa[i + 1], z = pa[i + 2];
        Pp.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        const nx = na[i], ny = na[i + 1], nz = na[i + 2], ox = e[0] * nx + e[4] * ny + e[8] * nz, oy = e[1] * nx + e[5] * ny + e[9] * nz, oz = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(ox, oy, oz) || 1;
        N.push(ox / l, oy / l, oz / l);
        const r = ca ? ca[i] : 1, g = ca ? ca[i + 1] : 1, b = ca ? ca[i + 2] : 1;
        if (tint) Cc.push(r * tint[0], g * tint[1], b * tint[2]); else Cc.push(r, g, b);
      }
    };
    SPp.mesh = function (mat, name) {
      if (!this.p.length) return null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3));
      g.computeBoundingSphere();
      ownG(g);
      const m = new T.Mesh(g, mat);
      m.name = name || ''; m.matrixAutoUpdate = false;
      this.p = this.n = this.c = null;
      return m;
    };
    const lam = own(new T.MeshLambertMaterial({ vertexColors: true }));
    const lit = own(new T.MeshBasicMaterial({ vertexColors: true }));
    const roadMat = own(new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
    const MATS = { lam, lit, road: roadMat };
    const soups = {}; // 'chunk|material' → Soup
    const chunkOf = (s) => clamp(Math.floor((s - S0) / CHUNK), 0, 999);
    /* mat: 'lam' · 'lit' · 'road', or a material of the place's own (merged per 120 m like the others) */
    const soupAt = (s, mat) => {
      let name = mat || 'lam';
      if (mat && mat.isMaterial) { name = 'own' + mat.id; if (!MATS[name]) { MATS[name] = mat; if (owned.mats.indexOf(mat) < 0) own(mat); } }
      const k = chunkOf(s) + '|' + name;
      return soups[k] || (soups[k] = new Soup());
    };

    /* ---------- the ground, merged per 120 m ---------- */
    const groundChunks = {}; // chunk → { pos, nor, col, idx, map }
    (function ground() {
      const COL = new Float32Array(NV * 3), NOR = new Float32Array(NV * 3);
      const tw = [0, 0, 0];
      for (let v = 0; v < NV; v++) {
        if (!inLand[v]) continue;
        const ix = v % NX, iz = Math.floor(v / NX), x = GX0 + ix * CELL, z = GZ0 + iz * CELL;
        // the normal from the neighbours
        const hl = ix > 0 && inLand[v - 1] ? HV[v - 1] : HV[v], hr = ix < NX - 1 && inLand[v + 1] ? HV[v + 1] : HV[v];
        const hu = iz > 0 && inLand[v - NX] ? HV[v - NX] : HV[v], hd = iz < NZ - 1 && inLand[v + NX] ? HV[v + NX] : HV[v];
        let nx = -(hr - hl) / (2 * CELL), ny = 1, nz = -(hd - hu) / (2 * CELL);
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        NOR[v * 3] = nx; NOR[v * 3 + 1] = ny; NOR[v * 3 + 2] = nz;
        // the colour: two greens in patches, the verge near the road, earth on steep slopes, sand at the water
        const s = DS[v], lat = DL[v], al = Math.abs(lat), i = sIdx(s), pc = LP.col[i];
        let c = mix(pc.gA, pc.gB, smooth(noise(x, z, 3) * 0.9 + 0.5));
        const spot = noise(x * 1.7, z * 1.7, 11); if (spot > 0.35) c = mix(c, [1, 1, 0.85], (spot - 0.35) * 0.22); // sunny spots
        if (al < HALF + 6) c = mix(pc.verge, c, smooth((al - HALF - 0.5) / 5.5));
        if (ny < 0.9) c = mix(c, pc.earth, smooth((0.9 - ny) / 0.25) * 0.75);
        for (let k = 0; k < patches.length; k++) {
          const p = patches[k];
          if (s < p.s0 - p.edge || s > p.s1 + p.edge || lat < p.l0 - p.edge || lat > p.l1 + p.edge) continue;
          const e = Math.min(s - p.s0, p.s1 - s, lat - p.l0, p.l1 - lat), kk = smooth(e / p.edge + 1);
          const stripe = p.k ? (Math.floor(lat / p.k) & 1) : noise(x * 2, z * 2, 5) > 0; // stripes across: rows of a field
          c = mix(c, stripe ? p.cB : p.cA, kk);
        }
        const wet = WET[v];
        if (wet > -0.45 && wet > -9) c = wet > 0.08 ? mix(pc.sand, pc.bed, smooth(wet / 0.8)) : mix(c, pc.sand, smooth((wet + 0.45) / 0.4));
        COL[v * 3] = c[0]; COL[v * 3 + 1] = c[1]; COL[v * 3 + 2] = c[2];
      }
      const chunkFor = (v) => { const k = chunkOf(DS[v]); return groundChunks[k] || (groundChunks[k] = { pos: [], nor: [], col: [], idx: [], map: new Map() }); };
      const vert = (G, v) => {
        let n = G.map.get(v);
        if (n !== undefined) return n;
        n = G.pos.length / 3; G.map.set(v, n);
        G.pos.push(GX0 + (v % NX) * CELL, HV[v], GZ0 + Math.floor(v / NX) * CELL);
        G.nor.push(NOR[v * 3], NOR[v * 3 + 1], NOR[v * 3 + 2]); G.col.push(COL[v * 3], COL[v * 3 + 1], COL[v * 3 + 2]);
        return n;
      };
      /* a corner of a cell cut by the line: a point between two grid points */
      const between = (G, va, vb, t) => {
        const n = G.pos.length / 3, xa = GX0 + (va % NX) * CELL, za = GZ0 + Math.floor(va / NX) * CELL, xb = GX0 + (vb % NX) * CELL, zb = GZ0 + Math.floor(vb / NX) * CELL;
        G.pos.push(lerp(xa, xb, t), lerp(HV[va], HV[vb], t), lerp(za, zb, t));
        for (let k = 0; k < 3; k++) { G.nor.push(lerp(NOR[va * 3 + k], NOR[vb * 3 + k], t)); G.col.push(lerp(COL[va * 3 + k], COL[vb * 3 + k], t)); }
        return n;
      };
      for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
        const v00 = j * NX + i, v10 = v00 + 1, v01 = v00 + NX, v11 = v01 + 1;
        if (!inLand[v00] || !inLand[v10] || !inLand[v01] || !inLand[v11]) continue;
        const near = Math.min(DD[v00] - widAt(DS[v00], DL[v00]), DD[v10] - widAt(DS[v10], DL[v10]), DD[v01] - widAt(DS[v01], DL[v01]), DD[v11] - widAt(DS[v11], DL[v11]));
        if (near > 0) continue; // beyond the land: the far ground shows there
        const ring = [v00, v01, v11, v10]; // counter-clockwise seen from above
        const G = chunkFor(ring.reduce((a, b) => (DD[a] < DD[b] ? a : b)));
        if (line) {
          const A = ring.map((v) => ahead(GX0 + (v % NX) * CELL, GZ0 + Math.floor(v / NX) * CELL));
          const inN = A.filter((a) => a >= 0).length;
          if (!inN) continue;
          if (inN < 4) { // cut by the line: keep the part ahead of it
            const poly = [];
            for (let k = 0; k < 4; k++) {
              const a = A[k], b = A[(k + 1) % 4];
              if (a >= 0) poly.push(vert(G, ring[k]));
              if ((a >= 0) !== (b >= 0)) poly.push(between(G, ring[k], ring[(k + 1) % 4], a / (a - b)));
            }
            for (let k = 1; k + 1 < poly.length; k++) G.idx.push(poly[0], poly[k], poly[k + 1]);
            continue;
          }
        }
        const a = vert(G, v00), b = vert(G, v01), c = vert(G, v11), d = vert(G, v10);
        G.idx.push(a, b, c, a, c, d);
      }
    })();
    const groundMat = lam;

    /* ---------- the far ground (or sea): a wide disc that follows her ---------- */
    const baseCol = base.color || (base.water ? '#5ec4e6' : '#' + new T.Color().setRGB(...mix(LANDS[0].gA, LANDS[0].gB, 0.5)).getHexString());
    /* glints on water: the texture multiplies the colour, so the water is a little darker than its colour and the
       glints show it as it is */
    const glints = (rep) => {
      const t = K.canvasTex(128, 128, (ctx) => {
        ctx.fillStyle = '#d4e4ec'; ctx.fillRect(0, 0, 128, 128);
        const r = K.rng(91);
        for (let i = 0; i < 26; i++) { const x = r() * 128, y = r() * 128, w = 6 + r() * 16, h = 1.6 + r() * 1.6; ctx.fillStyle = `rgba(255,255,255,${0.6 + r() * 0.4})`; ctx.fillRect(x, y, w, h); if (x + w > 128) ctx.fillRect(x - 128, y, w, h); }
      }, { repeat: true });
      if (rep) t.repeat.set(rep, rep);
      owned.texs.push(t);
      return t;
    };
    const baseMat = own(base.water ? new T.MeshLambertMaterial({ color: baseCol, map: glints(170) }) : new T.MeshLambertMaterial({ color: baseCol }));
    const disc = new T.Mesh(ownG(new T.CircleGeometry(2400, 48)), baseMat);
    disc.rotation.x = -PI / 2; disc.position.y = BASE_Y; disc.frustumCulled = false; disc.name = 'land-base';
    root.add(disc);

    /* ---------- the road ---------- */
    (function road() {
      const a = {}, b = {};
      const pt = (q, lat, up) => [q.x + q.nx * lat, q.y + up, q.z + q.nz * lat];
      const band = (soup, A, B, l0, l1, u0, u1, colA, colB) => soup.quad(pt(A, l0, u0), pt(A, l1, u1), pt(B, l1, u1), pt(B, l0, u0), colA, colB || colA);
      /* a face standing along the way at lat, from up `top` down to `bot`, facing out (to the side of lat's sign, or `face`) */
      const side = (soup, A, B, lat, top, bot, col, face) => { const f = face || Math.sign(lat) || 1; if (f > 0) soup.quad(pt(A, lat, top), pt(A, lat, bot), pt(B, lat, bot), pt(B, lat, top), col); else soup.quad(pt(A, lat, top), pt(B, lat, top), pt(B, lat, bot), pt(A, lat, bot), col); };
      /* a face across the way at A, from lat l0 to l1, facing back (−1) or forward (+1) */
      const cap = (soup, A, l0, l1, top, bot, col, f) => { if (f < 0) soup.quad(pt(A, l0, top), pt(A, l1, top), pt(A, l1, bot), pt(A, l0, bot), col); else soup.quad(pt(A, l1, top), pt(A, l0, top), pt(A, l0, bot), pt(A, l1, bot), col); };
      const BOX = K.g(new T.BoxGeometry(1, 1, 1), '#ffffff');
      const PEB = K.g(new T.IcosahedronGeometry(1, 0), '#ffffff', 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
      const r = K.rng(SEED + 17);
      const start = hm ? homeS : -70, end = Lw + 70;
      let prev = null;
      for (let s = start; s < end; s += 2) {
        at(s, 0, 0, a); at(s + 2, 0, 0, b);
        const R = kindAt(s + 1), soup = soupAt(s, 'road'), deco = soupAt(s, 'lam'), k = R.kind;
        const tile = (Math.floor(s / 4) & 1) === 0;
        const c1 = C(R.col), c2 = C(R.col2 || R.col);
        if (k === 'asphalt') {
          band(soup, a, b, -HALF, HALF, 0.02, 0.02, tile ? c1 : c2);
          if (R.lane) band(soup, a, b, -3.05, 3.05, 0.03, 0.03, mix(C(R.lane), tile ? c1 : c2, 0.12));
          [-3.2, 3.2].forEach((l) => band(soup, a, b, l - 0.08, l + 0.08, 0.035, 0.035, C(R.line)));
          if (R.dash !== false && Math.floor(s / 2) % 3 === 0) [-0.875, 0.875].forEach((l) => band(soup, a, b, l - 0.07, l + 0.07, 0.04, 0.04, C(R.line)));
          // kerbs, a little raised
          const kb = C(R.kerb);
          [-1, 1].forEach((sd) => { const i0 = sd * HALF, i1 = sd * (HALF + 0.45); if (sd > 0) band(soup, a, b, i0, i1, 0.12, 0.12, kb); else band(soup, a, b, i1, i0, 0.12, 0.12, kb); side(soup, a, b, i0, 0.12, 0.0, shade(kb, 0.85), -sd); side(soup, a, b, i1, 0.12, -0.08, shade(kb, 0.9), sd); });
        } else if (k === 'dirt') {
          const rut = C(R.rut || R.col2), fr = C(R.fringe || '#b9cf8a');
          const cA = tile ? c1 : mix(c1, c2, 0.5);
          band(soup, a, b, -HALF - 0.7, -HALF + 0.2, -0.03, 0.02, mix(fr, cA, 0.15), mix(fr, cA, 0.15));
          band(soup, a, b, HALF - 0.2, HALF + 0.7, 0.02, -0.03, mix(fr, cA, 0.15), mix(fr, cA, 0.15));
          const edges = [-HALF + 0.2, -2.3, -1.5, -0.9, 0.9, 1.5, 2.3, HALF - 0.2], cols = [cA, mix(cA, rut, 0.6), cA, mix(cA, c2, 0.4), cA, mix(cA, rut, 0.6), cA];
          for (let j = 0; j + 1 < edges.length; j++) band(soup, a, b, edges[j], edges[j + 1], 0.02, 0.02, cols[j]);
          if (R.pebbles && r() < 0.55) { const l = (r() - 0.5) * 2 * (HALF + 0.3), q = at(s + r() * 2, l, 0, {}); deco.add(PEB, q.x, q.y + 0.02, q.z, r() * 6, 0.07 + r() * 0.09, 0.04 + r() * 0.03, 0.07 + r() * 0.08, mix(C('#cfc6b8'), C('#a99f90'), r())); }
        } else if (k === 'cobbles') {
          const N = 8, w = (HALF * 2) / N;
          for (let m = 0; m < 2; m++) {
            const A = m ? at(s + 1, 0, 0, {}) : a, B = m ? b : at(s + 1, 0, 0, {});
            for (let j = 0; j < N; j++) { const h = hash2(Math.round(s * 2 + m), j, 5); band(soup, A, B, -HALF + j * w + 0.04, -HALF + (j + 1) * w - 0.04, 0.03, 0.03, h < 0.33 ? c1 : h < 0.66 ? c2 : C(R.col3 || R.col)); band(soup, A, B, -HALF + j * w - 0.04, -HALF + j * w + 0.04, 0.03, 0.03, shade(c2, 0.82)); }
          }
          const kb = C(R.kerb);
          band(soup, a, b, -HALF - 0.4, -HALF, 0.06, 0.06, kb); band(soup, a, b, HALF, HALF + 0.4, 0.06, 0.06, kb);
        } else if (k === 'boardwalk' || (k === 'bridge' && R.style !== 'stone')) {
          // planks across, side beams, posts and a rail
          for (let m = 0; m < 4; m++) {
            const A = at(s + m * 0.5, 0, 0, {}), B = at(s + m * 0.5 + 0.47, 0, 0, {}), G = at(s + m * 0.5 + 0.5, 0, 0, {});
            const pc = hash2(Math.round(s * 2 + m), 1, 9) < 0.5 ? c1 : c2;
            band(soup, A, B, -HALF - 0.15, HALF + 0.15, 0.03, 0.03, pc);
            band(soup, B, G, -HALF - 0.15, HALF + 0.15, 0.03, 0.03, shade(c2, 0.62)); // (the gap between two planks, at their height: a strip lower down would hide under the plank before it)
          }
          const bm = C(R.beam), dh = k === 'bridge' ? R.h : R.h * 0.9;
          side(soup, a, b, -HALF - 0.15, 0.03, -dh, bm); side(soup, a, b, HALF + 0.15, 0.03, -dh, bm);
          if (k === 'bridge') band(soup, b, a, -HALF - 0.15, HALF + 0.15, -dh, -dh, shade(bm, 0.8)); // its belly
          const rc = C(R.rail), ry = a.ry, railH = k === 'bridge' ? 1.05 : 0.9;
          if (R.rails !== false) [-1, 1].forEach((sd) => {
            const l = sd * (HALF + 0.08), m = at(s + 1, l, 0, {});
            deco.add(BOX, m.x, m.y + railH, m.z, ry, 0.09, 0.09, 2.02, rc);
            if (k === 'bridge') deco.add(BOX, m.x, m.y + railH * 0.52, m.z, ry, 0.06, 0.06, 2.02, shade(rc, 0.9));
            if (Math.round(s) % 4 === 0 || k === 'bridge') { const p = at(s, l, 0, {}); deco.add(BOX, p.x, p.y + railH / 2 - (k === 'bridge' ? 0 : 0.2), p.z, ry, 0.14, railH + (k === 'bridge' ? 0 : 0.4), 0.14, shade(rc, 0.85)); }
          });
        } else if (k === 'bridge') { // a stone bridge: paving, low walls
          const st = C(R.side || '#cbbca0');
          band(soup, a, b, -HALF, HALF, 0.03, 0.03, tile ? c1 : c2);
          if (R.rails === false) { // the bare deck, its edge stones and sides: the place puts its own railing on it
            band(soup, a, b, -HALF - 0.5, -HALF, 0.03, 0.03, C(R.top || '#ddd0b6')); band(soup, a, b, HALF, HALF + 0.5, 0.03, 0.03, C(R.top || '#ddd0b6'));
            [-1, 1].forEach((sd) => side(soup, a, b, sd * (HALF + 0.5), 0.03, -R.h, shade(st, 0.92), sd));
          }
          else [-1, 1].forEach((sd) => { const i0 = sd * HALF, i1 = sd * (HALF + 0.5); side(soup, a, b, i0, 0.95, 0.03, st, -sd); side(soup, a, b, i1, 0.95, -R.h, shade(st, 0.92), sd); if (sd > 0) band(soup, a, b, i0, i1, 0.95, 0.95, C(R.top || '#ddd0b6')); else band(soup, a, b, i1, i0, 0.95, 0.95, C(R.top || '#ddd0b6')); });
          band(soup, b, a, -HALF - 0.5, HALF + 0.5, -R.h, -R.h, shade(st, 0.75));
        } else if (k === 'wall') {
          // flagstones, a parapet on each side with merlons on top, and the face of the wall all the way down
          const f1 = tile ? c1 : c2, f2 = tile ? c2 : c1;
          band(soup, a, b, -HALF, 0, 0.02, 0.02, f1); band(soup, a, b, 0, HALF, 0.02, 0.02, f2);
          const sd0 = C(R.side), tp = C(R.top), ph = R.parapet, deep = R.deep;
          [-1, 1].forEach((sd) => {
            const i0 = sd * HALF, i1 = sd * (HALF + 0.6);
            side(soup, a, b, i0, ph, 0.02, mix(sd0, [1, 1, 1], 0.1), -sd);
            if (sd > 0) band(soup, a, b, i0, i1, ph, ph, tp); else band(soup, a, b, i1, i0, ph, ph, tp);
            side(soup, a, b, i1, ph, -deep, sd0, sd);
            if (R.merlon && Math.round(s) % 4 === 0) { const m = at(s + 1, sd * (HALF + 0.3), 0, {}); deco.add(BOX, m.x, m.y + ph + 0.3, m.z, a.ry, 0.62, 0.6, 1.2, tp); }
          });
        }
        // where a raised road begins or ends: its front, under the surface (and the ends of a wall's parapets)
        const kind = k + (R.style || '');
        const ends = (Q, f) => {
          const dh = k === 'wall' ? R.deep : R.h + 0.2, w = k === 'wall' ? HALF + 0.6 : HALF + 0.5, cl = C(R.beam || R.side);
          cap(soup, Q, -w, w, 0.02, -dh, cl, f);
          if (k === 'wall') [-1, 1].forEach((sd) => cap(soup, Q, sd > 0 ? HALF : -HALF - 0.6, sd > 0 ? HALF + 0.6 : -HALF, R.parapet, 0.02, cl, f));
        };
        if (RAISED[k] && prev !== kind) ends(a, -1);
        const nx = s + 2 < end ? kindAt(s + 3) : null;
        if (RAISED[k] && nx && nx.kind + (nx.style || '') !== kind) ends(b, 1);
        prev = kind;
      }
      BOX.dispose(); PEB.dispose();
    })();

    /* ---------- the water ---------- */
    const waterMeshes = [];
    (function water() {
      if (!waters.length) return;
      const flowTex = glints(), stillTex = glints();
      const flowMat = own(new T.MeshLambertMaterial({ vertexColors: true, map: flowTex })), stillMat = own(new T.MeshLambertMaterial({ vertexColors: true, map: stillTex }));
      waters.forEach((w) => {
        const deep = C(w.def.color || '#6cc9ec'), shallow = C(w.def.edge || '#b4ecf8'), vp = [], col = [], uv = [], idx = [];
        if (w.kind === 'line') {
          const p = w.pts, half = w.hw + w.bank * 0.75;
          let along = 0;
          for (let i = 0; i < p.length; i++) {
            const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
            if (i) along += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
            [-half, -w.hw * 0.4, w.hw * 0.4, half].forEach((o, k) => { vp.push(p[i][0] + nx * o, p[i][2], p[i][1] + nz * o); const c = k === 0 || k === 3 ? shallow : deep; col.push(c[0], c[1], c[2]); uv.push((o + half) / 9, along / 7); });
            if (i) for (let k = 0; k < 3; k++) { const A = (i - 1) * 4 + k, B = A + 1, Cc = i * 4 + k + 1, D = i * 4 + k; idx.push(A, D, Cc, A, Cc, B); }
          }
        } else {
          const n = 28, c = Math.cos(w.rot), s = Math.sin(w.rot);
          vp.push(w.x, w.level, w.z); col.push(deep[0], deep[1], deep[2]); uv.push(0, 0);
          for (let i = 0; i <= n; i++) {
            const a = (i / n) * TAU, u = Math.cos(a) * (w.rx + w.bank * 0.6), v = Math.sin(a) * (w.rz + w.bank * 0.6), x = w.x + u * c + v * s, z = w.z - u * s + v * c;
            vp.push(x, w.level, z); col.push(shallow[0], shallow[1], shallow[2]); uv.push(x / 9, z / 9);
            if (i) idx.push(0, i + 1, i);
          }
        }
        const g = ownG(new T.BufferGeometry());
        g.setAttribute('position', new T.Float32BufferAttribute(vp, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
        // (the normals of a flat surface all point up; computeVertexNormals may flip a strip wound the other way)
        const na = g.attributes.normal; for (let i = 0; i < na.count; i++) na.setXYZ(i, 0, 1, 0);
        const m = new T.Mesh(g, w.kind === 'line' && w.flow ? flowMat : stillMat);
        m.name = 'land-water'; m.renderOrder = 0;
        { // every triangle wound so it faces up
          const ia = g.index.array;
          for (let i = 0; i < ia.length; i += 3) { const A = ia[i], B = ia[i + 1], Cc = ia[i + 2], ax = vp[A * 3], az = vp[A * 3 + 2], cr = (vp[B * 3] - ax) * (vp[Cc * 3 + 2] - az) - (vp[B * 3 + 2] - az) * (vp[Cc * 3] - ax); if (cr > 0) { ia[i + 1] = Cc; ia[i + 2] = B; } }
          g.index.needsUpdate = true;
        }
        root.add(m);
        waterMeshes.push({ m, w });
      });
      waterMeshes.flow = flowTex; waterMeshes.still = stillTex;
    })();

    /* ---------- placing things ---------- */
    const movers = [];   // things and actors: { obj, s, x, z, rad, range, back, live, update, hello }
    const gates = [];    // things to ride through: { s, obj, stars }
    const pads = [];     // clearings round things where nothing is scattered: [x, z, r]
    const tmpB = new T.Box3(), tmpS = new T.Sphere();
    /* any model a place hands over → an Object3D: an Object3D, a factory, a painted geometry, or the name of a stock model */
    function objOf(m, o, rnd) {
      if (!m) return null;
      if (m.isObject3D) return m;
      if (m.isBufferGeometry) return new T.Mesh(m, K.vmat());
      if (typeof m === 'function') { const v = m(rnd || K.rng(SEED), o || {}); return v && v.isBufferGeometry ? new T.Mesh(v, K.vmat()) : v; }
      if (typeof m === 'string') return L.make(m, o || {});
      return null;
    }
    /* the turn that points +z of a thing the way the def says: 'along' (the way she rides), 'back' (toward her),
       'road' (toward the middle of the road), 'away', or degrees added to 'along'. (A turn of +90° points +z to her
       left, −n: three.js turns +z to (sin ry, cos ry), and her right is n = (−tz, tx).) */
    function faceOf(face, q, lat) {
      const along = q.ry;
      if (face === 'back') return along + PI;
      if (face === 'road') return along + (lat > 0 ? PI / 2 : -PI / 2);
      if (face === 'away') return along + (lat > 0 ? -PI / 2 : PI / 2);
      if (typeof face === 'number') return along + face * RAD;
      return along;
    }
    /* the level of the water at x, z: a stream or a pond there, else the sea of base.water, else the ground */
    function waterY(x, z) { const w = waters.length ? waterAt(x, z) : null; if (w) return w.level; const g = groundAt(x, z); return base.water ? Math.max(g, BASE_Y) : g; }
    /* something afloat rocks gently (def.bob: how much; 0 = still) */
    function bobber(obj, def, inner) {
      const y0 = obj.position.y, a = def.bob === undefined ? 0.05 : def.bob, ph = obj.position.x * 0.37 + obj.position.z * 0.11, rz = obj.rotation.z;
      return (dt, t) => { if (inner) inner(dt, t); obj.position.y = y0 + Math.sin(t * 1.3 + ph) * a; obj.rotation.z = rz + Math.sin(t * 1.1 + ph) * a * 0.5; };
    }
    /* put an Object3D down: s along, lat to the right; on the road (|lat| < half + 0.6) it stands on the road, elsewhere
       on the ground there; y lifts it */
    function placeObj(obj, s, lat, y, face, turn, float) {
      const q = at(s, lat || 0, 0, {});
      const onRoad = Math.abs(lat || 0) < HALF + 0.6;
      obj.position.set(q.x, (float ? waterY(q.x, q.z) : onRoad ? q.y : groundAt(q.x, q.z)) + (y || 0), q.z);
      obj.rotation.y = faceOf(face, q, lat || 0) + (turn || 0) * RAD;
      return q;
    }
    function sphereOf(obj) { obj.updateMatrixWorld(true); tmpB.setFromObject(obj); if (tmpB.isEmpty()) return { x: obj.position.x, y: obj.position.y, z: obj.position.z, r: 1 }; tmpB.getBoundingSphere(tmpS); return { x: tmpS.center.x, y: tmpS.center.y, z: tmpS.center.z, r: tmpS.radius }; }
    function thing(def) {
      const rnd = K.rng(SEED + movers.length * 31 + 7), s = pos(def.s), lat = def.lat || 0;
      const obj = objOf(def.model, def.opts, rnd);
      if (!obj) { console.warn('rideLand: a thing without a model', def); return null; }
      placeObj(obj, s, lat, def.y, def.face, def.turn, def.float);
      if (def.scale) obj.scale.setScalar(def.scale);
      root.add(obj);
      const sp = sphereOf(obj);
      let up = obj.userData.update ? (dt, t) => obj.userData.update(dt, t) : null;
      if (def.float && def.bob !== 0) up = bobber(obj, def, up);
      const mv = { obj, s, sp, update: up, range: def.range, back: def.back, def };
      movers.push(mv);
      const pad = def.pad !== undefined ? def.pad : Math.min(sp.r * 0.85, 30);
      if (pad > 0) pads.push([obj.position.x, obj.position.z, pad]);
      if (def.gate) gates.push({ s, obj, stars: def.stars });
      return obj;
    }
    function actor(def) {
      const rnd = K.rng(SEED + movers.length * 37 + 11), s = pos(def.s), lat = def.lat || 0;
      const obj = objOf(def.make || def.model, def.opts, rnd);
      if (!obj) { console.warn('rideLand: an actor without a model', def); return null; }
      placeObj(obj, s, lat, def.y, def.face === undefined ? 'road' : def.face, def.turn, def.float);
      if (def.scale) obj.scale.setScalar(def.scale);
      root.add(obj);
      obj.visible = false;
      const u = obj.userData, bob = def.float && def.bob ? bobber(obj, def) : null; // (an actor afloat rocks only when asked: bob)
      const mv = { obj, s, lat, sp: sphereOf(obj), actor: true, range: def.range || 160, back: def.back || 40, hello: def.hello !== false && !!(u.hello || u.cheer || u.wave), def,
        update(dt, t, rider) { if (bob) bob(dt, t); if (def.tick) def.tick(obj, dt, t, rider, mv); if (u.look && def.look !== false) u.look(rider.x, rider.y, rider.z); if (u.update) u.update(dt, t); } };
      movers.push(mv);
      if (def.pad) pads.push([obj.position.x, obj.position.z, def.pad]);
      return obj;
    }

    /* ---------- scatter: many copies of a model by rule, instanced ---------- */
    const rules = [];
    function scatter(rule, zone) { rules.push({ rule, zone }); }
    /* the painted geometry of a model (an Object3D is flattened into one: its colours are kept, textures are not) */
    const geoCache = new Map();
    function geoOf(m, o, seed) {
      if (!m) return null;
      if (typeof m === 'string') return ownG(L.geo(m, Object.assign({}, o, { seed })));
      if (m.isBufferGeometry) return m;
      if (typeof m === 'function') { const v = m(K.rng(SEED + seed * 101 + 5), Object.assign({}, o, { seed })); return v && v.isObject3D ? ownG(flatten(v)) : v; }
      if (m.isObject3D) { if (!geoCache.has(m)) geoCache.set(m, ownG(flatten(m))); return geoCache.get(m); }
      return null;
    }
    function flatten(obj) {
      obj.updateMatrixWorld(true);
      const inv = new T.Matrix4().copy(obj.matrixWorld).invert(), parts = [];
      obj.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.color) K.paint(g, o.material && o.material.color ? '#' + o.material.color.getHexString() : '#ffffff');
        Object.keys(g.attributes).forEach((nm) => { if (nm !== 'position' && nm !== 'normal' && nm !== 'color') g.deleteAttribute(nm); });
        parts.push(g);
      });
      const out = K.merge(parts);
      parts.forEach((g) => g.dispose());
      return out;
    }
    const instGroups = []; // InstancedMesh per rule, variant and 120 m: { m, sp }
    const stats = { scatter: 0, merged: 0 }; // triangles scattered, and how many of them were merged
    function runScatter() {
      const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), SC = new T.Vector3(), col = new T.Color();
      const inPad = (x, z) => { for (let i = 0; i < pads.length; i++) { const p = pads[i], dx = x - p[0], dz = z - p[1]; if (dx * dx + dz * dz < p[2] * p[2]) return true; } return false; };
      rules.forEach(({ rule, zone }, ri) => {
        const rnd = K.rng(SEED + 1000 + ri * 7919);
        const r0 = rule.s ? pos(rule.s[0]) : zone ? zone.s0 : homeS, r1 = rule.s ? pos(rule.s[1]) : zone ? zone.s1 : Lw;
        const latR = Array.isArray(rule.lat) ? rule.lat : rule.lat !== undefined ? [rule.lat, rule.lat] : [HALF + 2, 60];
        const sideOf = () => (rule.side === 'left' ? -1 : rule.side === 'right' ? 1 : rnd() < 0.5 ? -1 : 1);
        const clear = rule.clear !== undefined ? rule.clear : L.CLEAR;
        const variants = Math.max(1, rule.variants || (typeof rule.model === 'string' || typeof rule.model === 'function' ? 3 : 1));
        const geos = [];
        for (let v = 0; v < variants; v++) geos.push(geoOf(rule.model, rule.opts, (rule.seed || 0) + v));
        if (!geos[0]) { console.warn('rideLand: scatter without a model', rule); return; }
        geos.forEach((g) => { if (!g.boundingSphere) g.computeBoundingSphere(); });
        const tints = rule.tint ? rule.tint.map((c) => new T.Color(c)) : null;
        const sc = Array.isArray(rule.scale) ? rule.scale : [rule.scale || 1, rule.scale || 1];
        const groups = {}; // variant|chunk → [matrices], [colours]
        const put = (s, lat, x, z) => {
          if (x === undefined) { const q = at(s, lat, 0, {}); x = q.x; z = q.z; }
          if (ahead(x, z) < 2) return false;
          const n = distAt(x, z, {});
          if (n.d < clear || (rule.max && n.d > rule.max)) return false;
          const wet = n.wet;
          if (rule.where === 'water' ? wet < 0.15 : rule.where === 'shore' ? wet < -0.5 || wet > 0.15 : wet > -0.2 && wet > -9) return false;
          if (rule.where !== 'water' && n.d > widAt(n.s, n.lat) - 8) return false;
          if (rule.pads !== false && inPad(x, z)) return false;
          const v = Math.floor(rnd() * variants), k = sc[0] + (sc[1] - sc[0]) * rnd();
          let y = (rule.where === 'water' ? (wet > -9 ? groundAt(x, z) + wet : groundAt(x, z)) : groundAt(x, z)) + (rule.y || 0) - (rule.sink || 0) * k;
          const q = at(n.s, 0, 0, {});
          let ry = rule.face === 'road' ? q.ry + (n.lat > 0 ? PI / 2 : -PI / 2) : rule.face === 'along' ? q.ry : rule.face === 'back' ? q.ry + PI : rnd() * TAU;
          ry += (rule.turn || 0) * RAD + (rule.face && rule.jitter !== 0 ? (rnd() - 0.5) * (rule.jitter || 0.2) : 0);
          E.set(rule.tilt ? (rnd() - 0.5) * rule.tilt : 0, ry, rule.tilt ? (rnd() - 0.5) * rule.tilt : 0);
          M4.compose(V.set(x, y, z), Q.setFromEuler(E), SC.set(k, k * (rule.stretch ? 1 + (rnd() - 0.5) * rule.stretch : 1), k));
          const key = v + '|' + chunkOf(n.s);
          const G = groups[key] || (groups[key] = { v, m: [], c: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, k: 0 });
          G.m.push(M4.clone());
          if (tints) { col.copy(tints[Math.floor(rnd() * tints.length)]); G.c.push(col.r, col.g, col.b); }
          G.x0 = Math.min(G.x0, x); G.x1 = Math.max(G.x1, x); G.y0 = Math.min(G.y0, y); G.y1 = Math.max(G.y1, y); G.z0 = Math.min(G.z0, z); G.z1 = Math.max(G.z1, z); G.k = Math.max(G.k, k);
          return true;
        };
        if (rule.every) {
          // in rows along the way: every metres, at the lat given (on both sides unless side says one)
          const sides = rule.side === 'left' ? [-1] : rule.side === 'right' ? [1] : [-1, 1], lats = Array.isArray(rule.lat) ? rule.lat : [latR[0]];
          for (let s = r0 + (rule.offset || 0); s <= r1; s += rule.every) sides.forEach((sd) => lats.forEach((l) => { if (!rule.gaps || rnd() > rule.gaps) put(s + (rule.wobble ? (rnd() - 0.5) * rule.wobble : 0), sd * l + (rule.wobble ? (rnd() - 0.5) * rule.wobble * 0.5 : 0)); }));
        } else if (rule.grid) {
          // a field: a grid in rows along the way, between the two lats
          const [ga, gl] = Array.isArray(rule.grid) ? rule.grid : [rule.grid, rule.grid], sides = rule.side === 'left' ? [-1] : rule.side === 'right' ? [1] : [-1, 1];
          for (let s = r0; s <= r1; s += ga) sides.forEach((sd) => { for (let l = latR[0]; l <= latR[1]; l += gl) if (!rule.gaps || rnd() > rule.gaps) put(s + (rnd() - 0.5) * ga * (rule.jit || 0.5), sd * (l + (rnd() - 0.5) * gl * (rule.jit || 0.5))); });
        } else {
          // n at random between the two lats (n per 100 m with `per`)
          const n = rule.n !== undefined ? rule.n : Math.round(((rule.per || 20) * (r1 - r0)) / 100);
          let made = 0, tries = 0;
          while (made < n && tries < n * 6) {
            tries++;
            const s = r0 + rnd() * (r1 - r0), u = rnd(), l = latR[0] + (latR[1] - latR[0]) * (rule.near ? u * u : u);
            if (put(s, sideOf() * l)) made++;
          }
        }
        /* a rule of few triangles is merged into the mesh of its stretch (no draw call of its own: instancing saves
           memory, not drawing); a big one (a field) is instanced. rule.instanced: true / false decides it. */
        const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
        let total = 0;
        Object.keys(groups).forEach((key) => (total += groups[key].m.length * triOf(geos[groups[key].v])));
        const merge = rule.instanced === undefined ? total < 40000 : !rule.instanced;
        stats.scatter += total; if (merge) stats.merged += total;
        if (merge) {
          Object.keys(groups).forEach((key) => {
            const G = groups[key], geo = geos[G.v].index ? geos[G.v].toNonIndexed() : geos[G.v], soup = soupAt(S0 + Number(key.split('|')[1]) * CHUNK + 1, rule.lit ? 'lit' : 'lam');
            G.m.forEach((m, i) => soup.addM(geo, m, tints ? [G.c[i * 3], G.c[i * 3 + 1], G.c[i * 3 + 2]] : null));
            if (geo !== geos[G.v]) geo.dispose();
          });
          return;
        }
        Object.keys(groups).forEach((key) => {
          const G = groups[key], geo = geos[G.v], im = new T.InstancedMesh(geo, rule.lit ? lit : lam, G.m.length);
          G.m.forEach((m, i) => im.setMatrixAt(i, m));
          if (tints) for (let i = 0; i < G.m.length; i++) im.setColorAt(i, col.setRGB(G.c[i * 3], G.c[i * 3 + 1], G.c[i * 3 + 2]));
          im.instanceMatrix.needsUpdate = true;
          im.frustumCulled = false; im.matrixAutoUpdate = false; im.name = 'scatter-' + (typeof rule.model === 'string' ? rule.model : rule.name || 'model');
          const gr = geo.boundingSphere.radius * G.k + Math.abs(geo.boundingSphere.center.y) * G.k;
          const cx = (G.x0 + G.x1) / 2, cy = (G.y0 + G.y1) / 2, cz = (G.z0 + G.z1) / 2;
          instGroups.push({ m: im, x: cx, y: cy, z: cz, r: Math.hypot(G.x1 - cx, G.y1 - cy, G.z1 - cz) + gr });
          root.add(im);
        });
      });
    }

    /* ---------- far backdrops: mountains, a peak, hills, a tree line, a city; fog-free, always far away ---------- */
    const backdrops = new T.Group();
    backdrops.name = 'land-backdrops';
    root.add(backdrops);
    const backList = [];
    (function far() {
      const list = spec.backdrops || [];
      if (!list.length) return;
      const mat = own(new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
      list.forEach((b, bi) => {
        const rnd = K.rng(SEED + 300 + bi * 13), dist = b.dist || 1500, span = (b.span || 120) * RAD, dir = HEADING + (b.dir || 0) * RAD, kind = b.kind || 'mountains';
        const s0 = b.s ? pos(b.s[0]) : -1e9, s1 = b.s ? pos(b.s[1]) : 1e9, zs = clamp((s0 + s1) / 2, 0, Lw);
        const fogC = C(L.sky(ZONES[zoneOf(clamp(zs, homeS, Lw))].def.sky || spec.sky).fog);
        const top = mix(C(b.color || '#8fb0d8'), fogC, b.haze === undefined ? 0.3 : b.haze), foot = mix(top, fogC, 0.75), snow = b.snow ? mix(C(b.snow), fogC, 0.15) : null;
        const H = b.h || dist * 0.1, N = kind === 'city' ? 0 : Math.max(16, Math.round((span / RAD) / 2));
        const vp = [], vc = [], LO = -H * 0.35;
        /* a piece of the band between two angles, from heights y0a/y1a (at a0/a1) up to y0b/y1b, coloured from cl (below) to ch (above) */
        const piece = (a0, a1, y0a, y1a, y0b, y1b, cl, ch) => {
          const P0 = [Math.sin(a0) * dist, y0a, Math.cos(a0) * dist], P1 = [Math.sin(a1) * dist, y1a, Math.cos(a1) * dist], P2 = [Math.sin(a1) * dist, y1b, Math.cos(a1) * dist], P3 = [Math.sin(a0) * dist, y0b, Math.cos(a0) * dist];
          vp.push(...P0, ...P2, ...P1, ...P0, ...P3, ...P2);
          vc.push(...cl, ...ch, ...cl, ...cl, ...ch, ...ch);
        };
        if (kind === 'city') {
          let a = dir - span / 2;
          while (a < dir + span / 2) {
            const w = (6 + rnd() * 26) / dist, h = H * (0.25 + rnd() * 0.75) * (1 - Math.abs(a - dir) / span), c = mix(top, [1, 1, 1], rnd() * 0.25);
            piece(a, a + w, LO, LO, h, h, foot, c);
            a += w + (rnd() < 0.3 ? rnd() * 8 / dist : 0);
          }
        } else {
          // the profile: a few peaks (mountains), a single one (peak), soft waves (hills), little bumps (trees)
          const peaks = [];
          if (kind === 'mountains') for (let i = 0; i < (b.n || 7); i++) peaks.push([dir + (rnd() - 0.5) * span * 0.92, (0.45 + rnd() * 0.55) * H, (0.05 + rnd() * 0.1) * span]);
          const prof = (a) => {
            const u = (a - dir) / (span / 2); // −1 … 1
            const fade = smooth((1 - Math.abs(u)) / 0.25);
            if (kind === 'peak') { const k = Math.abs(u); return H * Math.max(0, 1 - Math.pow(k, 0.85)) * (1 + 0.04 * Math.sin(u * 40)); }
            if (kind === 'hills') return H * fade * (0.55 + 0.25 * Math.sin(u * 7 + bi) + 0.2 * Math.sin(u * 17 + 2 * bi));
            if (kind === 'trees') return H * fade * (0.7 + 0.3 * Math.abs(Math.sin(u * 60 + bi)) + 0.1 * Math.sin(u * 9));
            let h = 0;
            peaks.forEach(([pa, ph, pw]) => { const d = Math.abs(a - pa) / pw; h = Math.max(h, ph * Math.max(0, 1 - d * d * 0.5 - d * 0.35)); });
            return fade * (h + H * 0.12 * (1 + Math.sin(u * 23 + bi)));
          };
          const SL = H * (b.snowAt || 0.62); // the snow line
          for (let i = 0; i < N; i++) {
            const a0 = dir - span / 2 + (span * i) / N, a1 = a0 + span / N, h0 = prof(a0), h1 = prof(a1);
            if (!snow || (h0 <= SL && h1 <= SL)) { piece(a0, a1, LO, LO, h0, h1, foot, top); continue; }
            // with a cap of snow: the rock up to the snow line (or to the profile where it is lower), the snow above it
            const m0 = Math.min(h0, SL), m1 = Math.min(h1, SL);
            piece(a0, a1, LO, LO, m0, m1, foot, top);
            piece(a0, a1, m0, m1, h0, h1, snow, snow);
          }
        }
        const g = ownG(new T.BufferGeometry());
        g.setAttribute('position', new T.Float32BufferAttribute(vp, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(vc, 3));
        const m = new T.Mesh(g, mat);
        m.frustumCulled = false; m.renderOrder = -6; m.name = 'land-far-' + kind;
        m.position.y = (b.y !== undefined ? b.y : BASE_Y);
        backdrops.add(m);
        backList.push({ m, s0, s1 });
      });
    })();

    /* ---------- the sky ---------- */
    const skyGroup = new T.Group();
    skyGroup.name = 'land-sky';
    root.add(skyGroup);
    const ROWS = [];
    (function rows() {
      const row = (s, k) => { const r = { s }; SKY_COLS.forEach((n) => (r[n] = C(k[n] || L.SKY.day[n]))); SKY_NUMS.forEach((n) => (r[n] = k[n] !== undefined ? k[n] : L.SKY.day[n])); r.azW = k.az !== undefined ? HEADING + k.az * RAD : CITY_AZ; return r; };
      if (hm) {
        const cityK = Object.assign({}, L.SKY.day, { fog: '#' + hm.fog.color.getHexString(), near: hm.fog.near, far: hm.fog.far, hemi: '#' + hm.light.hemi.getHexString(), ground: '#' + hm.light.ground.getHexString(), hemiK: hm.light.hemiK, sun: '#' + hm.light.sun.getHexString(), sunK: hm.light.sunK, el: Math.asin(clamp(CITY_DIR.y, -1, 1)) / RAD });
        ROWS.push(row(-1e4, cityK), row(homeS + 12, cityK));
      }
      ZONES.forEach((z, i) => {
        const k = L.sky(z.def.sky || spec.sky), first = i === 0;
        const a = first ? (hm ? homeS + 80 : -1e4) : z.s0 + BLEND / 2, b = i === ZONES.length - 1 ? 1e5 : z.s1 - BLEND / 2;
        ROWS.push(row(a, k)); if (b > a + 1) ROWS.push(row(b, k));
      });
      ROWS.sort((p, q) => p.s - q.s);
    })();
    const skyNow = {};
    function skyAt(s, out) {
      let i = 0;
      while (i < ROWS.length - 2 && s > ROWS[i + 1].s) i++;
      const A = ROWS[i], B = ROWS[Math.min(ROWS.length - 1, i + 1)], t = B === A ? 0 : smooth((s - A.s) / (B.s - A.s));
      SKY_COLS.forEach((n) => (out[n] = mix(A[n], B[n], t)));
      SKY_NUMS.forEach((n) => (out[n] = lerp(A[n], B[n], t)));
      out.azW = lerp(A.azW, B.azW, t);
      return out;
    }
    const dome = (() => {
      const geo = ownG(new T.SphereGeometry(1900, 32, 16)), p = geo.attributes.position, n = p.count, el = new Float32Array(n), az = new Float32Array(n);
      for (let i = 0; i < n; i++) { el[i] = Math.asin(clamp(p.getY(i) / 1900, -1, 1)) / (PI / 2); az[i] = Math.atan2(p.getX(i), p.getZ(i)); }
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new T.Mesh(geo, own(new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));
      m.renderOrder = -10; m.frustumCulled = false;
      skyGroup.add(m);
      return { geo, el, az, n };
    })();
    /* the gradient of the city's sky (ride-world.js), with a warm glow toward a low sun */
    function paintDome(k) {
      const col = dome.geo.attributes.color;
      for (let i = 0; i < dome.n; i++) {
        const e = dome.el[i];
        let c;
        if (e <= 0.02) c = k.fog;
        else if (e < 0.1) c = mix(k.fog, k.hor, (e - 0.02) / 0.08);
        else if (e < 0.32) c = mix(k.hor, k.mid, (e - 0.1) / 0.22);
        else c = mix(k.mid, k.top, Math.min(1, (e - 0.32) / 0.45));
        if (k.glowK > 0.003) { const g = Math.pow(Math.max(0, Math.cos(dome.az[i] - k.azW)), 3) * k.glowK * clamp(1 - Math.abs(e - 0.04) / 0.5, 0, 1); if (g > 0.003) c = mix(c, k.glow, g * 0.75); }
        col.setXYZ(i, c[0], c[1], c[2]);
      }
      col.needsUpdate = true;
    }
    const discTex = K.canvasTex(128, 128, (ctx) => {
      const gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      gr.addColorStop(0, 'rgba(255,253,240,1)'); gr.addColorStop(0.22, 'rgba(255,248,214,.95)'); gr.addColorStop(0.3, 'rgba(255,240,190,.45)'); gr.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
    });
    const sunSp = new T.Sprite(own(new T.SpriteMaterial({ map: discTex, fog: false, depthWrite: false, transparent: true })));
    sunSp.scale.set(520, 520, 1); sunSp.renderOrder = -9;
    skyGroup.add(sunSp);
    /* a ring of soft clouds, slowly turning (as over the city) */
    const cloudMat = own(new T.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 1, depthWrite: false }));
    const cloudRing = (() => {
      const soup = new Soup(), ico = K.g(new T.IcosahedronGeometry(1, 1), '#ffffff'), r = K.rng(SEED + 55), n = low ? 7 : 11;
      const p = ico.attributes.position, c = ico.attributes.color, belly = C('#cfe3f6');
      for (let v = 0; v < p.count; v++) { const k = clamp((p.getY(v) + 1) / 2, 0, 1), cl = mix(belly, [1, 1, 1], 0.35 + 0.65 * k); c.setXYZ(v, cl[0], cl[1], cl[2]); }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (r() - 0.5) * 0.4, d = 700 + r() * 550, y = 260 + r() * 160, sc = 45 + r() * 35, puffs = 4 + Math.floor(r() * 3), ry = r() * 6;
        for (let j = 0; j < puffs; j++) { const off = (j - (puffs - 1) / 2) * sc * 0.8, rad = sc * (0.6 + r() * 0.4) * (1 - Math.abs(j - (puffs - 1) / 2) / puffs); soup.add(ico, Math.cos(a) * d + Math.cos(ry) * off, y + (r() - 0.5) * 12, Math.sin(a) * d + Math.sin(ry) * off, 0, rad * 1.25, rad * 0.62, rad); }
      }
      ico.dispose();
      const m = soup.mesh(cloudMat, 'land-clouds');
      m.frustumCulled = false; m.renderOrder = -8; m.matrixAutoUpdate = true;
      skyGroup.add(m);
      return m;
    })();

    /* ---------- falling things: petals, leaves, snow, fireflies (per stretch, around the camera) ---------- */
    const falls = [];
    const FALL_TEX = {};
    function fallTex(kind) {
      if (FALL_TEX[kind]) return FALL_TEX[kind];
      const t = K.canvasTex(64, 64, (ctx) => {
        if (kind === 'fireflies' || kind === 'glow') { const gr = ctx.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64); return; }
        ctx.fillStyle = '#ffffff'; ctx.beginPath();
        if (kind === 'snow') ctx.arc(32, 32, 22, 0, TAU);
        else if (kind === 'leaves') { ctx.moveTo(32, 4); ctx.quadraticCurveTo(62, 30, 32, 60); ctx.quadraticCurveTo(2, 30, 32, 4); }
        else ctx.ellipse(32, 32, 26, 15, 0.5, 0, TAU); // a petal
        ctx.fill();
      });
      owned.texs.push(t);
      return (FALL_TEX[kind] = t);
    }
    ZONES.forEach((z, zi) => {
      const f = z.def.fall;
      if (!f) return;
      const kind = f.kind || 'petals', glow = kind === 'fireflies' || f.glow, n = Math.round((f.n || 120) * (low ? 0.6 : 1)), r = K.rng(SEED + 700 + zi);
      const BOX = f.box || (glow ? 26 : 34), HGT = glow ? 4 : 16;
      const posA = new Float32Array(n * 3), colA = new Float32Array(n * 3), ph = new Float32Array(n);
      const cols = (f.colors || (kind === 'leaves' ? ['#f5b44a', '#e9894a', '#c9d46a'] : kind === 'snow' ? ['#ffffff'] : glow ? ['#fff3a0', '#d8ff9a'] : ['#ffc1dd', '#ffd9ea', '#ffffff'])).map((c) => new T.Color(c));
      for (let i = 0; i < n; i++) { posA[i * 3] = (r() - 0.5) * BOX; posA[i * 3 + 1] = r() * HGT; posA[i * 3 + 2] = (r() - 0.5) * BOX; const c = cols[i % cols.length]; colA[i * 3] = c.r; colA[i * 3 + 1] = c.g; colA[i * 3 + 2] = c.b; ph[i] = r() * TAU; }
      const g = ownG(new T.BufferGeometry());
      g.setAttribute('position', new T.BufferAttribute(posA, 3));
      g.setAttribute('color', new T.BufferAttribute(colA, 3));
      const size = f.size || (glow ? 0.35 : kind === 'snow' ? 0.22 : 0.28);
      const mat = own(new T.PointsMaterial(glow ? { size, map: fallTex('glow'), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false } : { size, map: fallTex(kind), vertexColors: true, alphaTest: 0.5 }));
      const pts = new T.Points(g, mat);
      pts.frustumCulled = false; pts.visible = false; pts.name = 'land-fall-' + kind;
      root.add(pts);
      falls.push({ pts, mat, size, s0: z.s0, s1: z.s1, n, BOX, HGT, ph, glow, speed: f.speed || (kind === 'snow' ? 0.9 : kind === 'leaves' ? 0.8 : 0.6), ox: 0, oz: 0, base: 0 });
    });

    /* ---------- the place's own scenery (spec.build) and every stretch's things, actors and scatter ---------- */
    const hookKit = {
      T, K, L, data, spec, low, HALF, CLEAR: L.CLEAR, C, mix, own, ownG, pos, at, roadY, groundAt, distAt, waterAt, kindAt, root,
      rnd: K.rng(SEED + 99), info: {}, movers, gates, pads,
      /* merge a painted geometry into the mesh of the way near s ('lam' lit by the sun, 'lit' glowing) */
      stamp(geom, x, y, z, ry, sx, sy, sz, s, mat, tint) { soupAt(s === undefined ? distAt(x, z, {}).s : s, mat || 'lam').add(geom, x, y, z, ry, sx, sy, sz, tint); },
      /* the same, at s along and lat to the right, standing on the ground (or the road) there */
      stampAt(geom, s, lat, y, ry, sc, mat, tint) { const q = at(s, lat, 0, {}); const onRoad = Math.abs(lat) < HALF + 0.6; soupAt(s, mat || 'lam').add(geom, q.x, (onRoad ? q.y : groundAt(q.x, q.z)) + (y || 0), q.z, q.ry + (ry || 0), sc, sc, sc, tint); },
      thing, actor, scatter: (rule) => scatter(rule, null), place: placeObj, faceOf, objOf,
      /* an Object3D of the place's own: added to the world, hidden beyond the fog (update(dt, t) runs while it shows) */
      add(obj, s, update) { root.add(obj); const mv = { obj, s: s === undefined ? distAt(obj.position.x, obj.position.z, {}).s : s, sp: sphereOf(obj), update: update || (obj.userData.update ? (dt, t) => obj.userData.update(dt, t) : null) }; movers.push(mv); return obj; },
      /* a flat strip on the ground along the way (markings, a bed of flowers, a runway's stripes): s0…s1, lat0…lat1 */
      paint(s0, s1, lat0, lat1, color, up) {
        const c = C(color), l0 = Math.min(lat0, lat1), l1 = Math.max(lat0, lat1);
        for (let s = s0; s < s1; s += 2) {
          const s2 = Math.min(s1, s + 2), p = (S, l) => { const q = at(S, l, 0, {}); return [q.x, groundAt(q.x, q.z) + (up || 0.04), q.z]; };
          soupAt(s, 'road').quad(p(s, l0), p(s, l1), p(s2, l1), p(s2, l0), c);
        }
      },
    };
    (spec.things || []).forEach((d) => thing(d));
    (spec.actors || []).forEach((d) => actor(d));
    ZONES.forEach((z) => { (z.def.things || []).forEach((d) => thing(d)); (z.def.actors || []).forEach((d) => actor(d)); (z.def.scatter || []).forEach((r) => scatter(r, z)); });
    (spec.scatter || []).forEach((r) => scatter(r, null));
    let own2 = null;
    if (spec.build) { try { own2 = spec.build(hookKit) || null; } catch (e) { console.error('rideLand: build of the place failed', e); } }
    runScatter();

    /* ---------- meshes ---------- */
    const chunks = []; // every merged piece, to leave out the ones the fog hides
    Object.keys(groundChunks).forEach((k) => {
      const G = groundChunks[k];
      if (!G.idx.length) return;
      const g = ownG(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(G.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(G.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(G.col, 3));
      g.setIndex(G.pos.length / 3 > 65535 ? new T.Uint32BufferAttribute(G.idx, 1) : new T.Uint16BufferAttribute(G.idx, 1));
      g.computeBoundingSphere();
      const m = new T.Mesh(g, groundMat);
      m.name = 'land-ground-' + k; m.matrixAutoUpdate = false;
      root.add(m); chunks.push(m);
    });
    Object.keys(soups).forEach((key) => {
      const [chunk, mat] = key.split('|');
      const m = soups[key].mesh(MATS[mat] || lam, 'land-' + mat + '-' + chunk);
      if (!m) return;
      root.add(m); chunks.push(m);
    });
    waterMeshes.forEach((w) => chunks.push(w.m));

    /* ---------- numbers ---------- */
    let tris = 0, meshes = 0;
    const parts = {};
    root.traverse((o) => {
      if (!o.isMesh && !o.isSprite && !o.isPoints) return;
      meshes++;
      if (!o.geometry || !o.isMesh) return;
      const n = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
      tris += n;
      const key = o.name.indexOf('land-') === 0 ? o.name.split('-')[1] : o.name.indexOf('scatter-') === 0 ? 'scatter' : 'things';
      parts[key] = Math.round((parts[key] || 0) + n);
    });
    const gq = at(Lw - 9, 0, 0, {}), fq = at(Lw, 0, 0, {});
    const info = Object.assign({
      meshes, tris: Math.round(tris), parts, buildMs: 0, grid: [NX, NZ, CELL], halfWidth: HALF,
      roadEnd: homeS, gate: { s: Lw - 9, x: gq.x, y: gq.y, z: gq.z }, finish: { s: Lw, x: fq.x, y: fq.y, z: fq.z },
      instanced: instGroups.length, things: movers.length, scatterTris: Math.round(stats.scatter), mergedTris: Math.round(stats.merged),
    }, hm ? { city: city.info, parkEnd: homeS - 14, parkLat: city.info.parkLat, kerbLat: city.info.kerbLat } : {}, hookKit.info);

    /* ---------- every frame ---------- */
    const frustum = new T.Frustum(), projM = new T.Matrix4(), sph = new T.Sphere(), riderAt = {}, camDir = new T.Vector3();
    let sNow = homeS, lastPaint = null, cityOn = true, skylineOff = false;
    const cityParts = [];
    if (city) city.group.traverse((o) => { if (o.name === 'skyline') cityParts.push(o); });
    const world = {
      group: root, sunDir, info, city, gates,
      actors: movers.filter((m) => m.actor), // [{ obj, s, lat, def }]: a place may let them hop with her friends at the end
      heightAt: roadY, at, groundAt, skyAt: (s) => skyAt(s, {}),
      /* she rang her bell at s: who is near answers → how many answered for the first time */
      hello(s) {
        let fresh = 0;
        movers.forEach((m) => {
          if (!m.hello || !m.obj.visible || Math.abs(m.s - s) > 45) return;
          const u = m.obj.userData;
          if (u.hello) u.hello(); else { if (u.wave) u.wave(2.2); if (u.cheer) { u.cheer(true); m.cheerT = 1.3; } }
          if (!m.greeted) { m.greeted = true; fresh++; }
        });
        return fresh;
      },
      ready: Promise.all([hm ? city.ready : null, K.fontsReady()]),
      update(dt, t, camera, s) {
        if (s !== undefined) sNow = s;
        const cam = camera ? camera.position : null;
        // the sky, the fog and the light of where she is
        skyAt(sNow, skyNow);
        const k = skyNow, f = scene.fog;
        f.color.setRGB(k.fog[0], k.fog[1], k.fog[2]); f.near = k.near; f.far = k.far;
        if (scene.background && scene.background.isColor) scene.background.copy(f.color);
        hemi.color.setRGB(k.hemi[0], k.hemi[1], k.hemi[2]); hemi.groundColor.setRGB(k.ground[0], k.ground[1], k.ground[2]); hemi.intensity = k.hemiK;
        sun.color.setRGB(k.sun[0], k.sun[1], k.sun[2]); sun.intensity = k.sunK;
        const e = clamp(k.el, 4, 89) * RAD;
        sunDir.set(Math.sin(k.azW) * Math.cos(e), Math.sin(e), Math.cos(k.azW) * Math.cos(e));
        if (lastPaint === null || Math.abs(sNow - lastPaint) > 2) { lastPaint = sNow; paintDome(k); }
        cloudMat.color.setRGB(k.cloud[0], k.cloud[1], k.cloud[2]); cloudMat.opacity = k.clouds; cloudRing.visible = k.clouds > 0.02;
        cloudRing.rotation.y = t * 0.004;
        const sz = 520 + 300 * clamp(1 - k.el / 35, 0, 1);
        sunSp.scale.set(sz, sz, 1);
        sunSp.position.copy(sunDir).multiplyScalar(1700);
        sunSp.material.color.setRGB(k.glow[0], k.glow[1], k.glow[2]).lerp(tmpCol.set('#ffffff'), 0.5);
        if (cam) {
          sun.position.copy(sunDir).multiplyScalar(200).add(cam); sun.target.position.copy(cam);
          skyGroup.position.set(cam.x, 0, cam.z); backdrops.position.set(cam.x, 0, cam.z);
          disc.position.x = cam.x; disc.position.z = cam.z;
          if (base.water) baseMat.map.offset.set(cam.x / 30 + t * 0.004, -cam.z / 30);
        }
        for (let i = 0; i < backList.length; i++) { const b = backList[i]; b.m.visible = sNow >= b.s0 && sNow <= b.s1; }
        if (waterMeshes.flow) { waterMeshes.flow.offset.y = -t * 0.12; waterMeshes.still.offset.set(Math.sin(t * 0.3) * 0.05, t * 0.01); }
        // the city: shown until it is behind the fog
        if (city) {
          const past = cam ? ahead(cam.x, cam.z) : 0;
          if (!skylineOff && past > 30) { skylineOff = true; cityParts.forEach((o) => (o.visible = false)); }
          // off once it is behind the fog, or behind her: well past the line, and the camera looking away from it
          let behind = false;
          if (cam && past > 60) { camera.getWorldDirection(camDir); behind = camDir.x * line.tx + camDir.z * line.tz > 0.35; }
          const on = past < f.far + 25 && !behind;
          if (on !== cityOn) { cityOn = on; hm.show(on); }
          if (on && city.update) city.update(dt, t, camera);
        }
        if (!cam) return;
        // what lies beyond the fog, or behind her, is not drawn
        camera.updateMatrixWorld(); projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projM);
        const far = f.far + 6;
        for (let i = 0; i < chunks.length; i++) { const c = chunks[i], bs = c.geometry.boundingSphere; c.visible = cam.distanceTo(bs.center) - bs.radius < far; }
        for (let i = 0; i < instGroups.length; i++) { const g = instGroups[i]; sph.center.set(g.x, g.y, g.z); sph.radius = g.r; g.m.visible = cam.distanceTo(sph.center) - g.r < far && frustum.intersectsSphere(sph); }
        at(sNow, 0, 1.1, riderAt);
        for (let i = 0; i < movers.length; i++) {
          const m = movers[i], sp = m.sp;
          sph.center.set(sp.x, sp.y, sp.z); sph.radius = sp.r;
          let vis = cam.distanceTo(sph.center) - sp.r < far;
          if (m.actor) { const d = m.s - sNow; vis = vis && d < m.range && -d < m.back; }
          if (m.obj.visible !== vis) m.obj.visible = vis;
          if (vis && m.update && (m.actor || frustum.intersectsSphere(sph))) m.update(dt, t, riderAt); // (an actor may walk out of where it was put)
          if (m.cheerT > 0 && (m.cheerT -= dt) <= 0 && m.obj.userData.cheer) m.obj.userData.cheer(false);
        }
        // the falling things of the stretch she is in
        for (let i = 0; i < falls.length; i++) {
          const F = falls[i], inZ = sNow > F.s0 - 15 && sNow < F.s1 + 15;
          F.pts.visible = inZ;
          if (!inZ) continue;
          const fade = smooth(Math.min(sNow - (F.s0 - 15), F.s1 + 15 - sNow) / 25);
          F.mat.size = F.size * (0.2 + 0.8 * fade);
          const pa = F.pts.geometry.attributes.position, A = pa.array, B = F.BOX, H = F.HGT;
          F.pts.position.set(cam.x, riderAt.y - 1.1, cam.z);
          for (let j = 0; j < F.n; j++) {
            const ph = F.ph[j];
            if (F.glow) { A[j * 3] += Math.sin(t * 0.7 + ph) * 0.4 * dt; A[j * 3 + 1] = 0.4 + (H - 0.4) * (0.5 + 0.5 * Math.sin(t * 0.5 + ph * 3)); A[j * 3 + 2] += Math.cos(t * 0.6 + ph * 2) * 0.4 * dt; }
            else { A[j * 3 + 1] -= F.speed * dt * (0.7 + 0.6 * ((ph * 7) % 1)); A[j * 3] += Math.sin(t * 1.3 + ph) * 0.6 * dt; A[j * 3 + 2] += Math.cos(t * 1.1 + ph) * 0.4 * dt; if (A[j * 3 + 1] < 0) A[j * 3 + 1] += H; }
          }
          // they live in a box round the camera, fixed in the world: what falls behind her comes back in front
          const dx = cam.x - (F.cx === undefined ? cam.x : F.cx), dz = cam.z - (F.cz === undefined ? cam.z : F.cz);
          F.cx = cam.x; F.cz = cam.z;
          for (let j = 0; j < F.n; j++) {
            let x = A[j * 3] - dx, z = A[j * 3 + 2] - dz;
            if (x < -B / 2) x += B; else if (x > B / 2) x -= B;
            if (z < -B / 2) z += B; else if (z > B / 2) z -= B;
            A[j * 3] = x; A[j * 3 + 2] = z;
          }
          pa.needsUpdate = true;
        }
        if (own2 && own2.update) own2.update(dt, t, sNow, camera);
      },
      dispose() {
        world.gone = true;
        if (own2 && own2.dispose) { try { own2.dispose(); } catch (e) { console.error(e); } }
        // the models of the place are not ours to list one by one: free whatever hangs under the land
        root.traverse((o) => { if (o.isInstancedMesh && o.dispose) o.dispose(); else if (o.geometry) o.geometry.dispose(); (o.material ? [].concat(o.material) : []).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
        scene.remove(root);
        owned.geoms.forEach((x) => x.dispose());
        owned.texs.forEach((x) => x.dispose());
        owned.mats.forEach((x) => x.dispose());
        if (hm) hm.dispose(); // the city is shown again, with its own fog and sky colour, and freed
        else { scene.fog = prevFog || null; scene.background = prevBg || null; }
      },
    };
    if (hm) world.parkOk = (s, side) => s < homeS - 14 && !!(city.parkOk && city.parkOk(s, side));
    const tmpCol = new T.Color();
    world.update(0, 0, null, sNow);
    info.buildMs = Math.round(performance.now() - t0);
    if (hm) info.landMs = info.buildMs - (city.info.buildMs || 0);
    return world;
  };
})();
