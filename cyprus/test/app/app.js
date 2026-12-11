// @ts-check
// test/app/app.js: app/app.js and its settings (app/app.json) by use cases. The settings: its layers, the panel's blocks at its
// top level, a layer its name, or its name and the layers under it, every key once, the Floors block the floors, the others the
// layers, as the nodes name them; its view: edges, light, the plans, the walk. The menu's
// places: house/assembly.js; what covers a room: app/view3d.js.

import * as API from '../../app/app.js';
import { createHierarchy } from '../../core/hierarchy.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { missing } = uses(API);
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
  walk(Object.fromEntries(Object.entries(blocks).filter(([k]) => k !== 'groups')));
  check('blocks: Floors, Groups, Construction, Interiors, Drawing', Object.keys(blocks).join() === 'floors,groups,construction,interiors,drawing');
  check('Groups: its name, no layers in the file (the open room\'s cabinet groups fill it)', blocks.groups?.name === 'Groups' && Object.keys(blocks.groups.layers).length === 0);
  check('blocks: each with its name and its layers', Object.values(blocks).every(b => typeof b === 'object'));
  check('a layer: its name, or its name and the layers under it' + (bad.length ? ': not ' + bad.join(', ') : ''), bad.length === 0);
  const twice = keys.filter((k, i) => keys.indexOf(k) !== i);
  check('every key once in the file' + (twice.length ? ': not ' + twice.join(', ') : ''), twice.length === 0);
  check('keys: as ids, letters and digits', keys.every(k => /^[A-Za-z][A-Za-z0-9]*$/.test(k)));

  /* the hierarchy's nodes name the file's keys: a floor of the Floors block, a layer of the others */
  const floors = Object.keys(blocks.floors.layers), known = { floors, layers: keys.filter(k => k !== 'floors' && !floors.includes(k)) };
  check('floors: Foundation, Ground, Upper, Attic', floors.join() === 'foundation,ground,upper,attic');
  const h = createHierarchy({ id: 'house', type: 'house', offset: [0, 0, 0], size: [1, 1, 1], children: [
    { id: 'wall', type: 'wall', offset: [0, 0, 0], size: [1, 1, 1], floor: 'ground', layer: 'blocks' },
    { id: 'lamp', type: 'lamp', offset: [0, 0, 0], size: [1, 1, 1], floor: 'cellar', layer: 'lamps' }] });
  const found = h.checks(known).find(c => c.name === 'Hierarchy: every layer and floor is known');
  check('a layer or a floor the file has not: found', found?.items.join() === 'lamp: layer lamps,lamp: floor cellar');
  check('without them, not checked', !h.checks().some(c => c.name === 'Hierarchy: every layer and floor is known'));

  /* the view: what it holds; the plans of the floors; the walk */
  const view = settings.view;
  check('view: the sun (as it starts), edges, light, plan, sight, walk', Object.keys(view).join() === 'sun,edges,light,plan,sight,walk' && ['az', 'el', 'k', 'clouds'].every(k => Number.isFinite(view.sun[k])));
  check('view: the edges in their layer, edges', view.edges.layer === 'edges' && keys.includes('edges'));
  check('view.sight: the camera\'s sight (°, narrowest and widest), its change (° a second, ° a wheel\'s notch)', view.sight.fov.length === 2 && view.sight.fov[0] < view.sight.fov[1]
    && Number.isFinite(view.sight.zoom) && Number.isFinite(view.sight.wheel));
  check('view.walk: the walker (mm: eye, stooping, step, head, reach; pace a second; turn ° a second)', ['eye', 'low', 'step', 'head', 'reach', 'speed', 'turn'].every(k => Number.isFinite(view.walk[k])) && view.walk.low < view.walk.eye);
  check('view.plan: a floor\'s cut, in mm', Object.entries(view.plan.cut).every(([k, h]) => floors.includes(k) && Number.isFinite(h) && h > 0));
  check('view.plan: the clear heights under the roof, in mm, and the plan\'s note', view.plan.clearHeights.every(Number.isFinite) && typeof view.plan.note === 'string');

  check('every function in a use case', missing().length === 0);
}
