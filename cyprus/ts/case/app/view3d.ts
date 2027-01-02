// ts/case/app/view3d.ts: the use cases of app/view3d, as the app uses it, without a canvas (the
// scene only): two blocks drawn (of one layer: welded, no line on the seam; of two: each face
// kept, a coat on one, off with its layer); a board in a run by the East wall (a turned node); the
// house drawn from its model in 3D; the panel switching layers, floors, the facade's finish,
// edges, a group of cabinets, a room picked; the menu's cameras; the kitchen's moving parts;
// the walk; what covers a room; the view closed.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/view3d.ts > ts/case/app/view3d.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { MeshStandardMaterial, Vector3 } from 'three';
import type { ViewMesh } from '../../api/app/view3d';
import type { Model3d, Model3dNode } from '../../api/library/shapes';
import { views3d as implemented } from '../../src/app/view3d';
import { hierarchy } from '../../src/core/hierarchy';
import { geometry } from '../../src/core/geometry';
import { houses } from '../../src/house/assembly';
import { houseShapes } from '../../src/house/shapes';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('app/view3d');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const views = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model)));
const SIGHT: { readonly fov: readonly [number, number]; readonly zoom: number;
  readonly wheel: number } = { fov: [40, 90], zoom: 30, wheel: 5 };
const WALK = { eye: 1600, low: 500, step: 300, head: 100, reach: 150, speed: 1400, turn: 90 };
/* the view's operations, each call noted; its camera as it is */
const { camera, ...operations } = views.create({ catalog,
  edges: { color: '#7d807b', opacity: 0.45 }, sight: SIGHT, walk: WALK });
const view = { ...covered(operations, 'view'), camera };

type Span = readonly [number, number];
/** a box's spans */
interface Spans { readonly x: Span; readonly y: Span; readonly h: Span }
/** a node of a model of boxes, of a layer, on the ground floor */
const node = (id: string, offset: readonly [number, number, number], layer: string,
  box: Spans, more: Partial<Model3dNode> = {}): Model3d => ({
  id, offset, turn: 0, data: { name: id, layer, floor: 'ground', lights: [], movers: [],
    parts: [{ form: 'solid', solid: geometry.solid.of(box), look: 'concrete' }], ...more } });
const site = (children: readonly Model3d[]): Model3d => ({ id: 'site', offset: [0, 0, 0],
  turn: 0, data: { name: 'site', parts: [], lights: [], movers: [] }, children });
const CUBE: Spans = { x: [0, 1000], y: [0, 1000], h: [0, 1000] };
/** the meshes of a layer and floor */
const of = (layer: string, floor: string): readonly ViewMesh[] =>
  view.meshes().filter(each => each.group.layer === layer && each.group.floor === floor);
/** a mesh's colour */
const colour = (mesh: ViewMesh): string => {
  const { material } = mesh.mesh;
  return Array.isArray(material) || !(material instanceof MeshStandardMaterial) ? ''
    : `#${material.color.getHexString()}`;
};
const allShown = (meshes: readonly ViewMesh[]): boolean =>
  meshes.length > 0 && meshes.every(each => each.mesh.visible);
const allHidden = (meshes: readonly ViewMesh[]): boolean =>
  meshes.length > 0 && meshes.every(each => !each.mesh.visible);

story('Two blocks side by side: of one layer welded; of two, each face kept; a coat', () => {
  // prototype: test/app/view3d.js:34 (two blocks); app/view3d.js:330 (show), 488 (draw)
  const same = hierarchy.create(site([node('one', [0, 0, 0], 'a', CUBE),
    node('two', [1000, 0, 0], 'a', CUBE)]));
  view.show(same, '');
  show('one layer: the faces between them gone (10 of 12)', view.count().pieces, 10);
  const finished: Model3d = node('two', [1000, 0, 0], 'b', CUBE, { parts: [{ form: 'solid',
    solid: geometry.solid.of(CUBE), look: 'insulation' }, { form: 'coat', layer: 'facade',
    look: 'graphite', face: { normal: [1, 0, 0], points: [[1000, 0, 0], [1000, 1000, 0],
      [1000, 1000, 1000], [1000, 0, 1000]] } }] });
  view.show(hierarchy.create(site([node('one', [0, 0, 0], 'a', CUBE), finished])), '');
  show('two layers: the faces between them kept, each a piece', view.count().pieces, 12);
  show('the coated block: its own look, the coat\'s on the face it covers',
    view.meshes().map(each => each.look.material).sort(), ['concrete', 'graphite', 'insulation']);
  view.visible(key => key !== 'facade');
  show('the facade off: the finished block raw all over', of('b', 'ground').map(colour),
    [catalog.material('insulation').color, catalog.material('insulation').color]);
  view.visible(() => true);
  show('the facade on: its finish again', of('b', 'ground').map(colour).sort(),
    [catalog.material('graphite').color, catalog.material('insulation').color].sort());
  show('the edges: none on the seam of one layer, its outline', view.lines().length > 0, true);
});

story('A turned node: a side of a carcass by the East wall, its zero at the wall', () => {
  // prototype: test/app/view3d.js:125 (a turned node); app/view3d.js:382 (its axes)
  const side: Model3d = { id: 'group', offset: [4000, 3000, 0], turn: 3,
    data: { name: 'group', parts: [], lights: [], movers: [] },
    children: [node('side', [100, -28, 0], 'boards', { x: [0, 18], y: [-550, 0], h: [0, 720] })] };
  view.show(hierarchy.create(site([side])), '');
  const mesh = view.meshes()[0]?.mesh;
  mesh?.geometry.computeBoundingBox();
  const box = mesh?.geometry.boundingBox;
  show('in the room\'s axes: x 3422 – 3972 from the East wall, y 2882 – 2900',
    box ? [box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z].map(Math.round)
      : [], [3422, 3972, 2882, 2900, 0, 720]);
});

story('The house drawn from its model in 3D; three\'s axes ours, in metres', () => {
  // prototype: test/app/view3d.js:133 (the house shown); app.js:231 (show the site)
  view.show(model3d, 'house');
  const count = view.count();
  show('every part drawn: pieces, meshes, lines; none left', [count.pieces > 1000,
    count.meshes > 30, count.lines > 30, count.skipped], [true, true, true, 0]);
  const blocks = of('blocks', 'ground');
  show('the ground\'s blocks: plastered, the tiles\' look on them where tiled',
    [blocks.some(each => each.look.material === 'plasterInside'),
      blocks.some(each => each.look.product?.startsWith('paradyz-') === true)], [true, true]);
  const roof = of('roofPlanes', 'attic').map(each => each.look.material);
  show('the roof\'s faces by their side: its tiles, its underside, its eaves',
    ['roofGraphite', 'plasterWhite', 'graphite'].every(look => roof.includes(look)), true);
  show('the windows: their frames and glass',
    ['frame', 'glass'].every(look => of('windows', 'ground')
      .some(each => each.look.material === look)), true);
  const first = blocks[0]?.mesh;
  const point = first?.localToWorld(new Vector3(12760, 440, 0));
  show('a point of the house in three: x East, y North, h up, in metres',
    point ? [point.x, point.y, point.z].map(value => Math.round(value * 1000)) : [],
    [12760, 440, 0]);
});

story('The panel switches layers, floors, the attic, the facade, the edges', () => {
  // prototype: test/app/view3d.js:160; app/view3d.js:656 (visible), 665 (edges)
  view.show(model3d, 'house');
  view.visible(key => key !== 'blocks');
  show('blocks off: the walls hidden, not the EPS', [allHidden(of('blocks', 'ground')),
    allShown(of('eps', 'ground'))], [true, true]);
  view.visible(key => key !== 'ground');
  show('the ground off: its walls, its EPS hidden, not the upper\'s',
    [allHidden(of('blocks', 'ground')), allHidden(of('eps', 'ground')),
      allShown(of('eps', 'upper'))], [true, true, true]);
  view.visible(key => key !== 'attic');
  show('the attic off: the roof, its windows hidden; the upper\'s walls shown',
    [allHidden(of('roofPlanes', 'attic')), allHidden(of('roofWindows', 'attic')),
      allShown(of('blocks', 'upper'))], [true, true, true]);
  view.visible(key => key !== 'facade');
  show('the facade off: the EPS raw', of('eps', 'ground').every(each =>
    colour(each) === catalog.material('insulation').color), true);
  view.visible(() => true);
  show('the facade on: the EPS finished', of('eps', 'ground').some(each =>
    colour(each) === catalog.material('graphite').color), true);
  view.edges(false, false);
  show('the edges off: no line shown', view.lines().some(each => each.lines.visible), false);
  view.edges(true, false);
  show('the edges on: lines shown, no joints', [view.lines().some(each =>
    each.lines.visible), view.lines().some(each => each.surface === undefined
    && each.lines.visible)],
  [true, false]);
  view.edges(true, true);
  const allOf = (layer: string): number => view.lines().filter(each => each.surface === undefined
    && each.lines.visible && each.group.layer === layer)
    .reduce((sum, each) => sum + each.lines.geometry.getAttribute('position').count / 2, 0);
  show('the joints on: each piece outlined, the boards and the chimney (its own node) too',
    [allOf('boards') > 0, allOf('chimney') > 0], [true, true]);
  show('the joints on: the surface\'s edges in their place, not both', view.lines().some(each =>
    !each.surface === undefined && each.lines.visible), false);
  view.edges(true, false);
  show('the joints off again: none of them shown', view.lines().some(each =>
    each.surface === undefined && each.lines.visible), false);
});

story('The menu\'s cameras: from the front, the garden, above; on a room', () => {
  // prototype: app/view3d.js:675 (view); app.js:129 (aim)
  view.show(model3d, '', { around: 'house' });
  view.view('front');
  const front = view.camera.position.x;
  view.view('garden');
  const garden = view.camera.position.x;
  view.view('above');
  show('the front from the West, the garden from the East, above from over it',
    [front < 0, garden > front, view.camera.position.z > 10], [true, true, true]);
  view.view('front', 'house/ground/kitchen_06');
  show('on the kitchen: nearer, from higher up', view.camera.position.z > 2, true);
});

story('The kitchen\'s moving parts: a door turns, a drawer slides, the door before the drawer',
  () => {
    // prototype: test/app/view3d.js:236; app/view3d.js:736 (toggle), 744 (toggleAll)
    view.show(model3d, 'house/ground/kitchen_06');
    const all = view.movers();
    const ending = (end: string) => all.find(each => each.key.endsWith(end));
    const door = ending('K25/cabinet_1/front#door');
    const behind = ending('K25/cabinet_1/drawer_1#drawer');
    const drawer = ending('K11/drawer_1#drawer');
    show('the fronts\' doors, the drawers, the appliances\' doors', [all.length > 10,
      door !== undefined, behind !== undefined, drawer !== undefined], [true, true, true, true]);
    if (!door || !behind || !drawer) return;
    show('a door: about h by its hinge\'s angle; a drawer: out by its runners\' length',
      ['travel' in door.mover ? door.mover.travel : 0,
        'distance' in drawer.mover ? drawer.mover.distance : 0], [110, 500]);
    const at = drawer.pivot.position.clone();
    view.toggle(drawer);
    show('a drawer opened: out by 500', [drawer.progress,
      Math.round(drawer.pivot.position.distanceTo(at))], [1, 500]);
    view.toggle(behind);
    show('a drawer behind a closed door: the door opens first, the drawer waits',
      [door.goal, behind.goal], [1, 0]);
    view.toggle(behind);
    show('then it slides out', behind.progress, 1);
    view.toggle(door, false);
    show('the door closed: what is behind it closes with it', [door.progress, behind.progress],
      [0, 0]);
    view.toggleAll(true);
    show('all opened', all.every(each => each.progress === 1), true);
    view.toggleAll(false);
    show('all closed: back where they were drawn', [all.every(each => each.progress === 0),
      Math.round(drawer.pivot.position.distanceTo(at))], [true, 0]);
    show('no canvas: no moving part under a point', view.moverAt(10, 10), undefined);
  });

story('A group of cabinets switched, a room picked: its furniture only', () => {
  // prototype: test/app/view3d.js:270; app/view3d.js:667 (room)
  view.show(model3d, 'house/ground/kitchen_06');
  const meshes = view.meshes();
  const island = 'house/ground/kitchen_06/g3';
  show('the kitchen\'s groups of cabinets', [...new Set(meshes.map(each =>
    each.group.cabinets ?? ''))].sort(), ['', 'house/ground/kitchen_06/g1',
    'house/ground/kitchen_06/g2', island]);
  view.visible(key => key !== island);
  show('the island off: its meshes hidden, the others shown', [allHidden(meshes.filter(each =>
    each.group.cabinets === island)), allShown(meshes.filter(each =>
    each.group.cabinets !== island))], [true, true]);
  view.visible(() => true);
  const kitchen = 'house/ground/kitchen_06';
  const furniture = meshes.filter(each => each.group.room === kitchen);
  view.room('house/upper/bathroom_15');
  show('another room picked: the kitchen\'s furniture hidden, the rest shown',
    [allHidden(furniture), allShown(meshes.filter(each => !each.group.room))], [true, true]);
  view.room(kitchen);
  const shownThere = allShown(furniture);
  view.room(undefined);
  show('the kitchen picked: its furniture; none picked: all', [shownThere, allShown(meshes)],
    [true, true]);
});

story('The walk: on the slab, not through a wall; a layer off lets one through', () => {
  // prototype: test/app/view3d.js:99 (the walk); app/view3d.js:948 (walk), 928 (stepTo)
  const room = hierarchy.create(site([
    node('slab', [0, 0, 0], 'slab', { x: [0, 4000], y: [0, 8000], h: [-200, 0] }),
    node('wall', [0, 4000, 0], 'blocks', { x: [0, 4000], y: [0, 120], h: [0, 2600] })]));
  view.show(room, '');
  view.view('above');
  show('the walk begun: walking, on the slab', [view.walk(true), view.walking(),
    view.walker()?.[2]], [true, true, 0]);
  const at = view.walker() ?? [0, 0, 0];
  show('a long move through the wall: not made', view.walkTo(at[0], 6000), false);
  show('a move short of it: made', view.walkTo(at[0], 3000), true);
  view.visible(key => key !== 'blocks');
  show('the blocks off: through the wall', view.walkTo(at[0], 6000), true);
  view.visible(() => true);
  show('the walk ended', [view.walk(false), view.walking(), view.walker()],
    [false, false, undefined]);
});

story('A room picked in 3D: what covers it from above is switched off', () => {
  // prototype: test/app/view3d.js:296; app/view3d.js:86 (coversOf)
  const floors = ['ground', 'upper', 'attic'];
  show('the kitchen (ground): the upper floor, the attic',
    [...views.coversOf(model3d, 'house/ground/kitchen_06', floors)].sort(), ['attic', 'upper']);
  show('the bathroom (upper): the attic',
    [...views.coversOf(model3d, 'house/upper/bathroom_15', floors)].sort(), ['attic']);
});

story('Without a canvas: resize and the sun do nothing; closed, nothing left', () => {
  // prototype: test/app/view3d.js:290; app/view3d.js:1012 (resize), 1023 (sun), 1042 (dispose)
  view.resize();
  view.sun({ az: 200, el: 40, k: 1, clouds: 0, night: false });
  view.dispose();
  show('no meshes, no lines', [view.meshes().length, view.lines().length], [0, 0]);
});

told();
