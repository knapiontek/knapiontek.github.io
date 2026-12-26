// ts/test/room/tiles.parity.ts: room/tiles against the prototype's room/tiles.js, on rooms
// written here: each surface (its id, name, tiling, plane, its areas), each outline, the tiles
// laid on it in each pattern and both ways (every piece, the count), the cuts at its edges;
// what the module gives, then what the prototype gives (its u, v: a surface's x, y). A cut
// piece's outline the same to a mm: the prototype puts a crossing within 1 of a corner on the
// corner, core/geometry where it is. The prototype is only read.
// Run: npx tsx ts/test/room/tiles.parity.ts > ts/test/room/tiles.parity.out

/// <reference types="node" />
import type { Box, Rect, Vec2 } from '../../api/core/geometry';
import type { TileModule } from '../../api/library/catalog';
import type { Pattern, Surface, TiledRoom, Tiles } from '../../api/room/tiles';
import { show, story } from '../../show';

/** the module as the browser runs it: js/, compiled from src/; JavaScript has no types, so it
 *  is seen through its contract */
const COMPILED = new URL('../../../js/room/tiles.js', import.meta.url).href;
const { tiles }: { readonly tiles: Tiles } = await import(COMPILED);

/** the prototype's rectangle [u0, u1, v0, v1], box [x0, x1, y0, y1, h0, h1], point [u, v] */
type PrototypeRect = readonly [number, number, number, number];
type PrototypeBox = readonly [number, number, number, number, number, number];
/** a surface as the prototype gives it */
interface PrototypeSurface {
  readonly id: string;
  readonly name: string;
  readonly layout: 'floor' | 'walls';
  readonly axis: 0 | 1 | 2;
  readonly at: number;
  readonly n: readonly number[];
  readonly rects: readonly PrototypeRect[];
  readonly lines: readonly unknown[];
}
interface PrototypePiece {
  readonly rect: PrototypeRect;
  readonly tile: string;
  readonly at: readonly number[];
  readonly whole: boolean;
  readonly poly?: readonly (readonly number[])[];
}
interface PrototypeTiles {
  tiledSurfaces(room: unknown, floor: boolean, walls: boolean): readonly PrototypeSurface[];
  layTiles(rects: readonly PrototypeRect[], tile: unknown, laying: unknown):
    { readonly pieces: readonly PrototypePiece[]; readonly count: unknown };
  edgeCuts(pieces: readonly PrototypePiece[]):
    { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
  pointOf(surface: PrototypeSurface, point: readonly number[]): readonly number[];
}
interface PrototypeGeometry {
  under(rect: PrototypeRect, lines: readonly unknown[]): readonly (readonly number[])[] | null;
}

const PROTOTYPE = new URL('../../../proto/', import.meta.url);
const prototype: PrototypeTiles = await import(new URL('room/tiles.js', PROTOTYPE).href);
const prototypeGeometry: PrototypeGeometry =
  await import(new URL('core/geometry.js', PROTOTYPE).href);

/* ================= THE ROOMS ================= */

const rect = (x: readonly [number, number], y: readonly [number, number]): Rect =>
  ({ x: [x[0], x[1]], y: [y[0], y[1]] });
const box = (x0: number, x1: number, y0: number, y1: number, h0: number, h1: number): Box =>
  ({ x: [x0, x1], y: [y0, y1], h: [h0, h1] });

/** a bathroom: four walls, a door and a window, a casing against the back wall with a niche, a
    casing standing free; a drain set into the floor; a doorway */
const BATHROOM: TiledRoom = {
  floor: [rect([0, 3000], [0, 2500])],
  ceilingHeight: 2600,
  slopes: [],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 3000,
      openings: [{ box: box(400, 1200, -200, 0, 0, 2100), kind: 'door' }] },
    { along: 'y', at: 3000, inward: -1, from: 0, to: 2500,
      openings: [{ box: box(3000, 3200, 900, 1700, 1000, 2200), kind: 'window' }] },
    { along: 'x', at: 2500, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 2500, openings: [] }
  ],
  doorways: [rect([400, 1200], [-100, 0])],
  casings: [
    { box: box(0, 1200, 2300, 2500, 0, 1200), niches: [box(300, 900, 2300, 2420, 800, 1100)] },
    { box: box(1800, 2200, 1000, 1400, 0, 900), niches: [] }
  ],
  setInFloor: [box(1500, 2500, 100, 160, -20, 0)]
};

/** an attic room under the roof: an L of a floor, two slopes, a casing on the floor */
const ATTIC: TiledRoom = {
  floor: [rect([0, 4000], [0, 3000]), rect([0, 1500], [3000, 4200])],
  ceilingHeight: 2700,
  slopes: [{ height: 900, rise: 0.8 }, { height: 4300, rise: -0.7 }],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 4000, openings: [] },
    { along: 'y', at: 4000, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'x', at: 3000, inward: -1, from: 1500, to: 4000, openings: [] },
    { along: 'y', at: 1500, inward: -1, from: 3000, to: 4200, openings: [] },
    { along: 'x', at: 4200, inward: -1, from: 0, to: 1500, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 4200,
      openings: [{ box: box(-200, 0, 1000, 1900, 0, 2000), kind: 'door' }] }
  ],
  doorways: [],
  casings: [{ box: box(2600, 4000, 0, 600, 0, 700), niches: [box(3000, 3600, 0, 300, 200, 600)] }],
  setInFloor: []
};

const ROOMS: readonly (readonly [string, TiledRoom])[] = [['bathroom', BATHROOM], ['attic', ATTIC]];

/* ================= THE ROOM AS THE PROTOTYPE TAKES IT ================= */

const prototypeRect = (each: Rect): PrototypeRect => [each.x[0], each.x[1], each.y[0], each.y[1]];
const prototypeBox = (each: Box): PrototypeBox =>
  [each.x[0], each.x[1], each.y[0], each.y[1], each.h[0], each.h[1]];

function prototypeRoom(room: TiledRoom): unknown {
  return {
    rects: room.floor.map(prototypeRect),
    height: room.ceilingHeight,
    slopes: room.slopes.map(slope => ({ a: slope.height, s: slope.rise })),
    walls: room.walls.map(wall => ({
      axis: wall.along === 'x' ? 0 : 1, at: wall.at, inward: wall.inward, from: wall.from,
      to: wall.to,
      openings: wall.openings.map(opening =>
        ({ box: prototypeBox(opening.box), type: opening.kind }))
    })),
    doorways: room.doorways.map(prototypeRect),
    built: room.casings.map(casing =>
      ({ box: prototypeBox(casing.box), cuts: casing.niches.map(prototypeBox) })),
    inFloor: room.setInFloor.map(prototypeBox)
  };
}

/* ================= OURS AS THE PROTOTYPE WRITES IT ================= */

const asPrototypeRect = (each: Rect): PrototypeRect => [each.x[0], each.x[1], each.y[0], each.y[1]];

function asPrototypeSurface(surface: Surface): unknown {
  const axis = surface.facesAlong === 'y' ? 0 : surface.facesAlong === 'x' ? 1 : 2;
  const along = surface.facesAlong === 'x' ? 0 : surface.facesAlong === 'y' ? 1 : 2;
  const normal = [0, 0, 0].map((_, k) => k === along ? surface.facing : 0);
  return {
    id: surface.id, name: surface.name, layout: surface.tiling, axis, at: surface.at, n: normal,
    rects: surface.areas.map(asPrototypeRect)
  };
}

/** a list of numbers rounded to a thousandth, so the two agree to it */
const rounded = (value: unknown): unknown => JSON.parse(JSON.stringify(value,
  (_key, field: unknown) => typeof field === 'number' ? Math.round(field * 1000) / 1000 : field));

/** a point's distance to a polygon's edges */
function distanceToEdges(point: readonly number[], polygon: readonly (readonly number[])[]):
  number {
  const [x = 0, y = 0] = point;
  return Math.min(...polygon.map((from, k) => {
    const to = polygon[(k + 1) % polygon.length] ?? from;
    const [fromX = 0, fromY = 0] = from;
    const [toX = 0, toY = 0] = to;
    const length = Math.hypot(toX - fromX, toY - fromY);
    const share = length === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - fromX) * (toX - fromX) + (y - fromY) * (toY - fromY)) / (length * length)));
    return Math.hypot(x - fromX - share * (toX - fromX), y - fromY - share * (toY - fromY));
  }));
}

/** two outlines the same to a mm: each one's corners on the other's edges, within 1 */
const sameToMm = (first: readonly (readonly number[])[], second: readonly (readonly number[])[]):
  boolean => first.every(point => distanceToEdges(point, second) <= 1)
    && second.every(point => distanceToEdges(point, first) <= 1);

/** a long value: 'the same' when it is, else both in full */
function showSame(what: string, ours: unknown, theirs: unknown): void {
  const same = JSON.stringify(rounded(ours)) === JSON.stringify(rounded(theirs));
  show(what, same ? 'the same' : rounded(ours), same ? 'the same' : rounded(theirs));
}

/* ================= THE COMPARISON ================= */

const TILE: TileModule = { length: 598, width: 298, joint: 2 };
/** the cut pieces' outlines: compared; not the same to a thousandth (the prototype puts a crossing
    within 1 of a corner on it, core/geometry where it is); further apart than 1 */
let outlinesCompared = 0;
let outlinesApart = 0;
const outlinesWrong: string[] = [];
const PATTERNS: readonly Pattern[] = ['grid', 'half', 'third', 'quarter'];

for (const [name, room] of ROOMS) {
  const theirs = prototype.tiledSurfaces(prototypeRoom(room), true, true);
  const ours = tiles.surfaces(room);
  story(`The ${name}'s surfaces`, () => {
    show('as many', ours.length, theirs.length);
    ours.forEach((surface, i) => {
      const their = theirs[i];
      if (their === undefined) return;
      const { lines: _lines, ...plain } = their;
      showSame(`${surface.id} ${surface.name}`, asPrototypeSurface(surface), plain);
      const outlines = tiles.outlines(surface);
      const theirOutlines = their.rects.flatMap(each => {
        const outline = prototypeGeometry.under(each, their.lines);
        return outline === null ? [] : [outline];
      });
      showSame(`${surface.id} outlines`, outlines, theirOutlines);
      showSame(`${surface.id} outlines in the room`,
        outlines.map(outline => outline.map(point => tiles.pointOf(surface, point))),
        theirOutlines.map(outline => outline.map(point => prototype.pointOf(their, point))));
    });
  });
  story(`The ${name}'s tiles: each pattern, both ways`, () => {
    ours.forEach((surface, i) => {
      const their = theirs[i];
      if (their === undefined) return;
      for (const pattern of PATTERNS) {
        const ways: readonly ('x' | 'y')[] = ['x', 'y'];
        for (const lengthAlong of ways) {
          const from: Vec2 = [-137, 41];
          const laid = tiles.lay(surface, TILE, { lengthAlong, pattern, from });
          const given = prototype.layTiles(their.rects, { len: 598, wid: 298, joint: 2 },
            { dir: lengthAlong, pattern, offset: from, under: their.lines });
          const pieces = laid.pieces.map(piece => ({
            rect: asPrototypeRect(piece.rect), tile: `${piece.row}:${piece.column}`,
            at: piece.corner, whole: piece.whole, cut: piece.outline !== undefined
          }));
          const theirPieces = given.pieces.map(({ poly, ...piece }) =>
            ({ ...piece, cut: poly !== undefined }));
          const what = `${surface.id} ${pattern} along ${lengthAlong}`;
          showSame(`${what}: count`, laid.count, given.count);
          showSame(`${what}: pieces`, pieces, theirPieces);
          laid.pieces.forEach((piece, k) => {
            const theirOutline = given.pieces[k]?.poly;
            if (piece.outline === undefined || theirOutline === undefined) return;
            outlinesCompared += 1;
            if (JSON.stringify(rounded(piece.outline)) !== JSON.stringify(rounded(theirOutline))) {
              outlinesApart += 1;
              if (!sameToMm(piece.outline, theirOutline)) outlinesWrong.push(`${what} ${k}`);
            }
          });
          if (laid.pieces.length > 0) {
            const cuts = tiles.edgeCuts(laid.pieces);
            showSame(`${what}: edge cuts`,
              { x0: cuts.low[0], x1: cuts.high[0], y0: cuts.low[1], y1: cuts.high[1] },
              prototype.edgeCuts(given.pieces));
          }
        }
      }
    });
  });
}

story('The cut pieces\' outlines', () => {
  show('compared', outlinesCompared, outlinesCompared);
  show('apart by less than 1 (a crossing on a corner, or by it)', outlinesApart, outlinesApart);
  show('apart by more than 1', outlinesWrong, []);
});
