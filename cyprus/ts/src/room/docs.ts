// ts/src/room/docs.ts: room/docs, implemented. Its contract: api/room/docs.d.ts.
//
// In sections: the blocks; a front's name; the rows; the products; the module.

import type { Vec2 } from '../../api/core/geometry.js';
import type { NodeIn } from '../../api/core/hierarchy.js';
import type { RoomNode } from '../../api/room/assembly.js';
import type { Edge, Front, Piece, PieceKind, Use } from '../../api/room/cabinets.js';
import type { CutBlock, CutRow, RoomDocs, Used } from '../../api/room/docs.js';

/* ================= THE BLOCKS ================= */

/** a block of its own for these kinds of piece, its code; in this order */
const BY_KIND: readonly (readonly [string, string, readonly PieceKind[]])[] = [
  ['fronts', 'FR', ['front']],
  ['strips', 'LI', ['strip']],
  ['plinths', 'CO', ['plinth']],
  ['frontPanels', 'PA', ['frontPanel', 'islandBackPanel']],
  ['wallPanels', 'PS', ['wallPanel']]
];
/** after the boards' blocks */
const BY_KIND_LAST: readonly (readonly [string, string, readonly PieceKind[]])[] = [
  ['worktops', 'BL', ['worktop']],
  ['endPanels', 'PK', ['endPanel']],
  ['plaster', 'GK', ['plasterboard']]
];
const KINDS_OWN: readonly PieceKind[] = [...BY_KIND, ...BY_KIND_LAST].flatMap(each => each[2]);
/** every other piece by its board: the block named by the first of these uses its board has,
    its code */
const BY_USE: readonly (readonly [Use, string])[] =
  [['carcass', 'KO'], ['drawerBox', 'SZ'], ['backPanel', 'PL'], ['hobPanel', 'PP']];

/* ================= A FRONT'S NAME: WHAT IT DOES ================= */

function frontName(front: Front | undefined): string {
  if (front === undefined) return 'front';
  if (front.opening === 'fixed') return 'dummy front';
  if (front.opening === 'fridge' || front.opening === 'dishwasher') {
    return 'front on an appliance door';
  }
  if (front.opening === 'drawer') return front.drawer?.bins ? 'drawer, bins' : 'drawer';
  return front.doorDrawers ? 'door, drawers behind it' : 'door';
}

/* ================= THE ROWS ================= */

/** to 0.001 m² or m */
const thousandths = (value: number): number => Math.round(value * 1000) / 1000;
/** the longer side first, its edges turned with it */
function longFirst(size: Vec2, edges: readonly Edge[]): { size: Vec2; edges: readonly Edge[] } {
  if (size[0] >= size[1]) return { size, edges };
  return { size: [size[1], size[0]], edges: edges.map(edge => ({ ...edge,
    along: edge.along === 0 ? 1 : 0 })) };
}

/** a piece as the cut list has it: its name, its size and edges */
interface Cut {
  readonly piece: Piece;
  readonly name: string;
  readonly size: Vec2;
  readonly edges: readonly Edge[];
}

/** the same pieces together, a row each: by name, the longest first */
function rowsOf(cuts: readonly Cut[]): readonly CutRow[] {
  const rows = new Map<string, { first: Cut; count: number; where: Map<string, number>;
    cutouts: Map<string, Piece['cutouts'][number]> }>();
  for (const cut of cuts) {
    const { piece } = cut;
    const key = JSON.stringify([cut.name, piece.board ?? '', cut.size, cut.edges,
      piece.lacquer ?? '']);
    const row = rows.get(key) ?? { first: cut, count: 0, where: new Map(), cutouts: new Map() };
    row.count++;
    const at = piece.carcass ?? piece.place;
    row.where.set(at, (row.where.get(at) ?? 0) + 1);
    for (const cutout of piece.cutouts) row.cutouts.set(JSON.stringify(cutout), cutout);
    rows.set(key, row);
  }
  return [...rows.values()].map(({ first, count, where, cutouts }): CutRow => {
    const [a, b] = first.size;
    const banding = first.edges.reduce((sum, edge) => sum + edge.length, 0);
    return {
      name: first.name, ...(first.piece.board ? { board: first.piece.board } : {}),
      size: first.size, edges: first.edges,
      ...(first.piece.lacquer ? { lacquer: first.piece.lacquer } : {}), count,
      where: [...where].map(([at, times]) => (times > 1 ? `${at} ×${times}` : at)),
      cutouts: [...cutouts.values()], area: thousandths(a * b * count / 1e6),
      banding: thousandths(banding * count / 1000), cutting: thousandths((a + b) * count / 1000)
    };
  }).sort((first, second) => first.name.localeCompare(second.name)
    || second.size[0] - first.size[0] || second.size[1] - first.size[1]);
}

function blockOf(id: string, code: string, rows: readonly CutRow[]): CutBlock {
  const boards = [...new Set(rows.map(row => row.board))];
  const [board] = boards;
  const sum = (of: (row: CutRow) => number): number =>
    thousandths(rows.reduce((total, row) => total + of(row), 0));
  return { id, ...(boards.length === 1 && board !== undefined ? { board } : {}), code, rows,
    count: sum(row => row.count), area: sum(row => row.area), banding: sum(row => row.banding),
    cutting: sum(row => row.cutting) };
}

function cutList(pieces: readonly Piece[], fronts: readonly Front[]): readonly CutBlock[] {
  const frontOf = (piece: Piece): Front | undefined => fronts.find(front =>
    piece.component !== undefined && front.component.index === piece.component.index
    && front.group === piece.group);
  const cut = (piece: Piece): Cut => (piece.kind === 'front'
    ? { piece, name: frontName(frontOf(piece)), size: piece.size, edges: piece.edges }
    : { piece, name: piece.name, ...longFirst(piece.size, piece.edges) });
  const own = (list: typeof BY_KIND): readonly CutBlock[] => list.flatMap(([id, code, kinds]) => {
    const mine = pieces.filter(piece => kinds.includes(piece.kind));
    return mine.length ? [blockOf(id, code, rowsOf(mine.map(cut)))] : [];
  });
  /* every other piece by its board, a block named by the first use of that board */
  const rest = pieces.filter(piece => !KINDS_OWN.includes(piece.kind));
  const boards = [...new Set(rest.map(piece => piece.board))];
  const byBoard = boards.map(board => {
    const mine = rest.filter(piece => piece.board === board);
    const uses = mine.flatMap(piece => (piece.use ? [piece.use] : []));
    const [id, code] = BY_USE.find(([use]) => uses.includes(use)) ?? [uses[0] ?? 'other', 'XX'];
    return { order: BY_USE.findIndex(([use]) => use === id), block: blockOf(id, code,
      rowsOf(mine.map(cut))) };
  }).sort((first, second) => first.order - second.order).map(each => each.block);
  return [...own(BY_KIND), ...byBoard, ...own(BY_KIND_LAST)];
}

/* ================= THE PRODUCTS ================= */

function productsOf(nodes: readonly NodeIn<RoomNode>[]): readonly Used[] {
  const found = new Map<string, string[]>();
  const walk = (node: NodeIn<RoomNode>, above: string): void => {
    const path = above ? `${above}/${node.id}` : node.id;
    const { data } = node;
    const product = data.kind === 'fixture' ? data.product
      : 'movers' in data ? data.product : undefined;
    if (product !== undefined) found.set(product.key, [...found.get(product.key) ?? [], path]);
    for (const child of node.children ?? []) walk(child, path);
  };
  for (const node of nodes) walk(node, '');
  return [...found].sort(([first], [second]) => first.localeCompare(second))
    .map(([product, where]) => ({ product, count: where.length, where }));
}

/* ================= THE MODULE ================= */

export const roomDocs: RoomDocs = {
  cutList: room => (room.cabinets ? cutList(room.cabinets.making.pieces,
    room.cabinets.making.fronts) : []),
  products: room => productsOf(room.nodes)
};
