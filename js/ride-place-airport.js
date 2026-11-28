/* ride-place-airport.js — the airport, "נמל התעופה", as a place to ride to (DU.RIDE_PLACE.airport), made with the land
   kit (ride-land.js). Needs ride-place-airport-models.js (DU.rideScene.airport.make: planes, terminal, runway…).

   She leaves home on her own street like every home ride; where the land begins a big sign with a plane takes her
   onto a wide road with a green bike lane, and the way runs in three stretches:
     הדרך לשדה   open road between fields and orange trees, over a hill and a little stone bridge; planes high in the
                 sky, road signs with planes, a little plane that pulls a banner
     המסלול      the bike lane along the runway fence. A plane waits at the start of the runway, rolls when she comes,
                 keeps just ahead of her and takes off at the end: she can race it (and beat it, if she rides fast);
                 windsocks, runway lights, the radar, a fuel truck, a hangar, a baggage train on the service road
     הטרמינל     the control tower, planes at their gates with jet bridges, the flags of the seven countries, luggage
                 trolleys on the way; she arrives on the plaza in front of the glass doors, which open for her
   Treasures: boarding passes (in rows), little suitcases, paper planes that glide across the road ahead of her.
   When she rings her bell, the pilots of a plane near her wave from the cockpit windows and the plane blinks its
   lights; the people near her wave (each one who answers the first time is a star). */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand, A = DU.rideScene.airport;
  const PI = Math.PI;
  let KIT = null, W = null; // the kit of the world being built, and what this ride's world keeps (made in build())
  /* a face in degrees from 'along' that turns +z to the road: from her right (TO_R) and from her left (TO_L). (Written out,
     not face: 'road': in this version of the kit 'road' turns things away from it.) */
  const TO_R = 90, TO_L = -90;

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<circle cx="24" cy="24" r="20" fill="#8fd3ff"/>'
    + '<path d="M24 7C26 7 26.500 9 26.500 11V19L39 26V29.500L26.500 25.500V33L30.500 36V38.500L24 36.800L17.500 38.500V36L21.500 33V25.500L9 29.500V26L21.500 19V11C21.500 9 22 7 24 7Z" fill="#fff"/>'
    + '<circle cx="24" cy="13" r="1.600" fill="#ff8fc0" stroke="none"/></g></svg>';

  /* the race: where the runway lies (a straight line in the world), and the racing plane on it */
  function runwayLine() {
    const s0 = KIT.pos('runway'), q = KIT.at(s0, 24, 0);
    return { s0, x: q.x, y: KIT.roadY(s0), z: q.z, tx: q.tx, tz: q.tz, ry: q.ry };
  }
  function racerTick(obj, dt, t, rider, mv) {
    if (!KIT || !W) return;
    const R = W.race || (W.race = { line: runwayLine(), d: 22, v: 0, phase: 'wait', lastS: rider.s, h: 0, gear: false });
    const u = obj.userData, ln = R.line, her = rider.s - ln.s0, vHer = Math.max(0, (rider.s - R.lastS) / Math.max(dt, 1e-3));
    R.lastS = rider.s;
    if (R.phase === 'wait') {
      u.thrust = 0.15;
      if (her > R.d - 48) { R.phase = 'roll'; if (W.marshal) { W.marshal.userData.signal(false); W.marshal.userData.wave(2.5); } if (W.say) W.say('race'); }
    } else if (R.phase === 'roll') {
      // it keeps about 28 m ahead of her (where she sees it), but a plane on the ground rolls no faster than 26 m/s: flat out she passes it
      const want = Math.min(26, Math.max(2, vHer + (her + 28 - R.d) * 0.9));
      R.v += Math.max(-4 * dt, Math.min(5 * dt, want - R.v));
      u.thrust = 0.35 + R.v / 40;
      if (R.d > 250 || her > 230) { R.phase = 'fly'; R.won = her > R.d + 12; if (W.say) W.say(R.won ? 'won' : 'off'); }
    } else {
      R.v = Math.min(80, R.v + 7 * dt);
      u.thrust = 1;
      if (R.v > 26) R.h += (R.v - 24) * 0.22 * dt;
      if (R.h > 5 && !R.gear) { R.gear = true; u.gear(true); }
    }
    R.d += R.v * dt;
    u.roll(dt, R.h > 0.3 ? 0 : R.v);
    const pitch = R.h > 0 ? Math.min(0.2, 0.05 + R.h * 0.02) : R.phase === 'fly' && R.v > 22 ? 0.06 : 0;
    u.fly(R.h, pitch, 0);
    obj.position.set(ln.x + ln.tx * R.d, ln.y, ln.z + ln.tz * R.d);
    obj.rotation.y = ln.ry;
    mv.s = R.h > 160 ? -1e6 : ln.s0 + R.d; // (high up and far away it is put away: the kit hides an actor far behind her)
    mv.sp.x = obj.position.x; mv.sp.y = ln.y + R.h + 4; mv.sp.z = obj.position.z;
  }
  /* a paper plane glides across the road ahead of her (the beat puts it down at the side; update() flies it) */
  function glide(api, R, dt) {
    const g = api.g;
    (R.paper || []).forEach((it) => {
      if (it.taken || it.done || it.flown) return;
      if (!it.go && it.s - g.s < 26 + g.v * 0.6) it.go = true;
      if (!it.go) return;
      it.lat += it.dir * 2.3 * dt;
      api.place(it.obj, it.s, it.lat, 0, false, it.dir > 0 ? PI / 2 : -PI / 2);
      if (Math.abs(it.lat) > 6 && Math.sign(it.lat) === it.dir) it.flown = true;
    });
  }

  /* treasures and things on the way */
  const pass = (i) => A.make('boardingpass', { seed: i });
  const HUM = (api) => { [523, 659, 784, 1047].forEach((f, i) => api.tone(f, { at: i * 0.22, dur: 0.5, type: 'sine', vol: 0.07 })); }; // the "ding-dong" of the airport

  L.place('airport', {
    home: 100,
    seed: 4242,
    road: 'asphalt',                                  // the wide road with its green bike lane: she rides on the lane
    sky: 'day',
    land: { ground: ['#a9df86', '#9bd57a'], verge: '#bde596', roll: 0.6, width: 150 },
    base: { y: -1.5, color: '#9fd27c' },
    backdrops: [{ kind: 'city', dir: 160, span: 50, h: 70, color: '#c9d3e6' }, { kind: 'hills', dir: -20, span: 160, h: 60, color: '#a9cf9a' }],
    stretches: [
      { id: 'road', name: 'הדרך לשדה', sky: 'meadow',
        path: [{ go: 70, mark: 'sign' }, { r: 150, turn: 40 }, { go: 60, rise: 8, mark: 'hill' }, { go: 30 }, { r: 160, turn: -45, rise: -8 }, { go: 20, road: { kind: 'bridge', style: 'stone' }, mark: 'brook' }, { go: 30 }],
        land: { roll: 1.1, slope: 0.02 },
        scatter: [
          { model: 'broadleaf', opts: { fruit: '#ffa531', h: 5 }, every: 14, lat: 7.5, side: 'right', wobble: 2, gaps: 0.15 }, // orange trees along the road
          { model: 'broadleaf', opts: { fruit: '#ffa531', h: 5 }, every: 14, lat: 16, side: 'left', wobble: 2, gaps: 0.15 },  // (on the left, beyond the car road)
          { model: 'broadleaf', opts: { fruit: '#ffa531', h: 5.5 }, grid: [9, 8], lat: [40, 72], side: 'left', jit: 0.3 }, // an orange grove
          { model: 'poplar', n: 24, lat: [22, 90], scale: [0.9, 1.3] },
          { model: 'lamp', every: 40, lat: 5.9, face: 'road' },
          { model: 'flowers', n: 70, lat: [5.2, 18], clear: 5 },
        ],
        beats: ['line', 'passes', 'zig', 'jumpstars', 'paperplane', 'bigstar', 'suitcase', 'zig', 'heart', 'passes', 'gem'], teach: ['line', 'passes', 'jumpstars'] },
      { id: 'runway', name: 'המסלול', sky: 'day',
        path: [{ go: 280, mark: 'runway' }, { r: 200, turn: -20, mark: 'liftoff' }, { go: 30 }],
        land: { roll: 0, slope: 0, ground: ['#b6e396', '#a8dc88'] },
        scatter: [
          { model: () => A.still('fence', { len: 30 }), every: 30, lat: 6, side: 'right', face: 'along', clear: 5, s: ['runway-20', 'liftoff+60'], variants: 1 },
          { model: 'flowers', n: 40, lat: [5.2, 12], side: 'left', clear: 5 },
          { model: 'bush', n: 20, lat: [14, 30], side: 'left' },
          { model: 'poplar', n: 12, lat: [60, 100], side: 'left', scale: [0.9, 1.2] },
        ],
        beats: ['line', 'passes', 'zig', 'paperplane', 'jumpstars', 'suitcase', 'bigstar', 'paperplane', 'gem', 'heart'] },
      { id: 'terminal', name: 'הטרמינל', sky: 'day',
        path: [{ r: 110, turn: -70, mark: 'apron' }, { go: 110, mark: 'gates' }, { go: 60, rise: 3 }, { go: 50, mark: 'plaza' }],
        land: { roll: 0.3, slope: 0 },
        scatter: [
          { model: 'lamp', every: 26, lat: 5.9, face: 'road', s: ['gates', 'end-10'] },
          { model: 'hedge', every: 3.2, lat: 7, side: 'left', face: 'along', s: ['gates', 'plaza-30'] },
          { model: 'palm', every: 20, lat: 9, side: 'left', s: ['apron', 'gates'] },
        ],
        beats: ['trolley', 'passes', 'zig', 'trolleys', 'suitcase', 'paperplane', 'line'], fixed: true },
    ],
    patches: [
      { s: ['road+20', 'brook-10'], lat: [12, 60], colors: ['#ecd47c', '#dcc266'], stripes: 1.8 },   // wheat
      { s: ['hill+40', 'brook+40'], lat: [-36, -12], colors: ['#b9e08a', '#a8d67a'], stripes: 2.4 }, // green rows
      { s: ['runway-30', 'liftoff+70'], lat: [8, 46], color: '#c6ccd6', flat: true, edge: 3 },       // the runway's ground
      { s: ['apron', 'plaza-10'], lat: [8, 52], color: '#d3d8e0', flat: true, edge: 3 },             // the apron of the gates
      { s: ['plaza-25', 'end+45'], lat: [-34, 34], color: '#efe6d6', flat: true, edge: 4 },          // the plaza in front of the terminal
    ],
    water: [{ kind: 'stream', pts: [['brook-60', -50], ['brook-10', -8], ['brook+10', 0], ['brook+30', 9], ['brook+70', 46]], w: 4 }],
    things: [
      // where the land begins: the big sign over the road
      { model: () => A.make('bigsign', { dir: 'up', width: 10.4 }), s: 'start+8', face: 'back', gate: true, id: 'sign' },
      { model: () => A.make('roadsign', { dir: 'up' }), s: 'road+60', lat: -6, face: 'back' },
      { model: () => A.make('roadsign', { dir: 'right' }), s: 'hill+20', lat: 6.2, face: 'back' },
      { model: () => A.make('roadsign', { dir: 'up' }), s: 'brook+40', lat: -6.2, face: 'back' },
      { model: () => A.make('bigsign', { dir: 'up', width: 10.4 }), s: 'runway-25', face: 'back' },
      // the runway, its lights, the things beside it
      { model: () => A.make('runway', { len: 380, w: 30, num: 9 }), s: 'runway+150', lat: 24, face: 'along', pad: 0 },
      { model: () => A.make('lights', { n: 38, gap: 10, color: 'white' }), s: 'runway+150', lat: 9.3, face: 'along', pad: 0 },
      { model: () => A.make('lights', { n: 38, gap: 10, color: 'blue', chase: false }), s: 'runway+150', lat: 38.7, face: 'along', pad: 0 },
      { model: () => A.make('windsock', { seed: 1 }), s: 'runway+30', lat: 7.6, face: 'along' },
      { model: () => A.make('windsock', { seed: 2 }), s: 'runway+240', lat: 7.6, face: 'along' },
      { model: () => A.make('radar', { seed: 0 }), s: 'runway+90', lat: -36, face: TO_L },
      { model: () => A.make('radar', { seed: 1 }), s: 'liftoff+40', lat: -52, face: TO_L },
      { model: () => A.make('fueltruck'), s: 'runway+160', lat: -10, face: 'along', turn: 15 },
      { model: () => A.make('hangar', { seed: 1 }), s: 'runway+230', lat: -44, face: TO_L },
      { model: () => A.make('propplane', { seed: 2 }), s: 'runway+226', lat: -31, face: TO_L, turn: 25 },
      // the gates: a long low hall, its jet bridges, two planes at them; the control tower across the road
      { model: () => A.make('concourse', { len: 110, gates: 2 }), s: 'gates+55', lat: 50, face: TO_R },
      { model: () => A.still('airliner', { seed: 3 }), s: 'gates+32', lat: 25, face: 180 },
      { model: () => A.make('jetbridge', { len: 13.5, turn: 0 }), s: 'gates+24', lat: 41, face: TO_R },
      { model: () => A.make('jetbridge', { len: 13.5, turn: 0 }), s: 'gates+76', lat: 41, face: TO_R },
      { model: () => A.make('fence', { len: 110 }), s: 'gates+55', lat: 7, face: 'along' },
      { model: () => A.make('tower'), s: 'gates+60', lat: -42, face: TO_L },
      // the plaza: the flags of the seven countries, the terminal with its doors, the bike rack
      { model: () => A.make('flags', { gap: 3.4 }), s: 'plaza-22', lat: -9, face: TO_L },
      { model: () => A.make('terminal', { w: 60, d: 16 }), s: 'end+26', face: 'back', id: 'terminal', pad: 30 },
      { model: () => A.make('bikerack'), s: 'end+11', lat: 7.5, face: 'back' },
    ],
    actors: [
      { make: () => A.make('airliner', { seed: 0 }), s: 'runway+22', lat: 24, face: 'along', range: 420, back: 260, hello: true, tick: racerTick, look: false, id: 'racer' },
      { make: () => A.make('crew', { role: 'marshal', seed: 1 }), s: 'runway+16', lat: 11.5, face: TO_R, hello: true, id: 'marshal' },
      { make: () => A.make('airliner', { seed: 4 }), s: 'gates+84', lat: 25, face: 180, range: 220, hello: true, look: false, id: 'gatePlane' },
      { make: () => A.make('baggagetrain', { seed: 2, n: 3 }), s: 'gates+40', lat: 14, face: 'along', hello: true, tick: trainTick, id: 'train' },
      { make: () => A.make('crew', { role: 'pilot', seed: 2 }), s: 'end+12', lat: -4.2, face: 'back', hello: true },
      { make: () => A.make('crew', { role: 'attendant', seed: 1 }), s: 'end+12.5', lat: 4, face: 'back', hello: true },
    ],
    beats: {
      /* four boarding passes along one lane */
      passes(s, h) { const l = h.kit.lane(); for (let i = 0; i < 4; i++) h.treasure(pass(i), s + 3 + i * 3, l, 'star'); },
      /* stars up to a little suitcase (5) */
      suitcase(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(A.make('suitcase', { seed: (s | 0) % 8 }), s + 13, l, 'gem'); },
      /* a paper plane (5): it waits at the side of the road and glides across ahead of her */
      paperplane(s, h) {
        const sd = h.kit.side(), it = h.treasure(A.make('paperplane', { seed: (s | 0) % 4 }), s + 16, sd * 6, 'heart');
        it.dir = -sd; (h.R.paper = h.R.paper || []).push(it); h.kit.line(s + 2, 3, 0);
      },
      /* a luggage trolley somebody left in one lane: the stars show the way round it */
      trolley(s, h) { const l = h.kit.lane(); h.obstacle(A.make('trolley', { seed: (s | 0) % 4 }), s + 11, l, 'trolley'); h.kit.line(s + 3, 5, h.kit.other(l)); },
      trolleys(s, h) { const free = h.kit.lane(); h.LANES.forEach((l, i) => { if (l !== free) h.obstacle(A.make('trolley', { seed: i + 1 }), s + 10 + i * 1.2, l, 'trolley'); }); h.kit.line(s + 3, 5, free); },
    },
    enter: {
      runway(api) { api.say('<b>המטוס מחכה לך!</b><br>מי יגיע ראשון?', 2200, 'title low'); },
      terminal(api) { HUM(api); },
    },
    build(kit) {
      KIT = kit; W = { kit };
      kit.movers.forEach((m) => { const id = m.def && m.def.id; if (id) W[id] = m.obj; });
      if (W.marshal) W.marshal.userData.signal(true);
      // the car road beside the bike lane in the first stretch, and the service road beside the runway, painted on the ground
      kit.paint(kit.pos('road+40'), kit.pos('brook-12'), -13.5, -7.2, '#8a93a3', 0.05);
      kit.paint(kit.pos('road+40'), kit.pos('brook-12'), -10.45, -10.25, '#f7f3ea', 0.07);
      kit.paint(kit.pos('runway-10'), kit.pos('liftoff+50'), -16, -9.5, '#9aa3b0', 0.05);
      // the planes in the sky over the fields, and the little plane with its banner
      // (each crosses the sky on its own line, 600 m long, again and again; its place for the fog follows it)
      const sky = [];
      [[0, 'road+60', 30, 70, 1.2], [1, 'road+260', -60, 95, -1.4], [5, 'runway+120', 80, 110, 2.0]].forEach(([seed, s, lat, up, turn], i) => {
        const p = A.make('skyplane', { seed, size: 1.3 }), q = kit.at(kit.pos(s), lat, up);
        p.position.set(q.x, q.y, q.z); p.rotation.y = q.ry + turn;
        kit.add(p, kit.pos(s), null);
        sky.push({ p, mv: kit.movers[kit.movers.length - 1], x: q.x, z: q.z, dx: Math.sin(p.rotation.y), dz: Math.cos(p.rotation.y), ph: i * 170 });
      });
      const banner = A.make('propplane', { seed: 1, banner: 'טיסה נעימה!', bannerBack: 'טיסה נעימה!' });
      kit.root.add(banner);
      W.banner = banner;
      W.say = null; // set by update() once the game's api is known
      return {
        update(dt, t, s) {
          sky.forEach((k) => { const a = ((t * 22 + k.ph) % 600) - 300; k.p.position.x = k.x + k.dx * a; k.p.position.z = k.z + k.dz * a; k.mv.sp.x = k.p.position.x; k.mv.sp.z = k.p.position.z; });
          // the banner plane flies over the fields a little ahead of her, 45 m to her right, 26 m up
          const sb = Math.min(kit.pos('runway'), s + 40 + Math.sin(t * 0.2) * 10), q = kit.at(sb, 45, 26);
          banner.visible = s < kit.pos('runway') + 30;
          if (banner.visible) { banner.position.set(q.x, q.y, q.z); banner.rotation.y = q.ry; banner.userData.update(dt, t); }
        },
        dispose() { KIT = null; W = null; },
      };
    },
    update(dt, api, R) {
      if (!W) return;
      const g = api.g;
      if (!W.say) W.say = (what) => { // the moments of the race
        if (api.dead()) return;
        if (what === 'race') { api.tone(220, { dur: 1.6, type: 'sawtooth', vol: 0.025, slide: 330 }); }
        else if (what === 'won') { api.say('<b>ניצחת את המטוס!</b>', 1800, 'title low'); api.addStars(10, '+10', 'big'); api.sfx.big(); }
        else api.say('<b>המטוס ממריא!</b>', 1500, 'title low');
        if (what !== 'race') { api.tone(300, { dur: 1.4, type: 'sine', vol: 0.08, slide: 900 }); api.tone(600, { at: 0.2, dur: 1.2, type: 'triangle', vol: 0.04, slide: 1500 }); }
      };
      glide(api, R, dt);
      // the doors of the terminal open as she comes onto the plaza
      if (W.terminal && W.terminal.userData.open) W.terminal.userData.open(g.s > api.L - 30);
    },
    texts: { start: 'רוכבים לנמל התעופה!', arrive: 'הגעת לנמל התעופה!', row: 'הגעת לנמל התעופה', arch: 'טיסה נעימה!', archBack: 'כל הכבוד!' },
    icon,
    /* arriving: the "ding-dong" of the airport, and a plane passing over */
    sound(api) {
      HUM(api);
      api.tone(260, { at: 1.0, dur: 1.5, type: 'sine', vol: 0.06, slide: 700 }); api.tone(520, { at: 1.15, dur: 1.3, type: 'triangle', vol: 0.03, slide: 1300 });
      api.sfx.chime();
    },
  });

  /* the baggage train drives up and down the apron beside the road */
  function trainTick(obj, dt, t, rider, mv) {
    if (!KIT) return;
    const st = mv.st || (mv.st = { s0: KIT.pos('gates+4'), s1: KIT.pos('gates+104'), s: KIT.pos('gates+40'), dir: 1 });
    st.s += st.dir * 3 * dt;
    if (st.s > st.s1 || st.s < st.s0) { st.dir = -st.dir; st.s = Math.max(st.s0, Math.min(st.s1, st.s)); }
    const q = KIT.at(st.s, 14, 0);
    obj.position.set(q.x, KIT.groundAt(q.x, q.z), q.z); obj.rotation.y = q.ry + (st.dir > 0 ? 0 : PI);
    obj.userData.drive(dt, 3);
  }
})();
