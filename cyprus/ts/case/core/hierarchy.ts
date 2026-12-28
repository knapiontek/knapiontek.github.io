// ts/case/core/hierarchy.ts: the use cases of core/hierarchy, as the house, the rooms and the
// views will ask it. Each story tells what happens in the house; each line what the call gives.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/hierarchy.ts > ts/case/core/hierarchy.out
// The house's unit: 1 = 1 mm.

import type { Box, Frame, Vec3 } from '../../api/core/geometry';
import type { Node, TreeNode } from '../../api/core/hierarchy';
import { geometry } from '../../src/core/geometry';
import { hierarchy } from '../../src/core/hierarchy';
import { covered, show, story, thrown, told } from '../../show';

console.log('core/hierarchy');

/* ================= THE HOUSE, AS ITS MODEL GIVES IT ================= */

/** what the house knows of a node: the hierarchy keeps it and gives it back */
interface Thing {
  readonly name: string;
  readonly type: string;
  readonly layer?: string;
  readonly floor?: string;
  /** the fittings' metal, for all under it */
  readonly metal?: string;
}

const cabinets: TreeNode<Thing> = {
  id: 'cabinets', offset: [3200, 1500, 0], turn: 1,
  extent: { x: [0, 1800], y: [-560, 0], h: [0, 900] },
  data: { name: 'Kitchen cabinets', type: 'cabinetGroup', layer: 'furniture' }
};
/* the tiles' node: its faces give its shape, it has no box of its own */
const tiles: TreeNode<Thing> = {
  id: 'tiles', offset: [0, 0, 0], turn: 0,
  data: { name: 'Wall tiles', type: 'tiles', layer: 'tiles' }
};
const room: TreeNode<Thing> = {
  id: 'room_356', offset: [1000, 2000, 0], turn: 0,
  extent: { x: [0, 4000], y: [0, 3000], h: [0, 2600] },
  data: { name: 'Kitchen', type: 'room', metal: 'brass' }, children: [cabinets, tiles]
};
const bedroom: TreeNode<Thing> = {
  id: 'bedroom_6', offset: [1000, 2000, 0], turn: 0,
  extent: { x: [0, 4000], y: [0, 3500], h: [0, 2400] },
  data: { name: 'Bedroom', type: 'room' }
};
const ground: TreeNode<Thing> = {
  id: 'ground', offset: [0, 0, 200], turn: 0,
  extent: { x: [0, 12000], y: [0, 10000], h: [0, 2800] },
  data: { name: 'Ground floor', type: 'floor', floor: 'ground', layer: 'walls' }, children: [room]
};
const upper: TreeNode<Thing> = {
  id: 'upper', offset: [0, 0, 3000], turn: 0,
  extent: { x: [0, 12000], y: [0, 10000], h: [0, 2400] },
  data: { name: 'Upper floor', type: 'floor', floor: 'upper', layer: 'walls' }, children: [bedroom]
};
const house: TreeNode<Thing> = {
  id: 'house', offset: [5000, 8000, 0], turn: 0,
  extent: { x: [0, 12000], y: [0, 10000], h: [0, 9000] },
  data: { name: 'House', type: 'house' }, children: [ground, upper]
};
const site: TreeNode<Thing> = {
  id: 'site', offset: [0, 0, 0], turn: 0, extent: { x: [0, 30000], y: [0, 40000], h: [0, 1] },
  data: { name: 'Site', type: 'site' }, children: [house]
};

/* the module and the tree, each call noted: the last line says whether every operation is told */
const hierarchies = covered(hierarchy);
const tree = covered(hierarchies.create(site), 'tree');

/** a node by its path, or the story stops */
function at(path: string): Node<Thing> {
  const node = tree.find(path);
  if (!node) throw new Error(`no node ${path}`);
  return node;
}

/* ================= STORIES ================= */

story('The house\'s tree made from its model', () => {
  // prototype: house/assembly.js:43, 61 (createHierarchy); app/app.js:141 (SITE.node);
  //   app/view2d.js:45, 47 (H.node)
  show('its root: the site, its path empty', [tree.root.id, tree.root.path], ['site', '']);
  show('the kitchen by its path', at('house/ground/room_356').data.name, 'Kitchen');
  show('no node there', tree.find('house/attic'), undefined);
});

story('The house\'s floors: its children', () => {
  // prototype: house/assembly.js:150 (H.node('house').children); app/app.js:121; app/view2d.js:72
  const floors = tree.children(at('house')).map(node => node.id);
  show('in the order of the model', floors, ['ground', 'upper']);
});

story('Where the kitchen is in the site', () => {
  // prototype: app/view2d.js:51 (place, turnOf); house/assembly.js:77; house/shapes.js:37, 46
  const kitchen = at('house/ground/room_356');
  show('its frame: the site, the house, the floor, its own', tree.frame(kitchen), {
    offset: [6000, 10000, 200], turn: 0
  });
  const box: Box = { x: [6000, 10000], y: [10000, 13000], h: [200, 2800] };
  show('its box in the site', tree.box(kitchen), box);
});

story('The kitchen cabinets, turned, in the site', () => {
  // prototype: app/view2d.js:48, 70, 196, 206 (H.box); app/view3d.js:89, 95
  const group = at('house/ground/room_356/cabinets');
  show('their frame: turned a quarter', tree.frame(group), { offset: [9200, 11500, 200], turn: 1 });
  show('their box: 560 along x now', tree.box(group), {
    x: [9200, 9760], y: [11500, 13300], h: [200, 1100]
  });
});

story('A point of the cabinets in the site, and the cabinets in the room\'s axes', () => {
  // prototype: app/view2d.js:56 (toRoot); room/assembly.js:204 (fromRoot);
  //   app/view3d.js:382, 410 (a node's frame in another's)
  const group = at('house/ground/room_356/cabinets'), kitchen = at('house/ground/room_356');
  /* the first carcass's front-left corner, in the group's axes */
  const corner: Vec3 = [0, -560, 0];

  const inSite = geometry.frame.place(tree.frame(group), corner);
  show('the corner in the site', inSite, [9760, 11500, 200]);
  const roomAxes = geometry.frame.inverse(tree.frame(kitchen));
  const inRoom: Frame = geometry.frame.compose(roomAxes, tree.frame(group));
  show('the cabinets in the room\'s axes: as the scene has them', inRoom, {
    offset: [3200, 1500, 0], turn: 1
  });
});

story('Which floor the cabinets are on, and whether they are in the house', () => {
  // prototype: app/view2d.js:53, 57 (chain includes); house/shapes.js:42 (inside)
  const group = at('house/ground/room_356/cabinets');
  const chain = tree.chain(group);
  const ids = chain.map(node => node.id);
  show('their chain', ids, ['site', 'house', 'ground', 'room_356', 'cabinets']);
  show('in the house', chain.includes(at('house')), true);
  const floor = chain.find(node => node.data.type === 'floor');
  show('their floor: the floor node in it', floor?.id, 'ground');
});

story('Up from a door to its floor', () => {
  // prototype: house/docs.js:78, 79 (parent up to the house); app/view3d.js:349, 374, 376
  const group = at('house/ground/room_356/cabinets');
  show('the cabinets\' parent: the kitchen', tree.parent(group)?.id, 'room_356');
  show('the site has none', tree.parent(tree.root), undefined);
});

story('What a node takes from those above it', () => {
  // prototype: app/view3d.js:89, 93, 94, 386 (H.floor, H.layer); app/view3d.js:647 (setting metal)
  const group = at('house/ground/room_356/cabinets'), bedroomNode = at('house/upper/bedroom_6');
  show('the cabinets\' layer: their own', tree.inherit(group, data => data.layer), 'furniture');
  show('their floor: the ground floor\'s', tree.inherit(group, data => data.floor), 'ground');
  show('their metal: the kitchen\'s', tree.inherit(group, data => data.metal), 'brass');
  const bedroomMetal = tree.inherit(bedroomNode, data => data.metal);
  show('the bedroom\'s metal: nobody gives one', bedroomMetal, undefined);
});

story('Every node, each before its children: the rooms of the house', () => {
  // prototype: app/view2d.js:53, 67 (H.walk); house/docs.js:76; house/assembly.js:46, 84, 135
  const all = tree.nodes();
  show('all of them', all.length, 8);
  show('the site first', all[0]?.id, 'site');
  const rooms = all.filter(node => node.data.type === 'room').map(node => node.path);
  show('the rooms', rooms, ['house/ground/room_356', 'house/upper/bedroom_6']);
});

story('A node with no box of its own', () => {
  // prototype: house/assembly.js:135 (n.parts: the box from its parts, elsewhere)
  show('the tiles: no box here', tree.box(at('house/ground/room_356/tiles')), undefined);
});

story('What is wrong throws', () => {
  // prototype: core/hierarchy.js:143 checks (there: listed on the Test page); app/app.js:144
  const bad: TreeNode<Thing> = { ...room, children: [{ ...tiles, id: 'wall tiles' }] };
  const twice: TreeNode<Thing> = { ...room, children: [tiles, tiles] };
  const other = hierarchies.create(site);
  const stranger = other.find('house');
  show('an id with a space', thrown(() => hierarchies.create(bad)), 'throws');
  show('two children of one id', thrown(() => hierarchies.create(twice)), 'throws');
  show('a node of another tree', thrown(() => stranger && tree.frame(stranger)), 'throws');
});

told();
