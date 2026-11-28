/* ride-place-england.js — England (id 'england'): a ride through London, from the little airport where she lands with
   her bike to the gates of the palace. The models are in ride-place-england-models.js (DU.rideScene.england.make).

   This file holds the PLAN of the ride, written as data for the land kit (js/ride-land.js): the way stretch by stretch,
   what stands where, what moves, who answers her bell, and what lies on the road. It does not register the place yet
   (DU.RIDE_PLACE.england comes with the kit: DU.rideLand.place('england', plan) plus the hooks that need the game).

     1 "רחוב לונדוני"  from the airport gate into a street of terraced houses in brick and pastel with doors in bright
                       colours; red phone boxes and post boxes, black lamp posts with baskets of flowers; red buses and
                       black cabs roll slowly in the lane on her right (the other lane: never in her way); a light
                       drizzle, puddles to hop; umbrellas and cups of tea to collect. The bell: the phone boxes ring.
     2 "הגשר"          the street opens on the river: the way climbs onto the bridge with two towers and passes through
                       both of them; boats below, the big wheel on the bank; the drizzle stops and a rainbow comes out.
     3 "הארמון"         the clock tower by the park (it chimes as she passes), then a red avenue under plane trees with
                       flags on poles, deckchairs on the lawns, guards in red coats by their sentry boxes, corgis that
                       cross; the way ends in the forecourt before the palace gates (the arch and her five friends stand
                       there; the gates open when she arrives). The bell: the guards salute, the corgis hop and bark.

   Positions: metres along the way or a name ('bridge+40': a stretch id or a mark, 'start', 'end' + an offset);
   lat = metres to her right of the middle of the road. The road is 8.6 m wide (the kit's), she steers ±2.6 m, and
   nothing solid stands nearer than 5.6 m to its middle. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const E = ((DU.rideScene = DU.rideScene || {}).england = DU.rideScene.england || {});
  const own = (kind, opts) => () => E.make(kind, opts); // a model of ours, made when the world is built

  /* the street: her road, then on her right a lane for the buses and cabs (they come towards her, slowly), a pavement
     and the houses; on her left a pavement with the lamps, phone boxes and post boxes, and the houses */
  const STREET = { carLane: [4.7, 9.7], carLat: 7.2, pave: { left: [-9.6, -4.3], right: [9.7, 13.8] }, houses: { left: -13.6, right: 17.9 } };

  E.plan = {
    id: 'england',
    heading: 0,
    base: { color: '#a9d98a' },                                   // the far ground: park green; the streets pave their own strips
    texts: { start: 'רוכבים בלונדון!', arrive: 'הגעת לארמון!', row: 'רכבת בלונדון עד הארמון', arch: 'ברוכה הבאה!', archBack: 'כל הכבוד!' },

    stretches: [
      {
        id: 'street', name: 'רחוב לונדוני',
        path: [{ go: 64, mark: 'gate' }, { r: 140, turn: 22 }, { go: 70, rise: 3, mark: 'shops' }, { r: 120, turn: -30 }, { go: 80, rise: -3 }, { r: 160, turn: 18 }, { go: 30 }],
        road: 'asphalt',
        land: { ground: ['#ece2d2', '#ddd1be'], strips: [{ lat: STREET.carLane, color: '#667080', from: 'gate+20' }, { lat: STREET.pave.left, color: '#ece2d2' }, { lat: STREET.pave.right, color: '#ece2d2', from: 'gate+20' }] },
        sky: { base: 'day', top: '#9fb8d6', fog: '#dfe6ee', far: 260, sun: 0.7 },                // a soft grey-blue morning
        fall: { kind: 'rain', colors: ['#d6ecff', '#ffffff'], n: 140, from: 'gate+20', to: 'bridge+60' }, // a light drizzle: short pale streaks
        rows: [                                                                                    // terraces, merged per stretch (E.merged)
          { make: 'terrace', lat: STREET.houses.left, from: 'gate+24', to: 'bridge-6', opts: { n: 4 }, seeds: [0, 5, 2, 7, 1, 4, 10, 3, 6, 9, 13, 8], gap: 0.6 },
          { make: 'terrace', lat: STREET.houses.right, from: 'gate+30', to: 'bridge-14', opts: { n: 4 }, seeds: [4, 2, 9, 6, 11, 0, 5, 12, 3, 8], gap: 0.6 },
        ],
        scatter: [
          { make: 'lamp', every: 26, lat: -6.3, from: 'gate+10', seed: 'i' },
          { make: 'lamp', every: 26, lat: 10.4, from: 'gate+23', seed: 'i' },
          { make: 'postbox', every: 104, lat: -6.8, from: 'gate+48', face: 'road' },
          { model: 'broadleaf', opts: { h: 9, trunk: '#b8a890' }, every: 52, lat: [-8.2, 12.4], from: 'gate+36' },  // a few plane trees on the pavements
        ],
        things: [
          { make: 'airport', opts: { text: 'ברוכה הבאה ללונדון!' }, s: 'start+16', lat: -24, face: 'road' },
          { make: 'plane', s: 'start-14', lat: -46, turn: 2.2 },
          { make: 'phonebox', s: 'gate+40', lat: -7.4, face: 'road', bell: 'ring' },
          { make: 'phonebox', s: 'shops+30', lat: -7.4, face: 'road', bell: 'ring' },
          { make: 'phonebox', s: 'shops+150', lat: -7.4, face: 'road', bell: 'ring' },
          { make: 'phonebox', s: 'shops+90', lat: 11.0, face: 'road', bell: 'ring' },
        ],
        movers: [                                                                                  // roll towards her in their lane, then go round again
          { make: 'bus', lat: STREET.carLat, speed: -4.5, s: 'gate+120', from: 'gate+20', to: 'bridge-8', loop: true },
          { make: 'cab', lat: STREET.carLat, speed: -5.5, s: 'gate+60', from: 'gate+20', to: 'bridge-8', loop: true },
          { make: 'cab', lat: STREET.carLat, speed: -5.0, s: 'shops+80', from: 'gate+20', to: 'bridge-8', loop: true },
          { make: 'bus', lat: STREET.carLat, speed: -4.0, s: 'shops+170', from: 'gate+20', to: 'bridge-8', loop: true },
          { make: 'cab', lat: STREET.carLat + 1.6, speed: 0, s: 'shops+40', parked: true },
        ],
        beats: ['line', 'brollies', 'puddles', 'zig', 'teacups', 'jumpstars', 'brollies', 'bigstar', 'puddle', 'teacups', 'line'],
      },
      {
        id: 'bridge', name: 'הגשר',
        path: [{ go: 26, mark: 'embankment' }, { r: 90, turn: 40 }, { go: 22 }, { go: 144, road: 'bridge', mark: 'span' }, { go: 20, mark: 'farbank' }, { r: 60, turn: -60 }, { go: 36 }], // level: the river lies low in its bed
        road: 'asphalt',
        land: { ground: ['#a9d98a', '#97cf78'], strips: [{ lat: [-9, -4.3], color: '#ece2d2' }, { lat: [4.3, 9], color: '#ece2d2' }] },
        sky: { base: 'day', top: '#6fb8f0', fog: '#dcefff', far: 380 },                           // the clouds part over the river
        water: [{ kind: 'river', at: 'span+72', w: 116, across: true, depth: 9, color: '#7fc4e4' }], // its banks 9 m above the water
        things: [
          { make: 'bridge', opts: { span: 46, side: 40 }, s: 'span+72', lat: 0, gate: [-27.5, 27.5] },   // ride through both towers (+2 stars each)
          { make: 'wheel', opts: { d: 56 }, s: 'span+150', lat: 78, face: 'road' },                       // on the far bank, ahead on her right
          { make: 'rainbow', opts: { r: 70, shown: false }, s: 'farbank+190', lat: -70, face: 'road', far: true }, // shows when the drizzle stops
        ],
        scatter: [
          { make: 'lamp', every: 24, lat: [-6.4, 6.4], from: 'embankment', to: 'span-4' },
          { make: 'lamp', every: 24, lat: [-6.4, 6.4], from: 'farbank+8' },
        ],
        movers: [                                                                                  // boats sail along the river, under the bridge
          { make: 'boat', opts: { variant: 0 }, river: true, at: -70, speed: 2.4 },
          { make: 'boat', opts: { variant: 1 }, river: true, at: 40, speed: -1.8 },
          { make: 'boat', opts: { variant: 0, seed: 3 }, river: true, at: 140, speed: -2.0 },
        ],
        beats: ['line', 'teacups', 'zig', 'brollies', 'bigstar', 'line', 'heart', 'teacups'],
      },
      {
        id: 'palace', name: 'הארמון',
        path: [{ r: 80, turn: 50, rise: 2.5, mark: 'park' }, { go: 100, rise: -2.5, mark: 'mall' }, { r: 220, turn: -14 }, { go: 120, mark: 'guards' }, { go: 46, mark: 'forecourt' }],
        road: { kind: 'asphalt', color: '#d68f7e' },                                                // the avenue to the palace is red
        land: { ground: ['#a9d98a', '#97cf78'], strips: [{ lat: [-6.2, -4.3], color: '#e8dcc6' }, { lat: [4.3, 6.2], color: '#e8dcc6' }], plaza: { from: 'forecourt', color: '#e7d6bf' } },
        sky: { base: 'day', top: '#58b0ff', fog: '#d9eeff', far: 420 },
        things: [
          { make: 'clocktower', s: 'park+18', lat: -38, face: 'road', chimeAt: 'park+10' },        // it chimes as she passes
          { make: 'palace', opts: { w: 72 }, s: 'end+62', lat: 0, flip: true },
          { make: 'gates', opts: { w: 13, wing: 22 }, s: 'end+20', lat: 0, flip: true, openAt: 'end' },
          { make: 'sentrybox', s: 'guards+10', lat: -8.4, face: 'road' }, { make: 'sentrybox', s: 'guards+10', lat: 8.4, face: 'road' },
          { make: 'sentrybox', s: 'guards+70', lat: -8.4, face: 'road' }, { make: 'sentrybox', s: 'guards+70', lat: 8.4, face: 'road' },
          { make: 'sentrybox', s: 'end+12', lat: -12, face: 'road' }, { make: 'sentrybox', s: 'end+12', lat: 12, face: 'road' },
        ],
        actors: [                                                                                  // they salute when she rings
          { make: 'guard', opts: { seed: 0 }, s: 'guards+11.4', lat: -7.2, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 1 }, s: 'guards+11.4', lat: 7.2, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 2 }, s: 'guards+71.4', lat: -7.2, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 3 }, s: 'guards+71.4', lat: 7.2, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 4 }, s: 'end+13.4', lat: -10.8, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 0 }, s: 'end+13.4', lat: 10.8, face: 'road', bell: 'salute' },
          { make: 'guard', opts: { seed: 2, march: true }, s: 'mall+20', lat: -7.6, march: { to: 'guards', speed: 1.1 }, bell: 'salute' }, // one marches along the avenue
          { make: 'corgi', opts: { seed: 0, crown: true }, s: 'end+6', lat: -6.4, face: 'road', bell: 'bark' },
        ],
        scatter: [
          { model: 'broadleaf', opts: { h: 10, trunk: '#b8a890', cols: ['#6cbf6a', '#58ad5e', '#82cc72'] }, every: 15, lat: [-9.5, 9.5], from: 'park+60', to: 'forecourt-4' },
          { make: 'flag', opts: { h: 7, w: 2.2 }, every: 30, lat: [-6.8, 6.8], from: 'mall', to: 'forecourt' },
          { make: 'deckchair', n: 26, lat: [12, 34], from: 'mall', to: 'forecourt-10', face: 'road', seed: 'i' },
          { model: 'flowers', n: 40, lat: [11, 40], from: 'park+30', to: 'forecourt' },
          { model: 'bench', every: 45, lat: [-11, 11], from: 'mall+10', to: 'forecourt-10', face: 'road' },
        ],
        beats: ['line', 'corgi', 'teacups', 'zig', 'brollies', 'corgi', 'jumpstars', 'bigstar', 'corgis', 'line'],
      },
    ],

    /* the bits this place adds to the level (each takes about 24 m from s on); h = the kit's helper for a level */
    beats: {
      brollies(s, h) { const a = h.kit.lane(), b = h.kit.other(a); [[5, a], [12.5, (a + b) / 2], [20, b]].forEach(([d, l], i) => h.treasure(E.make('umbrella', { seed: i + Math.round(s) }), s + d, l, 'heart')); },
      teacups(s, h) { const l = h.kit.lane(); for (let i = 0; i < 4; i++) h.treasure(E.make('teacup', { seed: i + Math.round(s) }), s + 3 + i * 5.5, l, 'heart'); },
      puddle(s, h) { const l = h.kit.lane(); h.kit.line(s + 1, 2, l); h.obstacle(DU.rideModels.make('puddle', { seed: Math.round(s) }), s + 11, l, 'puddle'); h.kit.arc(s + 11, l); },
      puddles(s, h) { const free = h.kit.lane(); h.api.LANES.forEach((l) => { if (l !== free) h.obstacle(DU.rideModels.make('puddle', { seed: Math.round(s + l) }), s + 10, l, 'puddle'); }); h.kit.line(s + 3, 4, free); },
      corgi(s, h) { const sd = h.kit.side(); h.crosser(E.make('corgi', { seed: Math.round(s) % 3, mode: 'sit' }), s + 14, sd, { speed: 1.9, kind: 'corgi', sorry: 'הב! סליחה!' }); h.kit.line(s + 3, 3, 0); },
      corgis(s, h) { const sd = h.kit.side(); [0, 1, 2].forEach((i) => h.crosser(E.make('corgi', { seed: i, mode: 'sit', size: i === 2 ? 1.0 : 1.3 }), s + 10 + i * 1.6, sd, { speed: 1.7, kind: 'corgi', sorry: 'הב! סליחה!' })); h.kit.line(s + 18, 3, 0); },
    },

    /* the bell and the moments of the way (phase B wires these with the kit's update) */
    bell: { phonebox: 'ring', guard: 'salute', corgi: 'bark', reward: 1 },          // each one who answers the first time: a star
    moments: [
      { at: 'park+10', what: 'chime' },                                                 // the clock tower plays its four-note tune
      { at: 'bridge+22', what: 'clear' },                                               // the drizzle stops, the rainbow shows
      { at: 'end', what: 'open' },                                                      // the palace gates swing open
    ],

    /* the icon of the progress bar and the end card: a red bus */
    icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
      + '<rect x="5" y="9" width="38" height="29" rx="5" fill="#ff6b6b"/>'
      + '<path d="M9 15H39M9 26H39" fill="none" stroke-width="2"/><rect x="9" y="15" width="30" height="7" rx="1.5" fill="#bfe6ff" stroke-width="2"/>'
      + '<rect x="9" y="27" width="20" height="6" rx="1.500" fill="#bfe6ff" stroke-width="2"/><path d="M33 27V38" fill="none" stroke-width="2"/>'
      + '<circle cx="14" cy="39" r="4" fill="#4b3564"/><circle cx="34" cy="39" r="4" fill="#4b3564"/><path d="M5 24H43" fill="none" stroke="#fff3d6" stroke-width="1.6"/>'
      + '</g></svg>',

    /* arriving: the bells of the clock tower ring their famous four-note tune twice, then a little fanfare */
    sound(api) {
      const bell = (f, at) => { api.tone(f, { at, dur: 0.9, type: 'sine', vol: 0.11 }); api.tone(f * 2, { at, dur: 0.5, type: 'triangle', vol: 0.03 }); };
      [415.3, 370, 329.6, 246.9, 329.6, 370, 415.3, 329.6].forEach((f, i) => bell(f, i * 0.32 + (i >= 4 ? 0.2 : 0)));
      [523, 659, 784, 1047].forEach((f, i) => api.tone(f, { at: 2.9 + i * 0.09, dur: 0.3, type: 'triangle', vol: 0.09 }));
    },
  };
})();
