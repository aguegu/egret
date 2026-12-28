// A city's metro, each line one way, into public/cities/<slug>.metro.json:
// [{ name, colour, tracks: [[x, z, x, z, …], …], stops: [[x, z], …] }, …],
// m, x east, z south. Run before scripts/names.mjs, which names the stations.
//   node scripts/metro.mjs fuzhou   (raw/<slug>/metro.json: OpenStreetMap's, from
//   Overpass: relation[route=subway](south,west,north,east);out geom;)
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readCity } from '../src/city/format.js';
import { frame } from '../src/city/geo.js';

const APART = 15; // m between a track's points
const NUMBERS = '一二三四五六七八九';

const slug = process.argv[2], at = (what) => new URL(`../public/cities/${slug}.${what}`, import.meta.url);
const { centre, half } = readCity(gunzipSync(readFileSync(at('city')))), { toXZ } = frame(centre);
const inside = ([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < half;
const place = ({ lat, lon }) => toXZ(lat, lon).map(Math.round);

function nameOf({ ref, name }) {
  const number = ref ?? NUMBERS.indexOf(/(.)号线/.exec(name)?.[1]) + 1;
  return /^\d+$/.test(number) && Number(number) ? `${number}号线` : /\p{Script=Han}+快线/u.exec(name)?.[0];
}

// a way's points inside, as unbroken stretches
function tracksOf(points) {
  const tracks = [[]];
  points.forEach((p, i) => {
    const track = tracks.at(-1), last = track.at(-1);
    if (!inside(p)) {
      if (last) tracks.push([]);
    } else if (!last || i === points.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) >= APART) track.push(p);
  });
  return tracks.filter((t) => t.length > 1).map((t) => t.flat());
}

const lines = new Map();
for (const { tags, members } of JSON.parse(readFileSync(new URL(`../raw/${slug}/metro.json`, import.meta.url))).elements) {
  const name = nameOf(tags), all = members.filter((m) => m.type === 'node').length;
  if (!name || lines.get(name)?.all >= all) continue; // the way round, or the train, that stops most
  lines.set(name, {
    all,
    name,
    colour: tags.colour.toLowerCase(),
    tracks: members.filter((m) => m.type === 'way' && !m.role && m.geometry).flatMap((m) => tracksOf(m.geometry.map(place))),
    stops: members.filter((m) => m.type === 'node').map(place).filter(inside),
  });
}
const list = [...lines.values()].filter((l) => l.tracks.length).map(({ name, colour, tracks, stops }) => ({ name, colour, tracks, stops })).sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(at('metro.json'), `[\n${list.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
for (const l of list) console.log(l.name, l.colour, `${l.tracks.length} tracks, ${l.stops.length} stops`);
