#!/usr/bin/env node
// Saves Barcelona's 73 official neighborhoods (barris) in a small file, so the build
// can tell which one a photo was taken in. Run by hand if the city redraws them:
//   node scripts/make-neighborhoods.mjs
// Source: Open Data BCN, Ajuntament de Barcelona, CC BY 4.0. No key needed.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?resource_id=b21fa550-56ea-4f4c-9adc-b8009381896e&limit=200';
const TOLERANCE = 2;                       // metres a simplified border may move

const from = process.argv.indexOf('--from');
let data;
if (from > 0) data = JSON.parse(await readFile(process.argv[from + 1], 'utf8'));
else {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Open Data BCN answered ${res.status}`);
  data = await res.json();
}

// Drops points that sit within TOLERANCE of a straight line (Douglas-Peucker).
function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)], kx = 83500, ky = 111320;
  const dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, len = Math.hypot(dx, dy);
  let far = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const px = (points[i][0] - a[0]) * kx, py = (points[i][1] - a[1]) * ky;
    const d = len ? Math.abs(px * dy - py * dx) / len : Math.hypot(px, py);
    if (d > far) { far = d; at = i; }
  }
  return far <= TOLERANCE ? [a, b] : [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

const areas = data.result.records.map((r) => {
  const name = r.nom_barri.replace(/ - /g, '-');
  return {
    name: name[0].toUpperCase() + name.slice(1),
    district: r.nom_districte,
    rings: [...r.geometria_wgs84.matchAll(/\(([^()]+)\)/g)].map((m) =>
      simplify(m[1].split(',').map((p) => p.trim().split(/\s+/).map((n) => Number(Number(n).toFixed(5)))))),
  };
});
const text = `{"source":"Open Data BCN, Ajuntament de Barcelona, CC BY 4.0","areas":[\n${areas.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`;
await writeFile(path.join(ROOT, 'content', 'neighborhoods.json'), text);
console.log(`${areas.length} neighborhoods, ${Math.round(text.length / 1024)} KB`);
