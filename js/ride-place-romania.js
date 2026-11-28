/* ride-place-romania.js — Romania, "רומניה", as a place to ride to (the contract is at the top of places.js).
   Needs ride-place-romania-models.js (DU.rideScene.romania.make: the sheep, the village, the castle…) and, for the
   little airport where she lands, ride-place-airport-models.js (the terminal, a parked plane, the flag).

   She has just landed with her bike: the ride starts at the small airport gate and runs in three stretches:
     דרך ההרים     a road in the Carpathian mountains with long curves, climbs and dips: spruce woods, meadows with
                   haystacks and wooden fences, a flock of sheep with its shepherd and his dog; a few sheep cross the road
     כפר השערים    a village of wooden houses with steep shingle roofs and flower boxes; tall carved wooden gates stand
                   over the road and she rides through them; geese by the road, a hay cart with its horse, wells
     הטירה         the road winds up a green hill to a fairy-tale castle with red-roofed towers and flags; she arrives
                   in its courtyard
   Her treasures are painted eggs. When she rings her bell, the sheep hop, the dog wags its tail, the geese flap their
   wings, the shepherd waves and the horse nods.

   Phase A of this place is the plan below, as data (DU.rideScene.romania.PLAN), in the shape written at the top of
   ride-place-airport.js. Phase B hands it to the kit (ride-land.js) and registers DU.RIDE_PLACE.romania. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const R = ((DU.rideScene = DU.rideScene || {}).romania = DU.rideScene.romania || {});
  const PI = Math.PI;

  /* the flock in the meadow (s, lat, turn): still copies, all but the four near the road that are alive */
  const FLOCK = [[236, -14, 1.2], [240, -17, 0.4], [243, -12.5, 2.0], [246, -19, -0.6], [249, -15, 1.6], [252, -21, 0.2], [254, -13.5, 2.6],
    [257, -18, -1.2], [260, -23, 0.9], [262, -16, 1.9], [265, -20, -0.3], [268, -14, 1.1], [271, -25, 0.5], [274, -18.5, 2.2]];

  R.PLAN = {
    id: 'romania', name: 'רומניה',
    start: { from: 'gate', note: 'she stands with her bike in front of the doors of a small airport, the way ahead of her' },
    route: {
      step: 2,
      turns: [
        [40, 0, 'start'], [110, 50], [70, 0, 'meadow'], [150, -80], [60, 0], [90, 35],          // דרך ההרים    0 → 520
        [60, 0, 'village'], [90, -25], [110, 0], [70, 20], [70, 0],                            // כפר השערים   520 → 920
        [50, 0, 'hill'], [90, 70], [70, -90], [60, 20], [50, 0, 'yard'],                       // הטירה        920 → 1240
      ],
      heights: [[0, 0], [40, 0], [150, 10], [230, 7], [300, 8], [420, 20], [520, 18], [600, 16], [920, 15], [970, 15], [1090, 30], [1180, 36], [1240, 36]],
      ease: { bend: 26, hill: 30 },
      length: 1240,
    },
    road: { w: 5.8, color: '#a6aab3', edge: '#ffffff' }, // a quiet mountain road; in the village and up the hill, packed earth and stone
    backdrop: { kind: 'romania:mountain', note: 'a ring of mountains 450…900 m away all round, the far ones with snow (opts.r 120…220, opts.h 90…170); no fog on them, or a light one', sky: ['#7cc4ff', '#cfeaff'] },
    stretches: [
      { id: 'mountains', plate: 'דרך ההרים', s0: 0, s1: 520,
        ground: { grass: '#9fd57f', meadow: '#b4e28d', flowers: ['#ffffff', '#ffd54d', '#c79bff', '#ff8fc0'] },
        scatter: [
          { kind: 'romania:spruce', every: 3.5, lat: [9, 80], s0: 40, s1: 150, note: 'a wood on both sides' },
          { kind: 'romania:spruce', every: 9, lat: [24, 90], s0: 150, s1: 300, note: 'the meadow: only a few, further off' },
          { kind: 'romania:spruce', every: 3.5, lat: [9, 80], s0: 300, s1: 440 },
          { kind: 'romania:spruce', every: 6, lat: [14, 80], s0: 440, s1: 520 },
          { kind: 'romania:haystack', every: 22, lat: [12, 40], s0: 150, s1: 300, scale: [0.8, 1.15] },
          { kind: 'romania:fence', opts: { len: 20, style: 'rail' }, every: 20, lat: [4.4, 4.4], s0: 150, s1: 310, turn: 'road' },
          { kind: 'land:flower', every: 2.5, lat: [3.4, 14] },
          { kind: 'land:rock', every: 30, lat: [6, 30] },
        ],
        landmarks: [
          { kind: 'airport:terminal', opts: { w: 30, d: 12, text: 'ברוכה הבאה לרומניה!' }, s: -16, lat: 0, face: 'way', note: 'the little airport behind her at the start: she rides out of its doors (the terminal reads from its +Z: the way ahead)' },
          { kind: 'airport:airliner', opts: { seed: 2 }, s: -10, lat: -32, face: 'way', turn: -0.6, note: 'the plane she came in, parked; a still mesh' },
          { kind: 'airport:flag', opts: { country: 'romania', h: 6 }, s: 8, lat: -5, face: 'her', live: true },
          { kind: 'romania:shepherd', s: 252, lat: -11, face: 'road', live: true, id: 'shepherd' },
          { kind: 'romania:dog', s: 246, lat: -8.5, face: 'road', live: true, id: 'dog', note: 'walks up and down beside the flock (lat −8…−9, s 236…272) at 1.2 m/s' },
          ...FLOCK.map(([s, lat, turn], i) => ({ kind: 'romania:sheep', opts: { seed: i }, s, lat, face: 'way', turn, live: i < 4, id: i < 4 ? 'sheep' + i : undefined })),
          { kind: 'romania:sheep', opts: { seed: 20 }, s: 330, lat: 15, face: 'way', turn: 2.4 }, { kind: 'romania:sheep', opts: { seed: 21 }, s: 334, lat: 18, face: 'way', turn: -0.8 },
          { kind: 'romania:well', s: 212, lat: 10, face: 'road' },
        ],
        level: [{ list: ['line', 'eggs', 'zig', 'jumpstars', 'sheep', 'bale', 'bigstar', 'eggs', 'sheep', 'heart', 'line', 'gem'], teach: ['line', 'eggs', 'jumpstars'], s0: 20, s1: 500 }],
      },
      { id: 'village', plate: 'כפר השערים', s0: 520, s1: 920,
        ground: { grass: '#a6dc84', gardens: '#b9e595' },
        road: { color: '#c7b79c', edge: '#efe4cf' },
        scatter: [
          { kind: 'romania:house', every: 26, lat: [13, 13], turn: 'road', note: 'variants mixed; their doors look at the road; leave out the places of the gates (±8 m)' },
          { kind: 'romania:fence', opts: { len: 18, style: 'picket' }, every: 26, lat: [7.4, 7.4], turn: 'road', note: 'in front of every house, with a gap for its path' },
          { kind: 'romania:haystack', every: 40, lat: [24, 34], scale: [0.7, 0.9] },
          { kind: 'romania:spruce', every: 30, lat: [30, 70] },
          { kind: 'land:tree', opts: { kind: 'fruit' }, every: 22, lat: [19, 28] },
          { kind: 'land:flower', every: 1.5, lat: [3.4, 7] },
        ],
        landmarks: [
          { kind: 'romania:gate', opts: { width: 8.4 }, s: 532, lat: 0, face: 'her', id: 'gate1', note: 'she rides through it (userData.gate): +2 stars and a chime, like the big rings of Dinosaur City' },
          { kind: 'romania:gate', opts: { width: 8.4, side: false }, s: 690, lat: 0, face: 'her', id: 'gate2' },
          { kind: 'romania:gate', opts: { width: 8.4 }, s: 850, lat: 0, face: 'her', id: 'gate3' },
          { kind: 'romania:well', s: 610, lat: 10, face: 'road', live: true }, { kind: 'romania:well', s: 790, lat: -10, face: 'road', live: true },
          { kind: 'romania:goose', opts: { seed: 0 }, s: 588, lat: 5.6, face: 'way', turn: 2.6, live: true, id: 'goose0' },
          { kind: 'romania:goose', opts: { seed: 1 }, s: 590, lat: 6.3, face: 'way', turn: 2.9, live: true, id: 'goose1' },
          { kind: 'romania:goose', opts: { seed: 2 }, s: 591.5, lat: 5.2, face: 'way', turn: 2.2, live: true, id: 'goose2' },
          { kind: 'romania:goose', opts: { seed: 3 }, s: 760, lat: -5.8, face: 'way', turn: -2.4, live: true, id: 'goose3' },
          { kind: 'romania:goose', opts: { seed: 4 }, s: 762, lat: -6.4, face: 'way', turn: -2.9, live: true, id: 'goose4' },
          { kind: 'romania:shepherd', opts: { seed: 1 }, s: 720, lat: -9, face: 'road', live: true, id: 'villager', note: 'a villager on his porch who waves' },
        ],
        level: [{ list: ['eggs', 'line', 'geese', 'zig', 'bale', 'eggs', 'jumpstars', 'heart', 'geese', 'gem', 'bales'], s0: 540, s1: 905 }],
      },
      { id: 'castle', plate: 'הטירה', s0: 920, s1: 1240,
        ground: { grass: '#9ad77a', hill: '#8fd070' },
        road: { color: '#d3c6ad', edge: '#f6efe0' },
        scatter: [
          { kind: 'romania:spruce', every: 8, lat: [10, 70], s1: 1190 },
          { kind: 'land:flower', every: 1.8, lat: [3.4, 20], s1: 1200 },
          { kind: 'land:rock', every: 20, lat: [5, 25], s1: 1200 },
          { kind: 'romania:sheep', every: 45, lat: [12, 30], s1: 1150, note: 'a few sheep grazing on the hillside (still copies)' },
        ],
        landmarks: [
          { kind: 'romania:castle', s: 1238, lat: 0, face: 'her', live: true, id: 'castle', note: 'its gate at s 1222.5, its courtyard from s 1224 to 1249; seen from the start of the stretch on its hilltop' },
          { kind: 'romania:haycart', s: 935, lat: 9, face: 'road', turn: -1.2, note: 'resting at the foot of the hill' },
          { kind: 'romania:bale', s: 942, lat: 11, face: 'way', turn: 0.4 }, { kind: 'romania:bale', s: 946, lat: 12.5, face: 'way', turn: 1.4 },
          { kind: 'land:sign', opts: { text: 'לטירה' }, s: 925, lat: 4.2, face: 'her' },
        ],
        level: [{ list: ['eggs', 'line', 'zig', 'jumpstars', 'eggs', 'bigstar', 'line'], fixed: true, s0: 930, s1: 1195 }, { beat: 'runway', s: 1200 }],
      },
    ],
    beats: {
      eggs: { about: 'three painted eggs in a curve from one lane to the other (3 stars each)', uses: 'romania:egg' },
      sheep: { about: 'a sheep (or two, one after the other) crosses the road ahead like the cat of the street, with a "baa" when she bumps it (it hops away, nobody is hurt); the stars run in the free lane', uses: 'romania:sheep (type cat, turn() so it looks where it goes)' },
      geese: { about: 'three geese waddle across one after the other, honking; stars between them', uses: 'romania:goose (type cat)' },
      bale: { about: 'a round bale of hay in one lane: soft (it rocks); hop over it for an arc of stars', uses: 'romania:bale' },
      bales: { about: 'two bales side by side, the stars through the free lane', uses: 'romania:bale' },
      runway: { about: 'a runway of stars in through the castle gate (10 stars, 3.2 m apart)' },
    },
    movers: [
      { id: 'haycart', kind: 'romania:haycart', how: 'drives along the right edge of the village road (lat 4.3) at 1.4 m/s from s 610 to s 900, so she overtakes it; drive(dt, 1.4) every frame; the horse neighs when she rings', live: true },
      { id: 'dog', kind: 'romania:dog', how: 'trots up and down beside the flock (mode walk, speed 1.2), turning at its ends' },
      { id: 'crossers', how: 'the sheep and the geese of the crossing beats, moved by the game like its cat (type cat, cry = a "baa" / a honk)' },
    ],
    arrival: { s: 1240, landmark: 'castle', room: 'the courtyard: 28 m wide, the way runs down its middle from the gate (L − 17.5) to the door of the great house (L + 9.5); the arch at L − 9, her friends at L + 1…L + 7; the flower beds keep to the walls' },
    bell: { about: 'within 25 m of her: the sheep hop (cheer for 1.5 s), the dog wags (wag(2.5)), the geese flap (flap(1.6)), the shepherd and the villager wave, the horse nods (neigh()). The first answer of each one is a star ("שלום!").', ids: ['sheep0', 'sheep1', 'sheep2', 'sheep3', 'dog', 'shepherd', 'villager', 'goose0', 'goose1', 'goose2', 'goose3', 'goose4', 'haycart'] },
    texts: { start: 'רוכבים ברומניה!', arrive: 'הגעת לטירה ברומניה!', row: 'הגעת לטירה ברומניה', arch: 'ברוכה הבאה לטירה!', archBack: 'כל הכבוד!' },
    sound: 'a little folk tune on a pipe (five quick notes up and down), then the "baa" of a sheep',
    cries: { baa: 'two wobbling triangle tones 380 → 330 Hz', honk: 'a short square tone 520 → 440 Hz, twice' },
  };
})();
