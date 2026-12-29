// ts/test/room/cabinets.record.ts: room/cabinets against its record (cabinets.record.json, made
// when it agreed with the prototype's proto/room/cabinets.js), on every room's cabinets
// (data/room/<room>.cabinets.json), each put as plain data: the layout (each component placed,
// each carcass, each group's depths and worktop), the pieces to cut, the fronts, the counts, the
// issues, and the tree (each node: where it is, its size, its boards as drawn (their board's
// solids: a box each), its product, how it moves).
// Run: npx tsx ts/test/room/cabinets.record.ts > ts/test/room/cabinets.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Geometry } from '../../api/core/geometry';
import type { TreeNode } from '../../api/core/hierarchy';
import type { ApplianceHeights, Catalogs } from '../../api/library/catalog';
import type {
  CabinetNode, Cabinets, CabinetsModule, Counts, Front, Piece, Placement
} from '../../api/room/cabinets';
import { story } from '../../show';
import { record } from '../record';

/** a value read: its fields */
type Fields = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/; JavaScript has no types, so
 *  they are seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { cabinets }: { readonly cabinets: CabinetsModule } =
  await import(new URL('room/cabinets.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);

const rec = await record(import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const catalog = await catalogs.open(new URL('data/library/', ROOT));

const ROOMS = [
  'bathroom_5', 'bathroom_7', 'bedroom_6', 'room_356', 'wardrobe_3', 'wardrobe_4', 'wardrobe_8'
];
const CEILING = 2600;

/* ================= THE VALUES, AS PLAIN DATA ================= */

function isRecord(value: unknown): value is Fields {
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
/* ================= THE COMPARISON ================= */

for (const room of ROOMS) {
  const design = await cabinets.read(new URL(`data/room/${room}.cabinets.json`, ROOT));
  const ours = cabinets.assemble(design, catalog, CEILING);
  story(`${room}`, () => {
    rec.check(`${room}: groups laid out`, plain(layoutOf(ours)));
    rec.check(`${room}: pieces`, plain(ours.making.pieces.map(pieceOf)));
    rec.check(`${room}: fronts`, plain(ours.making.fronts.map(frontOf)));
    rec.check(`${room}: counts`, plain(countsOf(ours.making.counts)));
    rec.check(`${room}: issues`, ours.issues.map(issue => issue.text));
    rec.check(`${room}: nodes`, plain(ours.model.flatMap(node => nodesOf(node, ''))));
  });
}

await rec.done();
