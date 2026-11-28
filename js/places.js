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
  const land = (id, street, models) => (street ? ['js/ride-data.js'] : []).concat(LAND, models ? ['js/ride-place-' + id + '-models.js'] : [], ['js/ride-place-' + id + '.js']);
  /* a country: she flies there from the airport. Every country costs the same; Cyprus, the nearest, is a present */
  const country = (id, name, price) => ({ id, name, price, kind: 'land', via: 'airport', files: land(id, false, true), ready: false });
  PL.LIST = [
    { id: 'school', name: 'בית הספר', price: 0, kind: 'city', files: ['js/ride-data.js'], ready: true },
    { id: 'sarona', name: 'שרונה', price: 500, kind: 'city', files: ['js/ride-data-sarona.js', 'js/ride-place-sarona.js'], ready: true },
    { id: 'yarkon', name: 'פארק הירקון', price: 1000, kind: 'city', files: ['js/ride-data-yarkon.js', 'js/ride-place-yarkon.js'], ready: true },
    { id: 'forest', name: 'היער', price: 600, kind: 'land', files: land('forest', true), ready: true },
    { id: 'airport', name: 'נמל התעופה', price: 1200, kind: 'land', files: land('airport', true, true), ready: false },
    { id: 'dino', name: 'עיר הדינוזאורים', price: 3000, kind: 'sky', files: ['js/ride-data.js', 'js/ride-sky.js', 'js/ride-sky-models.js', 'js/ride-sky-scene.js', 'js/ride-sky-city.js', 'js/ride-sky-world.js', 'js/ride-place-dino.js'], ready: true },
    country('cyprus', 'קפריסין', 0),
    country('england', 'אנגליה', 800),
    country('france', 'צרפת', 800),
    country('japan', 'יפן', 800),
    country('china', 'סין', 800),
    country('ukraine', 'אוקראינה', 800),
    country('romania', 'רומניה', 800),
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

    /* the forest: tall trees with the light between them, a path, a deer, a tree house with its rope ladder */
    forest(u) {
      let s = `<defs>${lg(u + 's', [[0, '#c4eedb'], [0.55, '#e8f8d4'], [1, '#fff5c9']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(190, 96, 74, '#fffbe2', 'fill-opacity=".6"') + ci(190, 96, 42, '#fff8cc', 'fill-opacity=".9"');
      // firs far away, in two pale rows
      for (let i = 0; i < 13; i++) s += fir(8 + i * 33, 178, 84 + ((i * 37) % 30), '#b9e6ca');
      for (let i = 0; i < 9; i++) s += fir(-10 + i * 52, 192, 112 + ((i * 53) % 36), '#93d6ac');
      s += pa('M0 188Q100 172 200 180T400 174V300H0Z', '#a8e08f');
      // the path, winding in from between the trees
      s += pa('M184 182C170 204 236 208 228 236C222 260 150 268 136 300H268C262 270 296 252 274 224C258 204 204 200 204 182Z', '#f6e3b4');
      s += ln('M200 196q8 3 14 1M232 232q10 4 18 0M176 272q14 5 30 1', '#e3c88e', 2.2);
      // tall trees: the trunks go up out of the picture
      const tall = (x, y, w, c, c2, top) => {
        let t = pa(`M${n(x - w / 2)} ${y}L${n(x - w * 0.34)} ${top}H${n(x + w * 0.34)}L${n(x + w / 2)} ${y}Z`, '#b98f72') + pa(`M${n(x - w / 2)} ${y}L${n(x - w * 0.34)} ${top}H${n(x - w * 0.12)}L${n(x - w * 0.2)} ${y}Z`, '#a97b5e', 'fill-opacity=".5"');
        t += ln(`M${n(x + w * 0.1)} ${y - 30}v-14M${n(x + w * 0.16)} ${y - 78}v-10M${n(x)} ${y - 120}v-12`, '#a97b5e', 1.6);
        t += el(x, top + 4, w * 2.3, w * 1.5, c) + el(x - w * 1.6, top + 22, w * 1.5, w * 1.1, c) + el(x + w * 1.7, top + 20, w * 1.6, w * 1.15, c) + el(x - w * 0.5, top - 10, w * 1.3, w * 0.9, c2) + el(x + w * 1.2, top + 6, w * 0.9, w * 0.6, c2);
        return t;
      };
      s += tall(150, 196, 12, '#8fd9a0', '#aee5b4', 70) + tall(238, 192, 11, '#8fd9a0', '#aee5b4', 62);
      s += tall(46, 236, 22, '#6cc494', '#8fd9b0', 44);
      // the big tree with the tree house
      s += pa('M296 262L302 40H330L338 262Z', '#b98f72') + pa('M296 262L302 40H311L308 262Z', '#a97b5e', 'fill-opacity=".5"') + ln('M322 232v-16M326 178v-12M320 70v-12', '#a97b5e', 1.8);
      s += ln('M306 150L268 128M330 146L364 122', '#b98f72', 9);
      s += el(318, 44, 74, 40, '#6cc494') + el(262, 70, 40, 28, '#6cc494') + el(372, 66, 40, 30, '#6cc494') + el(300, 26, 44, 24, '#8fd9b0') + el(350, 40, 26, 16, '#8fd9b0');
      s += re(262, 134, 106, 9, '#c9976b', 'rx="3"') + ln('M268 143v10M362 143v10', '#a97b52', 3);
      s += re(280, 92, 70, 43, '#f6d7a4') + ln('M280 106H350M280 120H350', '#e3bd84', 1.6) + pa('M270 94L315 62L360 94Z', '#ee6f57') + pa('M270 94L315 62L315 94Z', '#d85a45', 'fill-opacity=".45"');
      s += re(289, 104, 18, 18, '#a9dcf5', 'rx="9"') + ln('M298 104v18M289 113h18', '#fff', 1.6) + pa('M322 135V112a9 9 0 0 1 18 0V135Z', '#8b6cf0') + ci(336, 124, 1.6, '#ffd24d');
      s += ln('M315 62V44', '#c9ced6', 2) + pa('M316 45l16 5l-16 6Z', '#ff8fc0');
      s += ln('M272 143V248M288 143V248', '#e9d3a8', 2.4) + ln('M272 160h16M272 178h16M272 196h16M272 214h16M272 232h16', '#c9976b', 3);
      s += pa('M0 250Q90 232 180 250T400 244V300H0Z', '#93d67c', 'fill-opacity=".55"');
      // the deer on the path side
      const F = '#dba56b', FD = '#c58c52';
      let d = re(98, 220, 6, 30, FD, 'rx="3"') + re(126, 220, 6, 30, FD, 'rx="3"');
      d += el(116, 214, 27, 15, F) + pa('M132 210Q140 192 142 178L156 180Q152 198 144 220Z', F);
      d += re(104, 222, 6, 30, F, 'rx="3"') + re(132, 222, 6, 30, F, 'rx="3"') + re(104, 248, 6, 4, '#8a6a5a', 'rx="1.5"') + re(132, 248, 6, 4, '#8a6a5a', 'rx="1.5"');
      d += pa('M141 168L134 156L147 163Z', F) + pa('M155 166L160 154L161 168Z', F) + pa('M143 165L138 158L146 162Z', '#ffd9c2');
      d += el(151, 174, 11, 9.5, F) + el(160, 178, 6, 4.6, '#f6e1c6') + ci(165, 176.5, 1.8, '#4b3564') + ci(152, 172, 2, '#4b3564') + ci(152.6, 171.4, 0.7, '#fff') + ci(147, 178, 2.6, '#ff9ec4', 'fill-opacity=".7"');
      d += ln('M146 164Q142 152 134 150M144 156L150 149M156 164Q158 153 166 150M157 157L152 150', '#a97b52', 2.2);
      d += el(89, 208, 4.5, 5.5, '#fff') + ci(104, 208, 2.2, '#fff', 'fill-opacity=".85"') + ci(114, 204, 2, '#fff', 'fill-opacity=".85"') + ci(122, 210, 2.2, '#fff', 'fill-opacity=".85"') + ci(110, 214, 1.6, '#fff', 'fill-opacity=".85"');
      s += d;
      // mushrooms and flowers
      const mush = (x, y, k) => re(x - 2.5 * k, y - 7 * k, 5 * k, 8 * k, '#fff6ea', `rx="${n(2 * k)}"`) + pa(`M${n(x - 8 * k)} ${n(y - 6 * k)}Q${x} ${n(y - 20 * k)} ${n(x + 8 * k)} ${n(y - 6 * k)}Z`, '#ff6b6b') + ci(x - 3 * k, y - 10 * k, 1.3 * k, '#fff') + ci(x + 2.5 * k, y - 12 * k, 1.1 * k, '#fff') + ci(x + 4 * k, y - 8.5 * k, 0.9 * k, '#fff');
      s += mush(196, 256, 1.1) + mush(208, 259, 0.75) + mush(80, 258, 0.9);
      [[64, 250, '#fff'], [236, 252, '#ffe08a'], [344, 276, '#ff9fc4'], [176, 240, '#fff'], [364, 252, '#ffe08a'], [120, 284, '#ff9fc4']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* the airport: the terminal under its curved roof, the control tower, a plane taking off, her bike parked in front */
    airport(u) {
      let s = `<defs>${lg(u + 's', [[0, '#8fd3ff'], [1, '#eaf8ff']])}${lg(u + 'g', [[0, '#d9f1fb'], [1, '#a9dcf5']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(336, 52, 38, '#fff6c4', 'fill-opacity=".55"') + ci(336, 52, 22, '#fff3a8') + cloud(250, 52, 16, '#fff', 0.9) + cloud(60, 134, 13, '#fff', 0.8) + cloud(306, 112, 12, '#fff', 0.8);
      s += pa('M0 178Q100 160 200 170T400 164V300H0Z', '#b6e8a2');
      // the plane, climbing, and the dotted way it came
      s += ln('M246 150Q212 124 184 96', '#fff', 3, 'stroke-dasharray="1 9"');
      s += `<g transform="translate(124 94) rotate(-18)">${plane('#ff8fc0', '#ff5fa2')}</g>`;
      // the control tower
      s += pa('M318 206L322 104H340L344 206Z', '#f6eefc') + pa('M318 206L322 104H328L326 206Z', '#dccbee', 'fill-opacity=".6"') + re(326, 126, 8, 10, '#a9dcf5', 'rx="2"') + re(326, 150, 8, 10, '#a9dcf5', 'rx="2"') + re(326, 174, 8, 10, '#a9dcf5', 'rx="2"');
      s += pa('M308 106L302 80H360L354 106Z', '#8fd3ff') + pa('M308 106L302 80H318L322 106ZM340 106L344 80H360L354 106Z', '#bfe6ff') + ln('M318 80L322 106M344 80L340 106', '#fff', 2);
      s += re(298, 72, 66, 9, '#ff8fc0', 'rx="4"') + re(304, 104, 54, 6, '#fff', 'rx="3"') + ln('M331 72V52', '#c9ced6', 2.4) + ci(331, 50, 3.4, '#ff6b6b') + ln('M322 62h18', '#c9ced6', 2);
      // the terminal: glass under a roof like a wave
      s += re(52, 152, 250, 56, `url(#${u}g)`) + ln('M82 152V208M112 152V208M142 152V208M212 152V208M242 152V208M272 152V208', '#fff', 2, 'stroke-opacity=".8"') + ln('M52 172H302', '#fff', 2, 'stroke-opacity=".6"');
      s += pa('M40 156Q110 112 176 140Q244 168 312 132V150Q244 184 176 156Q110 130 40 170Z', '#fff') + pa('M40 164Q110 124 176 150Q244 178 312 144V150Q244 184 176 156Q110 130 40 170Z', '#ffc1d9');
      s += re(158, 172, 38, 36, '#8b6cf0', 'rx="4"') + re(162, 176, 14, 32, '#d6f0ff') + re(178, 176, 14, 32, '#d6f0ff') + re(150, 164, 54, 10, '#fff', 'rx="5"');
      s += `<g transform="translate(177 169) scale(.26)">${plane('#8b6cf0', '#8b6cf0', true)}</g>`;
      s += re(52, 204, 250, 6, '#e6dcf3');
      // a windsock
      s += ln('M28 208V150', '#c9ced6', 2.6) + pa('M29 151L56 156L56 166L29 163Z', '#ff9d4d') + pa('M38 152.7L47 154.3L47 165L38 164Z', '#fff');
      // the square in front, flower pots, and her bike in the rack
      s += pa('M0 210Q200 198 400 210V300H0Z', '#efe8f7') + pa('M0 252Q200 238 400 252V300H0Z', '#e4daf0') + ln('M30 268H90M150 272H250M310 268H370', '#fff', 3, 'stroke-dasharray="26 16"');
      const pot = (x, y) => pa(`M${x - 9} ${y - 12}h18l-3 12h-12Z`, '#ff9d4d') + ci(x - 5, y - 16, 5, '#ff8fc0') + ci(x + 5, y - 16, 5, '#ffd54d') + ci(x, y - 21, 5, '#fff') + ci(x, y - 16, 2, '#ffd24d');
      s += pot(76, 226) + pot(280, 226);
      const b = DU.bike && DU.bike.cur ? DU.bike.norm(DU.bike.cur()) : null, paint = b && /^#[0-9a-f]{6}$/i.test(b.paint) && DU.lum(b.paint) < 0.9 ? b.paint : '#ff5fa2';
      s += ln('M128 250V224H240V250M156 250V224M184 250V224M212 250V224', '#b9a8d6', 3.4);
      let k = el(184, 258, 44, 4, '#8a7aa3', 'fill-opacity=".25"');
      k += ci(160, 240, 16, '#fff', 'fill-opacity=".7" stroke="#4b3878" stroke-width="3.6"') + ci(208, 240, 16, '#fff', 'fill-opacity=".7" stroke="#4b3878" stroke-width="3.6"') + ci(160, 240, 2.6, '#ffd060') + ci(208, 240, 2.6, '#ffd060');
      k += ln('M160 240L172 214H198L208 240M172 214L182 240H160M198 214L195 204H204M166 207H178', '#4b3878', 6.4) + ln('M160 240L172 214H198L208 240M172 214L182 240H160', paint, 3.2);
      k += pa('M200 196h20l-3 14h-14Z', '#ffd9a3', 'stroke="#4b3878" stroke-width="2.2" stroke-linejoin="round"') + ci(206, 193, 4, '#ff7aae') + ci(214, 192, 4, '#ffd060');
      s += k;
      return s;
    },

    /* Cyprus: a beach by a turquoise sea, the white rocks in the water, lemon trees */
    cyprus(u) {
      let s = `<defs>${lg(u + 's', [[0, '#7fd0ff'], [1, '#e6fbff']])}${lg(u + 'w', [[0, '#2fb9c9'], [0.6, '#5fd6d2'], [1, '#a8eee2']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(96, 72, 40, '#fff6c4', 'fill-opacity=".55"') + ci(96, 72, 23, '#fff3a8') + cloud(236, 62, 17, '#fff', 0.9) + cloud(344, 90, 13, '#fff', 0.8);
      s += pa('M210 134Q250 108 296 122Q340 104 400 118V140H210Z', '#bcd6ee') + pa('M286 134Q330 116 400 126V140H286Z', '#a9c8e6');
      s += re(0, 132, 400, 110, `url(#${u}w)`);
      s += ln('M40 150q12 -4 24 0M120 164q14 -4 28 0M300 154q12 -4 24 0M214 178q14 -4 28 0M64 186q12 -3 24 0M330 190q12 -3 24 0', '#fff', 2.2, 'stroke-opacity=".7"');
      // the white rocks standing in the sea
      s += el(262, 178, 52, 6, '#1f9fb3', 'fill-opacity=".25"') + pa('M222 178Q224 146 248 138Q268 132 280 150Q292 160 296 178Z', '#fbf1dc') + pa('M222 178Q224 146 248 138Q240 160 246 178Z', '#e6d6b8') + pa('M290 178Q294 160 306 158Q318 160 318 178Z', '#fbf1dc') + pa('M196 178Q198 166 208 166Q216 168 216 178Z', '#f0e3c8');
      s += ln('M256 150q8 2 12 8M262 164q8 0 14 4', '#e6d6b8', 2);
      // a little boat
      s += pa('M108 160H148Q144 170 138 170H118Q110 170 108 160Z', '#fff') + pa('M108 160H148L147 163H109Z', '#5aa9ff') + ln('M128 160V130', '#b98f72', 2) + pa('M130 132L146 156H130Z', '#ff8fc0') + pa('M126 136L114 156H126Z', '#fff');
      // the beach
      s += pa('M0 214Q70 196 150 208Q230 222 300 208Q350 200 400 206V300H0Z', '#fff', 'fill-opacity=".85"');
      s += pa('M0 220Q70 202 150 214Q230 228 300 214Q350 206 400 212V300H0Z', '#ffe9b8') + pa('M0 262Q110 244 220 262T400 258V300H0Z', '#ffdf9e', 'fill-opacity=".7"');
      // a sun umbrella, a towel, a bucket, a starfish
      let b = pa('M214 252l40 -6l8 16l-42 7Z', '#7de3e0') + pa('M214 252l13 -2l7 17l-14 2ZM240 248l14 -2l8 16l-13 2Z', '#fff');
      b += ln('M236 258L226 196', '#c9976b', 3) + pa('M184 204Q226 160 270 196Z', '#ff8fc0') + pa('M201 190Q226 166 226 197ZM250 184Q262 188 270 196L248 197Z', '#fff') + ci(226, 172, 3, '#ffd54d');
      b += pa('M278 256h16l-2 14h-12Z', '#ffd54d') + ln('M279 256Q286 246 293 256', '#ff9d4d', 2) + pa(DU.starD(186, 262, 7), '#ff9d4d') + el(160, 258, 5, 3.4, '#fff') + el(304, 268, 4.5, 3, '#ffc1d9');
      s += `<g transform="translate(-6 -18)">${b}</g>`; // (inside the middle of the card, which is all a wide card shows)
      // lemon trees on both sides
      const lemon = (x, y, r) => el(x, y, r * 1.25, r, '#ffe34d', `transform="rotate(-24 ${x} ${y})"`) + ci(x - r * 0.4, y - r * 0.3, r * 0.3, '#fff', 'fill-opacity=".6"');
      const ltree = (x, y, k) => {
        let t = pa(`M${n(x - 5 * k)} ${y}Q${n(x - 2 * k)} ${n(y - 30 * k)} ${n(x - 4 * k)} ${n(y - 56 * k)}H${n(x + 4 * k)}Q${n(x + 3 * k)} ${n(y - 30 * k)} ${n(x + 6 * k)} ${y}Z`, '#b98f72');
        t += ci(x, y - 84 * k, 34 * k, '#63c98a') + ci(x - 26 * k, y - 66 * k, 24 * k, '#63c98a') + ci(x + 27 * k, y - 64 * k, 25 * k, '#63c98a') + ci(x - 8 * k, y - 96 * k, 18 * k, '#8fd9a0') + ci(x + 16 * k, y - 80 * k, 13 * k, '#8fd9a0');
        [[-22, -62], [4, -74], [26, -58], [-6, -98], [-30, -80], [18, -92], [8, -52]].forEach(([dx, dy]) => (t += lemon(x + dx * k, y + dy * k, 5.4 * k)));
        return t;
      };
      s += ltree(62, 270, 1) + ltree(352, 262, 0.9);
      s += lemon(96, 276, 5) + lemon(108, 280, 4.4);
      return s;
    },

    /* England: the clock tower, the bridge with its two towers over the river, a red double-decker bus */
    england(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd3ff'], [1, '#f1f9ff']])}${lg(u + 'w', [[0, '#9fd6f2'], [1, '#6fbfe6']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(206, 48, 20) + cloud(330, 70, 16, '#fff', 0.9) + cloud(120, 84, 13, '#fff', 0.85);
      s += pa('M0 176h30v-16h22v-12h18v20h34v-10h26v18h60v-22h20v16h40v-12h28v20h36v-14h30v-10h26v18h30V200H0Z', '#d7e6fb', 'fill-opacity=".8"');
      s += re(0, 186, 400, 60, `url(#${u}w)`);
      // the bridge
      const bt = (x) => re(x, 104, 34, 92, '#f1e3c6') + re(x, 104, 8, 92, '#e0cfab', 'fill-opacity=".6"') + re(x - 3, 126, 40, 5, '#dccaa4') + re(x - 3, 160, 40, 5, '#dccaa4') +
        re(x + 11, 136, 12, 18, '#a9dcf5', 'rx="6"') + re(x + 11, 110, 12, 12, '#a9dcf5', 'rx="6"') + pa(`M${x + 3} 104L${x + 17} 74L${x + 31} 104Z`, '#7fa6d6') +
        pa(`M${x - 3} 106V92l5 -8l5 8V106ZM${x + 27} 106V92l5 -8l5 8V106Z`, '#f1e3c6') + pa(`M${x - 3} 92l5 -9l5 9ZM${x + 27} 92l5 -9l5 9Z`, '#7fa6d6') + ln(`M${x + 17} 74V64`, '#c9ced6', 2) + ci(x + 17, 63, 2.2, '#ffd24d') +
        pa(`M${x + 6} 196V178a11 11 0 0 1 22 0V196Z`, '#cdb98f');
      s += ln('M168 108Q124 164 84 182M266 108Q310 164 350 182', '#7fc4f0', 4.5) + ln('M150 132V182M130 152V182M110 168V182M284 132V182M304 152V182M324 168V182', '#7fc4f0', 2);
      s += re(196, 112, 44, 5, '#7fc4f0') + re(196, 121, 44, 4, '#7fc4f0') + ln('M204 112V125M214 112V125M224 112V125M234 112V125', '#7fc4f0', 1.6);
      s += re(70, 180, 296, 9, '#8fb3dc', 'rx="2"') + re(70, 180, 296, 3, '#b9d3ee');
      s += bt(162) + bt(232);
      s += ln('M20 214q12 -4 24 0M96 226q14 -4 28 0M206 212q12 -4 24 0M300 222q14 -4 28 0M340 206q10 -3 20 0', '#fff', 2.2, 'stroke-opacity=".7"');
      // the clock tower
      let t = re(60, 86, 34, 140, '#f0d9a0') + re(60, 86, 9, 140, '#e0c684', 'fill-opacity=".7"') + ln('M70 130V222M77 130V222M84 130V222', '#e0c684', 1.6);
      t += re(56, 80, 42, 44, '#f6e3b0') + ci(77, 102, 15.5, '#fff', 'stroke="#c9a65a" stroke-width="3"') + ln('M77 102V92M77 102L84 106', '#4b3564', 2.2) + ci(77, 102, 1.8, '#4b3564');
      [0, 90, 180, 270].forEach((a) => (t += ci(77 + Math.cos((a * Math.PI) / 180) * 11.5, 102 + Math.sin((a * Math.PI) / 180) * 11.5, 1.1, '#c9a65a')));
      t += re(54, 122, 46, 5, '#c9a65a') + re(54, 76, 46, 5, '#c9a65a') + pa('M58 76L77 30L96 76Z', '#6f8fbf') + pa('M58 76L77 30L77 76Z', '#5b79a8', 'fill-opacity=".5"') + re(72, 52, 10, 9, '#f6e3b0', 'rx="2"') + ln('M77 30V18', '#c9a65a', 2.2) + ci(77, 17, 2.4, '#ffd24d');
      s += `<g transform="translate(6 26)">${t}</g>`;
      // the road, and the bus on it
      s += pa('M0 236Q200 222 400 236V300H0Z', '#d9d2e6') + ln('M24 274H80M130 278H200M250 278H320M350 274H400', '#fff', 3) + re(0, 232, 400, 5, '#efe8f7');
      let b = el(238, 280, 86, 5, '#8a7aa3', 'fill-opacity=".3"');
      b += re(154, 172, 168, 94, '#ee4a45', 'rx="13"') + re(154, 214, 168, 7, '#fff3dc') + pa('M154 190Q154 172 168 172H200V180H162Z', '#ff7a70', 'fill-opacity=".8"');
      for (let i = 0; i < 6; i++) b += re(164 + i * 25.4, 184, 20, 22, '#d6f0ff', 'rx="4"') + re(164 + i * 25.4, 184, 20, 7, '#fff', 'rx="4" fill-opacity=".6"');
      for (let i = 0; i < 4; i++) b += re(164 + i * 25.4, 228, 20, 20, '#d6f0ff', 'rx="4"') + re(164 + i * 25.4, 228, 20, 6, '#fff', 'rx="4" fill-opacity=".6"');
      b += re(270, 226, 20, 38, '#d6f0ff', 'rx="4"') + ln('M280 226V264', '#ee4a45', 2) + re(296, 228, 18, 20, '#d6f0ff', 'rx="4"');
      b += ci(190, 266, 13, '#4b3564') + ci(190, 266, 6, '#d9d2e6') + ci(250, 266, 13, '#4b3564') + ci(250, 266, 6, '#d9d2e6') + ci(319, 252, 3.6, '#fff3a8') + re(158, 252, 8, 5, '#ffd24d', 'rx="2"');
      b += ci(173, 196, 4.6, '#ffd9c2') + ci(224, 196, 4.6, '#e0a878') + ci(275, 240, 4.4, '#ffd9c2');
      s += `<g transform="translate(108 28) scale(.82)">${b}</g>`; // (the wheels stand inside the middle of the card)
      return s;
    },

    /* France: the tall iron tower, the houses with their grey roofs, a café with a striped awning and little round tables */
    france(u) {
      let s = `<defs>${lg(u + 's', [[0, '#a9d8ff'], [0.7, '#eaf4ff'], [1, '#ffe9f0']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(60, 60, 18, '#fff', 0.9) + cloud(306, 44, 15, '#fff', 0.85) + ci(352, 92, 26, '#fff6c4', 'fill-opacity=".6"') + ci(352, 92, 15, '#fff3a8');
      s += pa('M0 190Q100 174 200 182T400 176V300H0Z', '#b6e8a2');
      // the tower
      const TW = '#9c8aa8', TL = '#b9a9c6';
      let t = pa('M124 30C123 96 108 156 76 222H96C104 204 112 196 124 196C136 196 144 204 152 222H172C140 156 125 96 124 30Z', TW);
      t += pa('M106 222C110 206 116 200 124 200C132 200 138 206 142 222', 'none', `stroke="${TL}" stroke-width="2.4"`);
      t += ln('M124 34V14', TW, 2.4) + re(119, 46, 10, 6, TL, 'rx="2"');
      t += ln('M117 108L131 124M131 108L117 124M114 132L134 152M134 132L114 152M119 62L129 82M129 62L119 82M118 84L130 104M130 84L118 104', '#fff', 1.4, 'stroke-opacity=".55"');
      t += ln('M104 168L124 192M144 168L124 192M96 190L112 174M152 190L136 174', '#fff', 1.4, 'stroke-opacity=".55"');
      t += re(108, 104, 32, 6, TL, 'rx="2"') + re(98, 156, 52, 8, TL, 'rx="2"') + ln('M100 160H148', '#fff', 1.4, 'stroke-opacity=".7"');
      s += `<g transform="translate(8 28) scale(.9)">${t}</g>`; // (its tip stays inside a wide card)
      s += tree(40, 218, 46, '#8fd9a0', '#aee5b4') + tree(196, 212, 38, '#8fd9a0', '#aee5b4');
      // the houses
      const house = (x, y, w, c, roof) => {
        let t = re(x, y, w, 212 - y, c) + pa(`M${x - 2} ${y}L${x + 5} ${y - 22}H${x + w - 5}L${x + w + 2} ${y}Z`, roof) + re(x - 3, y - 2, w + 6, 4, '#fff');
        for (let i = 0; i < Math.floor(w / 26); i++) t += re(x + 9 + i * 26, y - 17, 10, 12, '#f6eefc', 'rx="5"') + re(x + 11.5 + i * 26, y - 14, 5, 8, '#8fb8d8', 'rx="2.5"');
        for (let yy = y + 10; yy < 150; yy += 30) for (let i = 0; i < Math.floor(w / 26); i++) t += re(x + 8 + i * 26, yy, 12, 18, '#a9dcf5', 'rx="2"') + re(x + 8 + i * 26, yy, 12, 5, '#d6f0ff', 'rx="2"') + ln(`M${x + 6 + i * 26} ${yy + 19}h16`, '#8a7aa3', 1.8);
        return t + re(x + w * 0.3, y - 34, 8, 14, '#e39a7a') + re(x + w * 0.7, y - 30, 7, 10, '#e39a7a');
      };
      s += house(214, 96, 84, '#fff3dc', '#8fa3c4') + house(298, 112, 102, '#ffe9d6', '#7f93b6');
      // the café
      s += re(226, 164, 150, 50, '#fff8ec') + re(226, 206, 150, 8, '#e6d3b3') + re(240, 176, 44, 30, '#a9dcf5', 'rx="3"') + ln('M262 176V206', '#fff', 2) + pa('M304 214V182a14 14 0 0 1 28 0V214Z', '#63b98a') + ln('M318 170V214', '#4f9d74', 1.6) + ci(322, 196, 1.6, '#ffd24d') + re(344, 178, 24, 26, '#a9dcf5', 'rx="3"');
      let aw = pa('M218 150H384L392 172H210Z', '#fff');
      for (let i = 0; i < 12; i++) { // the stripes fan out a little, and every stripe ends in its own scallop
        const a = i / 12, b = (i + 1) / 12, c = i % 2 ? '#fff' : '#ff6b81';
        if (!(i % 2)) aw += pa(`M${n(218 + a * 166)} 150H${n(218 + b * 166)}L${n(210 + b * 182)} 172H${n(210 + a * 182)}Z`, c);
        aw += pa(`M${n(210 + a * 182)} 171.5q${n(182 / 24)} 10 ${n(182 / 12)} 0Z`, c);
      }
      s += aw;
      s += pa('M0 214Q200 204 400 214V300H0Z', '#f3e6d0') + pa('M0 256Q200 244 400 256V300H0Z', '#ead8bb', 'fill-opacity=".7"');
      // little round tables, chairs, a cup and a croissant
      const table = (x, y, k) => ln(`M${x} ${y}V${n(y + 26 * k)}M${n(x - 9 * k)} ${n(y + 27 * k)}h${n(18 * k)}`, '#4b3564', 2.6 * k) + el(x, y, 19 * k, 5.5 * k, '#fff', `stroke="#4b3564" stroke-width="${n(2.2 * k)}"`);
      const chair = (x, y, k, f) => ln(`M${x} ${y}V${n(y - 22 * k)}M${x} ${n(y - 12 * k)}H${n(x + f * 12 * k)}V${y}M${n(x + f * 12 * k)} ${n(y - 12 * k)}`, '#ff8fc0', 3.2 * k) + pa(`M${n(x - 2 * k)} ${n(y - 34 * k)}h${n(4 * k)}v14h${n(-4 * k)}Z`, '#ff8fc0') + ci(x, y - 34 * k, 4 * k, '#ff8fc0');
      let c = chair(232, 276, 1, 1) + chair(296, 276, 1, -1) + table(264, 246, 1) + chair(330, 262, 0.8, 1) + chair(382, 262, 0.8, -1) + table(356, 238, 0.8);
      c += re(253, 236, 9, 8, '#fff', 'rx="2" stroke="#4b3564" stroke-width="1.6"') + ln('M262 238q4 1 0 5', '#4b3564', 1.4) + pa('M268 242q3 -8 10 -4q3 3 -1 5q-5 2 -9 -1Z', '#f2b45c') + ln('M271 240l2 3M275 239l1 3', '#d98e2e', 1.2);
      c += ln('M257 234q-2 -4 1 -7', '#fff', 1.6) + ci(354, 234, 3.6, '#ff8fc0') + ln('M354 238v-10', '#63c98a', 1.6) + ci(354, 226, 3, '#ffd54d');
      s += `<g transform="translate(-22 -19)">${c}</g>`;
      // a street lamp and flowers
      s += ln('M190 258V204', '#4b3564', 3) + pa('M182 204h16l-3 -14h-10Z', '#fff3a8', 'stroke="#4b3564" stroke-width="2"') + ln('M183 258h14', '#4b3564', 3);
      [[60, 248, '#ff9fc4'], [96, 256, '#fff'], [150, 250, '#ffe08a'], [36, 284, '#fff']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Japan: the mountain with its snow, the red gate by the lake, cherry trees in blossom */
    japan(u) {
      let s = `<defs>${lg(u + 's', [[0, '#bfe0ff'], [0.6, '#ffe6ef'], [1, '#fff3e0']])}${lg(u + 'm', [[0, '#8ea6e0'], [1, '#c3cff2']])}${lg(u + 'w', [[0, '#bfe6fa'], [1, '#8fd0f0']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(296, 92, 34, '#ffb3b3', 'fill-opacity=".45"') + ci(296, 92, 22, '#ff8f9c') + cloud(84, 76, 16, '#fff', 0.9);
      // the mountain
      s += pa('M54 204L170 62Q198 46 226 62L346 204Z', `url(#${u}m)`) + pa('M144 94L170 62Q198 46 226 62L254 96L240 88L226 106L210 88L198 108L184 88L170 104L158 90Z', '#fff');
      s += cloud(130, 150, 18, '#fff', 0.85) + cloud(290, 162, 16, '#fff', 0.85);
      s += pa('M0 196Q60 170 120 190Q160 200 200 192Q260 178 320 192Q360 198 400 186V300H0Z', '#a8dfa0');
      // the lake
      s += pa('M40 222Q200 196 360 222Q380 240 330 250Q200 264 70 250Q20 240 40 222Z', `url(#${u}w)`) + ln('M110 230q12 -3 24 0M250 240q14 -4 28 0M180 222q10 -3 20 0', '#fff', 2.2, 'stroke-opacity=".8"');
      // the red gate
      const R = '#f0544f', RD = '#d8403f';
      s += el(256, 250, 48, 5, '#4b9fc0', 'fill-opacity=".25"');
      s += pa('M226 250L231 166H241L244 250Z', R) + pa('M270 250L273 166H283L288 250Z', R) + re(222, 246, 26, 6, '#4b3564', 'rx="2"') + re(266, 246, 26, 6, '#4b3564', 'rx="2"');
      s += re(218, 176, 78, 8, R, 'rx="2"') + re(252, 160, 10, 18, R) + pa('M204 152Q257 164 310 152L306 164Q257 174 208 164Z', RD) + pa('M200 146Q257 158 314 146L310 154Q257 166 204 154Z', '#4b3564');
      s += pa('M0 246Q100 232 190 252T400 246V300H0Z', '#93d68a');
      // cherry trees: the one in front, a branch from the corner, petals in the air
      const BL = ['#ffc1d9', '#ff9ec4', '#ffd9e8', '#ffb3cf'];
      const puff = (x, y, r, i) => ci(x, y, r, BL[i % 4]);
      s += ln('M70 300Q76 240 92 210M88 226Q66 204 46 200M90 214Q112 196 132 198M82 250Q104 236 120 240', '#8a6a5a', 7) + ln('M92 210Q96 186 88 168', '#8a6a5a', 5);
      [[46, 192, 24], [88, 160, 30], [132, 190, 24], [24, 222, 20], [66, 176, 24], [112, 168, 22], [126, 232, 18], [150, 208, 16], [20, 180, 16], [102, 196, 18], [60, 214, 16]].forEach(([x, y, r], i) => (s += puff(x, y, r, i)));
      [[52, 186], [94, 154], [128, 184], [30, 216], [112, 164], [72, 170], [140, 206], [100, 192]].forEach(([x, y]) => (s += ci(x, y, 2.4, '#fff', 'fill-opacity=".8"')));
      s += ln('M400 44Q362 54 330 46M360 50Q352 66 336 70', '#8a6a5a', 4.4);
      [[330, 46, 13], [356, 56, 12], [336, 72, 10], [380, 46, 14], [398, 64, 12], [316, 54, 8]].forEach(([x, y, r], i) => (s += puff(x, y, r, i + 1)));
      [[176, 120, 20], [214, 150, -30], [150, 96, 50], [286, 108, 10], [330, 132, -40], [196, 214, 30], [300, 206, -20], [166, 262, 20], [236, 274, -30], [340, 270, 40], [262, 132, 60]].forEach(([x, y, a]) => (s += el(x, y, 4.4, 2.6, '#ff9ec4', `transform="rotate(${a} ${x} ${y})"`)));
      return s;
    },

    /* China: the Great Wall running over the green mountains, a panda with its bamboo */
    china(u) {
      let s = `<defs>${lg(u + 's', [[0, '#a9dcff'], [0.7, '#eaf7ff'], [1, '#fff3d6']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(70, 56, 38, '#fff6c4', 'fill-opacity=".55"') + ci(70, 56, 22, '#fff3a8') + cloud(200, 44, 17, '#fff', 0.9) + cloud(330, 70, 14, '#fff', 0.85);
      s += pa('M0 150Q50 96 100 138Q150 80 210 132Q260 92 310 130Q360 100 400 126V220H0Z', '#bfe3cf') + pa('M0 178Q60 128 120 164Q170 120 230 160Q290 116 340 156Q372 140 400 150V230H0Z', '#9ad6ad');
      // the wall: over the far ridge, then the near one, a tower on every top
      const W = '#ecd6ae', WD = '#d2b888';
      const wall = (d, w) => `<path d="${d}" fill="none" stroke="${WD}" stroke-width="${n(w * 0.5)}" stroke-dasharray="${n(w * 0.5)} ${n(w * 0.45)}" transform="translate(0 ${n(-w * 0.62)})"/>` + ln(d, WD, w + 2.4) + ln(d, W, w) + ln(d, '#fff', 1.2, `stroke-opacity=".55" transform="translate(0 ${n(-w * 0.2)})"`);
      const tower = (x, y, k) => re(x - 11 * k, y - 22 * k, 22 * k, 24 * k, W, `stroke="${WD}" stroke-width="${n(1.6 * k)}"`) + pa(`M${n(x - 13 * k)} ${n(y - 22 * k)}v${n(-7 * k)}h${n(5.2 * k)}v${n(4 * k)}h${n(5.2 * k)}v${n(-4 * k)}h${n(5.2 * k)}v${n(4 * k)}h${n(5.2 * k)}v${n(-4 * k)}h${n(5.2 * k)}v${n(7 * k)}Z`, W, `stroke="${WD}" stroke-width="${n(1.6 * k)}" stroke-linejoin="round"`) + re(x - 3 * k, y - 14 * k, 6 * k, 9 * k, '#8a6a5a', `rx="${n(3 * k)}"`);
      s += wall('M196 138Q214 120 232 128Q262 96 304 124Q336 104 372 124', 5) + tower(304, 122, 0.55) + tower(232, 126, 0.5);
      s += pa('M0 214Q70 150 150 196Q230 140 300 188Q350 160 400 176V300H0Z', '#7fcb8f');
      s += wall('M400 176Q350 160 300 188Q262 164 230 170', 9) + wall('M230 170Q190 178 150 196Q112 174 70 178Q30 186 0 214', 11);
      s += tower(230, 170, 1) + tower(70, 178, 1.15) + tower(350, 168, 0.8);
      s += pa('M0 244Q100 226 200 240T400 232V300H0Z', '#93d67c');
      // bamboo
      const bam = (x, y, h, k) => { let t = ln(`M${x} ${y}V${y - h}`, '#63b96a', 6 * k) + ln(`M${n(x - 1.4 * k)} ${y}V${y - h}`, '#8fd98f', 1.6 * k); for (let yy = y - 22; yy > y - h; yy -= 24) t += ln(`M${n(x - 3.4 * k)} ${yy}h${n(6.8 * k)}`, '#4f9d5d', 1.8); return t; };
      const leaf = (x, y, a, k = 1) => pa(`M${x} ${y}q${n(11 * k)} ${n(-7 * k)} ${n(22 * k)} 0q${n(-11 * k)} ${n(6 * k)} ${n(-22 * k)} 0Z`, '#63c98a', `transform="rotate(${a} ${x} ${y})"`);
      s += bam(332, 300, 190, 1) + bam(356, 300, 150, 1.1) + bam(312, 300, 120, 0.9) + bam(384, 300, 210, 1);
      s += leaf(332, 118, -30) + leaf(332, 140, 200) + leaf(356, 156, -20) + leaf(356, 176, 210) + leaf(312, 184, 190) + leaf(384, 98, 200) + leaf(384, 130, -40) + leaf(332, 164, -10);
      // the panda
      const K = '#3a3550';
      let p = el(140, 284, 60, 7, '#4f9d5d', 'fill-opacity=".3"');
      p += el(102, 270, 17, 13, K) + el(176, 270, 17, 13, K) + el(140, 246, 42, 38, '#fff') + el(140, 256, 24, 20, '#f3f0fa');
      p += ci(112, 168, 12, K) + ci(168, 168, 12, K) + el(140, 196, 36, 31, '#fff');
      p += el(125, 196, 8.5, 11, K, 'transform="rotate(18 125 196)"') + el(155, 196, 8.5, 11, K, 'transform="rotate(-18 155 196)"') + ci(126, 195, 3.4, '#fff') + ci(154, 195, 3.4, '#fff') + ci(126.6, 195.4, 1.7, K) + ci(153.4, 195.4, 1.7, K);
      p += el(140, 207, 4.6, 3.2, K) + ln('M140 210v3M134 215q6 5 12 0', K, 1.8) + ci(114, 208, 4.4, '#ff9ec4', 'fill-opacity=".7"') + ci(166, 208, 4.4, '#ff9ec4', 'fill-opacity=".7"');
      p += ln('M186 262L170 180', '#63b96a', 6) + ln('M184.6 262L168.6 180', '#8fd98f', 1.6) + ln('M176 226l7 -1.4M171 202l7 -1.4', '#4f9d5d', 1.8) + leaf(170, 182, -60, 0.8) + leaf(171, 190, 10, 0.8) + leaf(173, 204, -150, 0.7);
      p += el(108, 238, 12, 17, K, 'transform="rotate(24 108 238)"') + el(174, 234, 12, 17, K, 'transform="rotate(-30 174 234)"');
      s += `<g transform="translate(14 14) scale(.86)">${p}</g>`; // (all of it inside the middle of the card)
      [[40, 256, '#fff'], [226, 256, '#ffe08a'], [258, 248, '#ff9fc4'], [60, 290, '#ff9fc4']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
      return s;
    },

    /* Ukraine: fields of sunflowers under a blue sky, a white cottage with a straw roof, a stork on its nest */
    ukraine(u) {
      let s = `<defs>${lg(u + 's', [[0, '#6fbfff'], [1, '#d6efff']])}${lg(u + 'f', [[0, '#ffe066'], [1, '#ffc933']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += cloud(76, 56, 20) + cloud(206, 40, 14, '#fff', 0.9) + cloud(330, 78, 17, '#fff', 0.9);
      s += pa('M0 168Q60 150 120 160Q200 146 280 158Q340 150 400 160V200H0Z', '#8fd39a');
      s += tree(40, 176, 40, '#7fcf88', '#98dc9c') + tree(372, 172, 44, '#7fcf88', '#98dc9c') + tree(180, 168, 30, '#8fd9a0', '#aee5b4');
      // the field: rows of sunflowers that get bigger towards us
      s += pa('M0 178Q100 166 200 174T400 168V300H0Z', `url(#${u}f)`);
      for (let r = 0; r < 5; r++) { const y = 186 + r * r * 3.4 + r * 6, k = 1.4 + r * 0.55; for (let x = (r % 2) * 9 - 4; x < 404; x += 12 + r * 5) s += ci(x, y, k * 1.9, '#ffb300') + ci(x, y, k * 0.8, '#8a5a2b'); }
      // the cottage
      let h = pa('M196 232Q270 220 344 232V244H196Z', '#a8dc8c');
      h += re(214, 164, 112, 70, '#fffdf6') + re(214, 226, 112, 10, '#8fc9ff');
      h += pa('M198 170Q214 118 244 104H296Q326 118 342 170Z', '#e6bf70') + ln('M214 162L236 122M232 166L250 116M252 168L262 112M272 168L274 110M292 168L286 112M312 166L300 118M328 162L312 126', '#c99f4e', 1.8) + pa('M198 170Q270 160 342 170L340 176Q270 166 200 176Z', '#c99f4e');
      h += re(300, 96, 14, 22, '#fffdf6') + re(298, 93, 18, 5, '#e39a7a');
      const win = (x) => re(x, 180, 22, 26, '#5aa9ff', 'rx="2"') + re(x + 3, 183, 16, 20, '#d6f0ff') + ln(`M${x + 11} 183V203M${x + 3} 193H${x + 19}`, '#5aa9ff', 2) + re(x - 6, 180, 6, 26, '#3f8fe0', 'rx="1.5"') + re(x + 22, 180, 6, 26, '#3f8fe0', 'rx="1.5"');
      h += win(228) + win(292) + pa('M260 234V198a10 10 0 0 1 20 0V234Z', '#5aa9ff') + ci(275, 216, 1.6, '#ffd24d');
      [[224, 214], [318, 214], [252, 176], [288, 176]].forEach(([x, y]) => (h += ci(x, y, 2.6, '#ff6b6b') + ci(x + 5, y + 3, 2.2, '#ff6b6b') + ci(x - 4, y + 4, 2, '#ffd24d') + ln(`M${x} ${y + 3}q0 5 -3 8`, '#63c98a', 1.4)));
      // the stork on its nest
      h += el(307, 92, 17, 5.5, '#a97b52') + ln('M292 92l-5 -3M322 92l5 -3M298 96l-4 3M316 96l4 3', '#a97b52', 2);
      h += ln('M303 90V70M310 90V72', '#ff6b4a', 2) + el(306, 62, 13, 9, '#fff') + pa('M296 64Q290 60 288 68Q294 70 300 68Z', '#3a3550') + pa('M314 58Q318 44 316 36L322 36Q324 46 320 62Z', '#fff') + ci(319, 34, 5.4, '#fff') + pa('M323 32L340 35L323 37.5Z', '#ff6b4a') + ci(320, 33, 1.1, '#3a3550');
      s += `<g transform="translate(6 34) scale(.9)">${h}</g>`; // (the stork stays inside a wide card)
      // the fence with its clay pots, and big sunflowers in front
      s += ln('M20 250H150M20 238H150', '#c9976b', 3) + ln('M30 262V226M58 262V222M86 262V226M114 262V222M142 262V226', '#b98f72', 5);
      s += pa('M52 222q6 -12 12 0Z', '#e07a4f') + pa('M108 222q6 -12 12 0Z', '#e07a4f');
      const sun = (x, y, r, h) => {
        let t = ln(`M${x} ${y}Q${n(x + 4)} ${n(y + h / 2)} ${x} ${y + h}`, '#4f9d5d', r * 0.22) + pa(`M${x} ${n(y + h * 0.55)}q${n(r * 0.9)} ${n(-r * 0.7)} ${n(r * 1.6)} ${n(-r * 0.1)}q${n(-r * 0.8)} ${n(r * 0.6)} ${n(-r * 1.6)} ${n(r * 0.1)}Z`, '#63c98a') + pa(`M${x} ${n(y + h * 0.7)}q${n(-r * 0.9)} ${n(-r * 0.7)} ${n(-r * 1.6)} ${n(-r * 0.1)}q${n(r * 0.8)} ${n(r * 0.6)} ${n(r * 1.6)} ${n(r * 0.1)}Z`, '#63c98a');
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; t += el(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.44, r * 0.2, i % 2 ? '#ffd21f' : '#ffc400', `transform="rotate(${n((a * 180) / Math.PI)} ${n(x + Math.cos(a) * r * 0.86)} ${n(y + Math.sin(a) * r * 0.86)})"`); }
        return t + ci(x, y, r * 0.6, '#8a5a2b') + ci(x, y, r * 0.42, '#a8703d') + ci(x - r * 0.15, y - r * 0.15, r * 0.1, '#c99a66');
      };
      s += sun(78, 190, 22, 116) + sun(128, 214, 17, 90) + sun(356, 204, 21, 100) + sun(26, 226, 15, 80) + sun(196, 240, 13, 64);
      return s;
    },

    /* Romania: the mountains with their fir woods, and a castle out of a fairy tale on its hill */
    romania(u) {
      let s = `<defs>${lg(u + 's', [[0, '#9fd0ff'], [0.65, '#e3f1ff'], [1, '#ffeeda']])}${lg(u + 'm', [[0, '#9fb3e6'], [1, '#cfd8f5']])}</defs>` + re(0, 0, 400, 300, `url(#${u}s)`);
      s += ci(60, 60, 36, '#fff6c4', 'fill-opacity=".55"') + ci(60, 60, 21, '#fff3a8') + cloud(150, 50, 16, '#fff', 0.9) + cloud(346, 60, 15, '#fff', 0.85);
      // the mountains
      s += pa('M-20 200L70 84L120 140L180 60L262 168L320 110L420 210Z', `url(#${u}m)`) + pa('M70 84L88 107L78 104L70 114L62 104L52 108ZM180 60L204 92L192 88L182 100L172 88L158 90ZM320 110L340 130L330 128L320 138L312 128L302 130Z', '#fff');
      s += pa('M0 190Q60 150 130 180Q200 140 270 178Q330 150 400 172V300H0Z', '#9ad6ad');
      for (let i = 0; i < 12; i++) s += fir(6 + i * 36, 196 - ((i * 29) % 16), 40 + ((i * 17) % 18), '#6fc08a');
      // the hill and the castle on it
      const CW = '#fff6e6', CS = '#eadcc4', RF = '#ee6f57', RFD = '#d85a45';
      const twr = (x, y, w, h, roof) => re(x, y, w, h, CW) + re(x, y, w * 0.28, h, CS, 'fill-opacity=".7"') + pa(`M${x - 3} ${y}L${n(x + w / 2)} ${n(y - roof)}L${x + w + 3} ${y}Z`, RF) + pa(`M${x - 3} ${y}L${n(x + w / 2)} ${n(y - roof)}L${n(x + w / 2)} ${y}Z`, RFD, 'fill-opacity=".5"') + re(x - 2, y - 1, w + 4, 4, CS) + re(x + w / 2 - 3, y + 10, 6, 11, '#8fb8d8', 'rx="3"');
      const flag = (x, y, c) => ln(`M${x} ${y}V${y - 13}`, '#c9ced6', 1.8) + pa(`M${x + 0.6} ${y - 13}l11 3.4l-11 3.6Z`, c);
      let k = pa('M120 236Q170 150 252 150Q336 150 392 236Z', '#8fd39a');
      k += re(206, 128, 96, 44, CW) + re(206, 128, 96, 6, CS) + pa('M206 128v-7h8v4h8v-4h8v4h8v-4h8v4h8v-4h8v4h8v-4h8v4h8v-4h8v7Z', CW);
      k += twr(196, 104, 22, 70, 30) + twr(290, 96, 24, 78, 36) + twr(240, 78, 28, 60, 42) + twr(222, 118, 14, 40, 20) + twr(272, 114, 14, 44, 22);
      k += flag(254, 36, '#ffd54d') + flag(302, 60, '#ff8fc0') + flag(207, 74, '#7de3e0');
      k += pa('M244 172V152a10 10 0 0 1 20 0V172Z', '#8a6a5a') + ln('M254 142V172', '#6f5244', 1.6) + re(216, 146, 8, 12, '#8fb8d8', 'rx="4"') + re(282, 146, 8, 12, '#8fb8d8', 'rx="4"') + re(250, 96, 8, 13, '#8fb8d8', 'rx="4"');
      s += `<g transform="translate(0 18)">${k}</g>`; // (the highest flag stays inside a wide card)
      // the road up to the gate, the meadow, firs in front
      s += pa('M0 240Q100 224 200 234T400 228V300H0Z', '#a5df8f');
      s += pa('M246 190C236 208 286 214 268 238C254 258 190 266 180 300H260C262 274 316 262 312 234C308 210 262 206 264 190Z', '#f6e3b4');
      s += fir(52, 272, 120, '#4fae7c') + fir(108, 262, 84, '#63c08c') + fir(16, 290, 90, '#63c08c') + fir(356, 270, 100, '#4fae7c') + fir(392, 282, 76, '#63c08c');
      s += pa('M140 256q16 -30 32 0Z', '#ffd98a') + ln('M156 238v-8', '#c9976b', 2.4) + ln('M148 250h16M145 254h22', '#e6b85c', 1.6);
      [[196, 250, '#fff'], [226, 258, '#ffe08a'], [300, 254, '#ff9fc4'], [330, 288, '#fff'], [156, 290, '#ff9fc4']].forEach(([x, y, c]) => (s += ci(x, y, 4.5, c) + ci(x, y, 1.8, c === '#ffe08a' ? '#ff9f5c' : '#ffd24d')));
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
