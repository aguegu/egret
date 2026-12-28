# Credits

## Map data

The city files (`public/cities/`), [ODbL 1.0](public/cities/LICENSE.md),
are made from:

- [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap
  contributors, ODbL 1.0, through [OpenFreeMap](https://openfreemap.org)'s
  tiles, © [OpenMapTiles](https://openmaptiles.org): water, roads, parks
  and the names; through [Overpass](https://overpass-api.de): the metro.
- [Overture Maps Foundation](https://overturemaps.org), buildings, ODbL
  1.0; its outlines in East Asia by Qian Shi et al.,
  [doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931),
  CC BY 4.0.
- GHS-BUILT-H R2023A, European Commission, Joint Research Centre, CC BY
  4.0: how tall each neighbourhood is, which most heights are estimated from.
- [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  on AWS (Mapzen and its sources): the ground's height.

## The rest

- The plane: [Airplane](https://poly.pizza/m/8VysVKMXN2J) by Poly by Google,
  CC BY, via [Poly Pizza](https://poly.pizza): `public/models/airplane.glb`,
  as downloaded. The credit is also in the page's menu.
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
