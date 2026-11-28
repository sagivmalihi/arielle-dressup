/* ride-place-france.js — France (DU.RIDE_PLACE.france): a ride through Paris, from the little airport where she lands
   with her bike to the foot of the iron tower. Made with the land kit (ride-land.js); the models are in
   ride-place-france-models.js (DU.rideScene.france.make).

     1 "השדרה"   a boulevard of cream buildings with grey roofs and iron balconies full of flowers; cafés with striped
                 awnings and little round tables, a bakery, a cake shop, a flower shop; plane trees and street lamps,
                 painters at their easels (they wave when she rings), pigeons (they fly up when she rings), a poodle
                 that crosses; croissants, baguettes and macarons to collect
     2 "הנהר"    along the river: book stalls on the wall, boats on the water; over the stone bridge with its lamps;
                 through the great arch (2 stars)
     3 "המגדל"   gardens with clipped trees in rows, fountains, flowers; she rides between the legs of the iron tower
                 (2 stars) and arrives under it, by a carousel (its horses bob when she rings) and balloon carts

   Everything is the spec below (DU.rideLand.place); build(kit) adds what the kit has no rule for: the rows of buildings
   (merged by fives: three draws per 90 m or so) with the café tables before their cafés, the pavements, the book stalls (stamped),
   the boats on the river. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, F = DU.rideScene.france;
  const PI = Math.PI;
  const still = (kind, more) => (rnd, o) => F.still(kind, Object.assign({ seed: o.seed || 0 }, more || {})); // a model of ours for the instanced scatter
  const make = (kind, opts) => () => F.make(kind, opts);
  const PAVE = '#e9dfcc';
  const BLV = { front: 15.2, tables: 12.7, lamp: 5.9, tree: 7.6 }; // the boulevard: where things stand (metres from the middle)

  const spec = {
    seed: 7521,
    heading: 0,
    road: 'asphalt',
    base: { y: -1.5, color: '#a6d888' },
    land: { ground: ['#a6d888', '#96cd78'], roll: 0, slope: 0, width: 150 },
    backdrops: [{ kind: 'city', dir: 0, span: 220, h: 40, color: '#d8d6dc', haze: 0.45 }, { kind: 'city', dir: 170, span: 140, h: 34, color: '#d6d3da', haze: 0.5 }],
    texts: { start: 'רוכבים בפריז!', arrive: 'הגעת לפריז!', row: 'רכבת בפריז עד המגדל', arch: 'ברוכה הבאה לפריז!', archBack: 'כל הכבוד!' },

    stretches: [
      { id: 'blvd', name: 'השדרה',
        path: [{ go: 64, mark: 'gate' }, { r: 160, turn: -18 }, { go: 90, rise: 2, mark: 'cafes' }, { r: 140, turn: 26 }, { go: 80, rise: -2, mark: 'square' }, { r: 180, turn: -12 }, { go: 40 }],
        land: { ground: ['#e2d8c6', '#d9cfbc'], verge: PAVE, width: 90 },
        sky: { base: 'day', fog: '#e4eefa', far: 400 },
        scatter: [
          { model: still('platane', { h: 9 }), every: 12, lat: [-BLV.tree, BLV.tree], s: ['gate+30', 'river'] },
          { model: still('lamp'), variants: 2, every: 24, lat: [-BLV.lamp, BLV.lamp], face: 'road', s: ['gate+6', 'river'], offset: 6 },
        ],
        things: [
          { model: () => F.make('airport', { text: 'ברוכה הבאה לפריז!' }), s: 'start-38', lat: -17.5, face: 'road' },  // she rides out of the little airport
          { model: () => F.make('plane'), s: 'start-62', lat: 30, turn: 200 },
        ],
        actors: [ // painters wave their brushes, pigeons fly up and come back, a poodle barks hello
          { make: make('painter', { seed: 0 }), s: 'gate+52', lat: -10.4, face: 'road' }, { make: make('painter', { seed: 4 }), s: 'cafes+40', lat: 10.4, face: 'road' },
          { make: make('painter', { seed: 2 }), s: 'square+30', lat: -10.4, face: 'road' },
          { make: make('pigeons', { seed: 1 }), s: 'gate+30', lat: 8.6 }, { make: make('pigeons', { seed: 2, n: 9 }), s: 'cafes+12', lat: -9 },
          { make: make('pigeons', { seed: 3 }), s: 'square+60', lat: 9 },
          { make: make('poodle', { seed: 2 }), s: 'cafes+70', lat: 9.6, face: 'road' },
        ],
        beats: ['line', 'croissants', 'baguettes', 'pigeons', 'zig', 'poodle', 'macarons', 'jumpstars', 'bigstar', 'croissants', 'line'] },

      { id: 'river', name: 'הנהר',
        // up onto the quay (the land rises with the way; the river stays low beside it), along it, over the bridge
        path: [{ go: 30, rise: 3, mark: 'quai' }, { r: 200, turn: -10, rise: 4 }, { go: 130, mark: 'books' }, { r: 130, turn: 40 }, { go: 96, road: { kind: 'bridge', style: 'stone', rails: false }, mark: 'pont' }, { go: 34, mark: 'arc' }, { go: 30 }],
        land: { ground: ['#a6d888', '#96cd78'], verge: PAVE, width: 150 },
        sky: { base: 'day', fog: '#e2f0fb', far: 460 },
        things: [
          { model: () => F.make('pont', { len: 96, arches: 3 }), s: 'pont+48', lat: 0, pad: 0 },
          { model: () => F.make('arc'), s: 'arc+12', lat: 0, gate: true, pad: 6 },
        ],
        scatter: [
          { model: still('platane', { h: 9 }), every: 12, lat: -7.4, s: ['quai', 'books+150'] },
          { model: still('lamp'), variants: 2, every: 24, lat: -5.9, face: 'road', s: ['quai', 'books+150'] },
          { model: still('platane', { h: 10 }), n: 30, lat: [12, 60], s: ['pont+96', 'tower'] },
        ],
        beats: ['line', 'macarons', 'zig', 'baguettes', 'heart', 'line', 'croissants', 'bigstar'] },

      { id: 'tower', name: 'המגדל',
        path: [{ go: 60, rise: -7, mark: 'gardens' }, { r: 260, turn: 10 }, { go: 110, mark: 'fountains' }, { go: 120, mark: 'lawn' }],
        road: { kind: 'dirt', col: '#eadbbd', col2: '#e2d2b2', rut: '#dccaa6', fringe: '#cfe3a8', pebbles: false },
        land: { ground: ['#a9dc86', '#9ad27a'], verge: '#b9e396', roll: 0.4, width: 150 },
        sky: { base: 'meadow', top: '#6fa8f5', hor: '#fff0e0', fog: '#f4e8e6', glow: '#ffd9a8', glowK: 0.35, far: 560 },
        things: [
          { model: () => F.make('tower'), s: 'end+8', lat: 0, pad: 0 },
          { model: () => F.make('fountain', { r: 5 }), s: 'fountains+20', lat: -22, pad: 7 }, { model: () => F.make('fountain', { r: 5 }), s: 'fountains+20', lat: 22, pad: 7 },
          { model: () => F.make('fountain', { r: 6.5 }), s: 'lawn+30', lat: -30, pad: 9 },
          { model: () => F.make('balloonstand', { seed: 0 }), s: 'end-12', lat: -8.4, face: 'road' }, { model: () => F.make('balloonstand', { seed: 1 }), s: 'end+3', lat: 9.2, face: 'road' },
          { model: () => F.make('flag', { h: 8, w: 2.6 }), s: 'gardens+4', lat: -7, face: 'road' }, { model: () => F.make('flag', { h: 8, w: 2.6, seed: 5 }), s: 'gardens+4', lat: 7, face: 'road' },
        ],
        actors: [
          { make: make('carousel'), s: 'end-25', lat: 14.5, face: 'road', range: 220 },   // before the front legs of the tower
          { make: make('pigeons', { seed: 4 }), s: 'fountains+40', lat: 8 }, { make: make('pigeons', { seed: 5, n: 8 }), s: 'end-20', lat: -9 },
          { make: make('painter', { seed: 5 }), s: 'lawn+20', lat: 11, face: 'road' },
          { make: make('poodle', { seed: 0 }), s: 'end-2', lat: -7, face: -120 },
        ],
        scatter: [
          { model: still('topiary', { shape: 'cone' }), variants: 1, every: 10, lat: [-6.6, 6.6], s: ['gardens', 'end-24'] },
          { model: still('topiary', { shape: 'ball', pot: true }), variants: 1, every: 20, lat: [-9.4, 9.4], s: ['gardens+5', 'end-24'] },
          { model: 'flowers', opts: { cols: ['#ff8fc0', '#ffd54d', '#ffffff', '#ff6b7a'] }, n: 120, lat: [10, 34], s: ['gardens', 'end-10'] },
          { model: still('lamp'), variants: 2, every: 30, lat: [-5.9, 5.9], face: 'road', s: ['gardens', 'end-20'], offset: 15 },
          { model: still('platane', { h: 10 }), n: 50, lat: [36, 110], s: ['gardens', 'end+60'] },
        ],
        beats: ['line', 'macarons', 'poodle', 'zig', 'croissants', 'pigeons', 'jumpstars', 'baguettes', 'line'] },
    ],
    // the river: its level just above the far ground (−1.5), so it shows; the quay and the bridge stand 8 m over it
    // (points every 40 m or so, so that it follows the bends of the way beside it)
    water: [{ kind: 'river', pts: [['quai-90', 32, -1], ['quai-50', 31, -1], ['quai-10', 30, -1], ['quai+30', 30, -1], ['books', 30, -1], ['books+45', 30, -1], ['books+90', 30, -1], ['books+130', 31, -1], ['pont+48', 0, -1], ['pont+48', -150, -1]], w: 38, depth: 0.4, bank: 5, color: '#73c3e4', edge: '#a9dcef' }],
    patches: [{ s: ['end-30', 'end+60'], lat: [-30, 30], colors: ['#eadbbd', '#e2d2b2'], flat: true },
      { s: ['start-90', 'gate+14'], lat: [-90, -10], colors: ['#a6d888', '#96cd78'] }, { s: ['start-90', 'gate+14'], lat: [10, 90], colors: ['#a6d888', '#96cd78'] }], // grass round the airport

    /* the bits this place adds to the level (each takes about 24 m from s on) */
    beats: {
      croissants(s, h) { const l = h.kit.lane(); for (let i = 0; i < 3; i++) h.treasure(F.make('croissant', { seed: i + Math.round(s) }), s + 5 + i * 6, l, i === 1 ? 'heart' : 'star'); },
      baguettes(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.treasure(F.make('baguette', { seed: Math.round(s) }), s + 6, a, 'heart'); h.kit.line(s + 9, 3, (a + b) / 2, 2.6); h.treasure(F.make('baguette', { seed: Math.round(s) + 1 }), s + 19, b, 'heart'); },
      macarons(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(F.make('macaron', { seed: Math.round(s) }), s + 14, h.kit.other(l), 'gem'); },
      poodle(s, h) { const sd = h.kit.side(); h.crosser(F.make('poodle', { seed: Math.round(s) % 3, mode: 'sit' }), s + 14, sd, { speed: 1.6, kind: 'poodle', sorry: 'הב! סליחה!', cry: woof(h.api) }); h.kit.line(s + 3, 3, 0); },
    },

    /* the moments of the way */
    enter: {
      tower(api) { [523, 659, 784, 659, 880, 784].forEach((f, i) => api.tone(f, { at: i * 0.16, dur: 0.22, type: 'triangle', vol: 0.06 })); }, // a little tune of the carousel
    },

    /* what the kit has no rule for */
    build(kit) {
      const T = kit.T, root = kit.root, pos = kit.pos, flat = (s, lat) => { const q = kit.at(s, lat, 0); q.y = kit.groundAt(q.x, q.z); return q; };
      const s0 = pos('start') - 20, s1 = pos('river') + 6;
      kit.paint(s0, s1, -BLV.front, -4.75, PAVE, 0.05); kit.paint(s0, s1, 4.75, BLV.front, PAVE, 0.05);
      // the buildings: blocks of four to seven bays side by side along the way, merged by threes; a café table before every café
      const cafe = F.still('cafe', { seed: 0 }), cafe2 = F.still('cafe', { seed: 1 }), cafe3 = F.still('cafe', { seed: 2 });
      [[-1, 'gate+22', 'river-2', 0], [1, 'gate+28', 'river-2', 3], [-1, 'quai', 'books+120', 6]].forEach(([sd, a, b, seed0]) => {
        const lat = sd * (BLV.front + 6), end = pos(b);
        let s = pos(a), prev = null, batch = [], bs = s, i = 0, prevW = 0;
        const flush = () => { if (!batch.length) return; kit.add(F.merged(batch), (bs + s) / 2); batch = []; };
        while (s < end) {
          const bays = 4 + ((seed0 + i * 3) % 4), W = bays * 3, q = flat(s, lat);
          if (prev && Math.hypot(q.x - prev.x, q.z - prev.z) < (W + prevW) / 2 + 0.15) { s += 0.5; continue; }
          const seed = seed0 + i, ry = kit.faceOf('road', q, lat), shops = F.shopsOf(seed, bays);
          batch.push({ kind: 'block', opts: { seed, bays }, x: q.x, y: q.y, z: q.z, ry });
          shops.forEach((k, j) => { // a table before every café
            if (k !== 'cafe') return;
            const along = (j + 0.5) * 3 - W / 2, c = Math.cos(ry), sn = Math.sin(ry), fx = q.x + along * c + (6 + 2.4) * sn, fz = q.z - along * sn + (6 + 2.4) * c; // its front is 6 m from its middle
            kit.stamp([cafe, cafe2, cafe3][(seed + j) % 3], fx, kit.groundAt(fx, fz), fz, ry + (j % 2 ? 0.3 : -0.2));
          });
          if (batch.length === 1) bs = s;
          prev = q; prevW = W; i++;
          if (batch.length === 5) flush();
          s += 6;
        }
        flush();
      });
      // the book stalls on the wall of the quay, stamped into the mesh of the way
      const stalls = [0, 1, 2].map((v) => F.still('bookstall', { seed: v }));
      for (let s = pos('quai') + 6, i = 0; s < pos('books') + 128; s += 2.45, i++) kit.stampAt(stalls[(i * 7) % 3 === 2 && i % 5 ? 0 : (i * 7) % 3], s, 6.8, 0, PI / 2); // (+90°: its front looks to her left, at the road)
      kit.paint(pos('quai'), pos('books') + 128, 4.75, 8.1, PAVE, 0.05);
      // the boats: two along the quay, one that passes under the stone bridge
      const boats = [[pos('books') - 10, 30, 2.2, 1], [pos('books') + 120, 34, -1.6, -1]].map(([s, lat, v, dir], i) => { const obj = F.make('boat', { seed: i }); root.add(obj); return { obj, s, lat, v, along: true }; });
      const sP = pos('pont') + 48, cross = F.make('boat', { seed: 4 }); root.add(cross);
      boats.push({ obj: cross, s: sP, lat: -60, v: 2.0, along: false });
      // she rides under the tower between its legs: it flashes nothing, but sings and gives two stars
      kit.gates.push({ s: pos('end') - 10, obj: null, stars: 2 });
      const qa = pos('quai') - 60, qb = pos('books') + 120;
      return {
        update(dt, t, sNow) {
          boats.forEach((b) => {
            const near = Math.abs(sNow - (b.along ? b.s : sP)) < 300;
            b.obj.visible = near;
            if (!near) return;
            let q;
            if (b.along) { b.s += b.v * dt; if (b.s > qb) b.s = qa; if (b.s < qa) b.s = qb; q = kit.at(b.s, b.lat, 0); b.obj.rotation.y = q.ry + (b.v > 0 ? 0 : PI); }
            else { b.lat += b.v * dt; if (b.lat > 90) b.lat = -90; q = kit.at(sP, b.lat, 0); b.obj.rotation.y = q.ry - PI / 2; }
            const w = kit.waterAt(q.x, q.z);
            b.obj.position.set(q.x, w ? w.level : -1, q.z);
            b.obj.userData.update(dt, t);
          });
        },
      };
    },

    /* the icon: the iron tower */
    icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
      + '<path d="M24 3L21 15H27Z" fill="#c9926a"/><path d="M21 15L18 28H30L27 15Z" fill="#c9926a"/>'
      + '<path d="M16 28H32L39 45H31C30 39 27 36 24 36C21 36 18 39 17 45H9Z" fill="#c9926a"/><path d="M14 28H34" fill="none"/>'
      + '<circle cx="24" cy="3" r="1.6" fill="#ff6b6b" stroke="none"/></g></svg>',

    /* arriving: a little waltz of the carousel, and the chime of a happy bell */
    sound(api) {
      [[392, 0], [523, 0.22], [659, 0.44], [784, 0.66], [659, 0.88], [784, 1.1], [1047, 1.36]].forEach(([f, at]) => api.tone(f, { at, dur: 0.26, type: 'triangle', vol: 0.09 }));
      [1319, 1568, 2093].forEach((f, i) => api.tone(f, { at: 1.7 + i * 0.1, dur: 0.35, type: 'sine', vol: 0.06 }));
    },
  };
  /* a poodle's little woof when she comes too close (it is not hurt: it hops aside) */
  function woof(api) { return () => { api.tone(700, { dur: 0.08, type: 'square', vol: 0.04, slide: 520 }); api.tone(760, { at: 0.12, dur: 0.08, type: 'square', vol: 0.04, slide: 560 }); }; }

  F.plan = spec; // the plan, as data
  L.place('france', spec);
})();
