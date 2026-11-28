/* ride-land.js — the land kit: a place to ride to on a way that is drawn in code and lies on the ground
   (the forest, the airport, a country). One spec object describes the whole place; the kit makes the route, the 3D
   world, the level and the per-frame part out of it, and registers the place (the contract: top of places.js).

   A place lists these files in DU.places.LIST (kind: 'land'), in this order, its own last:
     'js/ride-data.js', 'js/ride-land.js', 'js/ride-land-models.js', 'js/ride-land-world.js', 'js/ride-place-<id>.js'
   (ride-data.js is needed only by a place with `home`; listing it always does no harm.)

     DU.rideLand.place('forest', {
       home: 100,                // the first 100 m are her own street with the real city round it (≥ 90; leave out: the
                                 // way starts at 0,0 heading `heading` degrees — a country she lands in)
       road: 'dirt', land: { … }, sky: 'forest',   // defaults for every stretch
       base: { y: -1.5, color: '#86c26e' },        // the far ground, a wide disc under everything; { water: true, y: -9 } = a sea
       stretches: [{             // the way, stretch by stretch; its name shows on a plate as she enters
         id: 'pines', name: 'שביל האורנים',
         path: [{ go: 70 }, { r: 120, turn: -25 }, { go: 110, rise: 11, mark: 'climb' }, { go: 16, road: 'bridge', mark: 'bridge' }],
         road: 'dirt',           // asphalt · dirt · boardwalk · cobbles · wall · bridge — or { kind, …options } (DU.rideLand.ROAD)
         land: { ground: ['#8fcf78', '#7cbf68'], roll: 1.6, slope: 0.04, right: { slope: -0.35, reach: 60 }, width: 130 },
         sky: 'forest',          // a name in DU.rideLand.SKY (day forest shade meadow sea mist evening) or { base: 'day', fog: '#…', far: 300, … }
         scatter: [{ model: 'pine', n: 170, lat: [6.5, 90], scale: [0.85, 1.4] }, { model: 'lamp', every: 24, lat: 5.8, face: 'road' }],
         things: [ … ], actors: [ … ],            // (as below, for this stretch)
         fall: { kind: 'petals', n: 80 },         // petals · leaves · snow · fireflies, around the camera while she is in it
         beats: ['acorns', 'line', 'log', 'zig'], // what lies on the road here (THE LEVEL)
       }, …],
       water: [{ kind: 'stream', pts: [['pines+0', -16], ['bridge+8', 0], ['bridge+36', 13]], w: 4.5 }, { kind: 'pond', s: 'end-60', lat: -18, r: 7 }],
       patches: [{ s: ['fields', 'fields+160'], lat: [6, 32], colors: ['#e9d27a', '#dcc266'], stripes: 1.6, flat: true }],
       backdrops: [{ kind: 'mountains', dir: 0, span: 140, h: 160, color: '#9fb8dc', snow: '#fff' }],   // mountains · peak · hills · trees · city
       things: [{ model: () => DU.rideLand.gate({ text: 'ליער' }), s: 'start+10', gate: true }, { model: 'house', opts: { w: 8 }, s: 'end-20', lat: 12, face: 'road' }],
       actors: [{ make: () => myDeer(), s: 'bridge+30', lat: 9, hello: true, tick(obj, dt, t, rider) { … } }],
       beats: { log(s, h) { h.obstacle(myLog(), s + 11, h.kit.lane(), 'log'); } },
       texts: { start, arrive, row, arch, archBack }, icon: '<svg viewBox="0 0 48 48">…</svg>', sound(api) { … },
       enter: { pines(api) { … } }, bell(api, answered) { … }, update(dt, api, R) { … },   // all optional
       build(kit) { … return { update(dt, t, s, camera), dispose() }; },  level(api, h) { … }, scenery(api) { … },
       arch: true, friends: true,  // the balloon arch and her friends at the end (false: leave out)
     });

   POSITIONS along the way are metres from its start, or a name: a stretch id, a `mark` of a path piece, 'start' (where
   the land begins: after her street), 'end'; with an offset: 'bridge+12', 'end-30'. lat = metres to her right of the
   middle (− = left). The road is 8.6 m wide (she steers ±2.6 m); nothing solid stands nearer than 5.6 m to the middle.

   THE WAY (path): pieces in order. { go: metres } a straight · { r: radius, turn: degrees } or { go, turn } a bend
   (+ = to her right) · rise: metres climbed over the piece (− = down) · road: another surface for this piece ·
   mark: a name for the point where it starts. Bends and slopes are rounded over 20 / 28 m. A bend tighter than about
   27 m makes her slow down by herself (DU.rideLand.stats(data).slowBends); keep the first 60 m after `home` straight and
   level, and the last 40 m level (the arch and her friends stand there).

   LAND (per stretch, or spec.land for all; between two stretches it blends over 50 m):
     { ground: [c1, c2] (two greens in patches), verge (the colour beside the road), earth (steep slopes), sand (at the
       water's edge), bed (under water), slope (rise per metre beyond the verge: + up, − falling away), reach (60: metres
       over which the slope goes on, then it levels), roll (metres of rolling hills), bank (1.6: the flat verge beyond the
       road's edge), width (140: how far the land reaches; beyond it the far ground of `base`),
       left: { slope, roll, reach, width }, right: { … } (one side otherwise: e.g. the sea only on her left) }
   ROADS (DU.rideLand.ROAD): asphalt { col, col2, lane (the bike lane's colour, false: none), line, kerb, dash: false } ·
     dirt { col, col2, rut, fringe, pebbles } · boardwalk { col, col2, beam, rail, h (0.5 above the ground), rails } ·
     cobbles { col, col2, col3, kerb } · wall { col, col2, side, top, parapet (1.05 m), merlon, deep, drop (3.5: the ground
     beside it lies that much lower) } · bridge { style: 'wood' | 'stone', col, col2, beam, rail, side, top, h, rails }.
     rails: false = the deck without the kit's railing (a place puts its own bridge model round it).
   WATER: { kind: 'stream' | 'river' (any name but 'pond' is a line), pts: [[where, lat] or [where, lat, level], …] (a
     smooth line through them), w (5: width), depth (1), bank (3.2: the sloping bank), drop (1.3: the level below the road
     at each point, when not given), flow (0.5; 0: still), color, edge (colour at the banks) } ·
     { kind: 'pond', s, lat, r (8), rx, rz, turn (degrees), y (level) or drop (0.7), depth (1.1), bank (3), color, edge }.
     The sea: base: { water: true, y: −9, color } — land below y is under it (slope the land down to it), with sand.
   SKY (DU.rideLand.SKY: day forest shade meadow sea mist evening; 'day' is the sky over her street): a name, or
     { base: name, top, mid, hor (the dome from the top down), fog, near, far (metres), hemi, ground, hemiK (the sky
     light), sun, sunK, el (degrees up), az (degrees from straight ahead; left out: where the sun stands over her
     street), glow, glowK (a warm glow round a low sun), cloud, clouds (0…1: the ring of clouds) }.
   BACKDROPS: { kind: 'mountains' | 'peak' (one) | 'hills' | 'trees' (a tree line) | 'city' (a skyline), dir (degrees
     from straight ahead, the general way from start to end: + to her left, − to her right, 180 behind), span (120: degrees wide),
     h (metres high, at dist), dist (1500), color, snow (a colour for the caps), snowAt (0.62 of h), haze (0.3: how much
     of the fog's colour is mixed in), n (7: peaks of a range), y (its foot; default base.y), s: [from, to] (shown only
     while she is there) }. They are far and fog-free, and turn with nothing (fixed to the world, around the camera).

   MODELS: wherever a model is asked for, give an Object3D, a function (rnd, opts) → Object3D or painted geometry, a
   painted BufferGeometry (rideKit.g / merge), or the name of a stock model. Front = +z, origin on the ground. Scatter
   flattens an Object3D into one instanced geometry (vertex colours kept). Stock models (ride-land-models.js) and opts:
     pine { h 10, bare 0.42, tiers 4, wide 1, cols [3 greens], trunk } · fir { the same, low branches } ·
     broadleaf { h 7, cols [3], trunk, fruit: colour } · birch { h 8, cols [3] } · palm { h 6, cols [2] } ·
     cypress { h 8, col } · poplar { h 11, col } · blossom { h 5.5, cols [3 pinks], trunk } · bush { size 1, cols [3] } ·
     hedge { len 3, h 1.1, col } (along z) · flower { col, h 0.4 } · flowers { cols [..] } (a patch of five) ·
     grass { cols [3] } · fern { col } · reed { col } (for shore) · rock { size 1, cols [2] } ·
     mushroom { size 1, cap, dot } · log { len 2.2, r 0.3, col } (lies along x) · stump { size 1 } ·
     fence { len 3, style 'rail' | 'picket' | 'stone', col } (along z: scatter with every: len, face: 'along') ·
     house { w 7, d 6, h 3, roof 'gable' | 'hip' | 'flat', roofH, wall, roofCol, door, trim, windows 2, shutters: colour,
             chimney } (its door faces +z) · lamp { h 4.2, col } · bench { col } (faces +z).
     seed (any model) picks a variant where the shape is random.
     DU.rideLand.signPost(text, { h, size, bg, fg, border, post, double }) · DU.rideLand.gate({ w 9.6, h 5.2, text, size,
     wood, bg, fg, border }) (a wooden gate over the road) · DU.rideLand.collectible(geometry, { size, y, glow, glowK, seed })
     · DU.rideLand.prim: box, cyl, cone, ico, ball, blade, tint (the painted primitives the stock is drawn with).
     FACING: a model's front is its +z. face: 'along' (default for things: its front looks the way she rides) · 'back'
     (it looks at her as she comes) · 'road' (it looks at the middle of the road, on either side) · 'away' · degrees,
     turned from 'along': +90 = its front looks to her left, −90 = to her right (so 90 on her right side and −90 on her
     left side also face the road). turn: degrees more, the same way round.
     things  { model, opts, s, lat, y, face: 'along' | 'back' | 'road' | 'away' | degrees, turn, scale, gate: true (she
             rides through it: userData.pass() is called, +stars (2)), pad (metres kept clear of scatter round it),
             float: true (it stands at the water's level — a stream, a pond or the sea — not on the ground), bob (how much
             a floating thing rocks: 0.05; 0 = still) }
     actors  { make, s, lat, y, face (default 'road'), hello (answers her bell: userData.hello() or wave()/cheer()),
             range (shown and moved while she is ≤ 160 m before it, ≤ back 40 m past it), tick(obj, dt, t, rider),
             float, bob (as for things; an actor rocks only when bob is given) }
             userData.update(dt, t) and userData.look(x, y, z) of an actor are called every frame while it shows.
     scatter { model, opts, variants (3), n | per (per 100 m) | every (metres: a row at lat; an array of lats gives a row at
             each) | grid: [along, across] (a field between the two lats),
             lat: [a, b] or a number, side: 'left' | 'right', s: [from, to] (default: the stretch), scale: [a, b],
             face: 'road' | 'along' | 'back' (default random), turn, tilt, tint: [colours], y, sink, clear (5.6),
             where: 'land' | 'shore' | 'water' (water: at the water's level, in streams, ponds and the sea), gaps (0…1 left
             out), wobble, offset, near (crowd toward the road), max (metres from the road), lit (glowing) }

   THE LEVEL. Without level(), every stretch is filled with its `beats` (names of the game's bits — line, zig,
   jumpstars, bigstar, heart, gem, puddle, cones, pigeons… — and of the place's own, spec.beats: name(s, h), each about
   24 m from s on). No traffic lights, no parked cars on a land way. h, the helper a beat gets:
     h.kit (the game's level tools: star, line, zig, arc, ob, lane(), other(l), side())
     h.treasure(obj, s, lat, kind, y)   a treasure with a model of the place's own (DU.rideLand.collectible(geometry));
                                        kind: star (1) · heart, gem (5) · bigstar (10)
     h.obstacle(obj, s, lat, kind)      something to hop over (obj.userData.r / .h = its size)
     h.crosser(obj, s, side, { speed, cry, sorry })   an animal that crosses ahead of her like the street's cat; if she
                                        comes too close it hops aside and she only wobbles (userData.mode('walk'|'sit'), hop())
     h.put(type, kind, obj, s, lat, more), h.hint(s, 'jump' | 'bell'), h.pos(name), h.zone(id), h.marks, h.L
     h.fill()                           the usual level (a level(api, h) of the place's own may start with it and add)
   world.actors = [{ obj, s, lat, def }]: e.g. scenery(api) may push some into api.friends, so they hop when she arrives.
   EVERY FRAME the kit lets a gate flash as she rides through it, lets the actors answer her bell (+1 star each the first
   time), moves the crossers, calls spec.enter[stretchId](api) once as she enters a stretch, then spec.update(dt, api, R).

     DU.rideLand.route(spec) → the route data (the shape of DU.RIDE_DATA + alt, zones, marks, land)
     DU.rideLand.pos(data, 'bridge+12') → metres          DU.rideLand.stats(data) → climb, steepest, tightest bend…
     DU.rideLand.build(scene, data, opts) → world          (ride-land-world.js: the world, its build(kit) hook)
     DU.rideLand.geo / make / STOCK / prim / signPost / gate / collectible   (ride-land-models.js: the stock models) */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = (DU.rideLand = DU.rideLand || {});
  const PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NOTES = [784, 880, 988, 1175, 1319, 1568, 1760, 1976];

  L.STEP = 2;      // metres between two points of the way
  L.HALF = 4.3;    // half the width of the road (she steers ±2.6 m)
  L.CLEAR = 5.6;   // nothing solid stands nearer than this to the middle of the road
  const ROUND_BEND = 20, ROUND_HILL = 28; // metres over which a bend / a slope eases in

  /* a moving average over w metres (applied twice it rounds the corners of a broken line) */
  function smooth(a, w) {
    const n = a.length, h = Math.max(1, Math.round(w / 2)), out = new Float64Array(n), pre = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i];
    for (let i = 0; i < n; i++) { const lo = Math.max(0, i - h), hi = Math.min(n - 1, i + h); out[i] = (pre[hi + 1] - pre[lo]) / (hi - lo + 1); }
    return out;
  }
  L.avg = smooth;

  /* ---------- the way ---------- */
  L.route = function (spec) {
    const STEP = L.STEP, home = spec.home ? Math.max(90, Math.round(spec.home / STEP) * STEP) : 0;
    const src = home ? DU.rideWorld.homeWay(home, Math.max(62, home - 60)) : null; // (her street bends at 50 m: the heading is measured after it)
    const turnL = [], riseL = [], roadL = [], marks = {}, zones = [];
    let o = 0;
    (spec.stretches || []).forEach((st, i) => {
      const z = { id: st.id || 'z' + i, name: st.name || '', s0: home + o, s1: 0, def: st };
      marks[z.id] = home + o;
      (st.path || []).forEach((p) => {
        const deg = p.turn || 0, len = Math.max(1, Math.round(p.go !== undefined ? p.go : Math.abs(deg) * RAD * (p.r || 60)));
        if (p.mark) marks[p.mark] = home + o;
        const road = p.road || st.road || spec.road || 'asphalt';
        for (let k = 0; k < len; k++) { turnL.push((deg * RAD) / len); riseL.push((p.rise || 0) / len); roadL.push(road); }
        o += len;
      });
      z.s1 = home + o;
      zones.push(z);
    });
    while (o % STEP) { turnL.push(0); riseL.push(0); roadL.push(roadL[roadL.length - 1]); o++; zones[zones.length - 1].s1++; } // (the last point falls on a whole step)
    const total = o, length = home + total;

    /* bends: how much she turns on each metre, rounded so they ease in and out */
    const sum = (a) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i]; return t; };
    let turn = Float64Array.from(turnL);
    const want = sum(turn);
    turn = smooth(smooth(turn, ROUND_BEND), ROUND_BEND);
    const fix = want - sum(turn); // rounding the ends of the list loses a hair of the total turn: give it back evenly
    for (let i = 0; i < total; i++) turn[i] += fix / total;
    const route = src ? src.route.slice() : [0, 0];
    let th = src ? src.th : (spec.heading || 0) * RAD, x = src ? src.x : 0, z = src ? src.z : 0;
    for (let i = 0; i < total; i++) {
      th -= turn[i] / 2; x += Math.sin(th); z += Math.cos(th); th -= turn[i] / 2;
      if ((i + 1) % STEP === 0) route.push(Math.round(x * 100) / 100, Math.round(z * 100) / 100);
    }

    /* heights: the climbs of the pieces added up, then rounded; level where the land begins */
    let h = new Float64Array(total + 1);
    for (let i = 0; i < total; i++) h[i + 1] = h[i] + riseL[i];
    h = smooth(smooth(h, ROUND_HILL), ROUND_HILL);
    const h0 = h[0], alt = [];
    for (let i = 0; i < route.length / 2; i++) {
      const s = i * STEP - home;
      alt.push(s <= 0 ? 0 : Math.round((h[Math.min(total, s)] - h0) * Math.min(1, s / 12) * 100) / 100);
    }

    marks.start = home; marks.end = length;
    const streets = (src ? src.streets : []).concat(zones.filter((q) => q.name).map((q) => [q.s0, q.name, true]));
    return {
      step: STEP, length, route, alt, marks, streets,
      zones: zones.map((q) => ({ id: q.id, name: q.name, s0: q.s0, s1: q.s1 })),
      cross: [], roads: [], buildings: [], areas: [], trees: [], props: [], pois: [],
      house: src ? src.house : null, school: null,
      land: { spec, home, zones, road: roadL, half: spec.half || L.HALF },
    };
  };

  /* a place along the way: metres, or 'name', 'name+12', 'name-5' (a stretch id, a mark, 'start', 'end') */
  L.pos = function (data, v) {
    if (typeof v === 'number') return v;
    const m = /^([^+-]+)\s*([+-]\s*[\d.]+)?$/.exec(String(v).trim());
    if (!m || data.marks[m[1].trim()] === undefined) { console.warn('rideLand: no place on the way called', v); return 0; }
    return data.marks[m[1].trim()] + (m[2] ? parseFloat(m[2].replace(/\s/g, '')) : 0);
  };

  /* numbers about a way: climbs, the steepest slope, the tightest bend, and where the game makes her slow down */
  L.stats = function (data) {
    const a = data.alt, r = data.route, N = a.length, st = data.step;
    let up = 0, down = 0, steep = 0, steepS = 0, top = -1e9, low = 1e9, tight = 0, tightS = 0;
    for (let i = 1; i < N; i++) {
      const d = a[i] - a[i - 1];
      if (d > 0) up += d; else down -= d;
      if (Math.abs(d) / st > Math.abs(steep)) { steep = d / st; steepS = i * st; }
      top = Math.max(top, a[i]); low = Math.min(low, a[i]);
    }
    const ang = (i) => Math.atan2(r[i * 2 + 2] - r[i * 2 - 2], r[i * 2 + 3] - r[i * 2 - 1]);
    const bends = [];
    let cur = null;
    for (let i = 3; i < N - 3; i++) {
      let d = ang(i + 2) - ang(i - 2);
      while (d > PI) d -= PI * 2; while (d < -PI) d += PI * 2;
      const k = Math.abs(d) / (4 * st);
      if (k > tight) { tight = k; tightS = i * st; }
      if (k > 0.0375) { if (cur) { cur.s1 = i * st; cur.k = Math.max(cur.k, k); } else bends.push((cur = { s0: i * st, s1: i * st, k })); } else cur = null; // (the game's own rule: findCorners in ride.js)
    }
    const v = (k) => Math.max(8, Math.min(32, Math.sqrt(13 / k)));
    return {
      length: data.length, climb: Math.round(up), descent: Math.round(down), top, low,
      steepest: Math.round(steep * 1000) / 10, steepestAt: steepS,
      tightestRadius: tight ? Math.round(10 / tight) / 10 : Infinity, tightestAt: tightS,
      slowBends: bends.map((b) => ({ s0: b.s0, s1: b.s1, radius: Math.round(10 / b.k) / 10, v: Math.round(v(b.k) * 10) / 10 })),
    };
  };

  /* ---------- the level ---------- */
  L.BEATS = ['line', 'zig', 'jumpstars', 'bigstar', 'line', 'heart', 'zig', 'gem']; // a stretch that names no beats: treasures only

  /* the helper a level and its beats are written with (see the top of the file) */
  L.levelKit = function (api) {
    const kit = api.kit(), data = api.data, items = kit.items;
    const R = (api.land = { crossers: [], gates: [], rang: 0, zone: -1, streak: 0 });
    R.gates = ((api.world && api.world.gates) || []).map((q) => Object.assign({}, q));
    const h = {
      kit, api, data, items, R, marks: data.marks, L: api.L, LANES: api.LANES,
      pos: (v) => L.pos(data, v),
      zone: (id) => data.zones.find((q) => q.id === id),
      put(type, kind, obj, s, lat, more) { const it = Object.assign({ type, kind, s, lat, y: 0, obj }, more); items.push(it); return it; },
      treasure(obj, s, lat, kind, y) { return h.put('star', kind || 'star', obj, s, lat, { y: y || 0 }); },
      obstacle(obj, s, lat, kind) { return h.put('obst', kind || 'thing', obj, s, lat); },
      /* an animal that crosses the way ahead of her, from `side` (−1 = from her left). The game only shows it;
         the kit moves it (see update): it never bumps her */
      crosser(obj, s, side, o) {
        o = o || {};
        const it = h.put('crosser', o.kind || 'crosser', obj, s, side * (o.from || 5.3), { dir: -side, speed: o.speed || 1.9, cry: o.cry, sorry: o.sorry, end: o.to || 5.6 });
        R.crossers.push(it);
        return it;
      },
      hint(s, what) { items.push({ type: 'hint', s, hint: what }); },
    };
    return h;
  };

  L.level = function (api, spec) {
    const h = L.levelKit(api), kit = h.kit;
    Object.keys(spec.beats || {}).forEach((name) => { kit.BEATS[name] = (s) => spec.beats[name](s, h); });
    h.fill = () => L.fill(api, h); // (a level of the place's own may start from the usual one)
    if (typeof spec.level === 'function') return spec.level(api, h) || kit.items;
    return L.fill(api, h);
  };
  /* the usual level: her street (or the first metres of the land) a row of stars; then every stretch with its own
     bits; then the runway of stars */
  L.fill = function (api, h) {
    const kit = h.kit, land = api.data.land, home = land.home, Lm = api.L;
    if (home) { kit.line(14, 6, 0.9, 3.2); if (home > 70) kit.line(home - 32, 9, 0, 3.4); } else kit.line(12, 7, 0, 3.2);
    land.zones.forEach((z, i) => {
      const def = z.def, list = def.beats || L.BEATS;
      const a = z.s0 + (i === 0 ? (home ? 12 : 38) : 8), b = Math.min(z.s1 - 6, Lm - 52);
      if (list.length && b - a >= 24) kit.zone({ a, b, list, fixed: !!def.fixed, teach: def.teach });
    });
    kit.line(Lm - 44, 10, 0, 3.2);
    return kit.items;
  };

  L.scenery = function (api, spec) {
    if (spec.arch !== false) api.std.arch(api);
    if (spec.friends !== false) api.std.friends(api);
    if (spec.scenery) spec.scenery(api);
  };

  /* every frame, after the game moved her and the world */
  const tmpP = {};
  L.update = function (dt, api, spec) {
    const R = api.land;
    if (!R) return;
    const g = api.g, riding = g.mode === 'ride', zones = api.data.zones, world = api.world;
    while (R.zone + 1 < zones.length && g.s >= zones[R.zone + 1].s0) {
      R.zone++;
      const f = spec.enter && spec.enter[zones[R.zone].id];
      if (f && riding) f(api, R);
    }
    if (riding) {
      // a gate over the whole road cannot be missed: it flashes, sings and gives two stars
      R.gates.forEach((q, i) => {
        if (q.got || g.s < q.s) return;
        q.got = true;
        const u = q.obj && q.obj.userData;
        if (u && u.pass) u.pass();
        if (q.stars === 0) return;
        const k = Math.min(i, NOTES.length - 3), n = q.stars || 2;
        api.addStars(n, '+' + n, 'big');
        api.tone(NOTES[k], { dur: 0.18, type: 'triangle', vol: 0.12 }); api.tone(NOTES[k + 2], { at: 0.08, dur: 0.3, type: 'sine', vol: 0.1 });
      });
      // she rang: whoever hears her answers (a star for each one who answers the first time)
      if ((g.rang || 0) !== R.rang) {
        R.rang = g.rang || 0;
        const k = world && world.hello ? world.hello(g.s) : 0;
        if (k) { g.polite += k; api.addStars(k, 'שלום! ‎+' + k, 'thanks'); setTimeout(() => { if (!api.dead()) api.sfx.thanks(); }, 260); }
        if (spec.bell) spec.bell(api, k);
      }
    }
    // the animals that cross: each sets out when she is near enough to meet it (like the cat of the street)
    R.crossers.forEach((it) => {
      if (it.done) return;
      const u = it.obj.userData, ds = it.s - g.s;
      if (!it.go && ds < clamp(g.v * 4.7, 30, 100)) { it.go = true; if (u.mode) { u.mode('walk'); u.speed = it.speed; } }
      if (it.go && !it.stopped) {
        it.lat += it.dir * it.speed * dt;
        api.place(it.obj, it.s, it.lat, 0, false, it.dir > 0 ? -PI / 2 : PI / 2); // (+z toward where it goes: −90° turns it to her right)
        if (Math.abs(it.lat) > it.end && Math.sign(it.lat) === it.dir) { it.stopped = true; if (u.mode) u.mode('sit'); }
      }
      // too close: the animal hops out of her way and she only wobbles
      if (riding && !it.met && ds < 0.9 && ds > -g.moved - 0.9 && Math.abs(it.lat - g.lat) < (it.r || 0.4) + 0.45 && g.y < 0.5) {
        it.met = true;
        g.wobble = Math.max(g.wobble, 0.55); g.v *= 0.8;
        if (u.hop) u.hop();
        if (it.cry) it.cry(); else { api.tone(1100, { dur: 0.1, type: 'triangle', vol: 0.1, slide: 1700 }); api.tone(1500, { at: 0.12, dur: 0.14, type: 'triangle', vol: 0.08, slide: 1000 }); }
        api.pop(it.sorry || 'אופס, סליחה!', 'oops');
      }
    });
    if (spec.update) spec.update(dt, api, R);
  };

  /* ---------- a place out of one spec ---------- */
  L.place = function (id, spec) {
    let data = null;
    (DU.RIDE_PLACE = DU.RIDE_PLACE || {})[id] = {
      spec,
      data: () => data || (data = L.route(spec)),
      world: (scene, d, opts) => L.build(scene, d, opts),
      level: (api) => L.level(api, spec),
      scenery: (api) => L.scenery(api, spec),
      update: (dt, api) => L.update(dt, api, spec),
      texts: spec.texts, icon: spec.icon, sound: spec.sound,
    };
    return DU.RIDE_PLACE[id];
  };
})();
