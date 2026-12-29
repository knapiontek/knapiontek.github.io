// ts/test/room/cabinets.parity.ts: room/cabinets against the prototype, on every room's cabinets:
// what the module builds of data/room/<room>.cabinets.json, then what the prototype's
// room/cabinets.js builds of its room/<room>.cabinets.json, each put as the prototype writes it:
// the layout (each component placed, each carcass, each group's depths and worktop), the pieces
// to cut, the fronts, the counts, the problems, and the tree (each node: where it is, its size,
// its boards as drawn (their board's solids: a box each), its product, how it moves). A front's
// and a front panel's finished faces left out (the module's its piece's, the prototype's none).
// A hood's chimney: the prototype's reaches the ceiling
// only once its room places it, so its height is left out, and the height of a group with a
// hood in it; it stands 2 mm over its zero, ours on it. The prototype is only read.
// Run: npx tsx ts/test/room/cabinets.parity.ts > ts/test/room/cabinets.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Geometry } from '../../api/core/geometry';
import type { TreeNode } from '../../api/core/hierarchy';
import type { ApplianceHeights, Catalogs } from '../../api/library/catalog';
import type {
  CabinetNode, Cabinets, CabinetsModule, Counts, Front, Piece, Placement
} from '../../api/room/cabinets';
import { show, story } from '../../show';

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/; JavaScript has no types, so
 *  they are seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { cabinets }: { readonly cabinets: CabinetsModule } =
  await import(new URL('room/cabinets.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);

/** what the prototype's modules give, as they give it */
interface PrototypeCabinets {
  readCabinets(id: string): Promise<unknown>;
  cabinetsOf(file: unknown, catalog: unknown): PrototypeBuilt;
}
interface PrototypeBuilt {
  readonly groups: readonly PrototypeNode[];
  readonly layout: readonly PrototypeRecord[];
  readonly problems: readonly { readonly text: string }[];
  readonly pieces: readonly PrototypeRecord[];
  readonly fronts: readonly PrototypeRecord[];
  readonly counts: PrototypeRecord;
}
interface PrototypeNode {
  readonly id: string;
  readonly ceiling?: boolean;
  readonly size?: readonly number[];
  readonly children?: readonly PrototypeNode[];
  readonly [field: string]: unknown;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const PROTO = new URL('proto/', ROOT);
const prototype: PrototypeCabinets = await import(new URL('room/cabinets.js', PROTO).href);
const prototypeLibrary: PrototypeCatalog = await import(new URL('library/catalog.js', PROTO).href);
const prototypeCatalog = await prototypeLibrary.openCatalog();
const catalog = await catalogs.open(new URL('data/library/', ROOT));

const ROOMS = [
  'bathroom_5', 'bathroom_7', 'bedroom_6', 'room_356', 'wardrobe_3', 'wardrobe_4', 'wardrobe_8'
];
const CEILING = 2600;

/* ================= THE PROTOTYPE'S VALUES, AS PLAIN DATA ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** a value as plain data: numbers to a thousandth, what is not given (null, NaN, an empty list)
    left out, an object's fields in the order of their keys */
function plain(value: unknown): unknown {
  if (typeof value === 'number') return Number.isNaN(value) ? undefined
    : Math.round(value * 1000) / 1000;
  if (Array.isArray(value)) return value.map(plain);
  if (!isRecord(value)) return value ?? undefined;
  const entries = Object.keys(value).sort()
    .map((key): [string, unknown] => [key, plain(value[key])])
    .filter(([, field]) => field !== undefined && !(Array.isArray(field) && field.length === 0));
  return Object.fromEntries(entries);
}

const six = (box: Box): number[] => [...box.x, ...box.y, ...box.h];

/** an appliance's heights as the prototype's fit */
const fitOf = (heights: ApplianceHeights): unknown => ({
  feet: heights.feetHeight, bodyH0: heights.body[0], bodyH1: heights.body[1],
  fasciaH0: heights.fascia?.[0], fasciaH1: heights.fascia?.[1],
  doorH0: heights.door?.[0], doorH1: heights.door?.[1]
});

/** a component as the prototype's item */
const itemOf = (item: Placement): unknown => ({
  index: item.index, group: item.group, column: item.column, span: item.span,
  height: item.h[1] - item.h[0], type: item.type, tags: item.tags, carcass: item.carcass ?? '',
  handle: item.handle ?? '', hinge: item.hinge ?? '', gaps: item.gaps, note: item.note ?? '',
  x0: item.x[0], x1: item.x[1], h0: item.h[0], h1: item.h[1],
  fit: item.appliance ? fitOf(item.appliance) : undefined,
  space: item.clear ? { bottom: item.clear.bottom, top: item.clear.top } : undefined
});

/** a prototype's item, what is compared of it */
const theirItem = (item: unknown): unknown => {
  if (!isRecord(item)) return item;
  const { unknownTags: _unknown, ...rest } = item;
  return rest;
};

/** a piece as the prototype's */
const pieceOf = (piece: Piece): unknown => ({
  id: piece.kind, name: piece.name, use: piece.use ?? '', material: piece.board ?? '',
  a: piece.size[0], b: piece.size[1], box: six(piece.box), group: piece.group,
  carcass: piece.carcass ?? '', place: piece.place, item: piece.component?.index,
  edges: piece.edges.map(edge => ({ ...edge, along: edge.along === 0 ? 'a' : 'b' })),
  lacquer: piece.lacquer ? { long: piece.lacquer.long, short: piece.lacquer.short } : undefined,
  lacqueredSides: piece.lacquer?.sides, factoryEdges: piece.factoryEdges, hand: piece.hand ?? '',
  holes: piece.holes.map(hole => ({
    kind: hole.purpose, diameter: hole.diameter, depth: hole.depth, x: hole.on[0], y: hole.on[1],
    at: hole.at, axis: hole.axis, from: hole.inEdge ? 'bottom' : undefined
  })),
  holeFrom: piece.holesFrom,
  cutouts: piece.cutouts.map(cut => ({
    kind: cut.purpose, width: cut.size[0], depth: cut.size[1], x: cut.on[0], y: cut.on[1],
    round: cut.round ? true : undefined
  })),
  inner: piece.inner ? 1 : undefined
});
const theirPiece = (piece: unknown): unknown => {
  if (!isRecord(piece)) return piece;
  const { item, front: _front, column: _column, ...rest } = piece;
  return { ...rest, item: isRecord(item) ? item.index : undefined };
};

/** a front as the prototype's */
const frontOf = (front: Front): unknown => ({
  item: front.component.index, group: front.group, carcass: front.carcass ?? '',
  x0: front.x[0], x1: front.x[1], h0: front.h[0], h1: front.h[1],
  width: front.x[1] - front.x[0], height: front.h[1] - front.h[0], opening: front.opening,
  open: front.open, hand: front.hand ?? '', hinges: front.hinges, bumpers: front.bumpers,
  drawer: front.drawer ? {
    system: front.drawer.system, bins: front.drawer.bins, inner: front.drawer.inner,
    runnerLength: front.drawer.board?.runnerLength, boxWidth: front.drawer.board?.width,
    boxHeight: front.drawer.board?.height
  } : undefined,
  doorDrawers: front.doorDrawers ? {
    count: front.doorDrawers.count, runnerLength: front.doorDrawers.runnerLength,
    boxWidth: front.doorDrawers.width, boxHeight: front.doorDrawers.height
  } : undefined
});
const theirFront = (front: unknown): unknown =>
  (isRecord(front) && isRecord(front.item) ? { ...front, item: front.item.index } : front);

/** the counts the prototype has that ours have, under their names there */
const countsOf = (counts: Counts): unknown => ({
  carcasses: counts.carcasses, hangers: counts.hungCarcasses, drawersD: counts.drawers.drawer,
  drawersM: counts.drawers.drawerM, boardDrawers: counts.drawers.board,
  innerDrawers: counts.innerDrawers, doorDrawers: counts.doorDrawers,
  shelvesAdjustable: counts.adjustableShelves, pullOutShelves: counts.pullOutShelves,
  shelfPins: counts.shelfPins, wallBrackets: counts.wallBrackets, jointLength: counts.jointLength,
  plasterUD: counts.udProfileLength, plasterCD: counts.cdProfileLength,
  plasterEdge: counts.plasterEdgeLength,
  fittings: Object.fromEntries(Object.entries(counts.placed)
    .map(([role, count]) => [role === 'fridgeFreezer' ? 'fridge' : role, count])),
  type: counts.types, tag: counts.tags
});
const theirCounts = (counts: PrototypeRecord): unknown => {
  const keep = ['carcasses', 'hangers', 'drawersD', 'drawersM', 'boardDrawers', 'innerDrawers',
    'doorDrawers', 'shelvesAdjustable', 'pullOutShelves', 'shelfPins', 'wallBrackets',
    'jointLength', 'plasterUD', 'plasterCD', 'plasterEdge', 'fittings', 'type', 'tag'];
  return Object.fromEntries(keep.map(key => [key, counts[key]]));
};

/** a group's layout as the prototype's */
const layoutOf = (built: Cabinets): unknown[] => built.layout.groups.map(group => ({
  group: group.group, name: group.name, widths: group.columns.map(([x0, x1]) => x1 - x0),
  columnX: [...group.columns.map(([x0]) => x0), group.columns[group.columns.length - 1]?.[1] ?? 0],
  length: group.columns[group.columns.length - 1]?.[1] ?? 0, island: group.island,
  geometry: { ...group.depths, carcassDepth: group.depths.carcassFront - group.depths.carcassBack },
  worktop: group.worktop ? {
    y0: group.worktop.fromWall[0], y1: group.worktop.fromWall[1],
    depth: group.worktop.fromWall[1] - group.worktop.fromWall[0], h0: group.worktop.h[0],
    h1: group.worktop.h[1], use: group.worktop.use
  } : undefined,
  items: group.components.map(itemOf),
  carcasses: group.carcasses.map(carcass => ({
    name: carcass.name, group: carcass.group, column: carcass.column, span: carcass.span,
    x0: carcass.x[0], x1: carcass.x[1], h0: carcass.h[0], h1: carcass.h[1],
    boxes: carcass.modules.map(item => item.index),
      members: carcass.members.map(item => item.index),
    floor: carcass.onPlinth, base: carcass.kind === 'base', hung: carcass.hung, kind: carcass.kind,
    flags: carcass.flags, grille: carcass.grille
  }))
}));
const theirLayout = (group: PrototypeRecord): unknown => {
  const indices = (list: unknown): unknown =>
    (Array.isArray(list) ? list.map(item => (isRecord(item) ? item.index : item)) : list);
  const { items, carcasses, ...rest } = group;
  return {
    ...rest,
    items: Array.isArray(items) ? items.map(theirItem) : items,
    carcasses: Array.isArray(carcasses) ? carcasses.map(carcass => {
      if (!isRecord(carcass)) return carcass;
      const { legs: _legs, boxes, members, ...own } = carcass;
      return { ...own, boxes: indices(boxes), members: indices(members) };
    }) : carcasses
  };
};

/** a node as the prototype's, with its path; its children after it */
function nodesOf(node: TreeNode<CabinetNode>, path: string): unknown[] {
  const extent = node.extent;
  const data = node.data;
  /* the fridge-freezer: its role's name here, 'fridge' there */
  const id = node.id === 'fridgeFreezer' ? 'fridge' : node.id;
  const here = path ? `${path}/${id}` : id;
  const kind = data.kind === 'group' ? 'cabinetGroup' : data.kind;
  const hood = data.product !== undefined && data.shape !== undefined && kind === 'product'
    && node.id === 'hood';
  const size = extent ? [extent.x[1] - extent.x[0], extent.y[0] - extent.y[1],
    hood ? undefined : extent.h[1] - extent.h[0]] : undefined;
  /* a front's, a front panel's finished faces: the module's its piece's, the prototype's none */
  const unbanded = kind === 'front' || kind === 'frontPanel';
  const parts = data.parts.flatMap((part): unknown[] => {
    if (part.form === 'board') {
      return part.solids.map(each => {
        const box = geometry.solid.bounds(each.solid);
        const look = typeof each.look === 'object' && 'board' in each.look ? each.look
          : undefined;
        return {
          form: 'box', box: box ? six(box) : [], product: part.board,
          layer: part.layer === data.layer ? undefined : part.layer, grain: part.grain,
          banded: unbanded ? undefined : look?.finished
        };
      });
    }
    if (part.form === 'box') {
      return [{ ...part, box: six(part.box), layer: part.layer === data.layer ? undefined
        : part.layer }];
    }
    return [part];
  });
  const movers = data.movers.map(mover => ('direction' in mover ? {
    id: mover.id, pivot: [0, 0, 0], axis: [0, 1, 0], sign: -1, travel: mover.distance,
    slide: true, behind: mover.after
  } : mover));
  const own = {
    path: here, name: data.name, type: kind, offset: node.offset,
    size: kind === 'cabinetGroup' && hasHood(node) && size ? [size[0], size[1], undefined] : size,
    layer: data.layer,
    product: data.product?.key, movers, mover: data.moves, parts
  };
  return [own, ...(node.children ?? []).flatMap(child => nodesOf(child, here))];
}
/** whether a hood is under a node: its chimney up to the ceiling */
const hasHood = (node: TreeNode<CabinetNode>): boolean =>
  (node.children ?? []).some(child => child.id === 'hood' || hasHood(child));
const theirHood = (node: PrototypeNode): boolean =>
  (node.children ?? []).some(child => child.ceiling === true || theirHood(child));

function theirNodes(node: PrototypeNode, path: string): unknown[] {
  const here = path ? `${path}/${node.id}` : node.id;
  const {
    id: _id, children, chosen: _chosen, options: _options, ceiling, size, ...rest
  } = node;
  const parts = Array.isArray(rest.parts) ? rest.parts.map(part => {
    if (!isRecord(part)) return part;
    const { banded, ...other } = part;
    return { ...other, banded: Array.isArray(banded) ? banded : undefined };
  }) : undefined;
  /* the prototype's hood stands 2 mm over its zero; ours on it */
  const offset = ceiling && Array.isArray(rest.offset)
    ? rest.offset.map((value, k) => (k === 2 && typeof value === 'number' ? value + 2 : value))
    : rest.offset;
  const own = {
    ...rest, offset, path: here, parts,
    size: (ceiling || (rest.type === 'cabinetGroup' && theirHood(node))) && size
      ? [size[0], size[1], undefined] : size
  };
  return [own, ...(children ?? []).flatMap(child => theirNodes(child, here))];
}

/* ================= THE COMPARISON ================= */

/** two lists item by item: how many; each that differs, the first few of them shown */
function compare(what: string, ours: readonly unknown[], theirs: readonly unknown[]): void {
  show(`${what}: as many`, ours.length, theirs.length);
  const apart: string[] = [];
  ours.forEach((item, i) => {
    const mine = JSON.stringify(plain(item));
    const their = JSON.stringify(plain(theirs[i]));
    if (mine === their) return;
    apart.push(String(i));
    if (apart.length <= 3) {
      show(`${what} ${i}`, plain(item), plain(theirs[i]));
    }
  });
  show(`${what}: those apart`, apart, []);
}

for (const room of ROOMS) {
  const design = await cabinets.read(new URL(`data/room/${room}.cabinets.json`, ROOT));
  const ours = cabinets.assemble(design, catalog, CEILING);
  const theirs = prototype.cabinetsOf(await prototype.readCabinets(room), prototypeCatalog);
  story(`${room}`, () => {
    compare('groups laid out', layoutOf(ours), theirs.layout.map(theirLayout));
    compare('pieces', ours.making.pieces.map(pieceOf), theirs.pieces.map(theirPiece));
    compare('fronts', ours.making.fronts.map(frontOf), theirs.fronts.map(theirFront));
    show('counts', plain(countsOf(ours.making.counts)), plain(theirCounts(theirs.counts)));
    show('issues', ours.issues.map(issue => issue.text),
      theirs.problems.map(problem => problem.text));
    compare('nodes', ours.model.flatMap(node => nodesOf(node, '')),
      theirs.groups.flatMap(node => theirNodes(node, '')));
  });
}
