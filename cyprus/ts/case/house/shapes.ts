// ts/case/house/shapes.ts: the use cases of house/shapes, as the views and the Test ask it, on
// the house's own model (data/house/model.json) and rooms: what is drawn of the house, a node's
// shape by its id: the elements cut by the roof and the openings, split between the floors,
// finished; the roof; an entrance's leaf and the window beside it; an inner door on its hinge;
// every look the library's; the house's check: no solid in another.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/shapes.ts > ts/case/house/shapes.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Range, Solid, Vec3 } from '../../api/core/geometry';
import type { HouseModel, ModelNode, Opening } from '../../api/house/assembly';
import type { HousePart } from '../../api/house/shapes';
import type { Model3d } from '../../api/library/shapes';
import { geometry } from '../../src/core/geometry';
import { houses } from '../../src/house/assembly';
import { houseShapes as implemented } from '../../src/house/shapes';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('house/shapes');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const shapes = covered(implemented);
const model = await houses.read(new URL('../../../data/house/model.json', import.meta.url));

/* ================= WHAT IS DRAWN ================= */

const drawn = shapes.shapes(model);
const { solid } = geometry;

/** every node of the house, its zero in the house's axes */
function zerosOf(house: HouseModel): ReadonlyMap<string, Vec3> {
  const zeros = new Map<string, Vec3>();
  const at = (zero: Vec3, node: ModelNode): Vec3 => {
    const own: Vec3 = [zero[0] + node.offset[0], zero[1] + node.offset[1],
      zero[2] + node.offset[2]];
    zeros.set(node.id, own);
    return own;
  };
  const openingAt = (zero: Vec3, opening: Opening): void => {
    const own = at(zero, opening);
    if (opening.kind !== 'gate' && opening.kind !== 'entrance') return;
    for (const leaf of opening.leaves) at(own, leaf);
    for (const window of opening.windows ?? []) at(own, window);
  };
  const groups = [house.foundation, ...house.floors, house.facade, house.roof];
  for (const group of groups) {
    for (const element of group.elements) {
      const own = at(group.offset, element);
      for (const opening of element.openings ?? []) openingAt(own, opening);
    }
  }
  for (const window of house.roof.windows) at(house.roof.offset, window);
  at([0, 0, 0], house.roof);
  at([0, 0, 0], house.stair);
  return zeros;
}
const zeros = zerosOf(model.house);

/** a node's parts, in the house's axes */
function partsOf(id: string): readonly HousePart[] {
  const zero = zeros.get(id) ?? [0, 0, 0];
  return (drawn[id]?.parts ?? []).map(part =>
    ({ ...part, solid: solid.place({ offset: zero, turn: 0 }, part.solid) }));
}
/** the lowest and highest point of a node's parts, in the house */
function heightsOf(id: string): Range | undefined {
  const all = partsOf(id).flatMap(part => solid.heights(part.solid) ?? []);
  return all.length ? [Math.min(...all), Math.max(...all)] : undefined;
}
/** what a node's parts fill over a point of the plan */
const columnOf = (id: string, x: number, y: number): readonly Range[] =>
  partsOf(id).flatMap(part => solid.columnAt(part.solid, x, y));
/** the span of solids along an axis */
function spanOf(solids: readonly Solid[], axis: 'x' | 'y'): Range | undefined {
  const ends = solids.flatMap(each => solid.bounds(each)?.[axis] ?? []);
  return ends.length ? [Math.round(Math.min(...ends)), Math.round(Math.max(...ends))] : undefined;
}

story('The elements: cut by the roof and the openings, split between the floors', () => {
  // prototype: house/shapes.js:115 (each element cut, split, finished)
  show('the roof\'s ridge, its top: about 8822', Math.round(heightsOf('roof')?.[1] ?? 0), 8822);
  show('the knee wall cut by the roof: from 3060 up to its underside, under 4300',
    (heightsOf('kneeLeft')?.[1] ?? Infinity) < 4300 && heightsOf('kneeLeft')?.[0] === 3060, true);
  show('the garden wall less its window: through it, above the window only (2400 – 2720)',
    columnOf('blockGarden', 12880, 4550), [[2400, 2720]]);
  show('the garden wall beside its window: floor to slab', columnOf('blockGarden', 12880, 1000),
    [[0, 2720]]);
  const between = (y: number): number => Math.round(Math.max(
    ...columnOf('wall3', 6720, y).map(run => run[1])));
  show('the wall between the flights, its own section: 2720 to y 6568, falling under the upper'
    + ' flight to 2110 at the landing (y 7665): 2113 at 7660', [between(6568), between(7660)],
  [2720, 2113]);
  show('the EPS split at 2720: Ground below, Upper above',
    [...new Set(partsOf('epsLeft').map(part => part.floor))].sort(), ['ground', 'upper']);
  show('the EPS: itself insulation, one solid a floor, the facade\'s finish coats on it',
    [partsOf('epsLeft').map(part => part.material), partsOf('epsLeft').every(part =>
      (part.coats ?? []).length > 0 && (part.coats ?? []).every(coat => coat.layer === 'facade'))],
    [['insulation', 'insulation'], true]);
  const outer = (partsOf('epsLeft')[0]?.coats ?? []).map(coat => coat.face.normal.join());
  show('its coats: never on its face against the house (facing S), its outer face (N) coated',
    [outer.includes('0,-1,0'), outer.includes('0,1,0')], [false, true]);
});

story('The roof: two slopes, their own layer, their faces by side', () => {
  // prototype: house/shapes.js:126 (the roof: two slopes less its cuts and the roof windows)
  const roof = drawn['roof']?.parts ?? [];
  show('two slopes', roof.length, 2);
  show('their layer: the roof\'s planes', roof.every(part => part.layer === 'roofPlanes'), true);
  show('their eaves, eave to eave', roof[0]?.eaves, [0, 9100]);
  show('a roof window\'s hole: through the slope at its middle',
    columnOf('roof', 6340, 760), []);
});

story('An entrance door: its leaf and the window beside it, each its own node', () => {
  // prototype: house/shapes.js:194 (a leaf at its offset), 158 (its handle, its grooves)
  /* the entrance in a wall facing West: along the wall, y from the opening's zero */
  const y0 = zeros.get('entrance_vestibule_01')?.[1] ?? 0;
  const along = (id: string, material: string): Range | undefined => {
    const span = spanOf(partsOf(id).filter(part => part.material === material)
      .map(part => part.solid), 'y');
    return span && [span[0] - y0, span[1] - y0];
  };
  show('its leaf 600 – 1600', along('entrance_vestibule_01_leaf', 'graphite'), [600, 1600]);
  show('its handle 725 – 755: 140 into its leaf', along('entrance_vestibule_01_leaf', 'steel'),
    [725, 755]);
  show('the window\'s glass under 600', (along('entrance_vestibule_01_window', 'glass')?.[1] ?? 0)
    <= 600, true);
  show('the door itself: a shape with no parts, drawn by its leaf and its window',
    drawn['entrance_vestibule_01'], { parts: [], movers: [] });
});

story('An inner door: its frame and its leaf, the leaf on its hinge', () => {
  // prototype: house/shapes.js:217 (an inner door), 246 (its hinge)
  const door = drawn['door_vestibule_01_garage_02'];
  show('its frame: no mover', door?.parts.some(part => part.material === 'doorFrame'
    && part.mover === undefined), true);
  show('its leaf and handles: on the leaf', door?.parts.filter(part => part.mover === 'leaf')
    .map(part => part.material), ['doorWhite', 'doorWhite', 'steel', 'steel', 'steel', 'steel']);
  show('the leaf\'s hinge: an upright axis, 90°', door?.movers.map(mover =>
    [mover.id, mover.axis, mover.travel]), [['leaf', [0, 0, 1], 90]]);
});

const materials: unknown = JSON.parse(await readFile(new URL(
  '../../../data/library/materials.json', import.meta.url), 'utf8'));
const known = new Set(Object.keys(typeof materials === 'object' && materials !== null
  && 'materials' in materials && typeof materials.materials === 'object'
  && materials.materials !== null ? materials.materials : {}));

story('The site: its lawn round the house\'s footprint, its surfaces on the lawn', () => {
  // prototype: house/assembly.js:131 (siteParts), :45 (root.parts)
  const site = drawn[model.id]?.parts ?? [];
  const rect = (part: HousePart): string => {
    const box = solid.bounds(part.solid);
    return box ? `${part.material} ${[...box.x, ...box.y, ...box.h].join()}` : '';
  };
  show('the lawn: four strips round the footprint (x 14800 to 30000, y 14900 to 24000)',
    site.filter(part => part.material === 'lawn').map(rect), [
      'lawn 0,44000,0,14900,0,200', 'lawn 0,44000,24000,39000,0,200',
      'lawn 0,14800,14900,24000,0,200', 'lawn 30000,44000,14900,24000,0,200']);
  show('the surfaces: from the lawn\'s top up to their own, no edges',
    site.filter(part => part.material !== 'lawn').map(part => [rect(part), part.edges]), [
      ['woodHorizontal 30000,31500,15200,23700,200,500', false],
      ['woodHorizontal 29000,30000,15540,23360,200,500', false],
      ['paving 14800,16700,15540,19450,200,500', false],
      ['paving 11800,15800,19500,23360,200,400', false],
      ['paving 11800,14800,18020,19220,200,400', false]]);
});

story('Every look the library\'s', () => {
  // prototype: house/shapes.js:265 (each node its parts); test/house/assembly.js:124 (materials)
  const looks = Object.values(drawn).flatMap(node => node.parts.flatMap(part =>
    [part.material, part.cap, ...(part.coats ?? []).flatMap(coat =>
      (typeof coat.look === 'string' ? [coat.look] : [])), ...Object.values(part.faces ?? {})]));
  show('every material, every cap, every coat, the roof\'s faces: in materials.json',
    [...new Set(looks)].filter(look => !known.has(look)), []);
});

story('A node\'s shape by its id: the roof\'s two slopes, an inner door on its hinge', () => {
  // prototype: house/assembly.js:120 (each node its parts, put on it)
  const of = (id: string): readonly [number, number] | undefined => {
    const shape = drawn[id];
    return shape && [shape.parts.length, shape.movers.length];
  };
  show('its parts, its moving parts', [of('roof'), of('door_vestibule_01_garage_02')],
    [[2, 0], [12, 1]]);
  show('a node not drawn (a gate, an entrance: their leaves are): none', of('gate_garage_02'),
    [0, 0]);
});

const catalog = await catalogs.open(new URL('../../../data/library/', import.meta.url));
const house = houses.assemble(model, await houses.readRooms(model,
  new URL('../../../data/room/', import.meta.url)), catalog);

story('The house\'s own check: no solid of the house in another, nor in what stands in a room',
  () => {
    // prototype: house/assembly.js:162 (houseChecks)
    const check = shapes.check(house, drawn);
    show('its name, what it found: nothing', [check.name, check.items],
      ['House: no solid in another', []]);
    show('what it looked at: the house\'s own solids, those in its rooms',
      check.about.slice(0, check.about.indexOf(') against') + 1),
      'Every solid of the house (314 of its own, 1812 in its rooms)');
  });

story('The house in 3D: each node with what is drawn of it, its layer and floor as it lies', () => {
  // prototype: app/view3d.js:372 (collect: a node's parts, else its product's shape; its layer,
  // its floor; a cabinet group; what stands in a room); 646 (metalOf)
  const model3d = shapes.model3d(house, drawn);
  const find = (path: string): Model3d | undefined => path.split('/').reduce<Model3d | undefined>(
    (node, id) => node?.children?.find(child => child.id === id), model3d);
  const roof = find('house/roof')?.data;
  show('the roof: its two slopes, solids with their faces by side, on the attic',
    [roof?.parts.length, roof?.parts.every(part => part.form === 'solid'
      && typeof part.look !== 'string'), roof?.floor], [2, true, 'attic']);
  const eps = find('house/facade')?.children?.find(child => child.data.layer === 'eps')?.data;
  show('an EPS wall: a solid of insulation, its finish coats on it in the facade\'s layer',
    [eps?.parts.some(part => part.form === 'solid' && part.look === 'insulation'),
      eps?.parts.some(part => part.form === 'coat' && part.layer === 'facade')], [true, true]);
  const kitchen = find('house/ground/kitchen_06');
  const group = kitchen?.children?.find(child => child.id === 'g1');
  show('a group of the kitchen\'s cabinets: its furniture, a group of cabinets, on the ground',
    [group?.data.furniture, group?.data.cabinets, group?.data.floor], [true, true, 'ground']);
  const boards = (node: Model3d | undefined): number => (node?.data.parts.filter(part =>
    part.form === 'solid' && typeof part.look === 'object' && 'board' in part.look).length ?? 0)
    + (node?.children ?? []).reduce((sum, child) => sum + boards(child), 0);
  show('its boards: solids in their board\'s look', boards(group) > 50, true);
  const metal = (node: Model3d | undefined): readonly string[] => [...(node?.data.parts ?? [])
    .flatMap(part => (part.form === 'solid' || part.form === 'coat' ? [] : [part.material])),
  ...(node?.children ?? []).flatMap(metal)];
  show('no part in the fittings\' metal left: the room\'s given',
    metal(kitchen).includes('metal'), false);
  const lamps = kitchen?.children?.filter(child => child.data.layer === 'pendants'
    || child.data.layer === 'downlights');
  show('its lamps: lit, none of its furniture', [lamps?.length, lamps?.every(lamp =>
    lamp.data.lights.length > 0 && !lamp.data.furniture)], [6, true]);
  const tiles = kitchen?.children?.find(child => child.data.layer === 'floorTiles')?.data;
  show('its floor\'s tiles: coats of tiles on its faces', tiles?.parts.every(part =>
    part.form === 'coat' && typeof part.look === 'object'), true);
});

told();
