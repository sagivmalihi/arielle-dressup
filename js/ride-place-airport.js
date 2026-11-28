/* ride-place-airport.js — the airport, "נמל התעופה", as a place to ride to (the contract is at the top of places.js).
   Needs ride-place-airport-models.js (DU.rideScene.airport.make: the planes, the terminal, the runway and the rest).

   She leaves home on her own street like every home ride; after about 100 m a big sign with a plane sends her onto a
   wide road with a green bike lane, and the way runs in three stretches:
     הדרך לשדה   open road between fields, planes high in the sky, road signs with planes, a little plane pulling a banner
     המסלול      the bike lane along the runway fence: a plane rolls beside her, speeds up and takes off, so she can race it;
                 windsocks, runway lights, a baggage train, the radar, a fuel truck, a hangar
     הטרמינל     the control tower, planes at their gates with jet bridges, a ramp up to the departures road, the flags of
                 the seven countries, luggage trolleys, the bike rack; she arrives in front of the glass doors
   When she rings her bell, the pilot of the nearest plane waves from the cockpit window and the plane blinks its lights.

   Phase A of this place is the plan below, as data (DU.rideScene.airport.PLAN). Phase B hands it to the kit
   (ride-land.js) and registers DU.RIDE_PLACE.airport.

   ===================== THE SHAPE OF A PLAN (the same for ride-place-romania.js) =====================
   start     { from: 'home', copy }  the first `copy` metres are the school route (her street), as in Dinosaur City;
             { from: 'gate' }       she starts at a small airport gate of the country (she has just landed)
   route     the way after the start, drawn like ride-sky.js: turns = [[metres, degrees turned (+ = to her right), mark?]],
             heights = [[s, metres above the start]] (straight between, then rounded over `ease.hill` metres; bends ease
             in over `ease.bend`). Marks name the metre where a turn begins (marks.name = s).
   road      { w, color, edge, lanes? } the surface she rides on (she steers ±2.6 m; the game's lanes are −1.75, 0, 1.75)
   stretches [{ id, plate (shown when she enters), s0, s1, ground, road?, sky?, scatter, landmarks, level }]
     scatter    [{ kind, opts?, every (metres of road per piece, per side), lat: [near, far] (metres from the middle of the
                road; both sides unless `side` is −1 = left / +1 = right), turn?: 'random' | 'road', scale?: [a, b] }]
                — many still copies of one model, for the kit's instanced scattering. A kind is 'ns:kind': 'airport:…' /
                'romania:…' are ours, 'land:…' is the kit's stock (tree, bush, flower, rock, fence, house, lamp, bench, sign)
     landmarks  [{ kind, opts?, s, lat, face: 'her' (+Z looks at her as she comes) | 'way' (+Z along the way) | 'road'
                (+Z turned to the road from the side it stands on), turn? (radians more), y? (metres above the road),
                live? (true: a model of its own with update(), else merged still), id? (for what moves or answers the bell) }]
     strips     [{ lat: [a, b], color, s0?, s1? }] long flat bands beside the road (a runway, a car road, a field)
     level      [{ list, fixed?, teach?, s0?, s1? } | { beat, s }]  beats of the game's level kit, or ours (the `beats` below)
   beats     the bits this place adds to the game's level kit: { name: { about, uses } } (each takes about 25 m)
   movers    the things that move by themselves: { id, kind, opts, how }
   arrival   { s (= the end of the way, L), landmark, room } where she arrives, and the room left for the finish arch and
             her five friends
   bell      what answers when she rings
   ===================================================================================================== */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const A = ((DU.rideScene = DU.rideScene || {}).airport = DU.rideScene.airport || {});
  const PI = Math.PI;

  A.PLAN = {
    id: 'airport', name: 'נמל התעופה',
    start: { from: 'home', copy: 110 },
    route: {
      step: 2,
      /* after her street: a wide bend onto the airport road at the big sign, two long fast curves between the fields,
         the long straight beside the runway, a sweeping turn round to the terminal and up its ramp */
      turns: [
        [36, -62, 'sign'], [70, 0, 'fields'], [120, 38], [64, 0], [110, -42, 'hill'], [30, 0],   // הדרך לשדה   110 → 540
        [250, 0, 'runway'], [90, -14, 'liftoff'], [60, 0],                                        // המסלול      540 → 940 (it bends away from the runway, which goes on straight)
        [100, -78, 'terminal'], [80, 0, 'ramp'], [70, 0, 'plaza'],                                // הטרמינל     940 → 1190
      ],
      heights: [[110, 0], [190, 0], [270, 8], [330, 8.5], [390, 2], [440, 0], [476, 3.5], [520, 4], [560, 0], [1040, 0], [1110, 6], [1190, 6]],
      ease: { bend: 24, hill: 28 },
      length: 1190,
    },
    road: { w: 5.8, color: '#8fd3a4', edge: '#ffffff' }, // the green bike lane is her road
    stretches: [
      { id: 'road', plate: 'הדרך לשדה', s0: 110, s1: 540,
        ground: { grass: '#a9df86', fields: ['#f2dc8a', '#b9e08a', '#e6c97a', '#a3d67f'] },
        strips: [{ lat: [-13.5, -6.2], color: '#8a93a3', s0: 120 }, { lat: [-6.2, -3.6], color: '#b9e08a', s0: 120 }], // the car road on her left, a strip of grass between
        scatter: [
          { kind: 'land:field', every: 60, lat: [16, 120], note: 'patches of wheat and green in rows, the colours of `ground.fields`' },
          { kind: 'land:tree', opts: { kind: 'round' }, every: 18, lat: [4.5, 6.5], side: 1 },
          { kind: 'land:tree', every: 30, lat: [15, 60] },
          { kind: 'land:lamp', every: 40, lat: [4.0, 4.0], side: 1 },
          { kind: 'land:flower', every: 3, lat: [3.4, 5] },
        ],
        landmarks: [
          { kind: 'airport:bigsign', opts: { dir: 'left', width: 9.2 }, s: 100, lat: 0, face: 'her' },       // on her street: the way to the airport begins here
          { kind: 'airport:roadsign', opts: { dir: 'up' }, s: 170, lat: 3.9, face: 'her' },
          { kind: 'airport:roadsign', opts: { dir: 'up' }, s: 300, lat: -3.9, face: 'her' },
          { kind: 'airport:roadsign', opts: { dir: 'right' }, s: 440, lat: 3.9, face: 'her' },
          { kind: 'airport:bigsign', opts: { dir: 'up', width: 9.2, text: 'נמל התעופה' }, s: 480, lat: 0, face: 'her' },
          { kind: 'land:bridge', s: 440, lat: 0, note: 'the road crosses a little stream at the foot of the hill (water from the kit)' },
        ],
        level: [{ list: ['line', 'zig', 'passes', 'jumpstars', 'paperplane', 'bigstar', 'suitcase', 'zig', 'heart', 'passes', 'gem', 'line'], teach: ['line', 'passes', 'jumpstars'], s0: 140, s1: 520 }],
      },
      { id: 'runway', plate: 'המסלול', s0: 540, s1: 940,
        ground: { grass: '#b6e396' },
        strips: [{ lat: [8, 44], color: '#7d8696' }, { lat: [-13, -7], color: '#9aa3b0' }], // the runway's shoulders on her right (the runway model lies on them), the service road on her left
        scatter: [
          { kind: 'airport:fence', opts: { len: 30 }, every: 30, lat: [4.6, 4.6], side: 1, turn: 'road' },
          { kind: 'land:flower', every: 4, lat: [3.4, 4.2], side: -1 },
          { kind: 'land:bush', every: 25, lat: [15, 30], side: -1 },
        ],
        landmarks: [
          { kind: 'airport:runway', opts: { len: 420, w: 30, num: 9 }, s: 745, lat: 26, face: 'way', note: 'lies flat along the straight; its middle 26 m to her right' },
          { kind: 'airport:lights', opts: { n: 40, gap: 10, color: 'white' }, s: 740, lat: 11.6, face: 'way', live: true },
          { kind: 'airport:lights', opts: { n: 40, gap: 10, color: 'blue', chase: false }, s: 740, lat: 40.4, face: 'way', live: true },
          { kind: 'airport:windsock', s: 580, lat: 7, face: 'way', live: true }, { kind: 'airport:windsock', opts: { seed: 2 }, s: 800, lat: 7.2, face: 'way', live: true },
          { kind: 'airport:radar', opts: { seed: 0 }, s: 640, lat: -34, face: 'road', live: true },
          { kind: 'airport:radar', opts: { seed: 1 }, s: 860, lat: -48, face: 'road' },
          { kind: 'airport:fueltruck', s: 700, lat: -9.5, face: 'way', turn: 0.3 },
          { kind: 'airport:hangar', opts: { seed: 1 }, s: 770, lat: -40, face: 'road' },
          { kind: 'airport:propplane', opts: { seed: 2 }, s: 772, lat: -32, face: 'road', turn: 0.4, note: 'parked in front of the hangar' },
          { kind: 'airport:crew', opts: { role: 'marshal' }, s: 572, lat: 13, face: 'road', live: true, id: 'marshal', note: 'beside the racing plane, his wands up until it rolls' },
        ],
        level: [{ list: ['line', 'passes', 'zig', 'paperplane', 'jumpstars', 'suitcase', 'bigstar', 'paperplane', 'gem', 'heart'], s0: 556, s1: 920 }, { beat: 'race', s: 548 }],
      },
      { id: 'terminal', plate: 'הטרמינל', s0: 940, s1: 1190,
        ground: { grass: '#a9df86', plaza: '#efe6d6' },
        road: { color: '#8fd3a4', ramp: { s0: 1040, s1: 1110, rail: '#ffffff', note: 'the departures road climbs 6 m on a ramp with white rails; the ground stays below' } },
        strips: [{ lat: [6, 48], color: '#c9ced6', s0: 950, s1: 1150 }], // the apron, where the planes stand at their gates
        scatter: [
          { kind: 'land:lamp', every: 24, lat: [3.8, 3.8] },
          { kind: 'land:bush', every: 12, lat: [-9, -5], side: -1, s1: 1100 },
        ],
        landmarks: [
          { kind: 'airport:tower', s: 990, lat: -46, face: 'road', live: true },
          { kind: 'airport:concourse', opts: { len: 150, gates: 3 }, s: 1050, lat: 46, face: 'road', note: 'its glass looks at the road; the planes stand between it and the fence' },
          { kind: 'airport:jetbridge', opts: { len: 14, turn: PI / 2 }, s: 1000, lat: 40, face: 'road' },
          { kind: 'airport:jetbridge', opts: { len: 14, turn: PI / 2 }, s: 1050, lat: 40, face: 'road' },
          { kind: 'airport:jetbridge', opts: { len: 14, turn: PI / 2 }, s: 1100, lat: 40, face: 'road' },
          { kind: 'airport:airliner', opts: { seed: 3 }, s: 1007, lat: 20, face: 'road', turn: PI / 2, note: 'parked side-on to the road (so she sees its windows and its pilots), its left door (userData.door) at the head of the jet bridge; a still mesh' },
          { kind: 'airport:airliner', opts: { seed: 4, thrust: 0 }, s: 1057, lat: 20, face: 'road', turn: PI / 2, live: true, id: 'gatePlane' },
          { kind: 'airport:airliner', opts: { seed: 1 }, s: 1107, lat: 20, face: 'road', turn: PI / 2 },
          { kind: 'airport:baggagetrain', opts: { seed: 2, n: 3 }, s: 1030, lat: 12, face: 'way', live: true, id: 'apronTrain' },
          { kind: 'airport:fence', opts: { len: 160 }, s: 1045, lat: 5.2, face: 'way' },
          { kind: 'airport:flags', opts: { gap: 3.4 }, s: 1150, lat: -7.5, face: 'road', live: true, note: 'the seven countries, along the road on her left' },
          { kind: 'airport:terminal', opts: { w: 60, d: 16 }, s: 1190 + 26, lat: 0, face: 'her', live: true, id: 'terminal' },
          { kind: 'airport:bikerack', s: 1190 + 9, lat: 7, face: 'her' },
          { kind: 'airport:crew', opts: { role: 'pilot', seed: 2 }, s: 1190 + 11, lat: -4, face: 'her', live: true, id: 'pilot' },
          { kind: 'airport:crew', opts: { role: 'attendant', seed: 1 }, s: 1190 + 11, lat: 3.6, face: 'her', live: true, id: 'attendant' },
        ],
        level: [{ list: ['trolley', 'passes', 'zig', 'trolleys', 'suitcase', 'paperplane', 'line'], fixed: true, s0: 950, s1: 1150 }, { beat: 'runway', s: 1150 }],
      },
    ],
    /* the bits this place adds to the game's level kit (phase B writes them like the beats of ride-place-dino.js) */
    beats: {
      passes: { about: 'a row of four boarding passes along one lane (3 stars each)', uses: 'airport:boardingpass' },
      suitcase: { about: 'stars up to a little suitcase that floats over a hop (3 stars)', uses: 'airport:suitcase' },
      paperplane: { about: 'a paper plane glides across the road 14 m ahead of her, at handlebar height, from one side to the other in 2.5 s; she catches it if she meets it (3 stars)', uses: 'airport:paperplane' },
      trolley: { about: 'a luggage trolley in one lane: soft (it rocks and its bags hop), the stars show the way round', uses: 'airport:trolley' },
      trolleys: { about: 'two trolleys in two lanes, the stars through the free one', uses: 'airport:trolley' },
      race: { about: 'the plane race: the racing plane waits at the start of the runway; stars beside it all along the straight', uses: 'movers.racer' },
      runway: { about: 'a runway of stars up the last metres to the doors (10 stars, 3.2 m apart)' },
    },
    movers: [
      { id: 'racer', kind: 'airport:airliner', opts: { seed: 0 }, how: 'on the middle line of the runway (a straight line in the world: the route at s 540…790 moved 26 m to her right), facing along it. It waits at s 560 with its lights blinking; when she is 40 m from it, it rolls (roll(), thrust 0.6) and keeps 6…14 m ahead of her whatever her speed until s 740; then it speeds up (thrust 1), lifts its nose (fly(h, 0.18)) at s 770, folds its wheels (gear()) at s 800 and climbs to 60 m by s 1000, turning gently away from the road. If she rides faster than it rolls she passes it: she can win the race (a big star and "ניצחת!" when she is ahead of its nose at s 740).' },
      { id: 'banner', kind: 'airport:propplane', opts: { seed: 1, banner: 'טיסה נעימה!', bannerBack: 'טיסה נעימה!' }, how: 'flies along the fields 40 m to her right at 26 m, a little faster than she rides, from s 150 to s 520' },
      { id: 'sky', kind: 'airport:skyplane', how: 'three planes cross the sky high above the fields (60…110 m), with their white trails, all through the first two stretches' },
      { id: 'train', kind: 'airport:baggagetrain', opts: { seed: 1, n: 4 }, how: 'drives along the service road on her left (lat −10) the other way, 3 m/s, from s 900 to s 560; the driver waves when she rings' },
      { id: 'paperplanes', kind: 'airport:paperplane', how: 'the paperplane beats carry their plane across the road (lat from −6 to 6 or back)' },
    ],
    arrival: { s: 1190, landmark: 'terminal', doors: 'the terminal (26 m beyond the end) opens its doors when she arrives', room: 'the plaza in front of the doors: 20 m wide, from L − 20 to L + 16 (the arch at L − 9, her friends at L + 2…L + 8)' },
    bell: { about: 'the pilot of the nearest airliner (the racer, or the one at the middle gate) waves from the cockpit window and the plane blinks all its lights (wave(3), blink(3)); people near her wave; the baggage train driver waves. The first answer of each one is a star ("שלום!").', ids: ['racer', 'gatePlane', 'marshal', 'pilot', 'attendant', 'train'] },
    texts: { start: 'רוכבים לנמל התעופה!', arrive: 'הגעת לנמל התעופה!', row: 'הגעת לנמל התעופה', arch: 'טיסה נעימה!', archBack: 'כל הכבוד!' },
    sound: 'a "ding-dong" like the airport announcement chime (four soft notes up), then a whoosh of a plane passing overhead',
  };
})();
