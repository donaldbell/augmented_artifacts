#!/usr/bin/env node
// Field Archive static site generator.
// Fetches Specimens + Concepts from Airtable, adds the concepts in content/concepts/ (the Field Archive
// Studio puts them there), and writes static HTML into docs/.
//
// Requires Node 20.12+, `npm ci` (for sharp, which resizes pictures) and an AIRTABLE_TOKEN env var scoped
// read-only to the base below.

import { mkdir, writeFile, readFile, readdir, rm, copyFile, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { readPosition, findNeighborhood } from './photo-location.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const CONCEPTS_DIR = path.join(ROOT, 'content', 'concepts');
const REPO_URL = 'https://github.com/donaldbell/augmented_artifacts';

const BASE_ID = 'app0RuO42lb4FLov0';
const SPECIMENS_TABLE_ID = 'tbl8kUsFvFztzd1PD';
const CONCEPTS_TABLE_ID = 'tblYFySOs7CHxNIxA';

const TOKEN = process.env.AIRTABLE_TOKEN;
if (!TOKEN) {
  console.error('Missing AIRTABLE_TOKEN environment variable.');
  process.exit(1);
}

// Explicit field allowlists. This is what keeps the private "Specialists"
// field (Concepts) out of the build entirely — it is never requested from
// the Airtable API, so it never reaches docs/ or git history.
const SPECIMEN_FIELDS = [
  'Specimen Code', 'Name', 'Neighborhood', 'Date Spotted',
  'Photos', 'Measurements', 'Existing Materials', 'Notes',
];
const CONCEPT_FIELDS = [
  'Concept Code', 'Specimen', 'Concept Art', 'Title', 'Idea', 'Challenge', 'Blocks', 'Materials',
];

async function fetchAllRecords(tableId, fields) {
  const records = [];
  let offset;
  do {
    const params = new URLSearchParams();
    for (const f of fields) params.append('fields[]', f);
    params.set('pageSize', '100');
    if (offset) params.set('offset', offset);
    const res = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${tableId}?${params}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    if (!res.ok) {
      throw new Error(`Airtable fetch failed (${tableId}): ${res.status} ${await res.text()}`);
    }
    const data = await res.json();
    records.push(...data.records);
    offset = data.offset;
  } while (offset);
  return records;
}

// Pictures. The originals stay in Airtable or content/concepts/; the site only stores WebP copies at
// these widths, named by attachment id, so each picture is processed once. To
// remake a picture, delete its files and build again.
const WIDTHS = [480, 800, 1200, 1600];
const kept = new Set();        // every picture file this build uses
let pictureFailures = 0;

async function findCopies(att, destDir) {
  const names = existsSync(destDir) ? await readdir(destDir) : [];
  const copies = names
    .map(name => ({ name, m: name.match(/^(att\w+)-(\d+)x(\d+)\.webp$/) }))
    .filter(({ m }) => m && m[1] === att.id)
    .map(({ name, m }) => ({ file: name, width: Number(m[2]), height: Number(m[3]) }))
    .sort((a, b) => a.width - b.width);
  return copies.length ? copies : null;
}

async function makeCopies(att, destDir) {
  // A build from before this existed may have left the original here. Use it if so.
  const old = existsSync(destDir) && (await readdir(destDir)).find(n => n.startsWith(`${att.id}-`) && !n.endsWith('.webp'));
  let original;
  if (old) {
    original = await readFile(path.join(destDir, old));
  } else if (att.file) {
    original = await readFile(att.file);
  } else {
    const res = await fetch(att.url);
    if (!res.ok) throw new Error(`download answered ${res.status}`);
    original = Buffer.from(await res.arrayBuffer());
  }
  const { autoOrient } = await sharp(original).metadata();
  const widths = [...new Set(WIDTHS.map(w => Math.min(w, autoOrient.width)))];
  // The largest copy keeps the camera's data, including where the photo was taken:
  // the neighborhood is read from it on every build. The smaller ones stay lean.
  const made = await Promise.all(widths.map(async width => {
    const copy = sharp(original).autoOrient().resize({ width }).webp({ quality: 78 });
    if (width === Math.max(...widths)) copy.keepExif();
    const { data, info } = await copy.toBuffer({ resolveWithObject: true });
    return { data, name: `${att.id}-${info.width}x${info.height}.webp` };
  }));
  await mkdir(destDir, { recursive: true });
  for (const { name, data } of made) await writeFile(path.join(destDir, name), data);
  console.log(`  ${att.id}: ${Math.round(original.length / 1024)} KB original, copies ${made.map(m => Math.round(m.data.length / 1024)).join(' / ')} KB`);
}

async function preparePictures(attachments, kind, recordId) {
  const destDir = path.join(DOCS, 'assets', 'images', kind, recordId);
  const pictures = [];
  for (const att of attachments || []) {
    try {
      if (!await findCopies(att, destDir)) await makeCopies(att, destDir);
      const copies = await findCopies(att, destDir);
      for (const c of copies) kept.add(path.join(destDir, c.file));
      pictures.push({ dir: `assets/images/${kind}/${recordId}`, copies });
    } catch (err) {
      pictureFailures++;
      console.warn(`  ! skipped picture ${att.id}: ${err.message}`);
    }
  }
  return pictures;
}

// One folder per concept: concept.json, the art, a scale drawing, and any design files. A folder without a
// concept.json is left out. A faulty one is skipped with a warning, so it can't stop the rest of the site.
async function readConceptFolders() {
  if (!existsSync(CONCEPTS_DIR)) return [];
  const found = [];
  for (const folder of (await readdir(CONCEPTS_DIR)).sort()) {
    const dir = path.join(CONCEPTS_DIR, folder);
    if (!existsSync(path.join(dir, 'concept.json'))) continue;
    try {
      const c = JSON.parse(await readFile(path.join(dir, 'concept.json'), 'utf8'));
      if (!/^CON-\d+$/.test(c.code) || !c.specimen || !(c.title || c.idea)) throw new Error('it needs a code, a specimen and a title or idea');
      if (found.some(x => x.code === c.code)) throw new Error(`${c.code} is already taken`);
      let art = [];
      if (c.art) {
        const file = path.join(dir, path.basename(c.art));
        const id = `att${createHash('sha1').update(await readFile(file)).digest('hex').slice(0, 14)}`;
        art = await preparePictures([{ id, file }], 'concepts', c.code);
      }
      const rev = await readNewestRevision(c, dir, folder);
      const tests = await readFieldTests(c, dir);
      // A concept with a GitHub repository of its own links there instead of to its folder here.
      const project = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(c.project) ? c.project : null;
      found.push({ ...c, art, rev, tests, files: project || `${REPO_URL}/tree/main/content/concepts/${encodeURIComponent(folder)}` });
    } catch (err) {
      pictureFailures++;   // so its pictures aren't cleaned away while it's broken
      console.warn(`  ! skipped concept folder ${folder}: ${err.message}`);
    }
  }
  return found;
}

// Rev A is the quick concept. A later revision is the one somebody could make, in a folder of its own with
// its model and the files to print or cut. The page shows the newest. A faulty one is left off with a warning.
const REV_FILE = /^files\/[a-z0-9][a-z0-9.-]*\.(stl|3mf|dxf|svg|step)$/;
async function readNewestRevision(concept, dir, folder) {
  const rev = Array.isArray(concept.revs) ? concept.revs.at(-1) : null;
  if (!rev) return null;
  try {
    if (!/^[B-Z]$/.test(rev.letter) || rev.folder !== `rev-${rev.letter.toLowerCase()}` || !rev.summary) throw new Error('it needs a letter, a folder and a summary');
    const file = path.join(dir, rev.folder, 'view.png');
    const id = `att${createHash('sha1').update(await readFile(file)).digest('hex').slice(0, 14)}`;
    const [view] = await preparePictures([{ id, file }], 'concepts', concept.code);
    const at = kind => `${REPO_URL}/${kind}/main/content/concepts/${encodeURIComponent(folder)}/${rev.folder}`;
    const parts = (rev.parts || []).map(p => ({ ...p, files: (p.files || []).filter(f => REV_FILE.test(f) && existsSync(path.join(dir, rev.folder, f))) }));
    const extra = ['files/fit-test.stl', 'files/model.step', 'model.sc'].filter(f => existsSync(path.join(dir, rev.folder, f)));
    return { letter: rev.letter, summary: rev.summary, view, parts, extra, raw: at('raw'), guide: `${at('blob')}/README.md` };
  } catch (err) {
    pictureFailures++;
    console.warn(`  ! left Rev ${rev.letter} off ${concept.code}: ${err.message}`);
    return null;
  }
}

// Any revision somebody has made and tried on the real object, newest first. It stays on the page when a later revision replaces it.
async function readFieldTests(concept, dir) {
  const tests = [];
  for (const rev of Array.isArray(concept.revs) ? concept.revs : []) {
    const t = rev.test;
    if (!t) continue;
    if (!/^[B-Z]$/.test(rev.letter) || !/^\d{4}-\d\d-\d\d$/.test(t.date) || !t.tried) { console.warn(`  ! left a field test off ${concept.code}: it needs a revision, a date and what was tried`); continue; }
    const photos = [];
    for (const p of t.photos || []) {
      const file = path.join(dir, `rev-${rev.letter.toLowerCase()}`, path.basename(p.file));
      if (!existsSync(file)) continue;
      const id = `att${createHash('sha1').update(await readFile(file)).digest('hex').slice(0, 14)}`;
      const [pic] = await preparePictures([{ id, file }], 'concepts', concept.code);
      if (pic) photos.push({ pic, says: p.says || '' });
    }
    tests.unshift({ letter: rev.letter, date: t.date, tried: t.tried, found: t.found || '', photos });
  }
  return tests;
}

// Removes pictures that are no longer used. Skipped if any picture
// failed, so a bad day at Airtable can't empty the site.
async function removeUnusedPictures() {
  if (pictureFailures) return console.warn('  ! some pictures failed, so nothing was cleaned up');
  const root = path.join(DOCS, 'assets', 'images');
  if (!existsSync(root)) return;
  let removed = 0;
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    const file = path.join(entry.parentPath, entry.name);
    if (entry.isFile() && !kept.has(file)) { await rm(file); removed++; }
  }
  if (removed) console.log(`  removed ${removed} unused picture files`);
}

// `sizes` tells the browser how wide the picture is shown, so it can pick a copy.
// max leaves out copies bigger than a small card needs, even on a sharp phone screen.
// load: 'first' for the main picture on the page, 'lazy' for ones further down.
function picture(pic, { alt, sizes, prefix = '', load, max = Infinity }) {
  const { dir } = pic;
  const copies = pic.copies.filter((c, i) => i === 0 || c.width <= max);
  const url = c => `${prefix}${dir}/${c.file}`;
  const fallback = copies.find(c => c.width >= 800) || copies.at(-1);
  const hint = { first: ' fetchpriority="high"', lazy: ' loading="lazy"' }[load] || '';
  return `<img src="${url(fallback)}" srcset="${copies.map(c => `${url(c)} ${c.width}w`).join(', ')}" sizes="${sizes}" width="${fallback.width}" height="${fallback.height}" alt="${esc(alt)}"${hint}>`;
}

// The neighborhood of the first photo that knows where it was taken.
async function neighborhoodFromPhotos(photos, areas) {
  for (const { dir, copies } of photos) {
    const { exif } = await sharp(path.join(DOCS, dir, copies.at(-1).file)).metadata();
    const name = findNeighborhood(exif && readPosition(exif), areas);
    if (name) return name;
  }
  return null;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yy = String(d.getUTCFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

// Field notes cite sources as [^key] or [^key,key2]. Keys live in content/references.json.
// Numbers follow first use; every reference links back to each place it's cited.
function withReferences(html, refs, where) {
  const order = [], uses = {};
  const text = html.replace(/\[\^([\w-]+(?:,[\w-]+)*)\]/g, (_, keys) => `<sup class="fn">${keys.split(',').map(key => {
    if (!refs[key]) throw new Error(`${where} cites "${key}", which isn't in content/references.json`);
    if (!order.includes(key)) order.push(key);
    const n = order.indexOf(key) + 1, use = (uses[key] = (uses[key] || 0) + 1);
    return `<a id="cite-${n}-${use}" href="#ref-${n}" aria-label="Reference ${n}">${n}</a>`;
  }).join('<span aria-hidden="true">,</span>')}</sup>`);
  if (!order.length) return html;
  const day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const items = order.map((key, i) => {
    const r = refs[key], n = i + 1;
    const back = Array.from({ length: uses[key] }, (_, u) =>
      `<a href="#cite-${n}-${u + 1}" aria-label="Back to use ${u + 1} of reference ${n}">&uarr;${uses[key] > 1 ? String.fromCharCode(97 + u) : ''}</a>`).join(' ');
    return `<li id="ref-${n}"><div>${esc(r.author)}, <a href="${esc(r.url)}">${esc(r.title)}</a>. ${esc(r.publisher[0].toUpperCase() + r.publisher.slice(1))}, ${esc(r.date)}. Read ${day(r.read)}.${r.archived ? ` <a href="${esc(r.archived)}">Archived copy</a>.` : ''} <span class="back-refs">${back}</span></div>${r.quote ? `<blockquote lang="${r.lang}">${esc(r.quote)}</blockquote>` : ''}${r.note ? `<p>${r.note}</p>` : ''}</li>`;
  }).join('\n');
  const end = text.lastIndexOf('</section>');
  return `${text.slice(0, end)}  <div class="references" id="references"><h3>References</h3>\n<ol>\n${items}\n</ol></div>\n</section>`;
}

function datafield(label, value) {
  if (value) {
    return `<div class="datafield"><div class="lbl">${esc(label)}</div><div class="val">${esc(value)}</div></div>`;
  }
  return `<div class="datafield"><div class="lbl">${esc(label)}</div><div class="val muted">Not yet recorded</div></div>`;
}

function pageShell({ prefix, title, tally, backLink, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,500;1,9..144,600&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${prefix}assets/css/site.css">
<link rel="icon" href="${prefix}assets/img/favicon.svg" type="image/svg+xml">
</head>
<body>
<div class="wrap">
  <div class="topbar">
    <div class="row">
      <div class="wordmark"><a href="${prefix}index.html"><b>Maker Project Lab</b><span>&middot;</span>Field Archive</a></div>
      <div class="tally">${esc(tally)}</div>
    </div>
  </div>

  ${body}

  <div class="foot">
    <div class="stampline">
      <img class="mpl-mark" src="${prefix}assets/img/mpl-mark.svg" alt="Maker Project Lab">
      <div class="word">Maker Project Lab<br>Barcelona field archive</div>
    </div>
    <p class="license">Free to reuse with credit: <a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>. <a href="${REPO_URL}#license">How to credit</a></p>
    ${backLink}
  </div>
</div>
</body>
</html>
`;
}

const longDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Trying something once isn't a load test, so the page never says it's been tested without saying that too.
function renderStanding(rev, tests) {
  const own = tests.find(t => t.letter === rev.letter);
  if (own) return `Built and tried on the real object on ${longDate(own.date)}, but not load-tested.`;
  return tests.length ? `Nobody has built or load-tested Rev ${esc(rev.letter)} yet. Rev ${esc(tests[0].letter)} was built and tried, as described below.` : 'Nobody has built or load-tested it yet.';
}

function renderFieldTest(test, headline) {
  const sizes = '(max-width: 680px) calc(100vw - 92px), 340px';
  return `
        <section class="field-test" aria-label="Field test of Rev ${esc(test.letter)}">
          <h4>Field test of Rev ${esc(test.letter)}, ${longDate(test.date)}</h4>
          <p><b>Tried:</b> ${esc(test.tried)}</p>${test.found ? `
          <p><b>Found:</b> ${esc(test.found)}</p>` : ''}${test.photos.length ? `
          <div class="shots">${test.photos.map(({ pic, says }) => `<figure>${picture(pic, { alt: says || `${headline}, Rev ${test.letter}, being tried on the real object`, sizes, prefix: '../', load: 'lazy' })}${says ? `<figcaption aria-hidden="true">${esc(says)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
        </section>`;
}

function renderRevision(rev, headline, sizes, tests) {
  const link = (f, text = f.split('/').pop()) => `<a href="${esc(`${rev.raw}/${f}`)}">${esc(text)}</a>`;
  const group = (how, title) => {
    const rows = rev.parts.filter(p => p.how === how && p.files.length);
    return rows.length ? `
          <h5>${title}</h5>
          <ul>${rows.map(p => `<li>${esc(p.name)}, ${esc(p.material)}: ${p.files.map(f => link(f)).join(', ')}</li>`).join('')}</ul>` : '';
  };
  const buy = rev.parts.filter(p => p.how === 'buy').map(p => `${p.qty > 1 ? `${p.qty} ` : ''}${p.name.toLowerCase()} (${p.material})`);
  const names = { 'files/fit-test.stl': 'fit test, to print first', 'files/model.step': 'STEP model', 'model.sc': 'SolidCraft model' };
  return `
        <section class="revision" aria-label="Rev ${esc(rev.letter)}">
          <h4>Rev ${esc(rev.letter)}, the one to make</h4>
          ${rev.view ? picture(rev.view, { alt: `3D model of ${headline}, Rev ${rev.letter}, on the real object`, sizes, prefix: '../', load: 'lazy' }) : ''}
          <div>
          <p>${esc(rev.summary)}</p>${group('3D print', 'To 3D print')}${group('laser cut', 'To laser cut')}${buy.length ? `
          <h5>To buy</h5>
          <ul>${buy.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
          <p>Also: ${rev.extra.map(f => link(f, names[f])).join(', ')}.</p>
          <p>${renderStanding(rev, tests)} <a href="${esc(rev.guide)}">How to make it, and what&rsquo;s still open</a></p>
          </div>
        </section>`;
}

function renderConceptCard(concept, specimenCode, sizes) {
  // Title is the headline; concepts filed before it existed use their Idea.
  const headline = concept.title || concept.idea || concept.code;
  const [artwork] = concept.art;
  const art = artwork
    ? `<div class="concept-art">${picture(artwork, { alt: `Concept art for ${headline}`, sizes, prefix: '../', load: 'lazy' })}</div>`
    : `<div class="concept-art no-art"><div class="hint">No concept art yet</div></div>`;

  const rows = [
    ['Idea', concept.title ? concept.idea : null, 'signal'],
    ['Design', concept.design, ''],
    ['Challenge', concept.challenge, 'alt'],
    ['Blocks', concept.blocks, ''],
    ['Materials', concept.materials, ''],
  ].filter(([, val]) => val)
    .map(([label, val, variant]) => `
        <span class="lbl-tag${variant ? ' ' + variant : ''}">${esc(label)}</span>
        <div class="field-text">${esc(val)}</div>`).join('');

  return `
    <div class="concept-card" id="${esc(concept.code)}">
      ${art}
      <div class="concept-body">
        <div class="concept-id">${esc(concept.code)} &middot; branch of ${esc(specimenCode)}${concept.tests?.length ? ' &middot; field-tested' : ''}</div>
        <h3>${esc(headline)}</h3>
        ${rows}${concept.rev ? renderRevision(concept.rev, headline, sizes, concept.tests) : ''}${(concept.tests || []).map(t => renderFieldTest(t, headline)).join('')}${concept.files ? `
        <a class="concept-files" href="${esc(concept.files)}">Everything for ${esc(concept.code)} on GitHub</a>` : ''}
      </div>
    </div>`;
}

// A specimen with a folder in assets/models/ can be turned around in 3D. The still picture is there first, and stays if the 3D can't run.
async function readModel(code) {
  const dir = path.join(ROOT, 'assets', 'models', code);
  return existsSync(path.join(dir, 'model.js')) ? JSON.parse(await readFile(path.join(dir, 'about.json'), 'utf8')) : null;
}

function renderModel(code, { alt, note }) {
  const dir = `../assets/models/${code}`;
  return `
  <section class="model" id="in-3d" data-model="${dir}/model.js" aria-labelledby="in-3d-title">
    <h2 id="in-3d-title">In 3D</h2>
    <p>${esc(note)}</p>
    <div class="stage"><img src="${dir}/still.webp" width="1600" height="1000" alt="${esc(alt)}" loading="lazy"></div>
    <p class="model-say" role="status"></p>
  </section>
  <script type="importmap">{"imports":{"three":"../assets/js/vendor/three.module.min.js"}}</script>
  <script type="module" src="../assets/js/model-viewer.js"></script>`;
}

function renderSpecimenPage(specimen, concepts, specimenCount, dive, model) {
  // Concept cards share the row, so one card is shown much wider than five.
  const conceptSizes = `(max-width: 680px) calc(100vw - 42px), ${[1122, 546][concepts.length - 1] || 354}px`;
  const [hero] = specimen.photos;
  const heroPhoto = hero
    ? `<div class="hero-photo">${picture(hero, { alt: `${specimen.name}, as found`, sizes: '(max-width: 860px) calc(100vw - 62px), 542px', prefix: '../', load: 'first' })}</div>`
    : `<div class="hero-photo no-photo"><div class="hint">No photo yet</div></div>`;

  const chips = [specimen.neighborhood, specimen.dateSpotted ? `Spotted ${specimen.dateSpotted}` : null]
    .filter(Boolean)
    .map(c => `<div class="chip">${esc(c)}</div>`).join('');

  const branches = concepts.length
    ? `
  <div class="tree"></div>
  <div class="concepts">
    ${concepts.map(c => renderConceptCard(c, specimen.code, conceptSizes)).join('\n')}
  </div>`
    : `
  <div class="no-concepts"><div class="body-text">No concepts filed yet &mdash; check back soon.</div></div>`;

  const body = `
  <div class="hero">
    <div>
      ${heroPhoto}
      <div class="hero-cap">Photographed as found${specimen.neighborhood ? ' &middot; ' + esc(specimen.neighborhood) + ', Barcelona' : ''}</div>
    </div>
    <div class="hero-right">
      <div class="eyebrow">Specimen ${esc(specimen.code)}</div>
      <h1>${esc(specimen.name).replace(/\n/g, '<br>')}</h1>
      <div class="meta-row">${chips}</div>
      ${dive || model ? `<div class="jump">${model ? '<a href="#in-3d">Turn it around in 3D</a>' : ''}${dive ? '<a href="#field-notes">Read the field notes</a>' : ''}${concepts.length ? `<a href="#branches">See ${concepts.length} concept${concepts.length === 1 ? '' : 's'}</a>` : ''}</div>` : ''}
      <div class="datafields">
        ${datafield('Materials', specimen.existingMaterials)}
        ${datafield('Measurements', specimen.measurements)}
        ${datafield('Notes', specimen.notes)}
      </div>
    </div>
  </div>

  ${model ? renderModel(specimen.code, model) : ''}${dive || ''}

  <div class="branch-header" id="branches">
    <h2>Branches</h2>
    <div class="count">${concepts.length} concept${concepts.length === 1 ? '' : 's'} filed against this specimen</div>
  </div>
  ${branches}${dive && dive.includes('data-dot-map') ? '\n  <script src="../assets/js/dot-map.js" defer></script>' : ''}`;

  return pageShell({
    prefix: '../',
    title: `${specimen.code} — ${specimen.name} · Field Archive`,
    tally: `${specimenCount} specimen${specimenCount === 1 ? '' : 's'} catalogued`,
    backLink: `<a class="back" href="../index.html">&larr; Back to full archive</a>`,
    body,
  });
}

function renderArchiveCard(specimen, index) {
  const [photograph] = specimen.photos;
  const photo = photograph
    ? `<div class="archive-photo">${picture(photograph, { alt: specimen.name, sizes: '(max-width: 555px) calc(100vw - 42px), (max-width: 860px) calc(50vw - 34px), 262px', max: 800, load: index === 0 ? 'first' : index > 3 ? 'lazy' : '' })}</div>`
    : `<div class="archive-photo no-photo"><div class="hint">No photo yet</div></div>`;

  return `
    <a class="archive-card" href="specimens/${specimen.code}.html">
      ${photo}
      <div class="archive-body">
        <div class="archive-id">${esc(specimen.code)}</div>
        <h3 class="archive-name">${esc(specimen.name)}</h3>
        <div class="archive-meta">
          ${specimen.neighborhood ? `<div class="chip">${esc(specimen.neighborhood)}</div>` : ''}
          <div class="chip">${specimen.conceptCount} concept${specimen.conceptCount === 1 ? '' : 's'}</div>${specimen.testedCount ? `
          <div class="chip">${specimen.testedCount} field-tested</div>` : ''}
        </div>
      </div>
    </a>`;
}

// The home page leads with the latest work: specimens in order of their most recently updated concept.
// Those with no concepts yet come after, newest in the catalogue first.
function latestWorkFirst(specimens, conceptsBySpecimen) {
  const latest = s => Math.max(0, ...(conceptsBySpecimen.get(s.id) || []).map(c => Date.parse(c.updated || c.added) || 0));
  return [...specimens].sort((a, b) => latest(b) - latest(a) || b.code.localeCompare(a.code, 'en', { numeric: true }));
}

function renderIndexPage(specimens) {
  const body = `
  <div class="archive-intro">
    <div class="eyebrow">Barcelona street infrastructure, catalogued</div>
    <h1>The Field Archive</h1>
  </div>
  <div class="archive-grid">
    ${specimens.map((s, i) => renderArchiveCard(s, i)).join('\n')}
  </div>`;

  return pageShell({
    prefix: '',
    title: 'Field Archive · Maker Project Lab',
    tally: `${specimens.length} specimen${specimens.length === 1 ? '' : 's'} catalogued`,
    backLink: '',
    body,
  });
}

async function main() {
  console.log('Fetching Specimens and Concepts from Airtable...');
  const [specimenRecords, conceptRecords] = await Promise.all([
    fetchAllRecords(SPECIMENS_TABLE_ID, SPECIMEN_FIELDS),
    fetchAllRecords(CONCEPTS_TABLE_ID, CONCEPT_FIELDS),
  ]);
  console.log(`  ${specimenRecords.length} specimens, ${conceptRecords.length} concepts`);

  await mkdir(DOCS, { recursive: true });

  console.log('Preparing pictures...');
  const { areas } = JSON.parse(await readFile(path.join(ROOT, 'content', 'neighborhoods.json'), 'utf8'));
  const specimens = [];
  for (const rec of specimenRecords) {
    const f = rec.fields;
    const photos = await preparePictures(f['Photos'], 'specimens', rec.id);
    // What's typed in Airtable wins. A blank is filled in from the photo.
    const typed = (f['Neighborhood'] || '').trim();
    const neighborhood = typed || await neighborhoodFromPhotos(photos, areas);
    if (!typed) console.log(`  ${f['Specimen Code'] || rec.id}: neighborhood ${neighborhood ? `from the photo, ${neighborhood}` : 'unknown (no GPS in the photo, or outside Barcelona)'}`);
    specimens.push({
      id: rec.id,
      code: f['Specimen Code'] || rec.id,
      name: f['Name'] || 'Untitled specimen',
      neighborhood,
      dateSpotted: fmtDate(f['Date Spotted']),
      measurements: f['Measurements'] || null,
      existingMaterials: f['Existing Materials'] || null,
      notes: f['Notes'] || null,
      photos,
    });
  }

  const conceptsBySpecimen = new Map();
  for (const rec of conceptRecords) {
    const f = rec.fields;
    const art = await preparePictures(f['Concept Art'], 'concepts', rec.id);
    const specimenLink = (f['Specimen'] || [])[0];
    const concept = {
      id: rec.id,
      code: f['Concept Code'] || rec.id,
      title: (f['Title'] || '').trim() || null,
      idea: f['Idea'] || null,
      challenge: f['Challenge'] || null,
      blocks: f['Blocks'] || null,
      materials: f['Materials'] || null,
      added: rec.createdTime,   // Airtable doesn't say when a concept last changed
      art,
    };
    if (!specimenLink) {
      console.warn(`  ! concept ${concept.code} has no linked specimen, skipping`);
      continue;
    }
    if (!conceptsBySpecimen.has(specimenLink)) conceptsBySpecimen.set(specimenLink, []);
    conceptsBySpecimen.get(specimenLink).push(concept);
  }

  const folders = await readConceptFolders();
  console.log(`  ${folders.length} concepts from content/concepts`);
  for (const concept of folders) {
    const specimen = specimens.find(s => s.code === concept.specimen);
    if (!specimen) { console.warn(`  ! ${concept.code} belongs to ${concept.specimen}, which isn't in Airtable, skipping`); continue; }
    if (!conceptsBySpecimen.has(specimen.id)) conceptsBySpecimen.set(specimen.id, []);
    // A concept brought from Airtable into the studio keeps its number. Once it's published from there, that copy is the one to show.
    const list = conceptsBySpecimen.get(specimen.id), old = list.findIndex(c => c.code === concept.code);
    if (old < 0) list.push(concept); else list[old] = concept;
  }

  for (const specimen of specimens) {
    specimen.conceptCount = (conceptsBySpecimen.get(specimen.id) || []).length;
    specimen.testedCount = (conceptsBySpecimen.get(specimen.id) || []).filter(c => c.tests?.length).length;
  }

  console.log('Writing pages...');
  await mkdir(path.join(DOCS, 'specimens'), { recursive: true });
  await mkdir(path.join(DOCS, 'assets', 'css'), { recursive: true });
  await mkdir(path.join(DOCS, 'assets', 'img'), { recursive: true });
  await copyFile(
    path.join(ROOT, 'assets', 'css', 'site.css'),
    path.join(DOCS, 'assets', 'css', 'site.css')
  );
  await copyFile(
    path.join(ROOT, 'assets', 'img', 'mpl-mark.svg'),
    path.join(DOCS, 'assets', 'img', 'mpl-mark.svg')
  );
  await copyFile(
    path.join(ROOT, 'assets', 'img', 'favicon.svg'),
    path.join(DOCS, 'assets', 'img', 'favicon.svg')
  );

  for (const dir of ['js', 'data', 'models']) {
    await cp(path.join(ROOT, 'assets', dir), path.join(DOCS, 'assets', dir), { recursive: true });
  }

  // What the pages show, as data. The studio reads it to list the objects and to see when a concept is live.
  await writeFile(path.join(DOCS, 'assets', 'data', 'archive.json'), `${JSON.stringify(specimens.map(s => {
    const [photo] = s.photos, file = photo?.copies.at(-1).file;
    return {
      id: s.id, code: s.code, name: s.name, neighborhood: s.neighborhood || '', measurements: s.measurements || '', materials: s.existingMaterials || '', notes: s.notes || '',
      photo: photo ? { id: file.split('-')[0], path: `${photo.dir}/${file}` } : null,
      concepts: (conceptsBySpecimen.get(s.id) || []).map(c => ({ code: c.code, title: c.title || '', idea: (c.idea || '').slice(0, 160), updated: c.updated })),
    };
  }), null, 1)}\n`);
  await writeFile(path.join(DOCS, 'index.html'), renderIndexPage(latestWorkFirst(specimens, conceptsBySpecimen)));
  const refs = JSON.parse(await readFile(path.join(ROOT, 'content', 'references.json'), 'utf8'));
  for (const specimen of specimens) {
    const concepts = conceptsBySpecimen.get(specimen.id) || [];
    // Hand-written field notes, one HTML fragment per specimen code. Optional.
    const divePath = path.join(ROOT, 'content', 'deep-dives', `${specimen.code}.html`);
    const dive = existsSync(divePath)
      ? withReferences(await readFile(divePath, 'utf8'), refs, specimen.code)
      : null;
    const html = renderSpecimenPage(specimen, concepts, specimens.length, dive, await readModel(specimen.code));
    await writeFile(path.join(DOCS, 'specimens', `${specimen.code}.html`), html);
  }

  await removeUnusedPictures();
  await writeFile(path.join(DOCS, '.nojekyll'), '');

  console.log(`Done. Wrote ${specimens.length + 1} pages to docs/.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
