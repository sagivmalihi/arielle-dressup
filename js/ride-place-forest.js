/* ride-place-forest.js — the forest as a place to ride to (DU.RIDE_PLACE.forest), made with the land kit (ride-land.js).
   She starts on her own street; a wooden gate "ליער", and the city gives way to trees. */
(function () {
  'use strict';
  const DU = (window.DU = window.DU || {});
  const L = DU.rideLand;
  const PI = Math.PI;

  const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4b3564" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M24 4L13 20H18L9 32H17L8 42H40L31 32H39L30 20H35Z" fill="#63c98a"/><path d="M21 42V46H27V42" fill="#b98d66"/></g></svg>';

  /* treasures: a small geometry, about half a metre, its middle at the origin */
  let GEO = null;
  function geos() {
    if (GEO && GEO.T === window.THREE) return GEO;
    const T = window.THREE, K = DU.rideKit, { ball, cyl, cone } = L.prim;
    GEO = { T,
      acorn: K.merge([ball('#c98a4e', 0, -0.05, 0, 0.17, 0.21, 0.17, 8, 6), ball('#8a5a36', 0, 0.09, 0, 0.19, 0.11, 0.19, 8, 4), cyl(0.025, 0.03, 0.12, 5, '#6b4a2e', 0, 0.22, 0)]),
      berry: K.merge([ball('#ff5f7e', -0.1, -0.04, 0, 0.12, 0.12, 0.12, 7, 5), ball('#ff7b95', 0.1, -0.03, 0.03, 0.12, 0.12, 0.12, 7, 5), ball('#ff4f72', 0, 0.12, -0.02, 0.12, 0.12, 0.12, 7, 5), cone(0.12, 0.14, 5, '#5fb56a', 0, 0.25, 0)]),
      mush: K.merge(L.STOCK.mushroom({ size: 1.6, cap: '#ff6f6f' }).map((g) => { g.translate(0, -0.3, 0); return g; })),
    };
    return GEO;
  }

  L.place('forest', {
    home: 100,
    seed: 5150,
    road: 'dirt',
    land: { ground: ['#9fd77f', '#86c96a'], verge: '#b4dc8e', roll: 1.2, width: 130 },
    base: { y: -1.5, color: '#86c26e' },
    stretches: [
      { id: 'pines', name: 'שביל האורנים', sky: 'forest',
        path: [{ go: 70 }, { r: 120, turn: -25 }, { go: 60 }, { r: 90, turn: 35 }, { go: 80 }],
        land: { ground: ['#8fcf78', '#7cbf68'], roll: 1.6, slope: 0.04 },
        scatter: [{ model: 'pine', n: 170, lat: [6.5, 90], scale: [0.85, 1.4] }, { model: 'fern', n: 140, lat: [5, 26], clear: 5 }, { model: 'mushroom', n: 40, lat: [5, 16], clear: 5 }],
        beats: ['acorns', 'line', 'log', 'zig', 'jumpstars', 'mush', 'bigstar', 'acorns'] },
      { id: 'stream', name: 'הנחל', sky: 'shade',
        path: [{ go: 60 }, { r: 100, turn: 30 }, { go: 30 }, { go: 16, road: 'bridge', mark: 'bridge' }, { go: 40 }, { go: 60, road: 'boardwalk', mark: 'boards' }, { r: 120, turn: -30 }],
        land: { ground: ['#86c873', '#76b866'], roll: 0.8 },
        fall: { kind: 'fireflies', n: 50 },
        scatter: [{ model: 'broadleaf', n: 110, lat: [7, 90], scale: [1, 1.5] }, { model: 'reed', n: 60, lat: [5, 40], where: 'shore', clear: 5 }, { model: 'bush', n: 60, lat: [6, 40] }],
        beats: ['berries', 'puddle', 'line', 'heart', 'berries', 'zig', 'gem'] },
      { id: 'hill', name: 'הגבעה', sky: 'meadow',
        path: [{ go: 40 }, { go: 110, rise: 11, mark: 'climb' }, { go: 30, mark: 'top' }, { r: 110, turn: 45, rise: -6, mark: 'down' }, { r: 110, turn: -55, rise: -5 }, { go: 40 }],
        land: { ground: ['#a7db84', '#94cf75'], roll: 2.2, slope: 0.06 },
        fall: { kind: 'leaves', n: 70 },
        scatter: [{ model: 'birch', n: 140, lat: [6, 80], scale: [0.9, 1.3] }, { model: 'flowers', n: 120, lat: [5, 30], clear: 5 }, { model: 'grass', n: 200, lat: [5, 40], clear: 4.9 }],
        beats: ['acorns', 'log', 'jumpstars', 'line', 'mush', 'zig', 'bigstar'] },
      { id: 'clearing', name: 'הקרחת', sky: 'meadow',
        path: [{ go: 110 }],
        land: { ground: ['#b2e08a', '#a2d67c'], roll: 0.6 },
        fall: { kind: 'petals', n: 60, colors: ['#ffffff', '#fff3a0', '#ffc1dd'] },
        scatter: [{ model: 'flowers', n: 160, lat: [5, 40], clear: 5 }, { model: 'pine', n: 40, lat: [30, 90], scale: [1, 1.4] }],
        beats: ['line', 'heart'] },
    ],
    water: [{ kind: 'stream', pts: [['stream+0', -16], ['bridge-30', -11], ['bridge+8', 0], ['bridge+36', 13], ['boards+30', 10], ['boards+90', 18]], w: 4.5 }],
    things: [
      { model: () => L.gate({ text: 'ליער' }), s: 'start+10', gate: true },
    ],
    beats: {
      acorns(s, h) { const l = h.kit.lane(); for (let i = 0; i < 4; i++) h.treasure(L.collectible(geos().acorn, { seed: i, glow: '#ffb347' }), s + 3 + i * 3, l); },
      berries(s, h) { const l = h.kit.lane(); h.kit.line(s + 2, 3, l); h.treasure(L.collectible(geos().berry, { glow: '#ff6f8f' }), s + 13, h.kit.other(l), 'heart'); },
      mush(s, h) { h.treasure(L.collectible(geos().mush, { glow: '#ff8f8f', size: 0.6 }), s + 10, h.kit.lane(), 'gem'); h.kit.line(s + 2, 3, 0); },
      log(s, h) { const l = h.kit.lane(), m = L.make('log', { len: 2.4 }); m.userData.r = 0.9; m.userData.h = 0.6; h.obstacle(m, s + 11, l, 'log'); h.kit.arc(s + 11, l); h.hint(s + 1, 'jump'); },
    },
    texts: { start: 'רוכבים ליער!', arrive: 'הגעת ליער!', row: 'הגעת ליער', arch: 'ברוכה הבאה ליער!', archBack: 'כל הכבוד!' },
    icon,
    sound(api) { [988, 1319, 1175, 1568].forEach((f, i) => api.tone(f, { at: i * 0.12, dur: 0.14, type: 'sine', vol: 0.09, slide: f * 1.2 })); api.sfx.chime(); },
  });
})();
