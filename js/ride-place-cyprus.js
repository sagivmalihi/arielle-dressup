/* ride-place-cyprus.js — Cyprus as a place to ride to (the contract is at the top of places.js): she has just landed with
   her bike at the little airport, rides along a coast road on a low cliff over a turquoise sea, up through a white village
   of cats and lemon trees, and down to the beach, where the ride ends on the boardwalk by the ice-cream stand.
   Needs ride.js, the land kit (ride-land.js, ride-land-models.js, ride-land-world.js) and ride-place-cyprus-models.js.

   DU.rideScene.cyprus.plan() → the whole place as ONE spec for the land kit (DU.rideLand.place('cyprus', spec)):
     the way stretch by stretch (its pieces, heights and the name on its plate), the land, sky and water, what stands
     where (scatter, things, actors), the level (the beats of each stretch and the place's own beats), what answers her
     bell, the arrival, the texts. Places along the way are metres or names: a stretch id, a mark of a path piece,
     'start', 'end', with an offset ('village+40').

     coast    ≈ 445 m  "דרך החוף"   the cliff road: the sea and its sailing boats on her left, the great rock standing in
                                    the water, gulls; pink oleanders and palms along the road, olives on the hill
     village  ≈ 405 m  "הכפר הלבן"  up into the white village: houses with blue doors and shutters, walls under
                                    bougainvillea, lemon and orange trees (lemons and oranges are the treasures), cats in
                                    the sun everywhere and now and then one crossing, a donkey, the stone windmill
     beach    ≈ 340 m  "החוף"       down to the sea: the boardwalk along the beach, umbrellas, sandcastles, the lifeguard,
                                    a lagoon of flamingos on her right, a sea turtle walking to the water; the arrival by
                                    the ice-cream stand
   When she rings her bell the cats meow, the flamingos lift their heads and the donkey brays.

   Two keys of ours that the kit does not read (yet): onSea (it stands on the sea, base.y) and onWater (it stands in the
   pond, at its level). Such things and actors are put down by our build(kit), with the height that makes it so.

   The place registers itself with the kit: DU.rideLand.place('cyprus', plan()) → DU.RIDE_PLACE.cyprus. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const C = ((DU.rideScene = DU.rideScene || {}).cyprus = DU.rideScene.cyprus || {});

  /* the sea is the far ground of the whole place; the road starts 7 m above it */
  const SEA_Y = -7;

  /* ---------- our models, in the shapes the kit takes ---------- */
  /* for scatter: (rnd, o) → the still geometry of a model (o.seed = the variant the kit asks for) */
  const still = (kind, opts) => (rnd, o) => C.still(kind, Object.assign({}, opts, { seed: (o && o.seed) || 0 }));
  /* for things and actors: () → a live model. Every live animal is also noted here, so the bell can find who is near
     (the list keeps only those of the ride that is on: see build) */
  let who = [], KIT = null;
  const live = (kind, opts, tag) => () => { const m = C.make(kind, opts); if (tag) who.push({ tag, obj: m }); return m; };
  /* the height of the ground under an object of the world (the kit of the ride that is on) */
  const groundUnder = (obj) => (KIT ? KIT.groundAt(obj.position.x, obj.position.z) : obj.position.y);

  /* ---------- the level: the place's own beats (each takes about 24 m from s on, like the game's own) ---------- */
  const meow = (api) => () => { api.tone(880, { dur: 0.14, type: 'triangle', vol: 0.09, slide: 1320 }); api.tone(1320, { at: 0.12, dur: 0.22, type: 'triangle', vol: 0.07, slide: 760 }); };
  let n = 0;
  const BEATS = {
    /* gulls standing on the road: they fly up when she comes near (the game's pigeons); a ring of the bell first thanks her */
    gulls(s, h) {
      const l = h.kit.lane() * 0.6;
      for (let i = 0; i < 4; i++) h.put('pigeon', 'gull', C.make('gull', { mode: 'stand', seed: n++, size: 0.95 }), s + 11 + (i % 2) * 1.6 - 0.8, l + (i - 1.5) * 0.7, { flock: s });
      h.hint(s - 8, 'bell'); h.kit.line(s + 16, 3, l);
    },
    /* a row of stars, then two lemons (5 stars each) */
    lemons(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(C.make('lemon', { seed: n++ }), s + 12, l, 'heart'); h.treasure(C.make('lemon', { seed: n++ }), s + 16, l, 'heart'); },
    /* a zigzag of stars that ends on an orange */
    oranges(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.kit.zig(s + 2, 4, 1.3); h.treasure(C.make('orange', { seed: n++ }), s + 18, b, 'heart'); },
    /* a cat crosses the road ahead of her; if she comes too close it hops aside */
    cat(s, h) { const sd = h.kit.side(); h.crosser(C.make('cat', { mode: 'sit', seed: n++, size: 1.15 }), s + 13, sd, { kind: 'cat', speed: 1.5, cry: meow(h.api), sorry: 'מיאו! סליחה!' }); h.kit.line(s + 3, 3, 0); },
    /* a basket of lemons left on the road: soft, hop over it (the stars are above it) */
    basket(s, h) { const l = h.kit.lane(); h.kit.line(s + 1, 2, l); h.obstacle(C.make('basket', { seed: n++ }), s + 11, l, 'basket'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
    /* a beach ball rolled onto the boardwalk */
    ball(s, h) { const l = h.kit.lane(); h.obstacle(C.make('beachball', { seed: n++ }), s + 11, l, 'beachball'); h.kit.arc(s + 11, l); },
  };

  /* ---------- the plan ---------- */
  C.plan = function () {
    who = []; n = 0;
    const cats = [], flamingos = [], wet = [];
    // the cats of the village that answer her bell: on doorsteps and by the road, every 34 m, sides taking turns
    // (a little bigger than the cats of the street at home, so she sees them from the saddle among the houses)
    for (let k = 0; k < 11; k++) cats.push({ make: live('cat', { seed: 10 + k, mode: ['sit', 'loaf', 'sun'][k % 3], size: 1.2 }, 'cat'), s: 'village+' + (24 + k * 34), lat: (k % 2 ? 1 : -1) * (5.5 + (k % 3) * 0.35), face: 'road', turn: (k % 2 ? 1 : -1) * 25 });
    // two cats by the airport and one on the boardwalk: Cyprus has cats everywhere
    cats.push({ make: live('cat', { seed: 30, mode: 'sit', variant: 'ginger' }, 'cat'), s: 24, lat: 5.6, face: 'road', turn: -30 }, { make: live('cat', { seed: 31, mode: 'loaf', variant: 'white' }, 'cat'), s: 40, lat: -5.8, face: 'road' }, { make: live('cat', { seed: 32, mode: 'sun', variant: 'calico' }, 'cat'), s: 'kiosk+20', lat: -5.4, face: 'road' });
    // the flamingos of the lagoon, some feeding and some standing tall; on the water (onWater: stand at the pond's level)
    [[8, 18], [14, 23], [19, 29], [26, 20], [31, 33], [38, 24], [44, 28], [50, 19], [57, 31]].forEach(([ds, lat], k) => flamingos.push({ make: live('flamingo', { seed: k, shadow: false }, 'flamingo'), s: 'lagoon+' + ds, lat, y: -0.12, face: k * 70, onWater: true, look: false }));
    let arrived = false;

    const spec = {
      seed: 357,
      base: { water: true, y: SEA_Y, color: '#3fc6d8' },
      land: { ground: ['#e3d9a0', '#d6cf8f'], verge: '#e9dfb0', sand: '#f3e2b3', earth: '#d9b98a' },
      stretches: [
        { id: 'coast', name: 'דרך החוף', sky: 'sea', road: 'asphalt',
          path: [{ go: 70 }, { r: 160, turn: -22, rise: 2 }, { go: 50, rise: 3 }, { r: 120, turn: 30, rise: -2, mark: 'bay' }, { go: 40, mark: 'rock' }, { r: 140, turn: -26, rise: 2 }, { go: 60, rise: -1 }, { r: 150, turn: 14 }],
          // the cliff: on her left the land falls to the sea in 16 m, on her right the hill climbs gently
          land: { left: { slope: -0.5, reach: 18 }, right: { slope: 0.14, roll: 2, reach: 70 }, width: 140 },
          scatter: [
            { model: still('oleander'), every: 9, lat: 6.6, side: 'right', wobble: 3, gaps: 0.15, face: 'road', variants: 3, scale: [0.85, 1.05], clear: 5.4 },
            { model: still('oleander'), every: 13, lat: 6.0, side: 'left', wobble: 4, gaps: 0.35, face: 'road', variants: 3, scale: [0.75, 0.95], clear: 5.2 },
            { model: still('palm'), every: 26, lat: 9.5, side: 'right', wobble: 6, variants: 3 },
            { model: still('palm'), every: 44, lat: 7.4, side: 'left', wobble: 8, variants: 3, seed: 1 },
            { model: still('olive'), per: 7, lat: [14, 55], side: 'right', variants: 2, scale: [0.8, 1.25] },
            { model: still('cypress'), per: 3, lat: [18, 65], side: 'right', variants: 2 },
            { model: 'rock', opts: { cols: ['#e0cf9e', '#cdb98a'] }, per: 10, lat: [8, 30], scale: [0.6, 1.6] },
            { model: 'grass', opts: { cols: ['#b8c97a', '#a9bd6c'] }, per: 35, lat: [5.5, 40] },
          ],
          things: [
            { model: live('searock', { seed: 0 }), s: 'rock+30', lat: -95, onSea: true, pad: 0 },
            { model: live('sailboat', { seed: 0 }), s: 'coast+60', lat: -48, face: 30, onSea: true, pad: 0 },
            { model: live('sailboat', { seed: 1 }), s: 'bay+10', lat: -85, face: -20, onSea: true, pad: 0 },
            { model: live('sailboat', { seed: 3 }), s: 'rock+90', lat: -40, face: 160, onSea: true, pad: 0 },
            { model: live('sailboat', { seed: 4 }), s: 'coast+380', lat: -120, face: 60, onSea: true, pad: 0 },
          ],
          actors: [
            { make: live('gull', { seed: 0, y: 9, radius: 10 }), s: 'coast+90', lat: -14, look: false, hello: false },
            { make: live('gull', { seed: 1, y: 13, radius: 16 }), s: 'rock+10', lat: -40, look: false, hello: false },
            { make: live('gull', { seed: 2, y: 8, radius: 8 }), s: 'coast+330', lat: -10, look: false, hello: false },
          ],
          beats: ['line', 'zig', 'gulls', 'jumpstars', 'bigstar', 'line', 'heart', 'gulls', 'zig', 'gem'] },

        { id: 'village', name: 'הכפר הלבן', sky: 'day', road: 'cobbles',
          path: [{ go: 45, rise: 6 }, { r: 70, turn: 45, rise: 3 }, { go: 60, mark: 'square' }, { r: 60, turn: -50 }, { go: 50, mark: 'donkey' }, { r: 90, turn: 35, rise: -1 }, { go: 60, mark: 'mill' }, { r: 80, turn: -25, rise: -2 }],
          land: { ground: ['#e6dcb4', '#dcd2a6'], verge: '#efe6c8', left: { slope: 0.06, reach: 30 }, right: { slope: 0.1, reach: 40 }, width: 120 },
          // a street of white houses behind garden walls; the walls and the cats on them come in the same rhythm (every 15 m)
          scatter: [
            { model: still('house'), every: 15, lat: 12.5, face: 'road', variants: 4, jitter: 0.1 },
            { model: still('wall', { len: 8 }), every: 15, offset: 7.5, lat: 7.6, face: 'road', variants: 3, jitter: 0 },
            { model: still('wall', { len: 8, gate: true }), every: 30, offset: 0, lat: 7.6, face: 'road', variants: 2, jitter: 0 },
            { model: still('cat', { mode: 'sun', size: 1.2 }), every: 15, offset: 9.5, lat: 7.6, y: 1.43, face: 'road', turn: 90, variants: 3, gaps: 0.45, jitter: 0.4 },
            { model: still('cat', { mode: 'loaf', size: 1.2 }), every: 30, offset: 5, lat: 7.6, y: 1.43, face: 'road', variants: 3, seed: 3, gaps: 0.5, jitter: 0.6 },
            { model: still('citrus', { fruit: 'lemon' }), every: 30, offset: 4, lat: 9.8, variants: 2 },
            { model: still('citrus', { fruit: 'orange' }), every: 30, offset: 19, lat: 9.8, variants: 2 },
            { model: still('olive'), per: 3, lat: [24, 60], variants: 2 },
            { model: still('cypress'), per: 2, lat: [22, 60], variants: 2 },
          ],
          things: [
            { model: live('windmill', { seed: 0 }), s: 'mill+12', lat: 24, face: 'road', pad: 6 },
          ],
          actors: cats.slice(0, 11).concat([
            { make: live('donkey', { seed: 0 }, 'donkey'), s: 'donkey+12', lat: -6.6, face: 'road', turn: 25 },
          ]),
          beats: ['lemons', 'cat', 'oranges', 'basket', 'zig', 'lemons', 'cat', 'bigstar', 'oranges', 'jumpstars'] },

        { id: 'beach', name: 'החוף', sky: 'sea', road: 'asphalt',
          path: [{ go: 70, rise: -9, mark: 'down' }, { r: 120, turn: -30, rise: -6.5 }, { go: 80, road: 'boardwalk', mark: 'lagoon' }, { r: 160, turn: 20, road: 'boardwalk' }, { go: 70, road: 'boardwalk', mark: 'kiosk' }],
          // sand on both sides, falling to the sea on her left; the lagoon (water below) on her right
          land: { ground: ['#f3e2b3', '#ecd8a4'], verge: '#f6e7bd', left: { slope: -0.05, reach: 40 }, right: { slope: 0.02, reach: 50 }, width: 110 },
          scatter: [
            { model: still('umbrella', { beds: 2 }), per: 9, lat: [10, 28], side: 'left', s: ['lagoon-20', 'end'], face: 'road', jitter: 0.8, variants: 4 },
            { model: still('umbrella', { beds: 1, straw: true }), per: 3, lat: [12, 26], side: 'left', s: ['lagoon-20', 'end'], variants: 1 },
            { model: still('sandcastle'), per: 3, lat: [7, 14], side: 'left', s: ['lagoon-20', 'end'], variants: 2, jitter: 0.6 },
            { model: still('shells'), per: 14, lat: [5.4, 20], s: ['lagoon-30', 'end'], variants: 2 },
            { model: still('palm'), every: 18, lat: 7.6, side: 'right', wobble: 4, variants: 3 },
            { model: still('oleander'), every: 18, offset: 9, lat: 6.6, side: 'right', face: 'road', variants: 3, scale: [0.8, 1] },
            { model: 'reed', per: 20, lat: [11, 40], side: 'right', s: ['lagoon', 'kiosk'], where: 'shore' },
          ],
          things: [
            { model: live('lifeguard'), s: 'lagoon+30', lat: -21, face: 'road', pad: 4 },
            { model: live('sailboat', { seed: 2 }), s: 'lagoon+60', lat: -90, face: 80, onSea: true, pad: 0 },
          ],
          actors: flamingos.concat([
            // the turtle and her babies walk across the sand to the sea (the tick moves her, about 35 cm a second)
            { make: live('turtle', { seed: 0, babies: 3, size: 1.3 }), s: 'lagoon+6', lat: -8, face: 'away', look: false, hello: false, range: 120,
              tick(obj, dt) {
                const u = obj.userData; u.went = (u.went || 0) + dt;
                if (u.went > 80) return; // (in the sea by then)
                obj.position.x += Math.sin(obj.rotation.y) * 0.35 * dt; obj.position.z += Math.cos(obj.rotation.y) * 0.35 * dt;
                obj.position.y = Math.max(groundUnder(obj), SEA_Y - 0.2); u.walk(dt, 0.35);
              } },
            { make: live('gull', { seed: 5, y: 8, radius: 9 }), s: 'lagoon+40', lat: -24, look: false, hello: false },
            { make: live('gull', { seed: 6, mode: 'stand' }), s: 'kiosk+8', lat: -6.0, look: false, hello: false },
            // the ice-cream stand by the end of the way: its seller waves when she rings and when she arrives
            { make: live('icecream', {}, 'kiosk'), s: 'end-2', lat: 7.4, face: 'road', look: false },
          ]).concat(cats.slice(13)),
          beats: ['line', 'ball', 'zig', 'jumpstars', 'heart', 'ball', 'gem', 'line'] },
      ],
      water: [{ kind: 'pond', s: 'lagoon+34', lat: 26, r: 17, rz: 12, drop: 0.6, turn: 0 }],
      // the mountains far inland, on her right (dir: degrees from the way she rides, − = to her right), soft green hills nearer
      backdrops: [{ kind: 'mountains', dir: -65, span: 110, h: 150, color: '#a9bfd8', n: 6 }, { kind: 'hills', dir: -40, span: 90, h: 45, color: '#b8cf9a', dist: 1100 }],
      things: [
        // the little airport where she lands: the gate over the road (she rides through it: +2 stars) and the flag
        { model: live('airgate'), s: 14, lat: 0, face: 'back', gate: true, stars: 2, pad: 7 },
        { model: live('palm', { seed: 1 }), s: 8, lat: 8.5, pad: 2 }, { model: live('palm', { seed: 2 }), s: 20, lat: -8.5, pad: 2 },
      ],
      actors: cats.slice(11, 13),
      beats: BEATS,
      // the arrival: the game's balloon arch and her friends on the boardwalk (the ice-cream stand is an actor above)
      arch: true, friends: true,
      bell(api) { // the sounds of who answered (the kit already made them move and counted the stars)
        const g = api.g, P = api.P;
        const near = (tag) => who.some((w) => { if (w.tag !== tag || !w.obj.visible) return false; const ds = P.near(w.obj.position.x, w.obj.position.z).s - g.s; return ds < 40 && ds > -8; });
        if (near('cat')) { meow(api)(); api.tone(990, { at: 0.35, dur: 0.12, type: 'triangle', vol: 0.06, slide: 1400 }); }
        if (near('flamingo')) { api.tone(330, { at: 0.1, dur: 0.18, type: 'square', vol: 0.03, slide: 290 }); api.tone(350, { at: 0.32, dur: 0.18, type: 'square', vol: 0.03, slide: 300 }); }
        if (near('donkey')) { api.tone(620, { at: 0.15, dur: 0.3, type: 'sawtooth', vol: 0.035, slide: 900 }); api.tone(420, { at: 0.5, dur: 0.4, type: 'sawtooth', vol: 0.035, slide: 300 }); }
      },
      texts: { start: 'רוכבים בקפריסין!', arrive: 'הגעת לחוף של קפריסין!', row: 'הגעת לחוף של קפריסין', arch: 'הגענו!', archBack: 'כל הכבוד!' },
      icon: ICON,
      /* arriving: a little fanfare, a gull's call over the sea, and a cat that says hello */
      sound(api) {
        [523, 659, 784, 1047, 1319].forEach((f, i) => api.tone(f, { at: i * 0.09, dur: 0.26, type: 'triangle', vol: 0.1 }));
        api.tone(1500, { at: 0.62, dur: 0.2, type: 'sine', vol: 0.05, slide: 2000 }); api.tone(1700, { at: 0.86, dur: 0.32, type: 'sine', vol: 0.05, slide: 1150 });
        api.tone(880, { at: 1.3, dur: 0.14, type: 'triangle', vol: 0.08, slide: 1320 }); api.tone(1320, { at: 1.42, dur: 0.24, type: 'triangle', vol: 0.06, slide: 760 });
      },
      /* the seller of the ice-cream stand waves her in as she arrives */
      update(dt, api) {
        if (arrived || api.g.s < api.L - 14) return;
        arrived = true;
        who.forEach((w) => { if (w.tag === 'kiosk' && w.obj.userData.cheer) w.obj.userData.cheer(true); });
      },
    };
    // what stands on the sea or in the lagoon is put down by build (below), at the height of the water there
    [spec].concat(spec.stretches).forEach((z) => ['things', 'actors'].forEach((k) => {
      if (z[k]) z[k] = z[k].filter((d) => { if (!d.onSea && !d.onWater) return true; wet.push(Object.assign({ list: k }, d)); return false; });
    }));
    spec.build = function (kit) {
      KIT = kit; arrived = false;
      who = who.filter((w) => w.obj.parent === kit.root); // (the animals of an earlier ride are gone with its world)
      wet.forEach((d) => {
        const s = kit.pos(d.s), q = kit.at(s, d.lat || 0), g = kit.groundAt(q.x, q.z), w = d.onWater ? kit.waterAt(q.x, q.z) : null;
        const level = d.onSea ? SEA_Y : w ? w.level : g, def = Object.assign({}, d, { y: level - g + (d.y || 0) });
        if (d.list === 'actors') kit.actor(def); else kit.thing(def);
      });
      return { dispose() { KIT = null; who = []; } };
    };
    return spec;
  };
  /* the end of the progress bar and the end-card row: a beach umbrella over a little wave */
  const ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#3b3560" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M24 21V41" fill="none"/>'
    + '<path d="M5 21C7 10.500 15 5 24 5C33 5 41 10.500 43 21C39.500 18.500 35.500 18.500 33.500 21C31 18.500 27 18.500 24 21C21 18.500 17 18.500 14.500 21C12.500 18.500 8.500 18.500 5 21Z" fill="#ff8fc0"/>'
    + '<path d="M24 5C20.500 9 19 14.500 19.300 20C21 18.600 22.600 18.800 24 21C25.400 18.800 27 18.600 28.700 20C29 14.500 27.500 9 24 5Z" fill="#fff" stroke-width="2"/>'
    + '<circle cx="35" cy="37" r="4.200" fill="#ffe14d" stroke-width="2.200"/>'
    + '<path d="M3 44Q7.500 40.500 12 44T21 44T30 44T39 44T46 43" fill="none" stroke="#3fa8d8"/>'
    + '</g></svg>';
  /* the beats this place adds to the game's own */
  C.BEATS = Object.keys(BEATS);

  if (DU.rideLand && DU.rideLand.place) DU.rideLand.place('cyprus', C.plan());
})();
