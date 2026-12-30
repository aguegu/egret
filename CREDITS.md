# Credits

## Map data

The city files (`public/cities/`, buildings and all), [ODbL 1.0](public/cities/LICENSE.md),
are made from:

- [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap
  contributors, ODbL 1.0, through [OpenFreeMap](https://openfreemap.org)'s
  tiles, © [OpenMapTiles](https://openmaptiles.org): water, roads, parks
  and the names; through [Overpass](https://overpass-api.de): the metro.
- [Overture Maps Foundation](https://overturemaps.org), buildings, ODbL
  1.0; its outlines in East Asia by Qian Shi et al.,
  [doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931),
  CC BY 4.0.
- [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  on AWS (Mapzen and its sources): the ground's height, for woods on steep slopes.
- [GHS-BUILT-H R2023A](https://doi.org/10.2905/85005901-3A49-48DD-9D19-6261354F56FE),
  © European Union, Joint Research Centre, CC BY 4.0: how high the buildings
  are round about, for likely heights where the map has none.

## The rest

- The plane: [Airplane](https://poly.pizza/m/8VysVKMXN2J) by Poly by Google,
  CC BY, via [Poly Pizza](https://poly.pizza): `public/models/airplane.glb`,
  as downloaded; the page cuts its moving parts free and paints the ailerons.
  The credit is also in the page's menu.
- The music: “Taking a Bath And Jumping Into Bed” by Purrple Cat (*Nostalgia
  And Moving On*, 2019), from
  [OpenGameArt](https://opengameart.org/content/taking-a-bath-and-jumping-into-bed),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):
  `public/sounds/music.mp3`, converted, looped, played softly. The credit is
  also in the page's menu.
- The landmarks' chime: `coin` by Kenney,
  [Starter Kit 3D Platformer](https://github.com/KenneyNL/Starter-Kit-3D-Platformer),
  CC0: `public/sounds/coin.mp3`, converted.
- The engine and the wind, `src/lib/flightSound.js`: made live, no recordings;
  after the owner's own for their copy of Schematik Skyflight.
- The calibration's method and `src/lib/calibration.js`: from
  [i2c.ninja](https://i2c.ninja).
- The attitude, `src/lib/fusion.js`: from i2c.ninja too; the filter is Robert
  Mahony, Tarek Hamel and Jean-Michel Pflimlin's
  ([2008](https://doi.org/10.1109/TAC.2008.923738)).
- The attitude indicator, `src/components/AttitudeIndicator.vue`: from
  i2c.ninja.
- How the plane answers the hand follows
  [Schematik Skyflight](https://github.com/sparklabhqx/schematik-skyflight);
  the code is this project's own.
- The drivers: [atiic](https://github.com/aguegu/atiic).
- The icon is this project's own.
