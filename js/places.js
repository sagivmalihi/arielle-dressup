/* places.js — where she can ride to: the catalogue of places, which of them are hers, and their postcards.
   Always loaded and small; the 3D of a place is fetched only when she rides there (loadRide in app.js).

     DU.places.LIST                  [{ id, name, price, kind: 'city' | 'sky' | 'land', files: [...], ready, via? }]
                                     via: 'airport' marks a country: she flies there from the airport (see 7 below)
     DU.places.get(id)               → the entry, or null
     DU.places.home()                → the places of the home picker ("לאן רוכבים?"), in its order
     DU.places.abroad()              → the countries of the departures board ("לאן טסים?"), in its order
     DU.places.isAbroad(id)          → true for a country
     DU.places.owns(id) / buy(id)    ownership key in the store: 'place:<id>' (a place that costs nothing is hers)
     DU.places.open(id)              → true when she can ride there now (hers, and ready; a country also needs
                                     the airport to be open: there is no other way to it)
     DU.places.cur() / select(id)    the HOME place she chose last (saved in store.data.place); 'school' until she
                                     chooses. A country is never selected: a ride with no place goes to a home place
     DU.places.stamped(id) / stamp(id)   her passport: store.data.stamps[id]. stamp() inks the stamp of a country
                                     (→ true when it is new); app.js calls it when she arrives there
     DU.places.card(id)              → the postcard of the place: an <svg> string (viewBox 0 0 400 300, drawn here)
     DU.places.flag(id)              → the flag of a country: an <svg> string (viewBox 0 0 60 40), '' for other places
   The picker ("לאן רוכבים?") that shows the postcards is in app.js (pickPlace); css/places.css is its look.
   The departures board and the flight are fly.js (DU.fly), opened by DU.app.showFly.

   ======================= THE CONTRACT: how a place plugs into the ride =======================
   1. The catalogue entry (LIST below). files = what loadRide fetches for this place, in order, after the
      common ride files (three.js, ride-kit, ride-models, ride-world, ride-bike, ride-rider, ride, ride-garage).
      ready: false → the picker (or the departures board) shows a "בקרוב" card that cannot be bought or ridden.

   2. Baked street data of a city place registers itself:
        (DU.RIDE_DATA_OF = DU.RIDE_DATA_OF || {})[id] = { step, length, route, streets, cross, end: { x, z, a },
                                                          house?, roads, buildings, areas, trees, props, pois, alt? }
      the same shape as DU.RIDE_DATA (ride-data.js), except that the destination is `end` where the school data
      has `school` (a = index of its area in `areas`, optional). The school keeps DU.RIDE_DATA.
      streets = [[s, name], …]: the plate shown from s on ("רחוב …"); [s, name, true] shows the name as it is
      (a stretch that is not a street).
      alt (optional) = one height in metres per route point (the same sampling as route): see 4.

   3. The hand-written module of a place registers its own behaviour. Every field is optional:
        (DU.RIDE_PLACE = DU.RIDE_PLACE || {})[id] = {
          data,                       the route data: an object, or a function (id) → object (called once per ride).
                                      Default: DU.RIDE_DATA_OF[id] (for 'school': DU.RIDE_DATA).
          world(scene, data, opts),   → a world with the interface written at the top of ride-world.js
                                      (update(dt, t, camera, s), dispose(), ready, info, parkOk: each one optional;
                                      s = how far along the way she is).
                                      opts = { quality: 'high' | 'low', place: id }. Default: DU.rideWorld.build.
                                      The game parks cars where world.parkOk(s, side) allows, up to world.info.parkEnd
                                      (without it: up to the first crossing); a world of its own without parkOk gets none.
                                      Whatever is added to the scene is freed with it when the ride closes.
          level(api),                 → the list of things on the way (stars, obstacles…). Default: DU.ride.std.level,
                                      the street level, which fits any route length and any number of crossings.
          scenery(api),               puts what stands along the way and at the end into the scene.
                                      Default: DU.ride.std.scenery = the balloon arch + her friends at the end.
          update(dt, api),            called every frame, after the camera and the world were moved.
          texts: { start, arrive, row, arch, archBack, enter, fly },
                                      start "רוכבים ל…!" (the opening title) · arrive "הגעת ל…!" (the arrival line) ·
                                      row (the end-card row) · arch / archBack (the two banners of the arch) ·
                                      enter (the door button; only the school has a door) ·
                                      fly (the button to the departures board; only the airport has one).
                                      Default: made from the name in the catalogue; arch 'הגענו!' / 'כל הכבוד!'.
                                      In a country the default start is "רוכבים ב…!" (she is already there).
          icon,                       an <svg viewBox="0 0 48 48"> string, drawn like the icons in DU.ride.ICON:
                                      the end of the progress bar and the end-card row. Default: a little flag.
          sound(api),                 the arrival sound. Default: a soft chime (api.sfx.chime).
        }
      The school's own entry (kids on their way, the crossing patrol, the school bell, "בוקר טוב!") is
      DU.RIDE_PLACE.school, defined in ride.js.

      api = one object per ride, the same one for every hook:
        id, def                 the place id and its catalogue entry
        T, K, P, L, data        THREE, DU.rideKit, the path (K.path(data)), its length, the route data
        scene, camera, world, rider, state, bike, quality
        g                       the live game state: s (metres along), lat, v, y (the hop), mode, t, stars, roadY, slope,
                                rang (how many times she rang her bell)…
        make(kind, opts)        a model from ride-models.js (never throws: a stand-in when a kind is missing)
        place(obj, s, lat, y, flip, turn)   put obj on the way: s metres along, lat to the right, y above the ROAD,
                                facing the way she rides (flip: facing her; turn: a further turn in radians)
        things                  what the game moves, shows near her and frees: push { type, obj, s, lat, … }
                                (types the game knows: star · obst · pigeon · cat · ball · walker · cyclist · kid · guard ·
                                hint; any other type is only shown near her and gets obj.userData.update(dt, t).
                                A 'cat' item may carry cry(): what is heard when she bumps into it, instead of a meow)
        ambient                 objects whose userData.update(dt, t) runs every frame
        friends                 { obj, ph, face } who hop when she arrives (face: true = always turned to the camera)
        crossings, rnd (the seeded random of this ride), RR (DU.rideRider), LANES, VALUE, ICON, texts
        kit()                   → the level tools: star · line · zig · arc · ob · beat(name, s) · zone({ a, b, list }) · items
        std                     DU.ride.std: level(api) · scenery(api) · arch(api, opts) · friends(api) · kids(api, n) · guards(api, s)
        say(html, ms, cls), pop(text, cls), addStars(n, text, cls), tone(freq, opts), sfx
        dead()                  → true once the ride was closed (code that waits for something checks it first)
      A level is a list of items: { type, kind, s, lat, y, … }. The game makes the model of each item
      (make(kind, { seed })), or takes item.obj when the level made its own (userData.r / .h = its size).
      type 'star' is collected (kind: star · bigstar · heart · gem), type 'obst' bumps unless she hops over it.

   4. Heights. With data.alt, K.path(data).at(s) gives y (the height of the way) and slope (rise per metre),
      and the rider, the chase camera, everything put down with place(), the round shadows, the trail,
      collected stars and the hop are all measured from the road; the bike pitches with the slope.
      Things that lie on the road (userData.lie, or a puddle / a car) tilt with it. Without alt nothing changes.
      s stays the distance on the map; between two route points the height runs straight; beyond both ends the
      way goes on level (so let it start and end flat). Tried with slopes of 33 % and a climb of 110 m.

   5. DU.ride.start({ state, bike, place: id, … }) — see the top of ride.js. app.js: loadRide(id), startRide(state, id).

   6. ride-world.js builds from any data of that shape: what belongs to the school and to our house is built
      only when the data has data.school / data.house; world.info.gate comes from data.end || data.school.
      The data may tell the world more about its way (all optional; the list is at the top of ride-world.js):
      roadEnd (where the car streets end and the bike paths begin), humps, blvd, kiosk, keep (clearings for a
      welcome scene), Templer houses (buildings of kind 't'), a river (an area of kind 'river').
      ride-data-sarona.js / ride-place-sarona.js and the two files of Yarkon Park are worked examples of a city place.

   7. Flying. The airport is a home place like any other; when she arrives there the end card offers
      "לטוס לארץ אחרת", which opens the departures board (DU.app.showFly → fly.js). A country is a catalogue entry
      with via: 'airport': it never shows in the home picker, is bought on the board (Cyprus is free), and is
      reached only by the flight. Its ride is an ordinary place module (DU.RIDE_PLACE[id]); the game around it
      differs in three things, all taken from `via`: the progress bar starts with a plane instead of her house,
      the opening title is "רוכבים ב…!", and the end card reads "לטוס הביתה" · "עוד רכיבה" · "ארץ אחרת".
      The ride of a country begins where she lands, so its route should start at that country's little airport gate.
      When she arrives, the stamp of the country is inked in her passport.
   ============================================================================================== */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const PL = (DU.places = {});

  /* The prices: a ride pays about 250–370 stars and a finished character about 900–1600 (most often near 1250),
     so the first place opens within one sitting and Dinosaur City, the dearest thing in the game, after a few. */
  /* The places on generated routes (the forest, the airport, every country) are built with the land kit:
     LAND = the kit's files, then the place's models file if it has one (js/ride-place-<id>-models.js), then its own
     file. The forest and the airport start on her real street, so they fetch the baked streets (ride-data.js) first. */
  const LAND = ['js/ride-land.js', 'js/ride-land-models.js', 'js/ride-land-world.js'];
  const land = (id, street, models, extra) => (street ? ['js/ride-data.js'] : []).concat(LAND, extra || [], models ? ['js/ride-place-' + id + '-models.js'] : [], ['js/ride-place-' + id + '.js']);
  /* a country: she flies there from the airport. Every country costs the same; Cyprus, the nearest, is a present */
  const country = (id, name, price, ready, extra) => ({ id, name, price, kind: 'land', via: 'airport', files: land(id, false, true, extra), ready: !!ready });
  PL.LIST = [
    { id: 'school', name: 'בית הספר', price: 0, kind: 'city', files: ['js/ride-data.js'], ready: true },
    { id: 'sarona', name: 'שרונה', price: 500, kind: 'city', files: ['js/ride-data-sarona.js', 'js/ride-place-sarona.js'], ready: true },
    { id: 'yarkon', name: 'פארק הירקון', price: 1000, kind: 'city', files: ['js/ride-data-yarkon.js', 'js/ride-place-yarkon.js'], ready: true },
    { id: 'forest', name: 'היער', price: 600, kind: 'land', files: land('forest', true), ready: true },
    { id: 'airport', name: 'נמל התעופה', price: 1200, kind: 'land', files: land('airport', true, true), ready: true },
    { id: 'dino', name: 'עיר הדינוזאורים', price: 3000, kind: 'sky', files: ['js/ride-data.js', 'js/ride-sky.js', 'js/ride-sky-models.js', 'js/ride-sky-scene.js', 'js/ride-sky-city.js', 'js/ride-sky-world.js', 'js/ride-place-dino.js'], ready: true },
    country('cyprus', 'קפריסין', 0, true),
    country('england', 'אנגליה', 800, true),
    country('france', 'צרפת', 800, true),
    country('japan', 'יפן', 800, true, ['js/ride-east.js']), // ride-east.js: what Japan and China share
    country('china', 'סין', 800, true, ['js/ride-east.js']),
    country('ukraine', 'אוקראינה', 800, true),
    country('romania', 'רומניה', 800, true, ['js/ride-place-airport-models.js']), // its little airport is the airport's terminal
  ];
  PL.HOME = 'school'; // always hers, always there

  PL.get = (id) => PL.LIST.find((p) => p.id === id) || null;
  PL.home = () => PL.LIST.filter((p) => !p.via);
  PL.abroad = () => PL.LIST.filter((p) => !!p.via);
  PL.isAbroad = (id) => { const p = PL.get(id); return !!p && !!p.via; };
  PL.price = (id) => { const p = PL.get(id); return p ? p.price || 0 : 0; };
  PL.owns = (id) => !!PL.get(id) && (!PL.price(id) || DU.store.owns('place:' + id));
  /* a place that is not ready yet cannot be bought */
  PL.buy = (id) => { const p = PL.get(id); return !!p && (PL.owns(id) || (!!p.ready && DU.store.buy('place:' + id, p.price))); };
  /* a country is open only while the airport is: also the one that costs nothing */
  PL.open = (id) => { const p = PL.get(id); return !!p && !!p.ready && PL.owns(id) && (!p.via || PL.open(p.via)); };
  PL.cur = () => { const id = DU.store.data.place; return PL.open(id) && !PL.isAbroad(id) ? id : PL.HOME; };
  PL.select = function (id) { if (!PL.open(id) || PL.isAbroad(id)) return false; DU.store.data.place = id; DU.store.save(); return true; };
  /* her passport: one stamp for every country she has ridden in */
  PL.stamped = (id) => !!(DU.store.data.stamps && DU.store.data.stamps[id]);
  PL.stamp = function (id) {
    if (!PL.isAbroad(id) || PL.stamped(id)) return false;
    const d = DU.store.data;
    if (!d.stamps || typeof d.stamps !== 'object') d.stamps = {};
    d.stamps[id] = 1; DU.store.save(true);
    return true;
  };

  /* ---------------- the postcards (viewBox 0 0 400 300; the middle 300×225 is what every screen shows) ---------------- */
  const n = (v) => Math.round(v * 10) / 10;
  const re = (x, y, w, h, f, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}" ${more}/>`;
  const ci = (x, y, r, f, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${more}/>`;
  const el = (x, y, rx, ry, f, more = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${more}/>`;
  const pa = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
  const ln = (d, c, w, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const lg = (id, stops, more = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${more}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
  const cloud = (x, y, s, f = '#fff', op = 1) => `<g fill="${f}" fill-opacity="${op}">${el(x, y, s * 1.5, s * 0.5, f)}${ci(x - s * 0.6, y - s * 0.3, s * 0.55, f)}${ci(x + s * 0.1, y - s * 0.55, s * 0.72, f)}${ci(x + s * 0.8, y - s * 0.22, s * 0.48, f)}</g>`;
  const tree = (x, y, s, c = '#7fcf88', c2 = '#98dc9c') => re(x - s * 0.09, y - s * 0.5, s * 0.18, s * 0.55, '#b98f72', `rx="${n(s * 0.05)}"`) + ci(x, y - s * 0.86, s * 0.48, c) + ci(x - s * 0.3, y - s * 0.62, s * 0.34, c) + ci(x + s * 0.32, y - s * 0.6, s * 0.36, c) + ci(x - s * 0.1, y - s * 0.98, s * 0.26, c2) + ci(x + s * 0.2, y - s * 0.8, s * 0.2, c2);
  /* a fir: three tiers and a point (x = its middle, y = its foot, h = how tall) */
  const fir = (x, y, h, c) => pa(`M${n(x)} ${n(y - h)}L${n(x + h * 0.2)} ${n(y - h * 0.58)}H${n(x + h * 0.1)}L${n(x + h * 0.28)} ${n(y - h * 0.26)}H${n(x + h * 0.13)}L${n(x + h * 0.34)} ${n(y)}H${n(x - h * 0.34)}L${n(x - h * 0.13)} ${n(y - h * 0.26)}H${n(x - h * 0.28)}L${n(x - h * 0.1)} ${n(y - h * 0.58)}H${n(x - h * 0.2)}Z`, c);
  /* a little airliner flying to the left, about 110 long, drawn around its middle (c = its colour, c2 = the tail;
     plain = all of it in c, for a sign) */
  const plane = (c, c2, plain) => {
    const body = plain ? c : '#fff', far = plain ? c : '#dbe6f5';
    let t = pa('M-4 -8L18 -28H28L12 -8Z', far) + pa('M36 -8L50 -34H40L20 -8Z', c2) + pa('M40 -3L58 -10V-1Z', far);
    t += pa('M-56 1Q-55 -10 -34 -10H42Q56 -9 56 -2Q56 6 42 7H-36Q-54 7 -56 1Z', body);
    if (!plain) {
      t += pa('M-51 -3Q-47 -9 -39 -9V-3Z', '#7cc4f0') + ln('M-36 3.6H50', c, 2.4);
      for (let x = -30; x <= 30; x += 10) t += ci(x, -3.4, 2.3, '#7cc4f0');
    }
    return t + pa('M-12 2L14 32H27L10 2Z', plain ? c : '#eef3fb') + (plain ? '' : pa('M-12 2L14 32H18L-4 2Z', '#dbe6f5'));
  };
  const RAINBOW = ['#ff8fa8', '#ffb46b', '#ffe07a', '#9be08f', '#8fd3ff', '#c3a6ff'];
  const BALLOON = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ffffff', '#ff9d4d', '#8fd3ff'];

  const CARDS = {
    /* the school: the gate with its balloon arch, the rainbow carpet, the building with its flag */
    school(u) {
      let s = `<defs>${lg(u + 's', [[0, '#8fd3ff'], [1, '#e6f7ff']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(336, 50, 40, '#fff6c4', 'fill-opacity=".55"') + ci(336, 50, 23, '#fff3a8') + cloud(74, 54, 22) + cloud(246, 34, 15, '#fff', 0.85);
      s += pa('M0 150h34v-22h26v14h30v-30h24v38h172v-26h26v-18h30v30h28v14h30V200H0Z', '#d7e6fb');
      s += pa('M0 178Q100 150 200 164T400 158V300H0Z', '#b6e8a2') + tree(46, 190, 62) + tree(356, 188, 66) + tree(92, 180, 36, '#8fd9a0', '#aee5b4');
      // the building
      s += re(104, 100, 192, 92, '#fff6e0') + re(98, 92, 204, 12, '#ff9ec4', 'rx="4"') + re(104, 186, 192, 8, '#f0dfbd');
      [118, 142, 242, 266].forEach((x) => [112, 148].forEach((y) => (s += re(x, y, 17, 22, '#a9dcf5', 'rx="3"') + re(x, y, 17, 6, '#d6f0ff', 'rx="3"'))));
      s += re(170, 82, 60, 110, '#fffaf0') + pa('M162 84L200 56L238 84Z', '#ffd24d') + ci(200, 76, 6.5, '#fff', 'stroke="#e9b96b" stroke-width="2"') + ln('M200 76V72.500M200 76L202.500 77.500', '#8a6a5a', 1.4);
      s += pa('M186 192V150A14 14 0 0 1 214 150V192Z', '#8b6cf0') + ln('M200 138V192', '#6a4fd0', 1.6) + ci(204.500, 168, 1.8, '#ffd24d');
      s += ln('M200 58V26', '#c9ced6', 2.4) + pa('M201 28L226 34L201 42Z', '#ff5fa2') + ci(200, 25, 2.6, '#ffd24d');
      // lawn in front, the fence and the gate
      s += pa('M0 216Q110 200 200 208T400 204V300H0Z', '#a2df8c');
      const FENCE = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ff9d4d', '#63c98a', '#5aa9ff'];
      let f = '';
      for (let i = 0; i < 8; i++) [16 + i * 13.5, 280.5 + i * 13.5].forEach((x, k) => (f += pa(`M${n(x)} 234V207l4.500 -5l4.500 5V234Z`, FENCE[(i + k * 3) % FENCE.length])));
      s += re(12, 213, 116, 4, '#fff', 'rx="2"') + re(272, 213, 116, 4, '#fff', 'rx="2"') + re(12, 225, 116, 4, '#fff', 'rx="2"') + re(272, 225, 116, 4, '#fff', 'rx="2"') + f;
      // the rainbow carpet, from the door to us
      s += pa('M190 192H210L256 234H144Z', '#fbe7a8');
      const ys = [234, 242, 251, 261, 272, 285, 300];
      const edge = (y) => 56 + (y - 234) * 1.02; // half width of the carpet at y
      for (let i = 0; i < 6; i++) s += pa(`M${n(200 - edge(ys[i]))} ${ys[i]}H${n(200 + edge(ys[i]))}L${n(200 + edge(ys[i + 1]))} ${ys[i + 1]}H${n(200 - edge(ys[i + 1]))}Z`, RAINBOW[i]);
      s += ln(`M144 234L${n(200 - edge(300))} 300M256 234L${n(200 + edge(300))} 300`, '#fff', 3);
      // gate posts and the balloon arch between them
      s += re(126, 192, 15, 44, '#ff8fc0', 'rx="3"') + re(259, 192, 15, 44, '#7de3e0', 'rx="3"') + re(123, 188, 21, 6, '#fff', 'rx="3"') + re(256, 188, 21, 6, '#fff', 'rx="3"');
      let b = '';
      for (let i = 0; i <= 22; i++) {
        const a = (i / 22) * Math.PI, k = i % 2 ? 4 : -3, x = 200 - Math.cos(a) * (66.500 + k), y = 190 - Math.sin(a) * (86 + k), r = 8.500 + (i % 3) * 1.1;
        b += ci(x, y, r, BALLOON[(i * 3) % BALLOON.length]) + ci(x - r * 0.3, y - r * 0.36, r * 0.24, '#fff', 'fill-opacity=".75"');
      }
      s += b + ln('M178 110V124M222 110V124', '#fff', 1.4) + re(162, 121, 76, 22, '#fff', 'rx="11" stroke="#ffd54d" stroke-width="2.5"');
      s += `<text x="200" y="137" text-anchor="middle" direction="rtl" font-family="Fredoka, 'Arial Hebrew', system-ui, sans-serif" font-weight="700" font-size="14" fill="#ff5fa2">בוקר טוב!</text>`;
      [[70, 250, '#ff9fc4'], [104, 272, '#fff'], [42, 280, '#ffe08a'], [330, 252, '#fff'], [304, 276, '#ff9fc4'], [366, 282, '#ffe08a']].forEach(([x, y, c]) => (s += ci(x, y, 5, c) + ci(x, y, 2, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Sarona: the old houses with their red roofs on the lawn, the glass towers behind them */
    sarona(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd9ff'], [0.7, '#e3f4ff'], [1, '#ffeeda']])}${lg(u + 't', [[0, '#cfeaf7'], [1, '#a9d5ec']])}${lg(u + 'v', [[0, '#bfe0f4'], [1, '#93c7e6']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(62, 60, 18, '#fff', 0.9) + cloud(338, 44, 14, '#fff', 0.8);
      // the towers
      const tower = (x, y, w, fill, cap) => {
        let t = cap === 'round' ? pa(`M${x} 190V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V190Z`, fill) : cap === 'slant' ? pa(`M${x} 190V${y + 18}L${x + w} ${y}V190Z`, fill) : re(x, y, w, 190 - y, fill, 'rx="3"');
        for (let yy = y + 22; yy < 176; yy += 12) t += ln(`M${x + 4} ${yy}H${x + w - 4}`, '#fff', 1.6, 'stroke-opacity=".55"');
        return t + re(x, y + (cap ? 20 : 4), 5, 186 - y - (cap ? 20 : 4), '#fff', 'fill-opacity=".28"');
      };
      s += tower(34, 86, 34, `url(#${u}t)`) + tower(96, 34, 44, `url(#${u}v)`, 'round') + tower(152, 62, 36, `url(#${u}t)`, 'slant') + tower(232, 20, 46, `url(#${u}v)`) + tower(290, 70, 40, `url(#${u}t)`, 'round') + tower(340, 100, 34, `url(#${u}v)`);
      s += pa('M0 190Q100 168 200 178T400 172V300H0Z', '#b6e8a2') + tree(196, 190, 44, '#8fd9a0', '#aee5b4') + tree(18, 204, 60) + tree(384, 200, 62);
      // the houses: stone walls, tiled roofs, wooden shutters
      const house = (x, y, w, h, hip, sh) => {
        const r = '#ee6f57', rd = '#d85a45', top = y - w * 0.3;
        let t = re(x, y, w, h, '#fff3dc') + re(x, y + h - 7, w, 7, '#ecd9b8') + re(x, y, w, 5, '#ecd9b8');
        t += hip ? pa(`M${x - 9} ${y}L${n(x + w * 0.2)} ${n(top)}H${n(x + w * 0.8)}L${x + w + 9} ${y}Z`, r) + pa(`M${x - 9} ${y}L${n(x + w * 0.2)} ${n(top)}L${n(x + w * 0.3)} ${y}Z`, rd, 'fill-opacity=".55"')
          : pa(`M${x - 9} ${y}L${n(x + w / 2)} ${n(top - 6)}L${x + w + 9} ${y}Z`, r) + pa(`M${x - 9} ${y}L${n(x + w / 2)} ${n(top - 6)}L${n(x + w / 2)} ${y}Z`, rd, 'fill-opacity=".45"');
        for (let i = 1; i < 4; i++) t += ln(`M${n(x - 9 + i * 7)} ${n(y - i * (y - top) / 4.6)}H${n(x + w + 9 - i * 7)}`, '#fff', 1.2, 'stroke-opacity=".3"');
        const wn = (wx, wy) => re(wx, wy, 12, 17, '#9fd0ea', 'rx="6"') + re(wx - 6, wy + 2, 6, 15, sh, 'rx="1.500"') + re(wx + 12, wy + 2, 6, 15, sh, 'rx="1.500"');
        t += wn(x + w * 0.2 - 6, y + 14) + wn(x + w * 0.8 - 6, y + 14);
        t += pa(`M${n(x + w / 2 - 8)} ${y + h}V${y + h - 26}A8 8 0 0 1 ${n(x + w / 2 + 8)} ${y + h - 26}V${y + h}Z`, '#5fa56b') + ln(`M${n(x + w / 2)} ${y + h}V${y + h - 33}`, '#4a8c58', 1.2) + ci(x + w / 2 + 3, y + h - 13, 1.4, '#ffd24d');
        return t;
      };
      s += house(52, 150, 92, 54, false, '#5fa56b') + re(120, 118, 9, 20, '#ecd9b8') + house(232, 142, 118, 62, true, '#5fa56b'); // green shutters and doors, as on the real houses
      // the lawn, a path, the lily pond with its little bridge, flags between the houses
      s += pa('M0 208Q120 194 220 202T400 198V300H0Z', '#a2df8c') + pa('M0 246Q130 226 250 240T400 232V300H0Z', '#93d67c', 'fill-opacity=".6"');
      s += pa('M176 204Q210 232 168 262Q150 280 168 300H232Q206 280 226 262Q262 228 212 204Z', '#fbeccb');
      let bun = '';
      const BUNT = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ff9d4d'];
      for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, x = 150 + t * 78, y = 140 + Math.sin(t * Math.PI) * 14; bun += pa(`M${n(x - 4.500)} ${n(y)}h9l-4.500 9Z`, BUNT[i % 5]); }
      s += ln('M150 140Q189 168 228 140', '#c9b3a0', 1.2) + bun;
      let pond = el(312, 256, 50, 19, '#f1e8d4') + el(312, 256, 45, 15, '#8fd6f2') + el(312, 258, 27, 8, '#6cc4e8', 'fill-opacity=".7"');
      pond += el(284, 257, 6.500, 2.800, '#7fcf88') + el(341, 252, 5.500, 2.400, '#7fcf88') + el(336, 263, 5, 2.200, '#8fd9a0') + ci(284, 255.500, 2.600, '#ff9fc4') + ci(342, 250.500, 2.200, '#fff') + ci(336, 261.500, 2, '#ff9fc4');
      pond += ln('M290 270Q312 240 334 270', '#c9976b', 5.500) + ln('M290 262Q312 232 334 262', '#a97b52', 1.800) + ln('M297 255V263M312 247V255M327 255V263', '#a97b52', 1.800);
      pond += ln('M268 252V238M273 254V242M356 250V236M361 252V241', '#6cc494', 2) + el(268, 236, 2, 5, '#b98f72') + el(356, 234, 2, 5, '#b98f72');
      s += `<g transform="translate(-14 -17)">${pond}</g>`; // (inside the middle of the card, which is all a small screen shows)
      s += tree(92, 262, 50, '#6cc494', '#8fd9b0');
      [[40, 262, '#fff'], [140, 282, '#ffe08a'], [256, 288, '#ff9fc4'], [378, 270, '#fff'], [64, 288, '#ff9fc4'], [352, 290, '#ffe08a']].forEach(([x, y, c]) => (s += ci(x, y, 4.500, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Yarkon Park: the river with the swan boat and a pedal boat on it, a wooden bridge, tall trees, kites,
       a picnic on the lawn, the balloon over the park */
    yarkon(u) {
      let s = `<defs>${lg(u + 's', [[0, '#8fd3ff'], [1, '#e9f8ff']])}${lg(u + 'w', [[0, '#8ed6f2'], [1, '#5fb9e3']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(60, 48, 38, '#fff6c4', 'fill-opacity=".55"') + ci(60, 48, 22, '#fff3a8') + cloud(168, 44, 17, '#fff', 0.9) + cloud(350, 78, 14, '#fff', 0.8);
      // the balloon of the park
      s += ln('M287 92L292 108M313 92L308 108', '#b99a8a', 1.4) + pa('M270 62A30 30 0 0 1 330 62Q330 80 312 94H288Q270 80 270 62Z', '#ff8fc0') + pa('M290 34Q280 60 290 94H300V32ZM310 34Q320 60 310 94H300V32Z', '#ffd54d') + pa('M296 32.500Q292 60 297 94H303Q308 60 304 32.500Z', '#7de3e0') + re(291, 107, 18, 12, '#e0a868', 'rx="3"');
      s += pa('M0 160h40v-12h30v-18h22v24h40v-14h28v20h80v-16h30v-12h24v22h40v-10h36v16h30V200H0Z', '#d7e6fb', 'fill-opacity=".8"');
      s += pa('M0 176Q90 156 200 168T400 160V300H0Z', '#b6e8a2');
      // a little bridge far away
      s += ln('M150 178Q200 156 250 178', '#c9976b', 6) + ln('M150 171Q200 149 250 171', '#a97b52', 2.2) + ln('M166 166V174M183 161V169M200 159V167M217 161V169M234 166V174', '#a97b52', 2);
      // kites over the lawn, on their strings
      const kite = (x, y, k, c, c2, tx, ty) => ln(`M${x} ${n(y + 12 * k)}Q${n((x + tx) / 2 + 8)} ${n((y + ty) / 2 + 14)} ${tx} ${ty}`, '#fff', 1, 'stroke-opacity=".85"') + pa(`M${x} ${n(y - 13 * k)}L${n(x + 9 * k)} ${y}L${x} ${n(y + 13 * k)}Z`, c) + pa(`M${x} ${n(y - 13 * k)}L${n(x - 9 * k)} ${y}L${x} ${n(y + 13 * k)}Z`, c2) + ln(`M${x} ${n(y + 13 * k)}q${n(5 * k)} ${n(6 * k)} ${n(-1 * k)} ${n(12 * k)}q${n(-5 * k)} ${n(6 * k)} ${n(2 * k)} ${n(11 * k)}`, c, 1.6);
      s += kite(128, 88, 1, '#ff6b6b', '#ffd54d', 96, 212) + kite(226, 96, 0.8, '#b99cff', '#ff8fc0', 340, 214);
      // the river
      s += pa('M172 178Q230 196 196 220Q140 252 176 300H360Q296 262 316 232Q336 198 232 178Z', `url(#${u}w)`);
      s += ln('M212 196q10 -3 20 0M196 226q14 -4 28 0M250 246q14 -4 28 0M214 276q16 -5 32 0M286 286q12 -3 24 0', '#fff', 2.2, 'stroke-opacity=".7"');
      s += pa('M172 178Q230 196 196 220Q140 252 176 300H160Q124 252 180 220Q212 196 160 178Z', '#93d67c') + pa('M232 178Q336 198 316 232Q296 262 360 300H378Q312 262 332 232Q352 198 244 178Z', '#93d67c');
      // tall trees on both banks
      const euc = (x, y, k, c, c2) => ln(`M${x} ${y}Q${x + 3 * k} ${y - 46 * k} ${x - 1 * k} ${y - 84 * k}`, '#c9a98a', 5 * k) + el(x - 2 * k, y - 96 * k, 24 * k, 30 * k, c) + el(x - 20 * k, y - 76 * k, 17 * k, 21 * k, c) + el(x + 18 * k, y - 78 * k, 17 * k, 22 * k, c) + el(x - 6 * k, y - 108 * k, 13 * k, 15 * k, c2) + el(x + 12 * k, y - 90 * k, 9 * k, 11 * k, c2);
      s += euc(52, 206, 0.8, '#7fcf88', '#98dc9c') + euc(360, 204, 0.82, '#7fcf88', '#98dc9c') + euc(106, 196, 0.5, '#8fd9a0', '#aee5b4') + euc(304, 190, 0.46, '#8fd9a0', '#aee5b4');
      s += pa('M0 224Q70 206 138 222Q110 262 140 300H0Z', '#a2df8c') + pa('M400 214Q352 206 338 226Q326 262 388 300H400Z', '#a2df8c');
      s += euc(24, 284, 1.18, '#6cc494', '#8fd9b0');
      // a picnic on the lawn
      s += pa('M58 250l42 -7l11 23l-44 8Z', '#fff') + pa('M58 250l21 -3.500l5 12l-21 4ZM84 258.500l21 -4l6 11.500l-22 4Z', '#ff8fa8') + pa('M82 242h17l-3 13h-11Z', '#e0a868') + ln('M83 242Q90.500 231 98 242', '#c98f4e', 2) + ci(72, 270, 3.600, '#ff6b6b') + ci(78, 272, 3, '#ffd54d');
      // a pedal boat with a striped roof, further up the river
      s += el(232, 213, 17, 2.600, '#3f8fc0', 'fill-opacity=".3"') + pa('M217 204H247Q245 213 239 213H225Q219 213 217 204Z', '#ffd54d') + pa('M217 204H247L246 207H218Z', '#fff') + ln('M221 204V193M243 204V193', '#fff', 1.400) + re(218, 190, 28, 4, '#fff', 'rx="1.500"') + re(218, 190, 5.600, 4, '#ff8fc0') + re(229.200, 190, 5.600, 4, '#ff8fc0') + re(240.400, 190, 5.600, 4, '#ff8fc0') + ci(228, 200, 2.800, '#ffd9c2') + ci(236, 200, 2.800, '#e0a878');
      // the swan boat, with two children in it
      s += el(240, 257, 44, 5.500, '#3f8fc0', 'fill-opacity=".35"');
      s += ln('M270 244Q292 232 280 212Q274 202 284 197', '#fff', 8.500) + ci(286, 197, 7, '#fff') + pa('M291 194.500l11 3.500l-11 3Z', '#ff9d4d') + ci(288, 195.500, 1.200, '#4b3564') + ci(284, 200, 2, '#ffc2d6', 'fill-opacity=".8"');
      s += ci(232, 233, 5.500, '#ffd9c2') + pa('M226.500 232a5.500 5.500 0 0 1 11 0Z', '#ff9d4d') + ci(248, 233, 5.500, '#e0a878') + pa('M242.500 232a5.500 5.500 0 0 1 11 0Z', '#5a3c2a') + pa('M225 238q7 -5 14 0v6h-14Z', '#8b6cf0') + pa('M241 238q7 -5 14 0v6h-14Z', '#63c98a');
      s += pa('M202 240Q202 258 222 258H262Q278 258 280 242Q262 236 240 238Q216 236 202 240Z', '#fff') + pa('M206 246Q220 232 250 242Q240 256 216 254Z', '#eaf2fa') + pa('M202 240Q196 234 190 238Q198 240 204 248Z', '#fff');
      // ducks, lily pads, reeds
      const duck = (x, y, k) => el(x, y, 7 * k, 4.500 * k, '#fff') + ci(x + 6 * k, y - 4.500 * k, 3.4 * k, '#fff') + pa(`M${n(x + 9 * k)} ${n(y - 4.500 * k)}l${n(4 * k)} ${n(1 * k)}l${n(-4 * k)} ${n(1.500 * k)}Z`, '#ff9d4d') + ci(x + 7 * k, y - 5.200 * k, 0.7 * k, '#4b3564');
      s += duck(296, 272, 1) + duck(312, 280, 0.7) + duck(214, 208, 0.6);
      s += el(206, 284, 8, 3.4, '#7fcf88') + el(222, 290, 6, 2.6, '#7fcf88') + ci(207, 283, 2.4, '#ff9fc4');
      s += ln('M150 262V236M156 264V242M144 266V246', '#6cc494', 2.2) + el(150, 234, 2.4, 6, '#b98f72') + el(156, 240, 2.2, 5.500, '#b98f72');
      [[60, 250, '#fff'], [92, 276, '#ffe08a'], [372, 256, '#ff9fc4'], [384, 284, '#fff']].forEach(([x, y, c]) => (s += ci(x, y, 4.500, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Dinosaur City: a rainbow road through the clouds up to the city of egg-domed towers, a friendly long-neck and a unicorn */
    dino(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9f8cff'], [0.5, '#f0b3ee'], [1, '#ffe3c2']])}${lg(u + 'm', [[0, '#ff9ec4'], [0.5, '#c9b3ff'], [1, '#8fd3ff']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      [[40, 36, 7], [118, 22, 4.500], [206, 40, 6], [372, 30, 6], [330, 96, 4], [24, 112, 4.500], [164, 78, 3.500]].forEach(([x, y, r]) => (s += pa(DU.sparkleD(x, y, r), '#fff', 'fill-opacity=".9"')));
      s += ci(300, 44, 17, '#fff7d6') + ci(308, 39, 15, '#c7a4f6');
      // the city on its floating island, far away: round towers with spotted eggs for domes, and hearts from the volcano beside it
      s += cloud(204, 140, 30, '#fff', 0.95) + pa('M158 126Q204 118 252 126Q240 147 218 154Q205 161 191 154Q169 147 158 126Z', '#b9a3ea') + el(205, 126, 47, 6.5, '#a8e6a2');
      const twr = (x, y, w, c, c2) => re(x, y, w, 126 - y, c, 'rx="2"') + el(x + w / 2, y - w * 0.5, w * 0.64, w * 0.95, c2) + ci(x + w * 0.3, y - w * 0.85, w * 0.14, '#fff', 'fill-opacity=".9"') + ci(x + w * 0.72, y - w * 0.35, w * 0.11, '#fff', 'fill-opacity=".9"') + re(x - 1.5, y - 1.5, w + 3, 3.2, '#fff', 'rx="1.600"') + ci(x + w / 2, y + 9, 2.1, '#fff3a8');
      s += twr(174, 100, 12, '#ffd9ea', '#ff8fc0') + twr(193, 88, 17, '#fff6ea', '#fff') + twr(216, 98, 12, '#d6f0ff', '#8fb8ff') + ci(198, 76, 2.4, '#ffd35a') + ci(205, 68, 1.9, '#ffd35a');
      s += ln('M201.500 62V52', '#fff', 1.6) + pa('M202 52l10 3l-10 4Z', '#ff8fc0');
      s += pa(DU.heartD(146, 100, 5), '#ff8fc0', 'fill-opacity=".9"') + pa(DU.heartD(137, 84, 3.6), '#ff8fc0', 'fill-opacity=".75"') + pa(DU.heartD(150, 72, 2.6), '#ff8fc0', 'fill-opacity=".6"');
      // the rainbow road: from us, round a bend, up to the city
      const road = 'M150 318C150 262 280 252 276 208C273 176 216 168 206 138';
      [34, 28.500, 23, 17.500, 12, 6.500].forEach((w, i) => (s += ln(road, RAINBOW[i], w, 'stroke-linecap="butt"')));
      // (seen from above the far end is thin: the clouds cover what would stick out)
      s += cloud(214, 150, 22, '#fff', 1) + cloud(316, 216, 30) + cloud(102, 228, 34) + cloud(250, 292, 44) + cloud(30, 296, 40) + cloud(390, 286, 34);
      // the dinosaur, on the cloud at the left
      const G = '#8fdc9a', GD = '#6fc884', GL = '#d2f5cf';
      let d = pa('M38 214Q10 220 6 196Q20 212 44 200Z', G);
      d += re(50, 214, 13, 24, GD, 'rx="6"') + re(84, 214, 13, 24, GD, 'rx="6"');
      d += el(72, 206, 38, 24, G) + el(72, 216, 26, 11, GL);
      d += pa('M86 196Q98 168 102 142Q104 122 122 122Q140 122 140 137Q140 151 122 152Q118 176 106 206Z', G);
      d += re(40, 218, 14, 24, G, 'rx="7"') + re(92, 218, 14, 24, G, 'rx="7"');
      [[48, 186, 6], [62, 180, 7], [77, 180, 7], [91, 186, 6]].forEach(([x, y, r]) => (d += pa(`M${x - r} ${y + 4}Q${x} ${y - r * 1.9} ${x + r} ${y + 4}Z`, '#ffd76a')));
      d += ci(58, 202, 4, GD, 'fill-opacity=".6"') + ci(74, 196, 3, GD, 'fill-opacity=".6"') + ci(90, 204, 3.4, GD, 'fill-opacity=".6"');
      d += ci(126, 133, 3.2, '#4b3564') + ci(127, 132, 1.1, '#fff') + ln('M122 143Q129 147 135 141', '#4b3564', 1.8) + ci(118, 142, 3.6, '#ff9ec4', 'fill-opacity=".8"') + ci(136.500, 133, 1, '#4b3564', 'fill-opacity=".5"');
      s += `<g transform="translate(28.6 24.2) scale(.9)">${d}</g>`; // (both stand a little inside, so a squarer card does not cut them)
      // the unicorn, on the cloud at the right
      const W = '#ffffff', WL = '#d9cdf5';
      let c = pa('M356 190Q384 186 380 214Q372 204 366 212Q362 200 352 200Z', `url(#${u}m)`);
      c += re(310, 198, 8, 24, '#efe8fb', 'rx="4"') + re(338, 198, 8, 24, '#efe8fb', 'rx="4"');
      c += el(328, 192, 28, 17, W, `stroke="${WL}" stroke-width="1.500"`);
      c += re(302, 200, 9, 26, W, `rx="4.500" stroke="${WL}" stroke-width="1.500"`) + re(346, 200, 9, 26, W, `rx="4.500" stroke="${WL}" stroke-width="1.500"`);
      c += re(302, 221, 9, 5, '#ffd54d', 'rx="2"') + re(346, 221, 9, 5, '#ffd54d', 'rx="2"') + re(310, 218, 8, 4, '#ffd54d', 'rx="2"') + re(338, 218, 8, 4, '#ffd54d', 'rx="2"');
      c += pa('M304 190Q296 170 294 154L312 150Q318 172 326 180Z', W, `stroke="${WL}" stroke-width="1.500"`);
      c += pa('M284 148Q282 134 296 132Q312 130 314 146Q314 158 300 160Q284 164 276 158Q274 152 284 148Z', W, `stroke="${WL}" stroke-width="1.500"`);
      c += pa('M297 133L291 108L304 131Z', '#ffd54d') + ln('M294.500 122L299 124M296 128L301.500 129', '#e9a92c', 1.2) + pa('M306 132L312 121L314 135Z', W, `stroke="${WL}" stroke-width="1.500"`);
      c += pa('M308 132Q324 136 322 152Q330 160 324 172Q332 180 326 190Q318 178 318 168Q312 158 314 148Q312 138 308 132Z', `url(#${u}m)`);
      c += ln('M288 146q4 3 8 0', '#4b3564', 1.7) + ci(293, 153, 3.2, '#ff9ec4', 'fill-opacity=".8"') + ci(279, 154, 0.9, '#4b3564', 'fill-opacity=".5"');
      s += `<g transform="translate(20.4 22.6) scale(.9)">${c}</g>`;
      s += pa(DU.sparkleD(166, 206, 6), '#fff') + pa(DU.sparkleD(252, 176, 5), '#fff') + pa(DU.starD(344, 150, 7), '#ffd54d') + pa(DU.starD(56, 150, 6), '#ffd54d') + pa(DU.heartD(232, 234, 6), '#ff8fc0');
      return s;
    },

    /* the forest: tall pines, a dirt path winding to a sunny clearing with a tree house, a deer, mushrooms, a squirrel */
    forest(u) {
      let s = `<defs>${lg(u + 's', [[0, '#8fd3ff'], [1, '#eaf8ff']])}${lg(u + 'l', [[0, '#fff6c4', 0.7], [1, '#fff6c4', 0]])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(332, 46, 36, '#fff6c4', 'fill-opacity=".55"') + ci(332, 46, 21, '#fff3a8') + cloud(96, 50, 16, '#fff', 0.9) + cloud(214, 30, 12, '#fff', 0.8);
      const pine = (x, y, k, c, c2) => re(x - 3 * k, y - 16 * k, 6 * k, 18 * k, '#9a6e52', `rx="${n(1.5 * k)}"`) + pa(`M${n(x)} ${n(y - 78 * k)}L${n(x - 15 * k)} ${n(y - 46 * k)}H${n(x + 15 * k)}Z`, c2) + pa(`M${n(x)} ${n(y - 62 * k)}L${n(x - 21 * k)} ${n(y - 28 * k)}H${n(x + 21 * k)}Z`, c) + pa(`M${n(x)} ${n(y - 46 * k)}L${n(x - 26 * k)} ${n(y - 12 * k)}H${n(x + 26 * k)}Z`, c2);
      // far hills and a row of pines along them
      s += pa('M0 168Q70 140 150 156T300 148T400 152V300H0Z', '#bfe8ae');
      [[18, 172, 0.55], [52, 166, 0.62], [154, 162, 0.5], [184, 160, 0.58], [316, 158, 0.52], [350, 162, 0.6], [384, 166, 0.55]].forEach(([x, y, k]) => (s += pine(x, y, k, '#8fcf9c', '#a6dcb0')));
      s += pa('M0 186Q120 168 220 178T400 172V300H0Z', '#a2df8c');
      // the light falling between the trees
      s += pa('M286 0L318 0L262 190L238 190Z', `url(#${u}l)`) + pa('M112 0L132 0L118 200L98 200Z', `url(#${u}l)`);
      // the tree house in the clearing
      s += re(226, 112, 16, 82, '#8f6a4e', 'rx="4"') + ci(234, 76, 40, '#63b96b') + ci(204, 92, 26, '#5cb86b') + ci(266, 90, 27, '#7ccb6a') + ci(236, 52, 26, '#7ccb6a') + ci(222, 70, 12, '#8fd99a', 'fill-opacity=".8"');
      s += re(196, 130, 78, 7, '#b98d66', 'rx="2"') + re(200, 137, 4, 52, '#8f6a48') + re(266, 137, 4, 52, '#8f6a48');
      s += re(212, 104, 40, 27, '#f2cf9a', 'rx="2"') + pa('M206 106L232 88L258 106Z', '#ef7a6a') + ci(244, 117, 5, '#8fd3ff', 'stroke="#fff" stroke-width="1.6"') + re(218, 112, 10, 18, '#c98f5e', 'rx="2"');
      s += ln('M198 130V121M210 130V121M262 130V121M274 130V121M196 122H210M262 122H276', '#b98d66', 2);
      s += ln('M271 137L279 190M281 137L289 190', '#b98d66', 2.2) + ln('M273 148H282M275 159H284M277 170H286M279 181H288', '#8f6a48', 1.8);
      const BUNT = ['#ff8fc0', '#ffd54d', '#7de3e0', '#b99cff', '#ff9d4d'];
      for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, x = 202 + t * 66, y = 99 + Math.sin(t * Math.PI) * 6; s += pa(`M${n(x - 3.5)} ${n(y)}h7l-3.500 7Z`, BUNT[i % 5]); }
      // the path, winding from us to the clearing
      s += pa('M150 300C160 262 236 250 216 224C204 208 232 196 244 192H262C258 204 238 214 252 230C276 258 238 276 250 300Z', '#f4d6a4');
      s += ln('M178 300C188 266 240 252 228 226M222 300C230 270 256 256 246 232', '#e6c08a', 3, 'stroke-opacity=".8"');
      // big pines framing the picture
      s += pine(30, 268, 1.55, '#3f9460', '#4aa56a') + pine(92, 250, 1.15, '#46a45e', '#5ab576') + pine(372, 266, 1.5, '#3f9460', '#4aa56a') + pine(318, 238, 0.95, '#4aa56a', '#5cb86b');
      // a deer by the path, looking at us
      let d = el(126, 218, 20, 11, '#c98a55') + el(126, 221, 13, 6, '#f7e4cc');
      d += re(111, 222, 4, 20, '#c98a55', 'rx="2"') + re(119, 224, 4, 18, '#b97c4a', 'rx="2"') + re(133, 224, 4, 18, '#b97c4a', 'rx="2"') + re(140, 222, 4, 20, '#c98a55', 'rx="2"');
      d += pa('M133 214Q138 205 139 198L148 200Q147 209 142 218Z', '#c98a55') + ci(119, 213, 1.6, '#fff8ee') + ci(127, 210, 1.6, '#fff8ee') + ci(134, 213, 1.4, '#fff8ee');
      let hd = el(146, 180, 11, 9.5, '#c98a55') + el(147, 185.5, 6, 4.8, '#f7e4cc') + ci(147, 182.5, 1.9, '#3b3560');
      hd += el(136, 172, 5.5, 2.8, '#c98a55', 'transform="rotate(-30 136 172)"') + el(156, 172, 5.5, 2.8, '#c98a55', 'transform="rotate(30 156 172)"') + ci(141.5, 178, 2.2, '#3b3560') + ci(151.5, 178, 2.2, '#3b3560') + ci(142.2, 177.2, 0.8, '#fff') + ci(152.2, 177.2, 0.8, '#fff');
      hd += ci(139.5, 183.5, 1.7, '#ffb1c9', 'fill-opacity=".8"') + ci(154, 183.5, 1.7, '#ffb1c9', 'fill-opacity=".8"');
      d += `<g transform="translate(-2 11)">${hd}</g>`; // (a short neck: a deer, not a giraffe)
      s += d;
      // mushrooms, a squirrel on a stump, flowers, butterflies
      const mush = (x, y, k, c) => re(x - 2.5 * k, y - 8 * k, 5 * k, 8 * k, '#fff6e6', `rx="${n(2 * k)}"`) + pa(`M${n(x - 9 * k)} ${n(y - 7 * k)}A${n(9 * k)} ${n(7 * k)} 0 0 1 ${n(x + 9 * k)} ${n(y - 7 * k)}Z`, c) + ci(x - 3.5 * k, y - 10 * k, 1.4 * k, '#fff') + ci(x + 3 * k, y - 11.5 * k, 1.2 * k, '#fff');
      s += mush(72, 276, 1.6, '#ff6f6f') + mush(92, 282, 1.1, '#ff6f6f') + mush(330, 284, 1.3, '#ffab5e');
      s += re(286, 246, 30, 16, '#9a7152', 'rx="3"') + el(301, 246, 15, 4, '#e8c9a0');
      s += el(298, 236, 6, 8, '#e07b45') + ci(301, 227, 5, '#e07b45') + pa('M293 240Q282 236 286 222Q290 214 296 222Q290 230 296 236Z', '#ef9a62') + ci(302.5, 226, 1.1, '#3b3560') + el(305, 233, 2.4, 2.8, '#c98a4e');
      [[40, 236, '#fff'], [176, 236, '#ffe08a'], [270, 214, '#ff9fc4'], [356, 214, '#fff'], [118, 262, '#ff9fc4'], [262, 268, '#ffe08a']].forEach(([x, y, c]) => (s += ci(x, y, 4, c) + ci(x, y, 1.6, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      const fly = (x, y, c) => el(x - 4, y, 4.5, 3.5, c, `transform="rotate(-20 ${x - 4} ${y})"`) + el(x + 4, y, 4.5, 3.5, c, `transform="rotate(20 ${x + 4} ${y})"`) + re(x - 0.8, y - 3, 1.6, 6, '#3b3560', 'rx="0.8"');
      s += fly(176, 150, '#ff9fcb') + fly(292, 166, '#ffe066') + fly(64, 196, '#b79cff');
      return s;
    },

    /* the airport: the green bike lane up to the glass terminal, the control tower, the flags, and a plane taking off */
    airport(u) {
      let s = `<defs>${lg(u + 's', [[0, '#7fcbff'], [1, '#e6f6ff']])}${lg(u + 'g', [[0, '#d6f1fb'], [1, '#9fd3ea']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(78, 56, 34, '#fff6c4', 'fill-opacity=".55"') + ci(78, 56, 19, '#fff3a8') + cloud(186, 46, 13, '#fff', 0.85) + cloud(350, 92, 15, '#fff', 0.8);
      s += pa('M0 186Q110 172 200 180T400 176V300H0Z', '#b6e8a2');
      // the terminal: glass under a white roof that rises in the middle, a pink canopy over the doors
      s += re(112, 150, 176, 42, `url(#${u}g)`);
      for (let x = 112; x <= 288; x += 16) s += ln(`M${x} 150V192`, '#fff', 1.6);
      s += ln('M112 170H288', '#fff', 1.4) + pa('M104 152Q200 122 296 152L296 146Q200 116 104 146Z', '#fff') + ln('M104 152Q200 122 296 152', '#4fc9c9', 3);
      s += re(180, 160, 40, 32, '#fff1c4') + re(176, 156, 48, 6, '#ff8fc0', 'rx="2"') + re(176, 161, 48, 2, '#ffd35a');
      // the control tower
      s += re(322, 104, 12, 88, '#f7f4ec') + pa('M314 104L342 104L338 90L318 90Z', '#8fd0ea') + re(312, 102, 32, 4, '#fff', 'rx="2"') + re(314, 86, 28, 5, '#fff', 'rx="2"') + ln('M337 86V72', '#ff6b6b', 1.6) + ci(337, 71, 2.2, '#ff5a5a');
      // the flags of the seven countries
      const FL = [['#fff', '#d57800'], ['#fff', '#ce1124'], ['#0055a4', '#ef4135'], ['#fff', '#bc002d'], ['#de2910', '#ffde00'], ['#0057b7', '#ffd700'], ['#002b7f', '#ce1126']];
      FL.forEach(([a, b], i) => { const x = 60 + i * 13; s += ln(`M${x} 196V170`, '#e6eaf0', 1.4) + re(x + 0.7, 170, 10, 7, a) + re(x + 0.7 + (i === 2 || i === 6 ? 6.6 : 0), i === 5 ? 173.5 : 170, i === 2 || i === 6 ? 3.4 : 10, i === 5 ? 3.5 : 7, b, i === 0 || i === 1 || i === 3 ? 'fill-opacity="0"' : ''); if (i === 1) s += re(x + 0.7, 172.5, 10, 2, '#ce1124') + re(x + 4.7, 170, 2, 7, '#ce1124'); if (i === 3) s += ci(x + 5.7, 173.5, 2, '#bc002d'); if (i === 0) s += el(x + 5.7, 173.5, 3, 1.5, '#d57800'); if (i === 6) s += re(x + 4, 170, 3.4, 7, '#fcd116'); if (i === 2) s += re(x + 4, 170, 3.4, 7, '#fff'); });
      // the road: asphalt with the green bike lane down its middle, white lines, orange trees beside it
      s += pa('M96 300L186 192H214L304 300Z', '#8a93a3') + pa('M140 300L192 192H208L260 300Z', '#8fd3a4') + ln('M140 300L192 192M260 300L208 192', '#fff', 2.2);
      s += tree(36, 250, 58, '#5cb86b', '#7ccb6a') + tree(366, 246, 60, '#5cb86b', '#7ccb6a') + tree(80, 214, 34, '#6cc494', '#8fd9b0') + tree(326, 212, 34, '#6cc494', '#8fd9b0');
      [[30, 212], [46, 224], [18, 228], [360, 206], [378, 222], [350, 222]].forEach(([x, y]) => (s += ci(x, y, 3.4, '#ffa531')));
      // the plane taking off, its trail behind it
      s += ln('M86 150L166 124', '#fff', 5, 'stroke-opacity=".7"') + ln('M100 160L172 136', '#fff', 3, 'stroke-opacity=".5"');
      let p = el(0, 0, 64, 11, '#fff') + pa('M-58 4Q0 16 56 4Q40 12 0 12Q-40 12 -58 4Z', '#ff8fc0') + pa('M58 -3Q70 0 64 4Q60 6 52 5Z', '#3e5a8c');
      for (let i = 0; i < 9; i++) p += ci(-30 + i * 9, -2, 1.6, '#44558a');
      p += pa('M-8 4L30 30L40 30L14 2Z', '#f1f4f8') + pa('M-8 -2L22 -22L30 -22L12 -4Z', '#e6ebf2') + pa('M-48 -6L-62 -34L-52 -34L-36 -8Z', '#ff8fc0') + pa(DU.heartD(-52, -24, 4), '#fff') + pa('M-56 2L-74 12L-66 13L-50 6Z', '#f1f4f8');
      s += `<g transform="translate(226 114) rotate(-16)">${p}</g>`; // (low enough to show on the wide cards of the picker too)
      // a paper plane and stars to catch
      s += pa('M232 236L268 226L248 248Z', '#ff8fc0') + pa('M232 236L268 226L246 238Z', '#ffc1dd');
      s += pa(DU.starD(150, 244, 7), '#ffd54d') + pa(DU.starD(304, 270, 6), '#ffd54d') + pa(DU.sparkleD(118, 120, 5), '#fff') + pa(DU.sparkleD(286, 66, 5), '#fff');
      return s;
    },

    /* Cyprus: the coast road over a turquoise sea, the great rock and a sailing boat, the white village on the hill
       with blue doors and bougainvillea, a palm, a lemon tree, and a ginger cat in the sun */
    cyprus(u) {
      let s = `<defs>${lg(u + 's', [[0, '#7fc8ff'], [1, '#e6f7ff']])}${lg(u + 'w', [[0, '#3fc6d8'], [1, '#8fe3ea']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(330, 52, 34, '#fff6c4', 'fill-opacity=".55"') + ci(330, 52, 20, '#fff3a8') + cloud(86, 50, 18) + cloud(222, 34, 13, '#fff', 0.85);
      // the sea, the rock in it, a sailing boat
      s += re(0, 128, 400, 90, `url(#${u}w)`) + ln('M20 150h40M90 162h30M150 146h44M30 178h36', '#fff', 2, 'stroke-opacity=".6"');
      s += pa('M54 150L66 108Q74 94 84 104L100 132L104 150Z', '#e8d6aa') + pa('M66 108Q74 94 84 104L90 116Q78 110 70 120Z', '#f6e8c6') + pa('M96 150L104 134L114 150Z', '#d6c29a') + el(80, 151, 34, 3, '#fff', 'fill-opacity=".8"');
      s += pa('M138 140H170L166 148H142Z', '#fff') + re(138, 140, 32, 2.5, '#ff6b6b') + pa('M154 138V102L170 136Z', '#fffdf4') + pa('M152 138V106L140 134Z', '#ff8fc0') + ln('M154 138V100', '#c9ced6', 1.4);
      // the hill of the white village, on the right
      s += pa('M190 150Q250 96 330 104Q372 108 400 120V230H190Z', '#e6dcb4');
      const house = (x, y, w, h, door) => re(x, y, w, h, '#fffdf6') + re(x - 2, y - 3, w + 4, 4, '#f1ead9', 'rx="1"') + re(x + w * 0.62, y + h - 14, 7, 14, door, 'rx="1.500"') + re(x + w * 0.16, y + 8, 9, 9, '#9fd0ea') + re(x + w * 0.16 - 4, y + 8, 4, 9, door) + re(x + w * 0.16 + 9, y + 8, 4, 9, door);
      s += house(236, 110, 40, 30, '#3b74c9') + house(282, 100, 46, 34, '#2f9fb8') + house(334, 108, 38, 30, '#4f8fe0') + house(210, 134, 44, 32, '#3b74c9') + house(300, 134, 50, 34, '#3b74c9');
      [[214, 132], [228, 136], [292, 98], [304, 102], [344, 106], [312, 132], [326, 136], [252, 108]].forEach(([x, y], i) => (s += ci(x, y, 6 + (i % 3), ['#e0489a', '#f06bb0', '#ff8fc0'][i % 3])));
      // the stone windmill on the top of the hill
      s += pa('M364 104L368 74H382L386 104Z', '#eadfc8') + pa('M364 76L375 64L386 76Z', '#c98a5a') + ln('M375 72L357 58M375 72L393 58M375 72L357 86M375 72L393 86', '#fffdf4', 3);
      // the road along the coast, from us round the hill
      s += pa('M120 300C150 250 170 214 214 196Q248 184 276 172', 'none', 'stroke="#9aa3b0" stroke-width="30" stroke-linecap="round"') + pa('M120 300C150 250 170 214 214 196Q248 184 276 172', 'none', 'stroke="#86cf9c" stroke-width="18" stroke-linecap="round"');
      s += pa('M0 196Q60 186 110 208Q150 230 140 300H0Z', '#efe3b8') + pa('M230 300Q240 236 300 214Q350 198 400 204V300Z', '#efe3b8');
      // a palm on the left, oleanders, a lemon tree on the right
      s += ln('M58 270Q52 220 66 176', '#b58c64', 7) + [[-60, '#58b06a'], [-20, '#6cc474'], [20, '#49a05f'], [60, '#6cc474'], [100, '#58b06a'], [150, '#49a05f']].map(([a, c]) => `<ellipse cx="66" cy="176" rx="30" ry="7" fill="${c}" transform="rotate(${a} 66 176) translate(24 0)"/>`).join('') + ci(66, 182, 4, '#ff9d2e') + ci(72, 184, 4, '#ffb347');
      [[22, 262], [104, 248], [270, 232]].forEach(([x, y]) => (s += ci(x, y, 16, '#4f9f63') + ci(x + 12, y - 6, 12, '#5fb070') + ci(x - 6, y - 10, 4, '#ff8fc0') + ci(x + 8, y - 14, 4, '#ff6fa8') + ci(x + 16, y - 4, 4, '#ff8fc0') + ci(x - 12, y + 2, 4, '#ffb3d1')));
      s += re(344, 220, 7, 34, '#9a7556', 'rx="3"') + ci(348, 206, 26, '#4fae68') + ci(334, 214, 16, '#5cb86b') + ci(362, 214, 16, '#46a45e');
      [[336, 196], [356, 200], [346, 216], [366, 220], [328, 220], [348, 190]].forEach(([x, y]) => (s += el(x, y, 4, 5, '#ffe14d')));
      // the ginger cat, sitting in the sun
      const cx = 214, cy = 268;
      s += el(cx, cy + 22, 22, 4, '#3a3550', 'fill-opacity=".12"') + el(cx, cy + 8, 16, 15, '#f5a85c') + el(cx, cy + 12, 8, 9, '#fff1dc') + pa(`M${cx + 12} ${cy + 18}Q${cx + 30} ${cy + 20} ${cx + 26} ${cy + 4}`, 'none', 'stroke="#dc8436" stroke-width="5" stroke-linecap="round"');
      s += ci(cx, cy - 10, 13, '#f5a85c') + pa(`M${cx - 12} ${cy - 14}L${cx - 10} ${cy - 28}L${cx - 2} ${cy - 20}Z`, '#f5a85c') + pa(`M${cx + 12} ${cy - 14}L${cx + 10} ${cy - 28}L${cx + 2} ${cy - 20}Z`, '#f5a85c');
      s += ci(cx - 5, cy - 11, 2.4, '#3a3550') + ci(cx + 5, cy - 11, 2.4, '#3a3550') + ci(cx - 4.300, cy - 11.800, 0.8, '#fff') + ci(cx + 5.700, cy - 11.800, 0.8, '#fff') + ln(`M${cx - 3} ${cy - 5}Q${cx} ${cy - 3} ${cx + 3} ${cy - 5}`, '#3a3550', 1.2) + ci(cx - 9, cy - 6, 2.4, '#ffb1c9', 'fill-opacity=".8"') + ci(cx + 9, cy - 6, 2.4, '#ffb1c9', 'fill-opacity=".8"');
      return s;
    },

    /* England: the bridge with two towers over the river after the rain (a rainbow), the clock tower, a red bus, a phone box */
    england(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd3ff'], [1, '#eef8ff']])}${lg(u + 'w', [[0, '#8ed6f2'], [1, '#5fb9e3']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      RAINBOW.forEach((c, i) => (s += ln(`M${190 + i * 6} 196A${110 - i * 6} ${104 - i * 6} 0 0 1 ${410 - i * 6} 196`, c, 6, 'stroke-opacity=".55"')));
      s += cloud(70, 56, 20) + cloud(250, 34, 13, '#fff', 0.85);
      s += pa('M0 178h22v-16h20v8h18v-20h14v22h30v-10h26v14h160v-12h24v-18h18v20h26v10h42V200H0Z', '#d7e6fb');
      // the clock tower, far on the left
      s += re(30, 76, 22, 124, '#ecd6a0') + re(27, 92, 28, 28, '#e1c487') + ci(41, 106, 10, '#fffaee', 'stroke="#e0a92a" stroke-width="2.5"') + ln('M41 106V99M41 106L46 108', '#2f3b63', 1.6) + pa('M27 76L41 40L55 76Z', '#56628a') + ln('M41 40V32', '#e0a92a', 1.6);
      for (let y = 128; y < 196; y += 12) s += re(34, y, 5, 8, '#8a7a5a', 'fill-opacity=".45"') + re(43, y, 5, 8, '#8a7a5a', 'fill-opacity=".45"');
      // the river, and the bridge over it
      s += re(0, 196, 400, 56, `url(#${u}w)`) + ln('M40 222q14 -4 28 0M300 214q14 -4 28 0M200 238q16 -5 32 0M110 244q12 -3 24 0', '#fff', 2.2, 'stroke-opacity=".7"');
      s += ln('M150 112Q112 170 70 186M286 112Q324 170 352 186', '#62a8e2', 4.5) + ln('M90 182V160M110 178V140M130 172V124M306 172V124M326 178V140M346 182V160', '#fff', 1.2);
      s += re(60, 182, 300, 6, '#e2dbcd') + re(60, 188, 300, 8, '#4a8cc6') + ln('M60 179H360', '#62a8e2', 1.6);
      const tw = (x) => {
        let t = re(x, 98, 38, 112, '#efe4cc') + pa(`M${x + 8} 210V176Q${x + 8} 164 ${x + 19} 160Q${x + 30} 164 ${x + 30} 176V210Z`, '#bfe3f5') + re(x - 3, 96, 44, 5, '#d9cbac');
        t += pa(`M${x + 2} 96L${x + 19} 66L${x + 36} 96Z`, '#62708f') + re(x - 4, 82, 8, 16, '#efe4cc') + re(x + 34, 82, 8, 16, '#efe4cc') + pa(`M${x - 5} 82L${x} 68L${x + 5} 82Z`, '#62708f') + pa(`M${x + 33} 82L${x + 38} 68L${x + 43} 82Z`, '#62708f') + ci(x + 19, 64, 2.2, '#ffcf4a');
        for (let r = 0; r < 4; r++) [x + 8, x + 26].forEach((wx) => (t += re(wx - 3, 106 + r * 13, 6, 8, '#4f6a9a', 'rx="3"')));
        return t;
      };
      s += re(186, 106, 64, 10, '#62a8e2') + ln('M186 106L202 116L218 106L234 116L250 106', '#fff', 1.4) + tw(148) + tw(250);
      s += pa('M214 230h30l-3 7h-24Z', '#fff') + re(222, 222, 12, 8, '#ff8fc0', 'rx="2"'); // a little boat
      // the near bank: a road, the red bus, a phone box, flowers
      s += pa('M0 252Q200 244 400 252V300H0Z', '#a2df8c') + re(0, 258, 400, 18, '#8a93a3');
      s += re(56, 212, 96, 50, '#e3463f', 'rx="8"') + re(56, 236, 96, 4, '#fff3d6');
      [64, 86, 108, 130].forEach((x) => (s += re(x, 218, 16, 12, '#bfe6ff', 'rx="2"') + re(x, 243, 16, 10, '#bfe6ff', 'rx="2"')));
      s += ci(78, 264, 7, '#3c3f4a') + ci(132, 264, 7, '#3c3f4a') + ci(78, 264, 3, '#d5dbe2') + ci(132, 264, 3, '#d5dbe2') + re(60, 214, 22, 5, '#ffe07a', 'rx="1.5"');
      s += re(322, 214, 22, 46, '#e3463f', 'rx="3"') + pa('M320 216Q333 206 346 216Z', '#e3463f') + re(326, 222, 14, 30, '#bfe6ff') + ln('M326 229H340M326 236H340M326 243H340M333 222V252', '#e3463f', 1.4) + re(326, 214, 14, 4, '#fff3d6');
      [[24, 282, '#ff9fc4'], [180, 288, '#fff'], [262, 284, '#ffe08a'], [376, 280, '#fff']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* France: the iron tower over the gardens, a café with a striped awning, the carousel, balloons */
    france(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd3ff'], [0.75, '#f3ecff'], [1, '#ffe6ef']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(330, 56, 24, '#fff6c4', 'fill-opacity=".55"') + ci(330, 56, 14, '#fff3a8') + cloud(78, 50, 18) + cloud(262, 30, 12, '#fff', 0.85);
      s += pa('M0 190h40v-18h36v10h30v-14h26v22h140v-16h30v-12h40v18h58V214H0Z', '#efe3cf') + pa('M40 172l18 -8l18 8ZM106 168l13 -7l13 7ZM306 160l20 -9l20 9Z', '#9aa5b8');
      // the tower: four legs and an arch, two floors, the top
      const B = '#b98a62', BD = '#8a6448';
      s += pa('M136 238Q168 196 186 150H214Q232 196 264 238H246Q228 206 200 200Q172 206 154 238Z', B) + re(166, 144, 68, 9, BD, 'rx="2"');
      s += pa('M178 144L190 102H210L222 144Z', B) + re(184, 98, 32, 6, BD, 'rx="2"') + pa('M191 98L198 40H202L209 98Z', B) + re(195, 36, 10, 5, BD) + ln('M200 36V24', BD, 2) + ci(200, 23, 2.4, '#ff6b6b');
      s += ln('M150 228L176 186M162 230L184 190M250 228L224 186M238 230L216 190M184 140L196 108M216 140L204 108M193 94L199 60M207 94L201 60', '#e2c09a', 1.2, 'stroke-opacity=".8"');
      // the gardens: lawns, a path to the tower, clipped trees, a fountain
      s += pa('M0 232Q200 222 400 232V300H0Z', '#a2df8c') + pa('M176 238H224L262 300H138Z', '#f3e5c6');
      [[118, 236, 0.8], [96, 250, 1], [282, 236, 0.8], [304, 250, 1]].forEach(([x, y, k]) => (s += pa(`M${x} ${y - 30 * k}L${x + 9 * k} ${y}H${x - 9 * k}Z`, '#4f9a5c') + re(x - 1.5, y, 3, 4, '#8f6d52')));
      // the café on the left: a cream wall, a striped awning, a table with two chairs
      s += re(0, 150, 70, 110, '#f6ecd8') + re(6, 196, 52, 40, '#ffe6bf', 'stroke="#2f6b5a" stroke-width="4"');
      for (let i = 0; i < 6; i++) s += pa(`M${n(i * 13)} 176H${n(i * 13 + 13)}L${n(i * 15 + 15)} 192H${n(i * 15)}Z`, i % 2 ? '#fff' : '#e8524a');
      s += pa('M0 192H90V198H0Z', '#e8524a', 'fill-opacity=".9"') + el(64, 254, 16, 4, '#fbf8f2') + ln('M64 256V276', '#2f3a3a', 2.4) + ln('M42 252V276M86 252V276', '#2f3a3a', 1.8) + el(42, 258, 7, 2.5, '#e8524a') + el(86, 258, 7, 2.5, '#e8524a') + ci(60, 250, 3, '#fff') + el(70, 251, 5, 2.5, '#e9a85a');
      // the carousel on the right, with balloons
      s += pa('M300 188L340 166L380 188Z', '#fff') + pa('M300 188L320 177L322 188ZM340 166L340 188H330ZM360 177L380 188H358Z', '#ff8fc0') + re(300, 188, 80, 8, '#ffd6e6') + ln('M310 196V244M340 196V244M370 196V244', '#ffcf4a', 2.2);
      s += el(340, 246, 44, 7, '#fff3c4') + el(322, 226, 9, 5.5, '#fff') + ci(330, 220, 3.6, '#fff') + el(360, 230, 9, 5.5, '#ffd6e6') + ci(368, 224, 3.6, '#ffd6e6') + ci(340, 163, 3, '#ffcf4a');
      [[372, 128, '#ff8fc0'], [388, 142, '#ffd54d'], [362, 146, '#7de3e0']].forEach(([x, y, c]) => (s += ln(`M${x} ${y + 12}L380 186`, '#fff', 1) + el(x, y, 9, 11, c) + ci(x - 3, y - 4, 2.5, '#fff', 'fill-opacity=".7"')));
      [[30, 286, '#ff9fc4'], [120, 280, '#ffe08a'], [292, 284, '#fff'], [380, 284, '#ff9fc4']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Japan: the snow-capped mountain over a red gate on a path between cherry trees in blossom, a pagoda, petals */
    japan(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd3ff'], [0.62, '#eaf2ff'], [1, '#ffe4ef']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(64, 48, 15, '#fff', 0.9) + cloud(338, 36, 12, '#fff', 0.8);
      // the mountain, its cap of snow with a ragged edge
      s += pa('M96 176L180 86Q200 72 220 86L304 176Z', '#8d9fdc') + pa('M180 86Q200 72 220 86L238 106L226 100L214 112L202 100L190 112L176 100L162 106Z', '#ffffff');
      s += pa('M0 176Q90 156 200 168T400 160V300H0Z', '#b6e8a2');
      // a pagoda on the hill
      let pg = '';
      for (let i = 0; i < 4; i++) { const y = 156 - i * 13, w = 26 - i * 4; pg += re(334 - w * 0.32, y - 8, w * 0.64, 9, '#fdf8ee') + pa(`M${334 - w / 2 - 4} ${y - 8}Q334 ${y - 15} ${334 + w / 2 + 4} ${y - 8}L${334 + w / 2 - 2} ${y - 12}Q334 ${y - 19} ${334 - w / 2 + 2} ${y - 12}Z`, '#5d6b86'); }
      s += pg + ln('M334 104V90', '#ffd35a', 2) + re(330, 156, 8, 10, '#f2583a');
      // the path, and the red gate over it
      s += pa('M150 300Q186 232 194 182H206Q214 232 250 300Z', '#eed9b8');
      s += re(166, 138, 9, 70, '#f2583a', 'rx="2"') + re(225, 138, 9, 70, '#f2583a', 'rx="2"') + re(165, 204, 11, 6, '#3d3548') + re(224, 204, 11, 6, '#3d3548');
      s += re(158, 146, 84, 7, '#f2583a') + pa('M150 128Q200 136 250 128L246 138Q200 144 154 138Z', '#f2583a') + pa('M146 122Q200 131 254 122L250 130Q200 138 150 130Z', '#3d3548') + re(196, 138, 8, 10, '#ffd35a');
      // cherry trees in blossom on both sides, and petals in the air
      const sak = (x, y, k) => ln(`M${x} ${y}Q${x + 3 * k} ${y - 26 * k} ${x - 2 * k} ${y - 44 * k}`, '#7d5d52', 6 * k) + el(x, y - 56 * k, 34 * k, 22 * k, '#ffc2dc') + el(x - 22 * k, y - 46 * k, 20 * k, 14 * k, '#ffadcf') + el(x + 22 * k, y - 48 * k, 22 * k, 15 * k, '#ffd9ea') + el(x + 4 * k, y - 66 * k, 18 * k, 12 * k, '#ffe8f2');
      s += sak(84, 222, 1.1) + sak(326, 226, 1.15) + sak(40, 276, 1.4) + sak(366, 282, 1.35);
      [[120, 90], [262, 70], [152, 178], [244, 160], [96, 140], [300, 120], [216, 240], [176, 262], [272, 214]].forEach(([x, y], i) => (s += el(x, y, 4, 2.4, i % 2 ? '#ffadcf' : '#ffe0ee', `transform="rotate(${i * 37} ${x} ${y})"`)));
      return s;
    },

    /* China: the Great Wall winding over green mountains with a watchtower, red lanterns, bamboo, a panda with its bamboo */
    china(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd7ff'], [1, '#eaf6ff']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(300, 54, 16, '#fff', 0.9) + cloud(110, 70, 12, '#fff', 0.75);
      s += pa('M0 150L60 98L120 140L190 84L260 136L330 92L400 138V300H0Z', '#93c29e') + pa('M0 186Q70 140 140 168T280 150T400 164V300H0Z', '#8fcf7a');
      // the wall: along the ridges, with its battlements, a watchtower where it turns
      const wall = 'M0 196Q60 160 120 176T236 150T330 168T400 150';
      s += ln(wall, '#c9bea9', 5, 'stroke-dasharray="4 4" stroke-linecap="butt" transform="translate(0 -7)"') + ln(wall, '#bfb29c', 13) + ln(wall, '#d9cfba', 7); // (the battlements: a dashed edge along the top)
      s += re(218, 118, 34, 34, '#bfb29c') + re(214, 114, 42, 6, '#d7cdb9') + pa('M226 152V140Q235 132 244 140V152Z', '#7f735f');
      for (let i = 0; i < 5; i++) s += re(215 + i * 8.5, 106, 5, 8, '#c9bea9');
      s += pa('M220 106Q235 94 250 106L246 100Q235 92 224 100Z', '#7d879c') + ln('M235 92V80', '#8a5d3c', 1.6) + pa('M235 80l12 4l-12 4Z', '#e5493b');
      s += pa('M0 236Q120 210 230 228T400 224V300H0Z', '#a6dc86');
      // bamboo on the left
      [[18, 4], [34, 3.4], [50, 4.4], [8, 3]].forEach(([x, w]) => { s += ln(`M${x} 300V40`, '#93c45e', w); for (let y = 70; y < 300; y += 38) s += ln(`M${x - w} ${y}H${x + w}`, '#cbe796', 1.6); s += pa(`M${x} 80l18 -6l-16 10Z`, '#8fcf6a') + pa(`M${x} 128l-18 -4l15 9Z`, '#b5df7e'); });
      // a string of red lanterns across the top
      s += ln('M60 58Q200 88 340 58', '#efb43c', 1.6); // (low enough to show in the wide strip the picker crops a card to)
      [100, 150, 200, 250, 300].forEach((x) => { const y = 58 + 30 * (1 - Math.pow((x - 200) / 140, 2)) + 4; s += re(x - 4, y - 2, 8, 4, '#ffd35a') + el(x, y + 11, 11, 10, '#e5493b') + re(x - 4, y + 19, 8, 3, '#ffd35a') + pa(`M${x - 2} ${y + 22}h4l2 9h-8Z`, '#e5493b'); });
      // the panda, sitting with its bamboo
      const px = 292, py = 196;
      s += ln(`M${px + 22} ${py + 26}L${px + 52} ${py - 52}`, '#93c45e', 5) + pa(`M${px + 52} ${py - 52}l14 -10l-6 14ZM${px + 50} ${py - 48}l-12 -12l4 14Z`, '#8fcf6a');
      s += el(px, py + 18, 36, 34, '#fbfaf5') + el(px - 22, py + 44, 14, 11, '#3d3852') + el(px + 22, py + 44, 14, 11, '#3d3852') + el(px - 22, py + 46, 6, 5, '#ffb3c1') + el(px + 22, py + 46, 6, 5, '#ffb3c1');
      s += el(px - 26, py + 10, 11, 18, '#3d3852', `transform="rotate(-25 ${px - 26} ${py + 10})"`) + el(px + 24, py + 12, 11, 18, '#3d3852', `transform="rotate(30 ${px + 24} ${py + 12})"`);
      s += ci(px - 20, py - 40, 9, '#3d3852') + ci(px + 20, py - 40, 9, '#3d3852') + el(px, py - 20, 30, 26, '#fbfaf5');
      s += el(px - 11, py - 22, 7, 9, '#3d3852', `transform="rotate(25 ${px - 11} ${py - 22})"`) + el(px + 11, py - 22, 7, 9, '#3d3852', `transform="rotate(-25 ${px + 11} ${py - 22})"`);
      s += ci(px - 10, py - 23, 3, '#fff') + ci(px + 10, py - 23, 3, '#fff') + el(px, py - 12, 4, 3, '#3d3852') + ln(`M${px - 5} ${py - 7}Q${px} ${py - 3} ${px + 5} ${py - 7}`, '#3d3852', 1.6) + ci(px - 18, py - 12, 4, '#ffb1c9') + ci(px + 18, py - 12, 4, '#ffb1c9');
      return s;
    },

    /* Ukraine: endless sunflowers under a big blue sky, a white cottage with a thatched roof and a storks' nest, a
       windmill on the hill, a stork in the sky, and two big smiling sunflowers in front */
    ukraine(u) {
      let s = `<defs>${lg(u + 's', [[0, '#4fa8ff'], [0.75, '#bfe6ff'], [1, '#eaf7ff']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(78, 56, 30, '#fff6c4', 'fill-opacity=".55"') + ci(78, 56, 18, '#fff3a8') + cloud(240, 46, 18) + cloud(352, 72, 12, '#fff', 0.85);
      // a stork flying
      s += pa('M262 98Q276 92 290 96Q300 92 312 86Q306 96 296 100Q282 104 262 98Z', '#fff') + pa('M300 92Q306 88 312 86L308 92Z', '#3a3550') + pa('M268 96Q262 90 256 92Q264 94 266 98Z', '#3a3550') + ln('M290 96L304 106', '#ff6b4d', 1.6) + ln('M262 98L250 100', '#ff6b4d', 2);
      // the far field and the hill with the windmill
      s += pa('M0 160Q90 140 200 150T400 140V190H0Z', '#a6d884') + pa('M300 146Q330 118 372 122Q392 126 400 132V150H300Z', '#94cc72');
      s += pa('M338 122L342 96H358L362 122Z', '#c9976b') + pa('M338 98L350 86L362 98Z', '#a9604a') + ln('M350 96L334 80M350 96L366 80M350 96L334 112M350 96L366 112', '#fff6dc', 3);
      // the cottage: white walls, a thatched roof, blue shutters, flowers painted on the wall; a stork on its nest
      s += re(150, 132, 76, 34, '#fffdf6') + pa('M140 134L162 108H214L236 134Z', '#e6c574') + pa('M140 134L162 108H170L150 134Z', '#c9a352') + ln('M160 112H216', '#c9a352', 2.5);
      s += re(158, 140, 14, 14, '#9fd0ea') + re(152, 140, 6, 14, '#4f8fe0') + re(172, 140, 6, 14, '#4f8fe0') + re(204, 140, 14, 14, '#9fd0ea') + re(198, 140, 6, 14, '#4f8fe0') + re(218, 140, 6, 14, '#4f8fe0') + re(184, 146, 12, 20, '#4f8fe0', 'rx="1.500"');
      [[164, 160, '#ff5a6a'], [210, 160, '#ffd54d'], [190, 138, '#5aa9ff']].forEach(([x, y, c]) => (s += ci(x, y, 3, c) + ci(x, y, 1.2, '#ffd54d')));
      s += ln('M248 166V104', '#a97b52', 3) + el(248, 102, 14, 5, '#b98d5e') + el(250, 92, 5, 7, '#fff') + ln('M253 88L262 92', '#ff6b4d', 2) + ci(251, 88, 3.5, '#fff') + ln('M249 99V104M252 99V104', '#ff6b4d', 1.2);
      // the sunflower fields: rows that grow bigger toward us, all of them looking at us
      for (let r = 0; r < 7; r++) {
        const y = 170 + r * r * 3.2 + r * 6, rad = 3 + r * 1.6, gap = 10 + r * 5.5;
        for (let x = (r % 2) * gap * 0.5 - 8; x < 410; x += gap) if (r < 2 || x < 150 || x > 250) s += ln(`M${n(x)} ${n(y + rad)}V${n(y + rad * 3)}`, '#62b25c', Math.max(1, rad * 0.35)) + ci(x, y, rad, '#ffd23f') + ci(x, y, rad * 0.45, '#8a5632');
      }
      // the dirt road between the fields
      s += pa('M184 166Q194 166 196 172Q220 220 262 300H136Q170 220 184 172Z', '#dcbc8f') + pa('M190 172Q200 230 196 300H186Q190 230 188 172Z', '#d3b183');
      // two big smiling sunflowers
      const sun = (x, y, R) => {
        let f = ln(`M${x} ${y + R}V${y + R * 4}`, '#62b25c', R * 0.22) + el(x - R * 0.7, y + R * 2.4, R * 0.6, R * 0.25, '#5cb86b', `transform="rotate(-25 ${x - R * 0.7} ${y + R * 2.4})"`);
        for (let i = 0; i < 12; i++) f += `<ellipse cx="${x}" cy="${n(y - R * 1.05)}" rx="${n(R * 0.3)}" ry="${n(R * 0.62)}" fill="${i % 2 ? '#ffb52e' : '#ffd23f'}" transform="rotate(${i * 30} ${x} ${y})"/>`;
        f += ci(x, y, R * 0.62, '#c98a4b') + ci(x - R * 0.22, y - R * 0.1, R * 0.08, '#3a3550') + ci(x + R * 0.22, y - R * 0.1, R * 0.08, '#3a3550') + ln(`M${n(x - R * 0.2)} ${n(y + R * 0.15)}Q${x} ${n(y + R * 0.32)} ${n(x + R * 0.2)} ${n(y + R * 0.15)}`, '#3a3550', R * 0.06) + ci(x - R * 0.38, y + R * 0.12, R * 0.09, '#ffb1c9') + ci(x + R * 0.38, y + R * 0.12, R * 0.09, '#ffb1c9');
        return f;
      };
      s += sun(84, 214, 26) + sun(322, 222, 22);
      return s;
    },

    /* Romania: a road winding up a green hill to a fairy-tale castle with red roofs, snowy mountains behind, sheep, a haystack */
    romania(u) {
      let s = `<defs>${lg(u + 's', [[0, '#86ccff'], [1, '#eef9ff']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(330, 52, 30, '#fff6c4', 'fill-opacity=".55"') + ci(330, 52, 17, '#fff3a8') + cloud(90, 50, 15, '#fff', 0.9) + cloud(230, 34, 11, '#fff', 0.8);
      // the mountains, with snow on their tops
      s += pa('M0 170L56 104L104 150L160 86L214 140L270 92L330 146L376 110L400 130V200H0Z', '#9cb6dc');
      s += pa('M44 118L56 104L68 118L60 114L52 120Z', '#fff') + pa('M146 102L160 86L176 104L166 98L156 106Z', '#fff') + pa('M256 108L270 92L286 110L276 104L264 112Z', '#fff') + pa('M366 122L376 110L388 122L380 118Z', '#fff');
      s += pa('M0 196Q100 160 200 176T400 168V300H0Z', '#9fd57f');
      // spruces on the far slopes
      const fir = (x, y, k) => pa(`M${x} ${y - 30 * k}L${x + 9 * k} ${y - 14 * k}H${x + 5 * k}L${x + 12 * k} ${y}H${x - 12 * k}L${x - 5 * k} ${y - 14 * k}H${x - 9 * k}Z`, '#3f8f5a') + re(x - 1.5 * k, y, 3 * k, 5 * k, '#8a5d40');
      [[30, 196, 1], [52, 188, 0.8], [348, 184, 0.9], [370, 192, 1.1], [96, 178, 0.6], [306, 176, 0.6]].forEach(([x, y, k]) => (s += fir(x, y, k)));
      // the hill and the castle on it
      s += pa('M70 214Q200 118 330 214Z', '#8fd070');
      const tw = (x, y, w, h) => re(x, y, w, h, '#fbf3e3') + pa(`M${x - 3} ${y}L${x + w / 2} ${y - w * 1.3}L${x + w + 3} ${y}Z`, '#ea6352') + ci(x + w / 2, y - w * 1.3 - 1, 1.6, '#ffd35a') + re(x + w / 2 - 2, y + h * 0.35, 4, 6, '#5b78a8', 'rx="2"');
      s += re(150, 132, 100, 30, '#fbf3e3') + pa('M150 132H250L238 118H162Z', '#ea6352') + re(162, 140, 76, 8, '#fff3dc');
      for (let x = 166; x < 236; x += 12) s += re(x, 142, 5, 5, '#5b78a8', 'rx="1"');
      s += tw(140, 124, 14, 40) + tw(246, 124, 14, 40) + tw(206, 92, 12, 44) + tw(172, 106, 11, 30);
      s += pa('M193 162V150A7 7 0 0 1 207 150V162Z', '#a8663f');
      s += ln('M212 76V64', '#e6eaf0', 1.2) + re(212.6, 64, 3, 5, '#002b7f') + re(215.6, 64, 3, 5, '#fcd116') + re(218.6, 64, 3, 5, '#ce1126');
      s += ln('M147 108V100', '#e6eaf0', 1) + pa('M147.500 100L156 102.500L147.500 105Z', '#ff8fc0') + ln('M253 108V100', '#e6eaf0', 1) + pa('M253.500 100L262 102.500L253.500 105Z', '#ffd54d');
      // the road winding up to its gate
      s += ln('M216 300C120 272 290 238 196 214C150 202 236 184 200 164', '#ead9bd', 13) + ln('M216 300C120 272 290 238 196 214C150 202 236 184 200 164', '#f6ecd9', 7);
      // a haystack with its pole, sheep in the meadow
      s += ln('M318 208V170', '#8d5b37', 1.6) + pa('M302 214Q300 190 318 174Q336 190 334 214Z', '#f0cd72') + ln('M305 200H331M308 188H328', '#f8e3a6', 2.4);
      const sheep = (x, y, k, dark) => ci(x, y, 9 * k, '#fff') + ci(x - 7 * k, y + 1 * k, 7 * k, '#fff') + ci(x + 7 * k, y + 1 * k, 7 * k, '#fff') + ci(x - 1 * k, y - 6 * k, 7 * k, '#fff') + ln(`M${x - 6 * k} ${y + 7 * k}V${y + 13 * k}M${x + 5 * k} ${y + 7 * k}V${y + 13 * k}`, '#5d5266', 2.2 * k) + el(x - 12 * k, y - 1 * k, 5 * k, 5.5 * k, dark ? '#5d5266' : '#f6e2d0') + ci(x - 13.5 * k, y - 2 * k, 1.1 * k, dark ? '#fff' : '#3b3560');
      s += sheep(92, 238, 1.1, false) + sheep(124, 252, 1.25, true) + sheep(64, 262, 1.3, false);
      s += pa('M268 252Q262 234 276 230Q290 234 284 252Q276 258 268 252Z', '#e8414f') + ln('M266 242H286', '#ffd54d', 3) + ln('M268 248H284', '#fff', 1.6);
      s += pa(DU.starD(160, 280, 6), '#ffd54d') + pa(DU.sparkleD(300, 244, 5), '#fff') + pa(DU.sparkleD(118, 110, 4), '#fff');
      return s;
    },
  };
  /* the picture fills its card and is cropped to its shape ('slice'), so what matters is drawn in the middle */
  PL.card = function (id, cls) {
    const f = CARDS[id];
    if (!f) return '';
    let inner = '';
    try { inner = f(DU.uid('pc')); } catch (e) { console.error('places: postcard failed', id, e); }
    return `<svg class="${cls || 'pl-art'}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${inner}</svg>`;
  };

  /* ---------------- the flags of the countries (viewBox 0 0 60 40) ---------------- */
  const FLAGS = {
    /* white, the island in copper, two olive branches under it */
    cyprus: () => re(0, 0, 60, 40, '#fff') + pa('M11 20Q13 15 21 16Q25 12 33 13.500Q40 11 50 7.500Q47 12.500 41 15.500Q45 19 40 21.500Q33 24 26 22Q19 25.500 12 23.500Z', '#e58a2b') +
      ln('M30 33.500Q24 34 19 29.500M30 33.500Q36 34 41 29.500', '#4f9d5d', 1.5) + [[21, 30.500, 40], [25, 32.500, 20], [39, 30.500, -40], [35, 32.500, -20]].map(([x, y, a]) => el(x, y - 1.6, 2.6, 1.2, '#4f9d5d', `transform="rotate(${a} ${x} ${y - 1.6})"`)).join(''),
    /* the flag of the United Kingdom */
    england: (u) => `<clipPath id="${u}q"><path d="M30 20h30v20zv20h-30zh-30v-20zv-20h30z"/></clipPath>` + re(0, 0, 60, 40, '#1f3f9e') + ln('M0 0L60 40M60 0L0 40', '#fff', 8) +
      ln('M0 0L60 40M60 0L0 40', '#d8283c', 5.2, `clip-path="url(#${u}q)"`) + ln('M30 0V40M0 20H60', '#fff', 13) + ln('M30 0V40M0 20H60', '#d8283c', 7.6),
    france: () => re(0, 0, 20, 40, '#2a52be') + re(20, 0, 20, 40, '#fff') + re(40, 0, 20, 40, '#e8413c'),
    japan: () => re(0, 0, 60, 40, '#fff') + ci(30, 20, 11.500, '#d7263d'),
    china: () => re(0, 0, 60, 40, '#e0301e') + pa(DU.starD(11, 11, 6.500), '#ffd92e') + [[21, 4.500, 20], [25.500, 9, 45], [25.500, 15.500, 0], [21, 20, 25]].map(([x, y, a]) => pa(DU.starD(x, y, 2.300, 5, 0.45, -90 + a), '#ffd92e')).join(''),
    ukraine: () => re(0, 0, 60, 20, '#2f7fe0') + re(0, 20, 60, 20, '#ffd500'),
    romania: () => re(0, 0, 20, 40, '#1f3f9e') + re(20, 0, 20, 40, '#fcd116') + re(40, 0, 20, 40, '#d8283c'),
  };
  PL.flag = function (id, cls) {
    const f = FLAGS[id];
    if (!f) return '';
    const u = DU.uid('fl');
    return `<svg class="${cls || 'pl-flag'}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40" aria-hidden="true" focusable="false"><clipPath id="${u}"><rect width="60" height="40" rx="5"/></clipPath><g clip-path="url(#${u})">${f(u)}</g><rect x=".75" y=".75" width="58.5" height="38.5" rx="4.4" fill="none" stroke="#4b3878" stroke-opacity=".3" stroke-width="1.5"/></svg>`;
  };
})();
