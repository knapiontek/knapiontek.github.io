// ts/case/house/shapes.ts: the use cases of house/shapes, as house/assembly asks it: where a
// passage's leaf stands across its wall (its door line: the rooms on its two sides end there),
// on the house's own openings (data/house/model.json): a glass door, an entrance door, an
// inner door; a window and a gate are no passage. What is drawn of the house: the elements cut
// by the roof and the openings, split between the floors, finished; the roof; an entrance's
// leaf and the window beside it; an inner door on its hinge; every look the library's.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/shapes.ts > ts/case/house/shapes.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Range, Solid, Vec3 } from '../../api/core/geometry';
import type { HouseModel, ModelNode, Opening } from '../../api/house/assembly';
import type { HousePart } from '../../api/house/shapes';
import { geometry } from '../../src/core/geometry';
import { houses } from '../../src/house/assembly';
import { houseShapes as implemented } from '../../src/house/shapes';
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
const { frames } = model.house;

const boxAt = (zero: Vec3, node: ModelNode): Box => ({
  x: [zero[0] + node.offset[0], zero[0] + node.offset[0] + node.size[0]],
  y: [zero[1] + node.offset[1], zero[1] + node.offset[1] + node.size[1]],
  h: [zero[2] + node.offset[2], zero[2] + node.offset[2] + node.size[2]]
});
/** an opening of the house, its box and its wall's, in the house's axes */
function opening(id: string): { opening: Opening; box: Box; wall: Box } | undefined {
  for (const floor of model.house.floors) {
    for (const element of floor.elements) {
      const found = (element.openings ?? []).find(each => each.id === id);
      if (found) {
        const wall = boxAt(floor.offset, element);
        return { opening: found, wall, box: boxAt([wall.x[0], wall.y[0], wall.h[0]], found) };
      }
    }
  }
  return undefined;
}
const lineOf = (id: string): number | undefined => {
  const it = opening(id);
  return it && shapes.doorLine(it.opening, it.box, it.wall, frames);
};

story('A passage\'s door line: where its leaf stands across its wall', () => {
  // prototype: house/shapes.js:190 (a glazed door's frame), 161 (a leaf), 226 (an inner door)
  /* the entrance wall: x 1100 – 1340, its outer face West at 1100 */
  show('a glass door: its frame\'s middle, 80 deep, 40 in from the outer face',
    lineOf('glassdoor_boiler_8'), 1140);
  show('an entrance door: its leaf\'s middle, 10 – 70 in from the outer face',
    lineOf('entrance_vestibule_1'), 1140);
  /* the bathroom's door: in a wall y 3450 – 3570, flush with its North face, 40 deep */
  show('an inner door: its leaf\'s middle, flush with the wall on its flush side',
    lineOf('door_hall_1_bathroom_5'), 3550);
  show('a window: no passage', lineOf('window_bathroom_7'), undefined);
  show('a gate: no passage (the garage ends at its wall)', lineOf('gate_garage_2'), undefined);
});

/* ================= WHAT IS DRAWN ================= */

const drawn = shapes.shapes(model.house);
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
  show('the EPS: its raw under the finish, insulation',
    partsOf('epsLeft').every(part => part.raw === 'insulation'), true);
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
  const y0 = zeros.get('entrance_vestibule_1')?.[1] ?? 0;
  const along = (id: string, material: string): Range | undefined => {
    const span = spanOf(partsOf(id).filter(part => part.material === material)
      .map(part => part.solid), 'y');
    return span && [span[0] - y0, span[1] - y0];
  };
  show('its leaf 600 – 1600', along('entrance_vestibule_1_leaf', 'graphite'), [600, 1600]);
  show('its handle 725 – 755: 140 into its leaf', along('entrance_vestibule_1_leaf', 'steel'),
    [725, 755]);
  show('the window\'s glass under 600', (along('entrance_vestibule_1_window', 'glass')?.[1] ?? 0)
    <= 600, true);
  show('the door itself: a shape with no parts, drawn by its leaf and its window',
    drawn['entrance_vestibule_1'], { parts: [], movers: [] });
});

story('An inner door: its frame and its leaf, the leaf on its hinge', () => {
  // prototype: house/shapes.js:217 (an inner door), 246 (its hinge)
  const door = drawn['door_vestibule_1_garage_2'];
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

story('Every look the library\'s', () => {
  // prototype: house/shapes.js:265 (each node its parts); test/house/assembly.js:124 (materials)
  const looks = Object.values(drawn).flatMap(node => node.parts.flatMap(part =>
    [part.material, part.cap, part.raw ?? part.material, ...Object.values(part.faces ?? {})]));
  show('every material, every cap, every raw, the roof\'s faces: in materials.json',
    [...new Set(looks)].filter(look => !known.has(look)), []);
});

told();
