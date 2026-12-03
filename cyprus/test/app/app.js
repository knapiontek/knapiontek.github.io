// @ts-check
// test/app/app.js: app/app.js and its settings (app/app.json) by use cases. The settings: its layers, the panel's blocks at its
// top level, a layer its name, or its name and the layers under it, every key once, the Floors block the floors, the others the
// layers, as the nodes name them; its view: edges, light, the cameras of the house and its floors, the plans, the walk. The
// menu's places: each floor and its rooms as the model has them, a room with files of its own among them. Every function in one.

import * as API from '../../app/app.js';
import { createHierarchy } from '../../core/hierarchy.js';
import { openCatalog } from '../../library/catalog.js';
import { assembleHouse } from '../../house/assembly.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  /** @type {Record<string, any>} */
  const settings = await (await fetch(new URL('../../app/app.json', import.meta.url))).json(), blocks = settings.layers;
  check('app.json: format app, version 1; its layers and its view', settings.format === 'app' && settings.version === 1 && Object.keys(settings).join() === 'format,version,layers,view');
  /** @type {string[]} */
  const keys = [];
  /** @type {string[]} */
  const bad = [];
  /** @param {Record<string, any>} tree */
  const walk = tree => {
    for (const [k, l] of Object.entries(tree)) {
      keys.push(k);
      if (typeof l === 'string') { if (!l) bad.push(k); continue; }
      if (!l || typeof l.name !== 'string' || !l.name || !l.layers || typeof l.layers !== 'object' || !Object.keys(l.layers).length || Object.keys(l).length !== 2) bad.push(k);
      else walk(l.layers);
    }
  };
  walk(blocks);
  check('blocks: Floors, Construction, Interiors, Drawing', Object.keys(blocks).join() === 'floors,construction,interiors,drawing');
  check('blocks: each with its name and its layers', Object.values(blocks).every(b => typeof b === 'object'));
  check('a layer: its name, or its name and the layers under it' + (bad.length ? ': not ' + bad.join(', ') : ''), bad.length === 0);
  const twice = keys.filter((k, i) => keys.indexOf(k) !== i);
  check('every key once in the file' + (twice.length ? ': not ' + twice.join(', ') : ''), twice.length === 0);
  check('keys: as ids, letters and digits', keys.every(k => /^[A-Za-z][A-Za-z0-9]*$/.test(k)));

  /* the hierarchy's nodes name the file's keys: a floor of the Floors block, a layer of the others */
  const floors = Object.keys(blocks.floors.layers), known = { floors, layers: keys.filter(k => k !== 'floors' && !floors.includes(k)) };
  check('floors: Ground, Upper, Attic', floors.join() === 'ground,upper,attic');
  const h = createHierarchy({ id: 'house', type: 'house', offset: [0, 0, 0], size: [1, 1, 1], children: [
    { id: 'wall', type: 'wall', offset: [0, 0, 0], size: [1, 1, 1], floor: 'ground', layer: 'blocks' },
    { id: 'lamp', type: 'lamp', offset: [0, 0, 0], size: [1, 1, 1], floor: 'cellar', layer: 'lamps' }] });
  const found = h.checks(known).find(c => c.name === 'Hierarchy: every layer and floor is known');
  check('a layer or a floor the file has not: found', found?.items.join() === 'lamp: layer lamps,lamp: floor cellar');
  check('without them, not checked', !h.checks().some(c => c.name === 'Hierarchy: every layer and floor is known'));

  /* the view: what it holds; a camera an eye and a target in mm; the cameras and the plans of the house and its floors */
  const view = settings.view, point = (/** @type {any} */ p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  check('view: edges, light, cameras, plan, walk', Object.keys(view).join() === 'edges,light,cameras,plan,walk');
  check('view: the edges in their layer, edges', view.edges.layer === 'edges' && keys.includes('edges'));
  check('view.cameras: the house\'s and the floors\'', Object.keys(view.cameras).join() === 'house,ground,upper' && Object.keys(view.cameras).slice(1).every(k => floors.includes(k)));
  check('a camera: its name, an eye and a target', Object.values(view.cameras).flat().every((/** @type {any} */ c) => typeof c.name === 'string' && c.name && point(c.eye) && point(c.target)));
  check('view.plan: a floor\'s cut, in mm', Object.entries(view.plan.cut).every(([k, h]) => floors.includes(k) && Number.isFinite(h) && h > 0));
  check('view.plan: the clear heights under the roof, in mm, and the plan\'s note', view.plan.clearHeights.every(Number.isFinite) && typeof view.plan.note === 'string');

  /* --- use case: the menu's places, from the model: each floor and its rooms, every one of them picked; seven with files --- */
  {
    const { hierarchy } = await assembleHouse(await openCatalog()), places = $.placesOf(/** @type {any} */ (hierarchy));
    check('the floors: the model\'s two, in order, named as the panel names them', places.map(f => f.id).join() === 'ground,upper' && places.map(f => f.name).join() === 'Ground,Upper');
    check('the rooms: 5 and 8, numbered and named as the model', places.map(f => f.rooms.length).join() === '5,8' && places[0].rooms.some(r => r.id === 'room_356' && r.number === 356 && r.name === 'Room'));
    const own = places.flatMap(f => f.rooms).filter(r => r.files.length).map(r => r.id);
    check('a room with files of its own: the seven furnished', own.join() === 'room_356,bathroom_7,wardrobe_3,wardrobe_4,bathroom_5,bedroom_6,wardrobe_8');
    check('a room without: no files, still a place', places.flatMap(f => f.rooms).some(r => r.id === 'garage_2' && r.files.length === 0));
  }

  /* --- use case: a room picked in 3D: what covers it from above is switched off (the floors over it; on its floor, the layers
     wholly over it), nothing of the room itself --- */
  {
    const { hierarchy } = await assembleHouse(await openCatalog()), floors = ['ground', 'upper', 'attic'];
    const kitchen = $.coversOf(/** @type {any} */ (hierarchy), 'house/ground/room_356', floors), bath = $.coversOf(/** @type {any} */ (hierarchy), 'house/upper/bathroom_5', floors);
    check('the kitchen (ground): the upper floor, the attic, the slab and ring beams over it', [...kitchen].sort().join() === 'attic,ringBeams,slab,upper');
    check('a bathroom (upper): the attic (the roof, the attic\'s ceiling)', bath.join() === 'attic');
    check('no room: nothing', $.coversOf(/** @type {any} */ (hierarchy), 'house/ground/nowhere', floors).length === 0);
  }

  check('every function in a use case', missing().length === 0);
}
