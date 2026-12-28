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
const SAME = 150, STOPS_APART = 250, BRANCH = 500; // m: the other way's track is this near; two stops aren't one; a branch is longer
const NUMBERS = '一二三四五六七八九';

const slug = process.argv[2], at = (what) => new URL(`../public/cities/${slug}.${what}`, import.meta.url);
const { centre, half } = readCity(gunzipSync(readFileSync(at('city')))), { toXZ } = frame(centre);
const inside = ([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < half;
const place = (p) => (p?.lat ? toXZ(p.lat, p.lon).map(Math.round) : [Infinity, Infinity]); // null: past what was asked for

// '5号线' from '福州地铁5号线: 荆溪厚屿 → 福州火车南站', '滨海快线' from '城际 滨海快线 (普通列车）…'
function nameOf({ ref, name }) {
  const number = ref ?? NUMBERS.indexOf(/(.)号线/.exec(name)?.[1]) + 1;
  return /^\d+$/.test(number) && Number(number) ? `${number}号线` : /^[^:：(（]*?([^\s:：(（]*线)/u.exec(name)?.[1];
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

// by line, the train that stops most first; then what the others have of their own: a branch
const routes = JSON.parse(readFileSync(new URL(`../raw/${slug}/metro.json`, import.meta.url))).elements
  .map(({ tags, members }) => ({ name: nameOf(tags), colour: tags.colour, members, all: members.filter((m) => m.type === 'node').length }))
  .filter((l) => l.name && l.colour && l.all).sort((a, b) => b.all - a.all);
const lines = new Map();
for (const { name, colour, members } of routes) {
  if (!lines.has(name)) lines.set(name, { name, colour: colour.toLowerCase(), tracks: [], stops: [] });
  const line = lines.get(name), had = line.tracks.flatMap((t) => Array.from({ length: t.length / 2 }, (_, i) => [t[i * 2], t[i * 2 + 1]]));
  const near = (list, [x, z], m) => list.some(([a, b]) => Math.hypot(a - x, b - z) < m);
  for (const m of members) {
    if (m.type === 'node') {
      const stop = place(m);
      if (inside(stop) && !near(line.stops, stop, STOPS_APART)) line.stops.push(stop);
    } else if (m.type === 'way' && !m.role && m.geometry) {
      for (const t of tracksOf(m.geometry.map(place).map((p) => (near(had, p, SAME) ? [Infinity, Infinity] : p)))) {
        let long = 0;
        for (let i = 2; i < t.length; i += 2) long += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]);
        if (!had.length || long > BRANCH) line.tracks.push(t);
      }
    }
  }
}
const list = [...lines.values()].filter((l) => l.tracks.length).sort((a, b) => a.name.localeCompare(b.name, 'zh', { numeric: true }));
writeFileSync(at('metro.json'), `[\n${list.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
for (const l of list) console.log(l.name, l.colour, `${l.tracks.length} tracks, ${l.stops.length} stops`);
