#!/usr/bin/env node
// Packs Barcelona's street-furniture inventories into small files for the dot maps.
// Run by hand when the maps need fresher data: node scripts/make-maps.mjs
// Name maps to redo only those: node scripts/make-maps.mjs fountains cabinets
// Source: Open Data BCN, Ajuntament de Barcelona, CC BY 4.0. No key needed.
//
// Each file holds disjoint groups of dots on a 2 m grid, turned 45 degrees so the
// sea is at the bottom and the Eixample's streets run straight.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search';
const GRID = 2;                                  // metres per step
const ORIGIN = { lon: 2.17, lat: 41.4 };
const LOCAL = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : null;

const MAPS = {
  bollards: {
    resource: 'af372084-9941-445a-9f30-692927cd31f4', cache: 'pilgeo-rows.json',
    groups: [
      ['flexible', /^Barcelona ?92 Pol/], ['b92', /^Barcelona ?92/], ['gracia', /^Passeig de Gràcia$/],
      ['julia', /^Via Julia$/], ['ovni', /^Ovni$/], ['anti', /^Antiterrorista/],
    ],
  },
  benches: {
    resource: 'cdec2de4-9098-4b88-94bb-d1ec12959b3a', cache: 'bangeo-rows.json',
    groups: [
      ['romantico', /^Rom[aá]ntico/], ['neoromantico', /^Neorom[aá]ntico/], ['neobarcino', /^Neobarcino/],
      ['modo', /^Modo/],
    ],
  },
  fountains: {
    resource: '8f63c3cf-399a-4a8d-a73d-eb1fca80d7f0', cache: 'fonts-rows.json', fields: 'CODI,NOM_BARRI,LONGITUD,LATITUD',
    earlier: { resource: '415e7f5a-3bc6-4587-ab18-cbc799eb2e05', cache: 'fonts-2019-rows.json', fields: 'CODI' },   // the city's 2019 list
    read: (r, before) => ({ descripcio: before.has(r.CODI) ? 'On the 2019 list' : 'Not on the 2019 list', barri: r.NOM_BARRI, longitud: r.LONGITUD, latitud: r.LATITUD }),
    groups: [['since2019', /^Not on/]],
  },
  cabinets: {                                    // the traffic-light inventory's own cabinets: codes that start with "Armari"
    resource: '20bd3dd1-efb0-490e-acd1-c7d0be170419', cache: 'semafors-rows.json', fields: 'Codi_Semafor,Nom_Barri,Longitud,Latitud',
    read: (r) => /^Armari/.test(r.Codi_Semafor) && { descripcio: r.Codi_Semafor, barri: r.Nom_Barri, longitud: r.Longitud, latitud: r.Latitud },
    groups: [['support', /^ArmarioSim$/], ['comms', /^ArmariCom$/], ['detectors', /^ArmariDetectors$/]],
  },
};
const ONLY = process.argv.slice(2).filter((a) => MAPS[a]);

const M_LAT = 111320, M_LON = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);
export function project(lon, lat) {              // metres: u along the coast to the north-east, v towards the sea
  const x = (lon - ORIGIN.lon) * M_LON, y = (lat - ORIGIN.lat) * M_LAT;
  return [(x + y) * Math.SQRT1_2, (x - y) * Math.SQRT1_2];
}

async function rows({ resource, cache, fields = 'descripcio,longitud,latitud,data_baixa' }) {
  if (LOCAL) return JSON.parse(await readFile(path.join(LOCAL, cache), 'utf8'));
  const out = [];
  for (let total = Infinity; out.length < total;) {
    const q = new URLSearchParams({ resource_id: resource, limit: 32000, offset: out.length, fields, sort: '_id' });
    const res = await fetch(`${API}?${q}`);
    if (!res.ok) throw new Error(`Open Data BCN answered ${res.status}`);
    const { result } = await res.json();
    if (!result.records.length) break;
    total = result.total; out.push(...result.records);
    await new Promise((r) => setTimeout(r, 1000));   // be gentle with the city's server
  }
  return out;
}

function pack(cells) {                           // sorted cell numbers -> gaps -> variable-length bytes
  const bytes = []; let last = 0;
  for (const c of cells.sort((a, b) => a - b)) {
    let gap = c - last; last = c;
    while (gap > 127) { bytes.push((gap & 127) | 128); gap = Math.floor(gap / 128); }
    bytes.push(gap);
  }
  return Buffer.from(bytes).toString('base64');
}

// The numbers quoted in the field notes, saved so anyone can check them.
const CIRCLES = {
  'Plaça del Sol, Gràcia': [2.1565, 41.4010], 'Aragó and Bruc, Eixample': [2.1677, 41.3945],
  'Mallorca and Girona, Eixample': [2.1670, 41.3965], 'Urgell, Eixample': [2.1560, 41.3860],
  'Plaça de Sant Jaume': [2.1770, 41.3828], 'Central Sant Andreu': [2.1900, 41.4355], 'Barceloneta': [2.1893, 41.3795],
};
const AVENUE = [project(2.1699, 41.3881), project(2.1606, 41.3957)];   // Passeig de Gràcia, Pl. de Catalunya to Diagonal
const fromAvenue = ([u, v]) => {
  const [[au, av], [bu, bv]] = AVENUE, du = bu - au, dv = bv - av;
  const t = Math.max(0, Math.min(1, ((u - au) * du + (v - av) * dv) / (du * du + dv * dv)));
  return Math.hypot(u - au - t * du, v - av - t * dv);
};
const today = process.env.READ_DATE || new Date().toISOString().slice(0, 10), countsFile = path.join(ROOT, 'assets', 'data', 'counts.json');
const counts = ONLY.length ? JSON.parse(await readFile(countsFile, 'utf8')) : { source: 'Open Data BCN, Ajuntament de Barcelona, CC BY 4.0', read: today };
const metres = (list, at) => Math.round(list.reduce((d, r) => Math.min(d, Math.hypot(r.at[0] - at[0], r.at[1] - at[1])), Infinity));

await mkdir(path.join(ROOT, 'assets', 'data'), { recursive: true });
for (const [name, map] of Object.entries(MAPS)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  let all = await rows(map);
  const before = map.earlier && new Set((await rows(map.earlier)).map((r) => r.CODI)), codes = before && new Set(all.map((r) => r.CODI));
  if (map.read) all = all.map((r) => map.read(r, before)).filter(Boolean);
  const live = all.filter((r) => r.longitud && r.latitud && String(r.data_baixa || '9999').startsWith('9999'))
    .map((r) => ({ model: r.descripcio.trim(), barri: r.barri, at: project(+r.longitud, +r.latitud) }));
  const us = live.map((r) => r.at[0]), vs = live.map((r) => r.at[1]);
  const min = (a) => a.reduce((x, y) => Math.min(x, y)), max = (a) => a.reduce((x, y) => Math.max(x, y));
  const u0 = Math.floor(min(us)) - 100, v0 = Math.floor(min(vs)) - 100;
  const w = Math.ceil((max(us) + 100 - u0) / GRID), h = Math.ceil((max(vs) + 100 - v0) / GRID);
  const groups = Object.fromEntries([...map.groups.map(([k]) => k), 'other'].map((k) => [k, []]));
  for (const r of live) {
    const key = (map.groups.find(([, rx]) => rx.test(r.model)) || ['other'])[0];
    groups[key].push(Math.round((r.at[1] - v0) / GRID) * w + Math.round((r.at[0] - u0) / GRID));
  }
  const data = { grid: GRID, u0, v0, w, h, origin: ORIGIN, total: live.length, groups: {} };
  for (const [k, cells] of Object.entries(groups)) data.groups[k] = { n: cells.length, d: pack(cells) };
  const byModel = {};
  for (const r of live) byModel[r.model || '(no description)'] = (byModel[r.model || '(no description)'] || 0) + 1;
  counts[name] = {
    ...(map.read && { read: today }),
    total: live.length,
    descriptions: Object.keys(byModel).length,
    within300m: Object.fromEntries(Object.entries(CIRCLES).map(([place, at]) => {
      const [u, v] = project(...at);
      return [place, live.filter((r) => Math.hypot(r.at[0] - u, r.at[1] - v) < 300).length];
    })),
    ...(name === 'bollards' && { passeigDeGraciaModelWithin80mOfTheAvenue: live.filter((r) => r.model === 'Passeig de Gràcia' && fromAvenue(r.at) < 80).length }),
    ...(before && { on2019ListButNotNow: [...before].filter((c) => !codes.has(c)).length, medianMetresToTheNextFountain: live.map((r) => metres(live.filter((q) => q !== r), r.at)).sort((a, b) => a - b)[live.length >> 1] }),
    ...(map.read && { byNeighborhood: Object.fromEntries(Object.entries(live.reduce((n, r) => ({ ...n, [r.barri || '(none recorded)']: (n[r.barri || '(none recorded)'] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])) }),
    byDescription: Object.fromEntries(Object.entries(byModel).sort((a, b) => b[1] - a[1])),
  };
  const file = path.join(ROOT, 'assets', 'data', `${name}.js`);
  const text = `// Open Data BCN, Ajuntament de Barcelona, CC BY 4.0. Packed by scripts/make-maps.mjs\n(window.FIELD_MAPS ||= {})[${JSON.stringify(name)}] = ${JSON.stringify(data)};\n`;
  await writeFile(file, text);
  console.log(name, live.length, `${w}x${h}`, `${Math.round(text.length / 1024)} KB`, Object.entries(groups).map(([k, c]) => `${k} ${c.length}`).join(', '));
}
await writeFile(countsFile, JSON.stringify(counts, null, 1) + '\n');
