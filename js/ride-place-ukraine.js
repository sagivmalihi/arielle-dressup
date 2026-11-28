/* ride-place-ukraine.js — Ukraine as a place to ride to (the contract is at the top of places.js): a peaceful, sunny
   countryside. She lands with her bike at a little airfield among the fields, rides through endless sunflowers under a
   big blue sky, through a village of white thatched cottages, down over a wide river on a wooden bridge and up past the
   windmills and the wheat, to the village green, where a big arch of flowers and a table with a round festive bread
   wait for her. Needs ride.js, the land kit (ride-land.js, ride-land-models.js, ride-land-world.js) and
   ride-place-ukraine-models.js.

   DU.rideScene.ukraine.plan() → the whole place as ONE spec for the land kit (DU.rideLand.place('ukraine', spec)):
     the way stretch by stretch (its pieces, heights and the name on its plate), the land, sky and water, what stands
     where (scatter, things, actors), the level (the beats of each stretch and the place's own beats), what answers her
     bell, the arrival, the texts. Places along the way are metres or names: a stretch id, a mark of a path piece,
     'start', 'end', with an offset ('village+40').

     fields   ≈ 470 m  "שדות החמניות"  long sweeping curves over rolling land through sunflower fields on both sides, all
                                       of them looking at her; tall smiling sunflowers along the road, storks circling,
                                       mown patches with haystacks, bees, beehives, a row of poplars far away
     village  ≈ 400 m  "הכפר"          white cottages with thatched roofs and flowers painted on the walls, woven fences
                                       with clay jugs, cherry trees, mallows, storks on their nests, children who wave,
                                       a well; geese cross the road with a honk; flower wreaths are the treasures
     river    ≈ 360 m  "הנהר"          down to a wide river and over the wooden bridge, willows and boats, up past wheat
                                       and poppies to the windmills on the hill, and the village green: the arrival
   When she rings her bell, the storks clap their beaks and the sunflowers nearest her turn to look at her.

   The fields are thousands of copies of a flower of 9 to 32 triangles (DU.rideScene.ukraine.liteGeo), scattered by the
   kit in pieces of 120 m so what is out of sight is not drawn.

   The place registers itself with the kit: DU.rideLand.place('ukraine', plan()) → DU.RIDE_PLACE.ukraine. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const U = ((DU.rideScene = DU.rideScene || {}).ukraine = DU.rideScene.ukraine || {});

  /* ---------- our models, in the shapes the kit takes ---------- */
  /* for scatter: (rnd, o) → the still geometry of a model (o.seed = the variant the kit asks for) */
  const still = (kind, opts) => (rnd, o) => U.still(kind, Object.assign({}, opts, { seed: (o && o.seed) || 0 }));
  /* a flower of the fields (one geometry for all its copies) */
  const lite = (kind) => () => U.liteGeo(kind);
  /* for things and actors: () → a live model. Every live animal is also noted here, so the bell can find who is near */
  let who = [];
  const live = (kind, opts, tag) => () => { const m = U.make(kind, opts); if (tag) who.push({ tag, obj: m }); return m; };
  /* a stork that circles high over the fields (the kit calls tick every frame while it is near her) */
  const circle = (R, w) => function (obj, dt, t) {
    const u = obj.userData;
    if (!u.c) u.c = [obj.position.x, obj.position.z, (obj.position.x * 0.37 + obj.position.z * 0.11) % 6.28];
    const a = t * w + u.c[2];
    obj.position.x = u.c[0] + Math.cos(a) * R; obj.position.z = u.c[1] + Math.sin(a) * R; obj.rotation.y = -a + (w < 0 ? Math.PI : 0);
  };

  /* ---------- the level: the place's own beats (each takes about 24 m from s on, like the game's own) ---------- */
  const honk = (api) => () => { api.tone(392, { dur: 0.12, type: 'square', vol: 0.04, slide: 330 }); api.tone(415, { at: 0.16, dur: 0.14, type: 'square', vol: 0.04, slide: 349 }); };
  let n = 0;
  const BEATS = {
    /* a zigzag of stars that ends on a wreath of flowers (5 stars) */
    wreath(s, h) { const a = h.kit.lane(), b = h.kit.other(a); h.kit.zig(s + 2, 4, 1.3); h.treasure(U.make('wreath', { seed: n++ }), s + 18, b, 'heart'); },
    /* a row of stars, then two wreaths */
    wreaths(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(U.make('wreath', { seed: n++ }), s + 12, l, 'heart'); h.treasure(U.make('wreath', { seed: n++ }), s + 16.5, h.kit.other(l) * 0.5, 'heart'); },
    /* a goose and her goslings cross the road ahead of her; if she comes too close they hop aside with a honk */
    geese(s, h) { const sd = h.kit.side(); h.crosser(U.make('goose', { seed: n++, goslings: 2 + (n % 3) }), s + 14, sd, { kind: 'goose', speed: 1.3, cry: honk(h.api), sorry: 'גה-גה! סליחה!' }); h.kit.line(s + 3, 3, 0); h.hint(s + 2, 'bell'); },
    /* a little bale of straw fell on the road: soft, hop over it (the stars are above it) */
    bale(s, h) { const l = h.kit.lane(); h.kit.line(s + 1, 2, l); h.obstacle(U.make('strawbale', { seed: n++ }), s + 11, l, 'bale'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
    /* a pumpkin rolled out of a garden */
    pumpkin(s, h) { const l = h.kit.lane(); h.obstacle(U.make('pumpkin', { seed: n++ }), s + 11, l, 'pumpkin'); h.kit.arc(s + 11, l); },
  };

  /* ---------- the plan ---------- */
  U.plan = function () {
    who = []; n = 0;
    // tall smiling sunflowers along the edge of the fields, sides taking turns every 14 m: they turn to her when she rings
    const tall = [];
    for (let k = 0; k < 32; k++) tall.push({ make: live('sunflower', { seed: k, size: 1.15 }, 'sunflower'), s: 'fields+' + (22 + k * 14), lat: (k % 2 ? 1 : -1) * 5.3, face: 'back', turn: (k % 2 ? -1 : 1) * 25, range: 120 });
    // storks: on nests in the village, and circling high over the fields and the river
    const storksUp = [['fields+60', -30, 11, 26, 0.16], ['fields+200', 40, 14, 34, -0.12], ['fields+360', -20, 12, 22, 0.18], ['river+120', 30, 13, 30, -0.14]]
      .map(([s, lat, y, R, w], k) => ({ make: live('stork', { seed: k, mode: 'fly', y }), s, lat, look: false, hello: false, range: 260, tick: circle(R, w) }));
    const nests = [['village+30', 8.6, 1], ['village+130', -9, 2], ['well+40', 8.8, 2], ['nests+30', -8.8, 1], ['nests+90', 8.6, 2]]
      .map(([s, lat, storks], k) => ({ make: live('storknest', { seed: k, storks }, 'stork'), s, lat, look: false }));
    // children of the village at their gates: they wave when she rings
    const folk = [['village+50', 5.7, true], ['well+12', -5.8, false], ['nests+12', 5.6, false], ['nests+60', -5.6, true], ['geese+20', 5.8, true]]
      .map(([s, lat, girl], k) => ({ make: live('villager', { seed: 10 + k, girl }), s, lat, face: 'road', turn: lat > 0 ? 30 : -30, look: false }));
    let arrived = false;

    return {
      seed: 380,
      base: { y: -14, color: '#cdbb52' }, // (below the bottom of the river valley, so it never covers the land)
      land: { ground: ['#9fd27a', '#8cc76a'], verge: '#a6d884', earth: '#c9a77e' },
      stretches: [
        { id: 'fields', name: 'שדות החמניות', sky: { base: 'meadow', far: 430 }, road: 'asphalt',
          path: [{ go: 80 }, { r: 260, turn: 18, rise: 6 }, { go: 70, rise: -5, mark: 'hay' }, { r: 220, turn: -24, rise: 5 }, { go: 60, rise: -6 }, { r: 300, turn: 16 }],
          // golden ground under the flowers, so the gaps between them read as more flowers; a green verge by the road
          land: { ground: ['#d9c55a', '#cfbb52'], verge: '#a6d884', roll: 3, slope: 0.03, reach: 80, width: 160 },
          scatter: [
            { model: lite('sunflower'), name: 'sunflowers', grid: [1.6, 1.6], lat: [6.4, 12.5], face: 'back', jitter: 0.7, scale: [0.9, 1.2], variants: 1, clear: 5.8 },
            { model: lite('sunflowerFar'), name: 'sunflowers far', grid: [3.0, 3.0], lat: [12.5, 95], face: 'back', jitter: 0.6, scale: [1.1, 1.4], variants: 1 },
            { model: still('poplar'), every: 9, lat: 75, side: 'left', s: ['fields+120', 'fields+420'], variants: 2 },
          ],
          things: [
            // mown patches in the fields (the pad clears the flowers round them): haystacks, round bales, a sheaf
            { model: live('haystack', { seed: 0 }), s: 'hay+10', lat: 32, pad: 14 }, { model: live('haystack', { seed: 1 }), s: 'hay+22', lat: 40, pad: 0 },
            { model: live('bale'), s: 'hay+4', lat: 24, face: 40, pad: 0 }, { model: live('bale'), s: 'hay+30', lat: 29, face: -20, pad: 0 },
            { model: live('haystack', { seed: 1 }), s: 'fields+330', lat: -38, pad: 12 }, { model: live('sheaf', { seed: 1 }), s: 'fields+322', lat: -30, pad: 0 },
            { model: live('beehive', { seed: 0, n: 3 }), s: 'fields+150', lat: -9, face: 'road', pad: 4 },
          ],
          actors: tall.concat(storksUp.slice(0, 3), [
            { make: live('bees', { seed: 0, y: 1.9 }), s: 'fields+70', lat: 6.4, look: false, hello: false },
            { make: live('bees', { seed: 1, y: 1.9 }), s: 'fields+150', lat: -6.8, look: false, hello: false },
            { make: live('bees', { seed: 2, y: 2.0 }), s: 'fields+260', lat: 6.6, look: false, hello: false },
            { make: live('bees', { seed: 3, y: 1.8 }), s: 'fields+400', lat: -6.4, look: false, hello: false },
          ]),
          beats: ['line', 'zig', 'jumpstars', 'bale', 'bigstar', 'line', 'heart', 'zig', 'bale', 'gem'] },

        { id: 'village', name: 'הכפר', sky: 'day', road: 'dirt',
          path: [{ go: 50, mark: 'gate' }, { r: 90, turn: -30 }, { go: 60, mark: 'well' }, { r: 80, turn: 40, rise: 3 }, { go: 70, mark: 'nests' }, { r: 100, turn: -25 }, { go: 70, rise: -2, mark: 'geese' }],
          land: { ground: ['#a6d884', '#94cc72'], verge: '#b4de92', slope: 0.04, roll: 1, reach: 40, width: 140 },
          // a street of cottages behind woven fences; cherry trees in the yards and mallows by the fences
          scatter: [
            { model: still('cottage'), every: 16, lat: 12.8, face: 'road', variants: 4, jitter: 0.1 },
            { model: still('fence', { len: 6 }), every: 6, lat: 7.3, face: 'road', variants: 4, jitter: 0, gaps: 0.08 },
            { model: still('cherrytree'), every: 16, offset: 8, lat: 9.8, variants: 3 },
            { model: still('mallow', { n: 3 }), every: 8, offset: 3, lat: 6.7, face: 'road', variants: 3, gaps: 0.2 },
            { model: lite('sunflower'), every: 5, offset: 2, lat: 6.2, face: 'back', variants: 1, gaps: 0.5, wobble: 2, scale: [1.0, 1.2] },
            { model: still('cherrytree'), per: 2, lat: [20, 50], variants: 2, scale: [0.9, 1.2] },
            { model: still('poplar'), per: 2, lat: [28, 70], variants: 2 },
          ],
          things: [
            { model: live('well'), s: 'well+6', lat: -9.2, face: 'road', pad: 2 },
            { model: live('beehive', { seed: 2, n: 2 }), s: 'nests+40', lat: 10.5, face: 'road', pad: 2 },
          ],
          actors: nests.concat(folk, [
            { make: live('goose', { seed: 7, goslings: 3 }, 'goose'), s: 'well+30', lat: 6.2, face: 'road', turn: 70, look: false },
            { make: live('goose', { seed: 8, grey: true }, 'goose'), s: 'geese+40', lat: -6.0, face: 'road', turn: -60, look: false },
          ]),
          beats: ['wreaths', 'geese', 'zig', 'wreath', 'pumpkin', 'line', 'wreaths', 'geese', 'bigstar', 'jumpstars'] },

        { id: 'river', name: 'הנהר', sky: { base: 'day', far: 520 }, road: 'asphalt',
          path: [{ go: 50, rise: -7 }, { r: 140, turn: 20, rise: -2 }, { go: 46, road: { kind: 'bridge', rails: false }, mark: 'bridge' }, { go: 40, rise: 6 }, { r: 120, turn: -30, rise: 4, mark: 'mills' }, { go: 60, mark: 'green', road: 'dirt' }, { go: 50, road: 'dirt' }],
          // the river valley: down to the water and up again; the hill of the windmills rises on her right
          land: { ground: ['#a6d884', '#94cc72'], verge: '#b4de92', left: { slope: 0.05, reach: 50 }, right: { slope: 0.12, roll: 2, reach: 70 }, width: 150 },
          scatter: [
            { model: still('willow'), per: 9, lat: [8, 40], where: 'shore', variants: 2, scale: [0.9, 1.2] },
            { model: 'reed', per: 30, lat: [6, 40], where: 'shore' },
            { model: lite('wheat'), name: 'wheat', grid: [1.5, 1.5], lat: [6.5, 45], s: ['bridge+60', 'green-10'], face: 'along', jitter: 1.5, scale: [0.9, 1.2], variants: 1 },
            { model: lite('poppy'), name: 'poppies', every: 1.6, lat: 5.9, s: ['bridge+50', 'end-20'], wobble: 1.2, variants: 1, gaps: 0.3 },
            { model: lite('cornflower'), name: 'cornflowers', every: 2.2, offset: 0.8, lat: 6.3, s: ['bridge+50', 'end-20'], wobble: 1.2, variants: 1, gaps: 0.4 },
            { model: still('sheaf'), per: 5, lat: [10, 40], s: ['bridge+70', 'green-10'], variants: 2 },
            { model: lite('sunflowerFar'), name: 'sunflowers of the green', grid: [2.2, 2.2], lat: [22, 60], s: ['green-20', 'end+60'], face: 'back', jitter: 0.7, scale: [1.0, 1.3], variants: 1 },
          ],
          things: [
            // the wooden bridge: the kit draws the deck of a 'bridge' piece; ours adds the rails with their flower boxes
            // and the piles in the water (deck: false). It runs along z: face 'along' lays it along the way
            { model: live('bridge', { span: 46, deck: false, depth: 3 }), s: 'bridge+23', lat: 0, face: 'along', pad: 0 },
            { model: live('rowboat', { seed: 0 }), s: 'bridge+14', lat: -16, face: 60, float: true, bob: 0, pad: 0 },
            { model: live('rowboat', { seed: 1 }), s: 'bridge+32', lat: 19, face: 200, float: true, bob: 0, pad: 0 },
            { model: live('windmill', { seed: 0 }), s: 'mills+20', lat: 34, face: 'road', pad: 6 },
            { model: live('windmill', { seed: 1 }), s: 'mills+60', lat: 50, face: 'road', pad: 6 },
            { model: live('windmill', { seed: 2 }), s: 'mills+40', lat: -44, face: 'road', pad: 6 },
            // the village green: the arch of flowers over the way (instead of the game's balloon arch; its banners are
            // the place's texts), the table with the round bread, cottages round the green
            { model: live('flowerarch', { text: 'ברוכה הבאה!', backText: 'כל הכבוד!' }), s: 'end-9', lat: 0, face: 'back', pad: 6 },
            { model: live('table'), s: 'end+2', lat: 6.6, face: 'road', pad: 2 },
            { model: live('cottage', { seed: 1 }), s: 'end+12', lat: 15, face: 'road', pad: 6 },
            { model: live('cottage', { seed: 2 }), s: 'end+8', lat: -15, face: 'road', pad: 6 },
            { model: live('cottage', { seed: 3 }), s: 'end+26', lat: 0, face: 'back', pad: 6 },
            { model: live('cherrytree', { seed: 0 }), s: 'end-14', lat: 10, pad: 2 }, { model: live('cherrytree', { seed: 1 }), s: 'end-12', lat: -10.5, pad: 2 },
          ],
          actors: storksUp.slice(3).concat([
            { make: live('storknest', { seed: 5, storks: 2 }, 'stork'), s: 'end-2', lat: -9.4, look: false },
            { make: live('stork', { seed: 4, oneLeg: true }, 'stork'), s: 'bridge+30', lat: 9, face: 'road', look: false }, // fishing by the river
            // on the green: the girl who holds out the round bread, and children who cheer when she arrives
            { make: live('villager', { seed: 4, girl: true, hold: 'bread' }, 'green'), s: 'end+1', lat: 4.7, face: 'road', turn: 40, look: false },
            { make: live('villager', { seed: 21, girl: false }, 'green'), s: 'end-3', lat: -5.0, face: 'road', turn: -35, look: false },
            { make: live('villager', { seed: 22, girl: true }, 'green'), s: 'end+3', lat: -5.6, face: 'road', turn: -20, look: false },
          ]),
          beats: ['line', 'zig', 'wreath', 'jumpstars', 'heart', 'line', 'gem'] },
      ],
      water: [{ kind: 'river', pts: [['bridge-40', -150], ['bridge+23', 0], ['bridge+86', 160]], w: 36, bank: 4.5, drop: 3, flow: 0.4 }],
      backdrops: [{ kind: 'hills', dir: 0, span: 200, h: 40, color: '#a9cf92', dist: 1300 }, { kind: 'trees', dir: 150, span: 60, h: 18, color: '#8fbf7a', dist: 900 }],
      things: [
        // the little airfield where she lands: the gate over the road (she rides through it: +2 stars) and the flag
        { model: live('airgate'), s: 14, lat: 0, face: 'back', gate: true, stars: 2, pad: 14 },
        { model: live('flag', { seed: 0 }), s: 8, lat: 7.5, pad: 1 },
      ],
      beats: BEATS,
      // the arrival: our arch of flowers (a thing above) and her friends on the green
      arch: false, friends: true,
      bell(api) { // the sounds of who answered (the kit already made them move and counted the stars)
        const g = api.g, P = api.P;
        const near = (tag, far) => who.some((w) => { if (w.tag !== tag || !w.obj.visible) return false; const ds = P.near(w.obj.position.x, w.obj.position.z).s - g.s; return ds < (far || 40) && ds > -8; });
        if (near('stork')) for (let i = 0; i < 9; i++) api.tone(1200 + (i % 2) * 260, { at: 0.12 + i * 0.07, dur: 0.035, type: 'square', vol: 0.035 }); // the clatter of beaks
        if (near('sunflower', 25)) [1047, 1319, 1568].forEach((f, i) => api.tone(f, { at: 0.05 + i * 0.07, dur: 0.3, type: 'sine', vol: 0.05 }));
        if (near('goose')) honk(api)();
      },
      texts: { start: 'רוכבים באוקראינה!', arrive: 'הגעת לכפר באוקראינה!', row: 'הגעת לכפר באוקראינה', arch: 'ברוכה הבאה!', archBack: 'כל הכבוד!' },
      icon: ICON,
      /* arriving: a little fanfare, the storks clap, a goose says hello */
      sound(api) {
        [523, 659, 784, 1047, 1319].forEach((f, i) => api.tone(f, { at: i * 0.09, dur: 0.26, type: 'triangle', vol: 0.1 }));
        for (let i = 0; i < 10; i++) api.tone(1200 + (i % 2) * 260, { at: 0.65 + i * 0.065, dur: 0.035, type: 'square', vol: 0.03 });
        api.tone(392, { at: 1.45, dur: 0.12, type: 'square', vol: 0.035, slide: 330 }); api.tone(415, { at: 1.62, dur: 0.14, type: 'square', vol: 0.035, slide: 349 });
      },
      /* once per ride, while the world is built (after its things and actors): who is on in this ride */
      build(kit) {
        arrived = false;
        who = who.filter((w) => w.obj.parent === kit.root); // (the animals of an earlier ride are gone with its world)
        // when the world is freed: let go of this ride, and of the cached materials whose dispose listeners would keep
        // its renderer (ours, and those of the game's stars and gems, which a collected treasure clones away)
        return { dispose() { who = []; if (U.release) U.release(); if (DU.rideModels && DU.rideModels.reset) DU.rideModels.reset(); } };
      },
      /* the children of the green cheer as she arrives */
      update(dt, api) {
        if (arrived || api.g.s < api.L - 14) return;
        arrived = true;
        who.forEach((w) => { if (w.tag === 'green' && w.obj.userData.cheer) w.obj.userData.cheer(true); });
      },
    };
  };
  /* the end of the progress bar and the end-card row: a smiling sunflower */
  const ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#3b3560" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M24 34V46M24 41C20 37 15 37 13 39C16 42 21 42 24 41" fill="#62b25c"/>'
    + Array.from({ length: 10 }, (_, i) => '<ellipse cx="24" cy="8.500" rx="3.600" ry="6.400" fill="' + (i % 2 ? '#ffb52e' : '#ffd23f') + '" transform="rotate(' + i * 36 + ' 24 20)"/>').join('')
    + '<circle cx="24" cy="20" r="8.200" fill="#c98a4b"/>'
    + '<circle cx="21" cy="18.500" r="1.400" fill="#3b3560" stroke="none"/><circle cx="27" cy="18.500" r="1.400" fill="#3b3560" stroke="none"/>'
    + '<path d="M20.500 22.300Q24 25.500 27.500 22.300" fill="none" stroke-width="2"/>'
    + '</g></svg>';
  /* the beats this place adds to the game's own */
  U.BEATS = Object.keys(BEATS);

  if (DU.rideLand && DU.rideLand.place) DU.rideLand.place('ukraine', U.plan());
})();
