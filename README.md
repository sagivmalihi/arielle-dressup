# הגיע הזמן לעצב!

A dress-up and character-design game in anime style, designed by Arielle and her dad.
Hebrew, RTL, made for an iPad in landscape and for a laptop.

Play: https://dressup.magicvessel.com/

It is a static web app with no build step and no backend: open `index.html`, or serve the
folder from any static host. Stars, purchases and the gallery are saved in the browser
(`localStorage`), so they do not sync between devices.

## How it is built

All art is layered SVG drawn in code on one parametric body (`js/rig.js`), so every item
lines up on every height and build.

| File | What it holds |
|---|---|
| `js/util.js` | colors, special fills (rainbow, glitter…), path helpers |
| `js/rig.js` | the body template and garment builders |
| `js/body.js`, `js/face.js`, `js/hair.js` | skin, eyes, brows, mouths, makeup, hairstyles |
| `js/clothes*.js`, `js/dresses2.js`, `js/feet*.js`, `js/acc-head*.js`, `js/acc-body*.js` | the items |
| `js/backgrounds*.js` | the scenes |
| `js/catalog.js` | item registry, palette, the challenges (places and styles), the base girls, body colors |
| `js/species.js` | the special characters (a wolf, a capybara): fur, an animal head, ears and a tail on the same body, so every item fits them |
| `js/render.js` | layer order, the card, thumbnails |
| `js/score.js` | the "סיימתי" rating, the "invested" rule, and when a design gets a challenge (`DU.rollChallenge`) |
| `js/props.js` | more things to hold, and the pets and objects that stand next to her (`side` slot) |
| `js/motion.js` | moving a rigged girl (`renderCard(state, { rig: true })`): poses (and the list she chooses from, `DU.POSE_LIST`), hop, blink, sparkles |
| `js/room.js`, `js/icons.js` | the home screen (her room) and the hand-drawn icon set. The room hides a secret star code, a few taps on things in the room that fill her jar with stars: the order is in `codeTap` in `DU.room.mount` (`js/room.js`), and `DU.app.secretCode` (`js/app.js`) gives the stars |
| `js/show.js` | the fashion show that plays after "סיימתי" |
| `js/school.js`, `css/school.css` | inside the school: the class design show. The game invents classmates and their designs, she rates each design with stars, then strikes a pose and the class rates hers |
| `js/fabric.js` | "my own fabric": pattern fills (`pat:kind:bg:fg:size`), chest stickers, the studio |
| `js/album.js` | the sticker album, the secret combinations, and the living effects on backgrounds |
| `js/store.js`, `js/sound.js`, `js/app.js` | saving, sound effects, screens |
| `js/bike.js` | her bikes: what a bike is made of, the choices and prices of the workshop, which bikes she has, the sound of her bell |
| `js/places.js`, `css/places.css` | the places she can ride to: the catalogue with prices in stars, which places are hers, their postcards, the flags of the countries, her passport, and the contract a place plugs into (see "Adding a place") |
| `js/fly.js`, `css/fly.css` | the airport hall: the departures board "לאן טסים?" with the countries, her passport of stamps, and the flight to a country (see "Flying") |
| `js/ride*.js`, `lib/three.min.js` | the 3D bike ride and the bike workshop (see below) |

To add an item, add an object to one of the `DU.addItems([...])` lists: `id`, `slot`,
Hebrew `name`, theme `tags`, `price` (0 = free, more = shop), `color`, and a `draw(R, P, ctx)`
that returns SVG.

### The challenge

Only some designs come with a challenge ("האתגר": a place or a style from `DU.THEMES`); most are
free designs ("עיצוב חופשי"). The rule is `DU.rollChallenge` in `js/score.js`, with its chances as
constants next to it: the design right after a challenge is always free, the next one gets a challenge
with chance 40%, the one after that 60%, and the fourth always does. So two challenges never come one
after the other, and there are never more than three free designs in a row (about one design in three
has a challenge). The store counts the designs since the last challenge (`sinceChallenge`). A challenge
design opens with the "האתגר שלך" pop-up, marks the things that fit it, offers the "רק לאתגר" filter and
gives the challenge line of the score. The chip at the top of the editor opens a dialog where she can
ask for a challenge in a free design ("רוצה אתגר"), or change or drop the challenge ("אתגר אחר",
"בלי אתגר"). A character re-opened from the gallery keeps the challenge she was made with, or stays free.

## The bike ride

From her room (the bike by the door), after the fashion show, from the gallery or from the bike
workshop, the girl she dressed goes for a ride in 3D. First she picks where to ("לאן רוכבים?", a
board of postcards): the school, through the real streets, is always hers; the other places are
bought with stars. A place that is not built yet shows as "בקרוב". When she arrives at the school,
the end card has a door into it (it appears once the screen inside the school, `DU.app.showSchool`,
exists). The ride is the only part that uses a library: [three.js](https://threejs.org)
r149 (MIT), bundled in `lib/`. All of it, and the files of the place she chose, are fetched only
when a ride starts, so the dress-up game loads as fast as before.

She sets her own speed (▲ and ▼ on the screen, or the arrow keys), from a slow roll up to about
115 km/h; the bike slows by itself for sharp corners and for a red light. She stops for a red light once
in a ride, at the first big crossing; every later crossing is a green wave (her light is green, the cars on
the avenue stand at their own red). A bump makes her wobble and costs part of her speed, and the bike picks
up again by itself to the speed she chose.

The tag on the bike in her room opens the **bike workshop**: frame shape, paint, wheels, basket,
streamers, flag, the trail she leaves at speed, the sound of the bell and her helmet. She can keep
up to five bikes. Some parts cost stars; she can try them on the bike before buying.

| File | What it holds |
|---|---|
| `js/ride-data.js` | the way to school: the streets, buildings, parks and the route, baked from OpenStreetMap (metres; x east, z south) |
| `js/ride-data-sarona.js`, `js/ride-data-yarkon.js` | the ways to Sarona (1.4 km) and to Yarkon Park (2.2 km), baked the same way (`DU.RIDE_DATA_OF.sarona` / `.yarkon`); besides the route they say where the car streets end, where the raised crossings are, and where the welcome scene needs a clearing |
| `js/ride-place-sarona.js`, `js/ride-place-yarkon.js` | the two places themselves (`DU.RIDE_PLACE.sarona` / `.yarkon`): texts, icon, arrival sound, a level made for each way, and the welcome scene. The pieces of the scenes are in the same files (`DU.rideScene.sarona.make(kind)`: Templer houses, the lily pond, a lawn, bunting, an arch; `DU.rideScene.yarkon.make(kind)`: pedal boats, ducks, reeds, picnics, kites, eucalyptus trees, the tethered balloon, a wooden bridge) |
| `js/ride-kit.js` | shared 3D helpers: palette, painted primitives merged into one mesh, signs with text, the route maths (with heights, for a way that climbs) |
| `js/ride-world.js` | builds the city from the baked data of a place: roads, buildings (also the old Templer houses with their tiled roofs), a river, trees, signs, sky, light |
| `js/ride-bike.js` | her bike in 3D, built from her design: frames, paints, wheels, basket, streamers, flag; and what she leaves behind her on the road |
| `js/ride-rider.js` | the girl as a paper doll on that bike (a back view of her is drawn by `render.js`) |
| `js/ride-models.js` | stars, cones, pigeons, cats, cars, people, traffic lights |
| `js/ride.js` | the game, the same for every place: steering, her speed (▲ ▼ or the arrow keys, up to about 115 km/h), hop and bell, what lies on the road, the red lights, the arrival. Also the school's own part (`DU.RIDE_PLACE.school`) and the standard pieces a place can reuse (`DU.ride.std`) |
| `js/ride-garage.js`, `css/garage.css` | the bike workshop: she designs her bikes on a turning stand in 3D, tries parts on, buys them with stars |

### Adding a place

The whole contract is written at the top of `js/places.js`. In short:

1. Add an entry to `DU.places.LIST` in `js/places.js`: `id`, Hebrew `name`, `price` in stars, `kind`
   (`'city'`, `'sky'` or `'land'`: see "Adding a place on a generated route"), `files` (what is fetched for this place when she rides there), and
   (`'city'`, `'sky'` or `'land'`, a generated route), `via: 'airport'` for a country (see "Flying"), `files` (what is
   fetched for this place when she rides there), and
   `ready: true` once those files exist (until then the picker shows "בקרוב"). Draw its postcard in
   `CARDS` in the same file (an SVG of 400×300; the middle is what every screen shows).
2. A place on real streets bakes its data like `js/ride-data.js` and registers it as
   `DU.RIDE_DATA_OF[id]`, with the destination in `end: { x, z, a }` (the school has `school`).
   Nothing else is needed: the street level, the balloon arch and her friends at the end are the defaults.
3. What is special about the place goes into a small module that registers `DU.RIDE_PLACE[id]`.
   Every field is optional: `data`, `world(scene, data, opts)`, `level(api)`, `scenery(api)`,
   `update(dt, api)`, `texts`, `icon`, `sound(api)`. The hooks get one `api` object with what such
   code needs (`T`, `K`, `P`, `scene`, `make`, `place`, `things`, `ambient`, `friends`, `kit()`, `std`…).
4. A way that climbs gives `alt` in its data: one height in metres per route point. The rider, the
   camera, everything put down with `place()`, the shadows and the trail then follow the road, and
   the bike pitches with the slope.

The picker, buying with stars, loading the files and the end card need no change.

### Flying

The airport is a place in the picker like the others, and she gets there by bike. When she arrives, the end card
offers "לטוס לארץ אחרת", which opens the departures board in the airport hall ("לאן טסים?", `js/fly.js`): seven
countries, each a postcard with its flag. Cyprus is free, the others are bought with stars right there. She picks a
country that is hers, and a short flight shows her waving from the window of the plane, her bike in the hold ("גם
האופניים טסים!") and a little map with the way from Israel; a tap lands at once. Then the ride of that country starts,
from its own little airport gate. Her passport, under the board, gets the stamp of every country she has ridden in.
At the end of a ride in a country the card reads "לטוס הביתה" (her room), "עוד רכיבה" (the same country again, without
flying) and "ארץ אחרת" (back to the board).
A country is a catalogue entry with `via: 'airport'`: it never shows in the home picker, and it can be ridden only
while the airport is hers. Its ride is an ordinary place module (`DU.RIDE_PLACE[id]`, item 7 of the contract).

### The way to Dinosaur City

An imaginary place to ride to (Arielle's idea), the dearest one in the picker: the ride starts on her own street,
a rainbow ramp lifts off it, climbs over the roofs and through the clouds, and becomes a road in the sky: a sea of
clouds with unicorns, floating islands with long-necks and pterodactyls, rainbow rings and a volcano that puffs
hearts, and at the end Dinosaur City. On the way she collects stars, rides through rings, hatches dinosaur eggs,
hops over sleeping clouds, and the dinosaurs wave back when she rings her bell.
It is the place `dino` of "Adding a place": these files are fetched when she rides there.

| File | What it holds |
|---|---|
| `js/ride-sky.js` | the route, drawn in code: a list of straights and bends and a list of heights (`DU.rideSky.data()`, in the shape of the school route plus `alt`, the height of every point, and `zones`, the stretches) |
| `js/ride-sky-world.js` | `DU.rideSky.build()`: the real city below, the sea of clouds, the road, and the sky, fog and light that change along the way (blue, then peach and pink, then lilac with stars) |
| `js/ride-sky-scene.js` | what stands along the road, stretch by stretch: islands, waterfalls, rainbows, the volcano, and who lives there |
| `js/ride-sky-city.js` | Dinosaur City: the gate, the square, the egg houses, the towers, the palace, the welcome |
| `js/ride-sky-models.js` | `DU.rideSky.make()`: friendly dinosaurs (T-rex, long-neck, three-horn, stegosaurus, pterodactyl, babies), unicorns, eggs that hatch, sleepy clouds, rainbow rings, hearts, balloons |
| `js/ride-place-dino.js` | `DU.RIDE_PLACE.dino`: what lies on the road stretch by stretch and what happens when she meets it, the texts, the icon, the arrival sound |

### Adding a place on a generated route

The forest, the airport and the countries are not on real streets: their way is drawn in code and lies on the
ground, and one spec object describes the whole place. The land kit makes the route, the 3D world, the level and the
per-frame part out of it (`kind: 'land'` in the catalogue). The full API, with every option, is at the top of
`js/ride-land.js`; `js/ride-place-forest.js` is a worked example.

1. Add the catalogue entry, with these files (yours last):
   `['js/ride-data.js', 'js/ride-land.js', 'js/ride-land-models.js', 'js/ride-land-world.js', 'js/ride-place-<id>.js']`.
2. In your file, call `DU.rideLand.place('<id>', spec)`. The spec has stretches, each with its name (a plate as she
   enters), its path (straights, bends by radius and angle, climbs and dips), its road surface, its land beside the road,
   its sky, what is scattered on it, what stands and lives there, what falls, and the bits of the level (`beats`).
   Water (streams, ponds, a sea), far backdrops, landmarks, gates to ride through, actors that answer her bell, the
   place's own treasures and obstacles, texts, icon and arrival sound go in the same object.
3. `home: 100` starts the ride on her own street, with the real city round it; the city is cut at a line across the
   street, and switched off once it is behind her. Leave it out for a country she lands in.
4. Models are any Object3D or a function that makes one, or a stock model by name (trees, bushes, flowers, grass,
   rocks, fences, houses, lamps, benches, signs, a wooden gate). Draw a place's own models in code like the rest.

Keep the first 60 m after home straight and level and the last 40 m level. Everything the kit builds is merged or
instanced per 120 m of the way and left out beyond the fog. Small scatter is merged into the meshes of the way, big
fields are instanced. So a place costs about as much to draw as the ride to school. `DU.rideLand.stats(data)` gives the
climbs, the steepest slope and the bends where she slows down.

| File | What it holds |
|---|---|
| `js/ride-land.js` | `DU.rideLand`: the route from a spec (`route`, `pos`, `stats`), the level (`level`, `fill`, the helper a bit of the level gets), the per-frame part (gates, the bell, animals that cross), `place(id, spec)` |
| `js/ride-land-world.js` | `DU.rideLand.build()`: the ground that follows the road, the road surfaces (asphalt with a bike lane, dirt, boardwalk, cobbles, a wall top, a bridge), water, sky, fog and light per stretch (`DU.rideLand.SKY`), backdrops, scatter, landmarks, actors, falling petals, leaves and fireflies; the start on her street (`DU.rideWorld.home` in `ride-world.js`) |
| `js/ride-land-models.js` | the stock models (`DU.rideLand.make(kind, opts)`), signs and the wooden gate, treasures that float and pop |
| `js/ride-place-forest.js` | the forest (`DU.RIDE_PLACE.forest`): a pine path, a stream with a bridge and a boardwalk, a hill, a sunny clearing with a tree house; deer, squirrels, hedgehogs, rabbits, an owl, frogs, dragonflies, butterflies and fireflies (`DU.rideScene.forest.make(kind)`) |

### Japan and China

Two countries she flies to and rides through, made with the land kit (`js/ride-land*.js`). In Japan she rides an avenue
of cherry trees in blossom, a tunnel of red gates up a hill, a bamboo grove, a red bridge over a pond of koi, and on
under the snow-capped mountain to a garden of carp streamers; lucky cats beckon and deer bow when she rings. In China
she rides along the top of the Great Wall through its watchtowers, down into a bamboo forest of pandas (a cub rolls
across the path), and through a garden with a pagoda, a lotus pond and a moon gate to where a festival dragon dances
and lanterns rise into the sky; the pandas wave when she rings.

| File | What it holds |
|---|---|
| `js/ride-east.js` | the modelling tools the two places share (`DU.rideEast.tools()`): curved roofs with turned-up corners, soft tubes, friendly faces, cloth in the wind, treasures, the little airport she lands at |
| `js/ride-place-japan-models.js` | `DU.rideScene.japan.make()`: red gates, bamboo, cherry trees, lanterns, cranes and dumplings to collect, petals, lucky cats, deer, koi, the tea house, the pagoda, the castle, the red bridge, carp streamers, pines, the airport |
| `js/ride-place-japan.js` | `DU.RIDE_PLACE.japan` through `DU.rideLand.place`: the way, the world, the level, the bell, the arrival, the texts, the icon, the sound |
| `js/ride-place-china-models.js` | `DU.rideScene.china.make()`: watchtowers, the wall along any line (`wallAlong`), mist, kites, red lanterns and steamed buns to collect, leaves, bamboo, pandas, the pagoda, the garden gate, the moon gate, the pavilion, the zigzag bridge, lotus, willows, the festival dragon and its dancers, the lanterns that rise, the airport |
| `js/ride-place-china.js` | `DU.RIDE_PLACE.china` through `DU.rideLand.place`, the same parts |
### England and France

Two countries she flies to, made with the land kit (`js/ride-land*.js`). Each starts at a little airport where she
lands with her bike and has three stretches; the plan of each ride (the way, what stands where, who answers her bell,
what lies on the road) is the spec in its place file.

| File | What it holds |
|---|---|
| `js/ride-place-england-models.js` | `DU.rideScene.england.make(kind)`: terraced houses in brick and pastel (their fronts one texture drawn in code), phone boxes that ring, post boxes, lamps with flower baskets, the red bus and the black cab, umbrellas and cups of tea, guards who salute, sentry boxes, corgis, the flag, the bridge with two towers, boats, the big wheel, the clock tower that shows the time and chimes, the palace and its gates, deckchairs, a rainbow, the airport and her plane; `merged(list)` for rows |
| `js/ride-place-england.js` | `DU.RIDE_PLACE.england`: a London street with buses and drizzle → over the river and through the towers of the bridge → the clock tower, the red avenue of the park with guards and corgis → the palace gates, which open when she arrives |
| `js/ride-place-france-models.js` | `DU.rideScene.france.make(kind)`: Paris buildings with shops, iron balconies and grey roofs, café tables, plane trees, lamps, painters at their easels, a flock of pigeons that flies up, a poodle, croissants, baguettes and macarons, the stone bridge, book stalls, a boat, the great arch, the iron tower, the carousel, fountains, clipped trees, the airport |
| `js/ride-place-france.js` | `DU.RIDE_PLACE.france`: the boulevard of cafés → along the river with its book stalls, over the stone bridge and through the arch → the gardens to the tower, which she rides under to the carousel |
### The airport and Romania

Two places made with the land kit (`js/ride-land*.js`). To the airport she rides from home: a green bike lane between
fields, then along the runway fence, where a plane rolls beside her and takes off (she can beat it if she rides fast),
then past planes at their gates to the glass doors of the terminal. Romania is a country she flies to: she starts at a
small airport, rides a mountain road past a flock of sheep, through a village under tall carved wooden gates, and up a
green hill into the courtyard of a fairy-tale castle.

| File | What it holds |
|---|---|
| `js/ride-place-airport-models.js` | `DU.rideScene.airport.make()`: planes (with pilots who wave and lights that blink), the terminal, the control tower, the gates and jet bridges, the runway and its lights, windsocks, the radar, the baggage train, trolleys, signs, the flags of the countries, the people who work there, and her treasures (boarding passes, suitcases, paper planes) |
| `js/ride-place-airport.js` | `DU.RIDE_PLACE.airport`: the way, the world, the level, the plane race, the texts, the icon, the arrival sound |
| `js/ride-place-romania-models.js` | `DU.rideScene.romania.make()`: sheep, the shepherd and his dog, geese, the hay cart and its horse, spruces, haystacks, bales, fences, village houses, the carved gates, a well, the castle, painted eggs |
| `js/ride-place-romania.js` | `DU.RIDE_PLACE.romania`: the way, the world, the level, the texts, the icon, the arrival sound (it also needs the airport's models for the airport she lands at) |

### Cyprus and Ukraine

Two countries she flies to and rides through with her bike, made with the land kit (`js/ride-land*.js`): each one is
a plan (one spec for `DU.rideLand.place`) and a file of models drawn in code.

| File | What it holds |
|---|---|
| `js/ride-place-cyprus.js` | Cyprus, the free country: from the little airport along a coast road over a turquoise sea (sailing boats, the great rock, gulls, oleanders, palms), up through a white village (blue doors, bougainvillea, lemon and orange trees, a donkey, a stone windmill, cats everywhere, one crossing now and then), down to the beach (umbrellas, sandcastles, a lagoon of flamingos, a sea turtle), and the ice-cream stand at the end. Cats meow, flamingos lift their heads and the donkey brays when she rings |
| `js/ride-place-cyprus-models.js` | `DU.rideScene.cyprus.make(kind)` / `.still(kind)`: the cats (sitting, loaf, in the sun, walking), flamingos, gulls, the turtle, the donkey, lemons and oranges, the trees, the houses, walls and windmill, boats and the rock, the beach, the airport gate |
| `js/ride-place-ukraine.js` | Ukraine: from a little airfield through endless sunflower fields that look at her, a village of thatched cottages (storks on their nests, geese that cross the road with a honk, wreaths of flowers to collect), over the river on a wooden bridge, past the windmills to the village green with its arch of flowers and the round bread. Storks clap their beaks and the nearest sunflowers turn to her when she rings |
| `js/ride-place-ukraine-models.js` | `DU.rideScene.ukraine.make(kind)` / `.still(kind)`, and `.liteGeo(kind)`: flowers of 9 to 32 triangles drawn by the thousand (sunflowers, wheat, poppies, cornflowers); storks, geese, sunflowers with faces, the cottages, fences with clay jugs, cherry trees, haystacks, bees, the bridge, windmills, villagers in embroidered shirts, the flower arch and the table with the round bread |

Map data © OpenStreetMap contributors, available under the Open Database License.

The font is Fredoka (SIL Open Font License), bundled in `fonts/` so the game loads nothing from other sites.

When you publish a change, bump the `?v=` number on the assets in `index.html` so devices fetch the new files.
