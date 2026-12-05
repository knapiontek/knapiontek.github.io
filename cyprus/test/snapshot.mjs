// test/snapshot.mjs: the whole output, to prove a change (project.md, rule 20). In Node, from the repo's folder:
//   node test/snapshot.mjs before.json             the output now, written: every node of the house as built (its fields, its
//                                                  product's shape, its box), the problems, the tiles laid, each room's cabinets
//                                                  (pieces, fronts, counts, groups), every sheet, every drawn product's shape
//   node test/snapshot.mjs before.json after.json  the two compared: the first paths that differ, or "the same"
// Numbers rounded to a millionth. Reads the files from the disk; draws nothing (no three.js).
import { readFile, writeFile } from 'node:fs/promises';

const [first, second] = process.argv.slice(2);
if (!first) { console.log('node test/snapshot.mjs <out.json> | <before.json> <after.json>'); process.exit(1); }

if (second) {
  const [A, B] = await Promise.all([first, second].map(async f => JSON.parse(await readFile(f, 'utf8'))));
  /** @type {string[]} */
  const diffs = [];
  /** @param {any} a @param {any} b @param {string} at */
  const walk = (a, b, at) => {
    if (diffs.length >= 40) return;
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) a.forEach((x, i) => walk(x, b[i], `${at}[${i}]`));
    else if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], at + '.' + k);
    } else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} → ${JSON.stringify(b)?.slice(0, 80)}`);
  };
  walk(A, B, '');
  console.log(diffs.length ? diffs.join('\n') + (diffs.length >= 40 ? '\n…' : '') : 'the same');
  process.exit(diffs.length ? 1 : 0);
}

const R = new URL('../', import.meta.url);
const own = globalThis.fetch;   // the modules read their files by fetch: here from the disk
globalThis.fetch = /** @type {typeof fetch} */ (async (u, o) => {
  const s = String(u);
  if (!s.startsWith('file:')) return own(u, o);
  try { return new Response(await readFile(new URL(s))); } catch { return new Response(null, { status: 404 }); }
});
const { openCatalog } = await import(new URL('library/catalog.js', R).href);
const { assembleHouse } = await import(new URL('house/assembly.js', R).href);
const { shapeOfNode, shapeOf, holesOf } = await import(new URL('library/shapes.js', R).href);
const { roomSheets } = await import(new URL('room/docs.js', R).href);
const { houseSheets } = await import(new URL('house/docs.js', R).href);

/** @param {any} v @returns {any} */
const clean = v => typeof v === 'number' ? (Math.round(v * 1e6) / 1e6 || 0)
  : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => [k, clean(x)])) : v;
/** @param {() => any} f */
const tried = f => { try { return f(); } catch (e) { return String(e); } };

const catalog = await openCatalog(), { hierarchy: H, problems, laid, rooms } = await assembleHouse(catalog);
/** @type {any[]} */
const nodes = [];
H.walk(n => { const { children, ...rest } = n; nodes.push({ path: H.path(n), node: rest, shape: shapeOfNode(n, catalog), box: H.box(n) }); });
const out = { nodes, problems, laid, rooms: /** @type {Record<string, any>} */ ({}), sheets: /** @type {Record<string, any>} */ ({}), products: /** @type {Record<string, any>} */ ({}) };
for (const [id, r] of Object.entries(rooms)) {
  const C = r.cabinets;
  out.rooms[id] = C && { pieces: C.pieces, fronts: C.fronts, counts: C.counts, problems: C.problems, groups: C.groups };
  if (C) { try { out.sheets[id] = await roomSheets({ id }, catalog, r, laid); } catch (e) { out.sheets[id] = String(e); } }
}
out.sheets.house = tried(() => houseSheets(/** @type {any} */ (H.node('house')), catalog, /** @type {any} */ (H), laid));
for (const g of catalog.groups) for (const k of catalog.products(g)) {
  if (!(/** @type {any} */ (catalog.product(k))).draw) continue;
  /* each option on its own: by the key and the option's value */
  const options = catalog.product(k).options || {}, [field] = Object.keys(options);
  for (const [name, p] of field ? Object.keys(options[field]).map(v => [`${k} ${v}`, /** @type {any} */ (catalog.product(k, { [field]: v }))]) : [[k, /** @type {any} */ (catalog.product(k))]]) {
    const b = p.body || {}, size = [b.width || p.width || 600, b.depth || p.depth || 500, b.height || p.height || 700];
    out.products[name] = { shape: tried(() => shapeOf(p, size)), holes: tried(() => holesOf(p)) };
  }
}
const text = JSON.stringify(clean(out));
await writeFile(first, text);
console.log(`${first}: ${nodes.length} nodes, ${Object.keys(rooms).length} rooms, ${Object.keys(out.products).length} products, ${text.length} bytes`);
