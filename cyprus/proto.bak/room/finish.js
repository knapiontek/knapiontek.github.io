// @ts-check
// room/finish.js: a room's finish as the viewer chooses it over its files (its scene, its cabinets): the metal of every metal
// part (handles, taps, profiles, radiators), a board in place of a board, the floor's tiles and the walls'; the files as finished,
// and their checks; the tiles' patterns; the files a finish changes, as the repo writes them (Export). Finish's one
// way into room/. It knows the files and the catalog only: what is shown, kept or downloaded is the app's.

import { PATTERNS } from './tiles.js';
import { readFiles, sceneText } from './assembly.js';
import { cabinetsText } from './cabinets.js';
import { MM } from '../core/geometry.js';

export { PATTERNS, readFiles };

/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {import('../types.js').Choice} Choice */
/** @typedef {import('../types.js').Files} Files */
/** @typedef {import('../core/hierarchy.js').Check} Check */

/**
 * The metals a finish may take: the library's materials that are a metal finish.
 * @param {Catalog} catalog @returns {{ k: string, name: string }[]}
 */
export function metalsOf(catalog) {
  return catalog.materials().map(k => ({ k, m: /** @type {any} */ (catalog.material(k)) })).filter(x => x.m.finish === 'metal').map(x => ({ k: x.k, name: x.m.name }));
}

/** @param {Catalog} catalog @param {string} key @returns {any} its product, none: null */
const productOf = (catalog, key) => { try { return catalog.product(key); } catch { return null; } };

/**
 * The boards that may take a board's place: of its kind (by the sheet, the m² or the piece; lacquered or not; a frame or not;
 * a worktop's depth) and within a millimetre of its thickness; itself among them. Not a board of the library: itself only.
 * @param {Catalog} catalog @param {string} key @returns {string[]}
 */
export function standIns(catalog, key) {
  const a = productOf(catalog, key);
  if (!a || a.group !== 'boards') return [key];
  return catalog.products('boards').filter(j => {
    const b = /** @type {any} */ (catalog.product(j));
    return b.unit === a.unit && !!b.lacquered === !!a.lacquered && !b.frameWidth === !a.frameWidth && b.depth === a.depth && Math.abs(b.thickness - a.thickness) < MM;   // the same thickness: under a mm is nothing
  });
}

/**
 * A reference to a product ({product, chosen}) in the metal and the decor asked for (codes: a board's decor code to the one in
 * its place): its option chosen, if the product has it; else as it is.
 * @param {Catalog} catalog @param {any} ref @param {string | null} metal @param {Record<string, string>} codes @returns {any}
 */
function chosenOf(catalog, ref, metal, codes) {
  const options = productOf(catalog, ref.product)?.options;
  if (!options) return ref;
  const chosen = { ...ref.chosen };
  if (metal && options.metal?.[metal]) chosen.metal = metal;
  if (chosen.code && options.code?.[codes[chosen.code]]) chosen.code = codes[chosen.code];
  return JSON.stringify(chosen) === JSON.stringify(ref.chosen || {}) ? ref : { ...ref, chosen };
}

/**
 * The room's files as finished: every product with options (a tap, a radiator) chosen in the metal chosen and in the decor of the
 * board in its board's place; the boards swapped in the cabinets' materials, a worktop of a board that board thick (whole mm, as the
 * file has it); the scene's metal; the floor's tiles and the walls' as chosen (a field not chosen: the file's; a surface's point
 * chosen, the others the file's; a tile chosen: its own size). The files are not changed.
 * @param {Files} files @param {Choice} choice @param {Catalog} catalog @returns {Files}
 */
export function finishOf(files, choice, catalog) {
  const metal = choice.metal && metalsOf(catalog).some(m => m.k === choice.metal) ? choice.metal : null;
  const swap = Object.fromEntries(Object.entries(choice.boards || {}).filter(([a, b]) => a !== b && standIns(catalog, a).includes(b)));
  /** @type {Record<string, string>} */
  const codes = {};
  for (const [a, b] of Object.entries(swap)) { const A = productOf(catalog, a), B = productOf(catalog, b); if (A?.code && B?.code) codes[A.code] = B.code; }
  const out = /** @type {Files} */ (JSON.parse(JSON.stringify(files), (_, x) => (x && typeof x === 'object' && typeof x.product === 'string' ? chosenOf(catalog, x, metal, codes) : x)));
  if (metal) out.scene.metal = metal;
  for (const k of /** @type {('floor' | 'walls')[]} */ (['floor', 'walls'])) {
    const c = choice[k], t = out.scene.tiles?.[k];
    if (!c || !t || !out.scene.tiles) continue;
    const { size, ...rest } = t, offset = { ...t.offset, ...c.offset };   // a surface's point chosen, the others the file's
    out.scene.tiles[k] = { ...(c.product ? rest : t), ...c, offset };   // another tile: its own size
  }
  if (out.cabinets && Object.keys(swap).length) {
    const was = out.cabinets.materials, materials = Object.fromEntries(Object.entries(was).map(([use, k]) => [use, swap[/** @type {string} */ (k)] || k]));
    const whole = (/** @type {string} */ k) => Math.round(productOf(catalog, k)?.thickness || 0);
    out.cabinets.materials = materials;
    out.cabinets.components = (out.cabinets.components || []).map((/** @type {any} */ c) => {
      const use = c.type === 'worktop' && ['worktop', 'islandWorktop'].find(u => materials[u] && materials[u] !== was[u] && c.height === whole(was[u]));
      return use ? { ...c, height: whole(materials[use]) } : c;
    });
  }
  return out;
}

/**
 * The checks of a room's finish: its metal one of the library's; every product sold in a colour of metal in the room's.
 * @param {Files} files  as finished @param {Catalog} catalog @returns {Check[]}
 */
export function finishChecks(files, catalog) {
  const metal = files.scene.metal, metals = metalsOf(catalog);
  const name = (/** @type {string | undefined} */ k) => metals.find(m => m.k === k)?.name || k;
  /** @type {Map<string, any>} every product the files name, as chosen (a key alone: as it is), by what names it */
  const named = new Map();
  JSON.stringify(files, (_, x) => {
    if (typeof x === 'string' && productOf(catalog, x)) named.set(x, productOf(catalog, x));
    else if (x && typeof x === 'object' && typeof x.product === 'string' && x.chosen) named.set(`${x.product} ${JSON.stringify(x.chosen)}`, catalog.product(x.product, x.chosen));
    return x;
  });
  const wrong = [...named].filter(([, p]) => metal !== undefined && p.metal && p.metal !== metal);
  return [{ name: 'Finish: the products in the room\'s metal', about: 'The room\'s metal (its scene\'s, or the one chosen in Finish) is one of the library\'s; a product sold in a colour of metal (a tap, a radiator, a handle) is in that one: a product with metals to choose is chosen in it; none: to choose.',
    items: (metal === undefined || metals.some(m => m.k === metal) ? [] : [`the metal ${metal} is not a finish of the library`])
      .concat(wrong.map(([k, p]) => `${p.name} (${k}): ${name(p.metal)}, the room ${name(metal)}`)) }];
}

/**
 * What Export downloads: each file of the room the finish changes, as its text, by its name in room/.
 * @param {string} id @param {Files} files  the repo's @param {Files} finished @returns {{ file: string, text: string }[]}
 */
export function exportsOf(id, files, finished) {
  const out = [];
  if (sceneText(finished.scene) !== sceneText(files.scene)) out.push({ file: `${id}.scene.json`, text: sceneText(finished.scene) });
  if (files.cabinets && finished.cabinets && cabinetsText(finished.cabinets) !== cabinetsText(files.cabinets)) out.push({ file: `${id}.cabinets.json`, text: cabinetsText(finished.cabinets) });
  return out;
}
