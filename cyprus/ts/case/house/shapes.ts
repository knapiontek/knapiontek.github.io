// ts/case/house/shapes.ts: the use cases of house/shapes, as house/assembly asks it: where a
// passage's leaf stands across its wall (its door line: the rooms on its two sides end there),
// on the house's own openings (data/house/model.json): a glass door, an entrance door, an
// inner door; a window and a gate are no passage.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/shapes.ts > ts/case/house/shapes.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Vec3 } from '../../api/core/geometry';
import type { ModelNode, Opening } from '../../api/house/assembly';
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

told();
