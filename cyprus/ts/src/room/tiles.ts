// ts/src/room/tiles.ts: room/tiles, implemented. Its contract: api/room/tiles.d.ts.
//
// A surface lies in two of the room's axes; its own x, y are those two, the one across it left
// out: a wall along x in the room's x, h; a wall along y in its y, h; a level one in its x, y.
// The tiles are laid there, each rectangle cut by the limits where they cross it (the ceiling,
// the roof's slopes); pointOf alone takes a point back into the room's axes.

import type {
  Box, HalfPlane, HalfSpace, Polygon, Range, Rect, Vec2, Vec3
} from '../../api/core/geometry.js';
import type { TileModule } from '../../api/library/catalog.js';
import type {
  Casing, EdgeCuts, Laying, Pattern, RoomWall, Surface, TileCount, TileRoom, TilePiece, Tiles
} from '../../api/room/tiles.js';
import { geometry } from '../core/geometry.js';

/** the least there is, mm: a thinner piece is none */
const LEAST = 1;

/** a row's shift along the length, as a part of a tile */
const SHIFT: { readonly [pattern in Pattern]: number } =
  { grid: 0, half: 1 / 2, third: 1 / 3, quarter: 1 / 4 };
/** the patterns, in the prototype's order */
const PATTERNS: readonly Pattern[] = ['grid', 'half', 'third', 'quarter'];

/* ================= A SURFACE IN THE ROOM ================= */

/** a point of a surface, in the room's axes: its x, y where they are the room's, its place
    across */
function pointOf(surface: Surface, [x, y]: Vec2): Vec3 {
  if (surface.facesAlong === 'y') return [x, surface.at, y];
  if (surface.facesAlong === 'x') return [surface.at, x, y];
  return [x, y, surface.at];
}

/** a limit of the room's (n · p ≤ d), where the plane at a place across meets it: in the
    plane's x, y */
function limitIn(facesAlong: 'x' | 'y' | 'h', at: number, limit: HalfSpace): HalfPlane {
  const [normalX, normalY, normalH] = limit.normal;
  if (facesAlong === 'y') {
    return { normal: [normalX, normalH], offset: limit.offset - normalY * at };
  }
  if (facesAlong === 'x') {
    return { normal: [normalY, normalH], offset: limit.offset - normalX * at };
  }
  return { normal: [normalX, normalY], offset: limit.offset - normalH * at };
}

/** a rectangle under the limits: its outline, counter-clockwise; undefined: nothing there */
function under(rect: Rect, limits: readonly HalfPlane[]): Polygon | undefined {
  const region = geometry.region.clip(geometry.region.ofRect(rect), limits);
  return geometry.region.polygons(region)[0];
}

/** a polygon's area */
const areaOf = (polygon: Polygon): number =>
  geometry.region.area(geometry.region.ofPolygon(polygon));

const rectArea = (rect: Rect): number => (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]);

/* ================= SURFACES ================= */

/** a face of a box: the axis it runs along, its place on the other, the way it looks, from … to
    along it; its name (the way it looks) */
type Side = readonly ['x' | 'y', number, 1 | -1, number, number, string];

/** a box's sides, numbered in the ids in this order */
const sidesOf = (box: Box): readonly Side[] => [
  ['x', box.y[0], -1, box.x[0], box.x[1], 'y−'],
  ['x', box.y[1], 1, box.x[0], box.x[1], 'y+'],
  ['y', box.x[0], -1, box.y[0], box.y[1], 'x−'],
  ['y', box.x[1], 1, box.y[0], box.y[1], 'x+']
];

/** a box seen from a face along x or along y: along it, up */
const acrossOf = (along: 'x' | 'y', box: Box): Rect =>
  ({ x: along === 'x' ? box.x : box.y, y: box.h });

/** a box seen from above */
const footprint = (box: Box): Rect => ({ x: box.x, y: box.y });

const near = (first: number, second: number): boolean => geometry.number.near(first, second);

function surfaces(room: TileRoom): readonly Surface[] {
  const ceiling = room.ceilingHeight;
  const { walls, casings } = room;
  const out: Surface[] = [];
  const level: HalfSpace = { normal: [0, 0, 1], offset: ceiling };
  /* what a wall stays under: the ceiling, the roof's slopes (over a wall along y: slanted; along
     x: level, in whole mm down, at the wall's own face) */
  const levelUnder = (height: number): HalfSpace =>
    ({ normal: [0, 0, 1], offset: Math.floor(height / LEAST) * LEAST });
  const roof = (along: 'x' | 'y', at: number): readonly HalfSpace[] => [level,
    ...room.slopes.map(slope => along === 'y' ? geometry.slope.under(slope)
      : levelUnder(geometry.slope.heightAt(slope, at)))];
  /** an upright face: along x or y at its place, the way it looks, from … to, up, less holes */
  const face = (along: 'x' | 'y', at: number, facing: 1 | -1, span: Range, up: Range,
    holes: readonly Rect[], id: string, name: string): void => {
    if (span[1] - span[0] < LEAST || up[1] - up[0] < LEAST) return;
    const areas = geometry.rect.minus([{ x: span, y: up }], holes);
    if (areas.length === 0) return;
    const facesAlong = along === 'x' ? 'y' : 'x';
    const limits = roof(along, at).map(limit => limitIn(facesAlong, at, limit));
    out.push({ id, name, tiling: 'walls', facesAlong, at, facing, areas, limits });
  };
  /** a level face at h, looking up (1) or down (-1), its rectangles in x, y */
  const levelFace = (h: number, facing: 1 | -1, areas: readonly Rect[], id: string,
    name: string, tiling: 'floor' | 'walls'): void => {
    if (areas.length === 0) return;
    const over = facing > 0 ? [level, ...room.slopes.map(geometry.slope.under)] : [];
    const limits = over.map(limit => limitIn('h', h, limit));
    out.push({ id, name, tiling, facesAlong: 'h', at: h, facing, areas, limits });
  };
  /* the walls: less the openings through them and what is built against them */
  walls.forEach((wall, i) => {
    const against = casings.map(casing => casing.box).filter(box => wall.along === 'x'
      ? near(wall.inward > 0 ? box.y[0] : box.y[1], wall.at)
      : near(wall.inward > 0 ? box.x[0] : box.x[1], wall.at));
    const holes = [...against, ...wall.openings.map(opening => opening.box)]
      .map(box => acrossOf(wall.along, box));
    const name = `Wall ${i + 1} · along ${wall.along} at ${wall.along === 'x' ? 'y' : 'x'} `
      + `${wall.at}`;
    face(wall.along, wall.at, wall.inward, [wall.from, wall.to], [0, ceiling], holes,
      `w${i + 1}`, name);
  });
  casings.forEach((casing, i) => casingFaces(casing, i));
  /* the floor: its rectangles and its doorways, less what is built on it and set into it */
  const onFloor = [...casings.map(casing => casing.box).filter(box => box.h[0] < LEAST),
    ...room.setInFloor].map(footprint);
  levelFace(0, 1, geometry.rect.minus([...room.floor, ...room.doorways], onFloor), 'f', 'Floor',
    'floor');
  return out;

  /** a casing's faces toward the room (none against a wall), less what touches them and the
      mouths of its niches; its niches' sides, floors and tops; its top */
  function casingFaces(casing: Casing, i: number): void {
    const { box, niches } = casing;
    const others = casings.filter(other => other !== casing).map(other => other.box);
    sidesOf(box).forEach(([along, at, facing, from, to, looks], side) => {
      const onWall = (wall: RoomWall): boolean =>
        wall.along === along && near(wall.at, at) && wall.inward === -facing;
      if (walls.some(onWall)) return;
      const touches = (other: Box): boolean => along === 'x'
        ? near(facing > 0 ? other.y[0] : other.y[1], at)
        : near(facing > 0 ? other.x[0] : other.x[1], at);
      const opens = (niche: Box): boolean => along === 'x'
        ? near(facing > 0 ? niche.y[1] : niche.y[0], at)
        : near(facing > 0 ? niche.x[1] : niche.x[0], at);
      const holes = [...others.filter(touches), ...niches.filter(opens)]
        .map(hole => acrossOf(along, hole));
      face(along, at, facing, [from, to], [box.h[0], Math.min(box.h[1], ceiling)], holes,
        `b${i + 1}s${side}`, `Casing ${i + 1} · face ${looks}`);
    });
    niches.forEach((niche, k) => sidesOf(niche).forEach(([along, at, facing, from, to, looks],
      side) => {
      const inside = along === 'x' ? at > box.y[0] + LEAST && at < box.y[1] - LEAST
        : at > box.x[0] + LEAST && at < box.x[1] - LEAST;
      if (inside) {
        const turned: 1 | -1 = facing > 0 ? -1 : 1;
        face(along, at, turned, [from, to], niche.h, [], `b${i + 1}c${k + 1}s${side}`,
          `Casing ${i + 1} · niche ${k + 1} · side ${looks}`);
      }
    }));
    if (box.h[1] < ceiling - LEAST) {
      const onTop = others.filter(other => near(other.h[0], box.h[1])).map(footprint);
      levelFace(box.h[1], 1, geometry.rect.minus([footprint(box)], onTop), `b${i + 1}t`,
        `Casing ${i + 1} · top`, 'walls');
    }
    niches.forEach((niche, k) => {
      if (niche.h[0] > box.h[0] + LEAST) {
        levelFace(niche.h[0], 1, [footprint(niche)], `b${i + 1}c${k + 1}f`,
          `Casing ${i + 1} · niche ${k + 1} · floor`, 'walls');
      }
      if (niche.h[1] < box.h[1] - LEAST) {
        levelFace(niche.h[1], -1, [footprint(niche)], `b${i + 1}c${k + 1}t`,
          `Casing ${i + 1} · niche ${k + 1} · top`, 'walls');
      }
    });
  }
}

/* ================= OUTLINES ================= */

function outlines(surface: Surface): readonly Polygon[] {
  return surface.areas.flatMap(area => {
    const outline = surface.limits.length > 0 ? under(area, surface.limits)
      : geometry.region.polygons(geometry.region.ofRect(area))[0];
    return outline === undefined ? [] : [outline];
  });
}

/* ================= THE TILES LAID ================= */

/** a rectangle as low, high along the tiles' length, then across: x, y swapped when the
    length runs along y */
type Span = readonly [number, number, number, number];

function lay(surface: Surface, tile: TileModule, laying: Laying):
  { readonly pieces: readonly TilePiece[]; readonly count: TileCount } {
  const alongX = laying.lengthAlong === 'x';
  const pitchAlong = tile.length + tile.joint;
  const pitchAcross = tile.width + tile.joint;
  const shift = SHIFT[laying.pattern];
  const { limits } = surface;
  const limited = limits.length > 0;
  const span = (rect: Rect): Span => alongX ? [rect.x[0], rect.x[1], rect.y[0], rect.y[1]]
    : [rect.y[0], rect.y[1], rect.x[0], rect.x[1]];
  const spans = surface.areas.map(span);
  const [fromX, fromY] = laying.from;
  const originAlong = alongX ? fromX : fromY;
  const originAcross = alongX ? fromY : fromX;
  const alongLow = Math.min(...spans.map(each => each[0]));
  const alongHigh = Math.max(...spans.map(each => each[1]));
  const acrossLow = Math.min(...spans.map(each => each[2]));
  const acrossHigh = Math.max(...spans.map(each => each[3]));
  const pieces: { readonly piece: Omit<TilePiece, 'whole'>; readonly key: string }[] = [];
  /** each tile's area laid */
  const laid = new Map<string, number>();
  const firstRow = Math.floor((acrossLow - originAcross) / pitchAcross) - 1;
  const lastRow = Math.ceil((acrossHigh - originAcross) / pitchAcross);
  for (let k = firstRow; k <= lastRow; k++) {
    const rowLow = originAcross + k * pitchAcross;
    const rowHigh = rowLow + tile.width;
    const offset = (((shift * k) % 1) + 1) % 1 * pitchAlong;
    const firstColumn = Math.floor((alongLow - originAlong - offset) / pitchAlong) - 1;
    const lastColumn = Math.ceil((alongHigh - originAlong - offset) / pitchAlong);
    for (let i = firstColumn; i <= lastColumn; i++) {
      const tileLow = originAlong + offset + i * pitchAlong;
      const tileHigh = tileLow + tile.length;
      const key = `${k}:${i}`;
      for (const each of spans) {
        const cut: Span = [Math.max(tileLow, each[0]), Math.min(tileHigh, each[1]),
          Math.max(rowLow, each[2]), Math.min(rowHigh, each[3])];
        if (cut[1] - cut[0] < LEAST || cut[3] - cut[2] < LEAST) continue;
        const rect: Rect = alongX ? { x: [cut[0], cut[1]], y: [cut[2], cut[3]] }
          : { x: [cut[2], cut[3]], y: [cut[0], cut[1]] };
        const outline = limited ? under(rect, limits) : undefined;
        if (limited && outline === undefined) continue;
        const isCut = outline !== undefined && areaOf(outline) < rectArea(rect) - LEAST;
        const area = isCut ? areaOf(outline) : (cut[1] - cut[0]) * (cut[3] - cut[2]);
        laid.set(key, (laid.get(key) ?? 0) + area);
        const corner: Vec2 = alongX ? [tileLow, rowLow] : [rowLow, tileLow];
        pieces.push({
          key,
          piece: { rect, row: k, column: i, corner, ...(isCut ? { outline } : {}) }
        });
      }
    }
  }
  const full = tile.length * tile.width - LEAST * (tile.length + tile.width);
  const isWhole = (key: string): boolean => (laid.get(key) ?? 0) >= full;
  const whole = [...laid.keys()].filter(isWhole).length;
  const covered = surface.areas.reduce((sum, rect) => {
    if (!limited) return sum + rectArea(rect);
    const outline = under(rect, limits);
    return sum + (outline === undefined ? 0 : areaOf(outline));
  }, 0) / 1e6;
  return {
    pieces: pieces.map(({ piece, key }) => ({ ...piece, whole: isWhole(key) })),
    count: {
      area: Math.round(covered * 100) / 100, tiles: laid.size, whole, cut: laid.size - whole
    }
  };
}

/* ================= EDGES ================= */

function edgeCuts(pieces: readonly TilePiece[]): EdgeCuts {
  if (pieces.length === 0) throw new Error('room: no tiles laid, no edges to cut');
  /** a piece's extent: its outline's box where a limit cuts it, else its own */
  const extentOf = (piece: TilePiece): Rect => {
    const outline = piece.outline;
    if (outline === undefined) return piece.rect;
    const xs = outline.map(point => point[0]);
    const ys = outline.map(point => point[1]);
    return { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] };
  };
  const extents = pieces.map(extentOf);
  /** the least size across the pieces at one end of an axis */
  const least = (axis: 'x' | 'y', end: 0 | 1): number => {
    const ranges = extents.map(extent => axis === 'x' ? extent.x : extent.y);
    const edge = end === 0 ? Math.min(...ranges.map(range => range[0]))
      : Math.max(...ranges.map(range => range[1]));
    const sizes = ranges.filter(range => Math.abs(range[end] - edge) < LEAST)
      .map(range => range[1] - range[0]);
    return Math.round(Math.min(...sizes));
  };
  return { low: [least('x', 0), least('y', 0)], high: [least('x', 1), least('y', 1)] };
}

export const tiles: Tiles = {
  surfaces,
  outlines,
  lay,
  edgeCuts,
  pointOf,
  rowShift: pattern => SHIFT[pattern],
  patterns: () => PATTERNS
};
