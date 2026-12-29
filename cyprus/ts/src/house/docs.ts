// ts/src/house/docs.ts: house/docs, implemented. Its contract: api/house/docs.d.ts.
//
// In sections: the pieces; the docs files; the sheets (Rooms, Tiles, Doors, Products, Notes);
// the module.

import type { Rect } from '../../api/core/geometry.js';
import type { Cell, Column, Counted, Row, Sheet } from '../../api/core/sheet.js';
import type { Floor, House, InnerDoor, ModelFile, RoomPlace } from '../../api/house/assembly.js';
import type { DocsById, HouseDocs } from '../../api/house/docs.js';
import type { Catalog, Product } from '../../api/library/catalog.js';
import type { DocsFile } from '../../api/room/docs.js';
import { roomDocs } from '../room/docs.js';

/* ================= THE PIECES ================= */

const MONEY = '#,##0.00';
const floorName = (floor: Floor): string => floor.name ?? floor.id;
const roomName = (room: RoomPlace): string => `${room.number}. ${room.name ?? room.id}`;
/** to 0.01 */
const cents = (value: number): number => Math.round(value * 100) / 100;
/** an area in m², to 0.01, of rectangles in mm */
const areaOf = (rects: readonly Rect[]): number => cents(rects.reduce((sum, rect) =>
  sum + (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]), 0) / 1e6);
/** the floors with rooms */
const floorsOf = (model: ModelFile): readonly Floor[] =>
  model.house.floors.filter(floor => floor.rooms.length);
/** a product's links: its own, its shop's */
const linksOf = (product: Product): readonly { readonly text: string; readonly href: string }[] =>
  [...product.links, ...product.price?.shop?.links ?? []].flatMap(link =>
    (link.url === undefined ? [] : [{ text: link.name, href: link.url }]));
/** a product's name, with its links when it has any */
function named(product: Product): Cell {
  const links = linksOf(product);
  return links.length ? { text: product.name, links } : product.name;
}
const priceOf = (product: Product): Cell =>
  (product.price === undefined ? undefined : { value: product.price.amount });
/** the sum of a column's rows, first to last (from 1) */
const sumOf = (rows: readonly Row[], column: number, letter: string, first: number,
  last: number): Counted => ({
  value: rows.slice(first - 1, last).reduce((sum, row) => {
    const cell = row.cells[column];
    return sum + (typeof cell === 'number' ? cell
      : typeof cell === 'object' && 'value' in cell ? cell.value : 0);
  }, 0),
  formula: `SUM(${letter}${first}:${letter}${last})` });

/* ================= THE DOCS FILES ================= */

async function readDocs(model: ModelFile, folder: URL): Promise<DocsById> {
  const rooms = model.house.floors.flatMap(floor => floor.rooms)
    .filter(room => room.files.includes('docs'));
  const files = await Promise.all(rooms.map(room =>
    roomDocs.read(new URL(`${room.id}.docs.json`, folder))));
  const docs: { [room: string]: DocsFile } = {};
  rooms.forEach((room, i) => {
    const file = files[i];
    if (file !== undefined) docs[room.id] = file;
  });
  return docs;
}

/* ================= THE SHEETS ================= */

function roomsSheet(model: ModelFile): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2, max: 40 },
    { width: 14, digits: 2, fix: 9 }, { width: 14, digits: 2, fix: 9 }];
  const rows: Row[] = [{ kind: 'title', cells: [model.house.name ?? model.house.id] },
    { kind: 'head', cells: ['Room', 'Model [m²]', 'Archon [m²]'] }];
  for (const floor of floorsOf(model)) {
    rows.push({ kind: 'category', cells: [floorName(floor)] });
    const first = rows.length + 1;
    for (const room of floor.rooms) {
      rows.push({ cells: [roomName(room), areaOf(room.area ?? [{ x: [0, room.size[0]],
        y: [0, room.size[1]] }]), room.drawnArea] });
    }
    const last = rows.length;
    rows.push({ kind: 'sum', cells: ['Total', sumOf(rows, 1, 'B', first, last),
      sumOf(rows, 2, 'C', first, last)] });
  }
  rows.push({ cells: ['The model at the blocks\' faces; archon after plaster.'] });
  return { name: 'Rooms', columns, rows };
}

/** a room's floor, then its walls */
const WHERE: readonly ('floor' | 'walls')[] = ['floor', 'walls'];

function tilesSheet(model: ModelFile, house: House, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 40, share: 3 }, { width: 24, share: 2 },
    { width: 10, share: 1 }, { width: 34, share: 2 },
    { width: 12, digits: 2, fix: 9, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY }];
  const rows: Row[] = [{ kind: 'title', cells: ['Tiles'] }, { kind: 'head', cells: ['Tile',
    'Room', 'Where', 'Laid', 'Area [m²]', 'Price [zł/m²]', 'Value [zł]'] }];
  const first = rows.length + 1;
  for (const place of floorsOf(model).flatMap(floor => floor.rooms)) {
    const laid = house.rooms.find(each => each.id === place.id)?.room.laid ?? [];
    for (const where of WHERE) {
      const its = laid.find(each => each.where === where);
      if (its === undefined) continue;
      const product = catalog.product(its.tiling.product, its.tiling.options);
      const { count } = its;
      const r = rows.length + 1;
      const price = product.price?.amount;
      rows.push({ cells: [named(product), roomName(place), where,
        `${count.tiles} tiles: ${count.whole} whole, ${count.cut} cut`, count.area,
        priceOf(product), price === undefined ? undefined
          : { value: count.area * price, formula: `E${r}*F${r}` }] });
    }
  }
  const last = rows.length;
  rows.push({ kind: 'sum', cells: ['Total', undefined, undefined, undefined,
    sumOf(rows, 4, 'E', first, last), undefined, sumOf(rows, 6, 'G', first, last)] },
  { cells: ['As laid by the rooms\' scenes (3D); the glue, the grout, the silicone and the work'
    + ' not counted.'] });
  return { name: 'Tiles', columns, rows };
}

const doorsOf = (floor: Floor): readonly InnerDoor[] => floor.elements.flatMap(element =>
  (element.openings ?? []).filter((opening): opening is InnerDoor => opening.kind === 'door'));

function doorsSheet(model: ModelFile, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2 }, { width: 14, share: 1 },
    { width: 50, share: 4 }, { width: 12, digits: 2, fix: 10, format: MONEY }];
  const rows: Row[] = [{ kind: 'title', cells: ['Inner doors'] },
    { kind: 'head', cells: ['Door', 'Floor', 'Bought', 'Price [zł]'] }];
  const first = rows.length + 1;
  for (const floor of model.house.floors) {
    for (const door of doorsOf(floor)) {
      const where = `${door.label} ${door.id.replace(/^door_/, '').replace(/_/g, ' ')}`;
      for (const key of [door.product, ...door.extras ?? []]) {
        const product = catalog.product(key);
        rows.push({ cells: [where, floorName(floor), product.name, priceOf(product)] });
      }
    }
  }
  rows.push({ kind: 'sum', cells: ['Total', undefined, undefined,
    sumOf(rows, 3, 'D', first, rows.length)] });
  return { name: 'Doors', columns, rows };
}

function productsSheet(catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 36, share: 3, min: 16 }, { width: 14, fix: 12 },
    { width: 44, share: 3, min: 16 }, { width: 12, digits: 2, fix: 10, format: MONEY },
    { width: 7, fix: 5 }, { width: 18, share: 1, min: 10 }, { width: 34, share: 2, min: 16 },
    { width: 44, share: 3, min: 16 }, { width: 30, share: 2, min: 10 }];
  const rows: Row[] = [{ kind: 'title', cells: ['Products: the library, as their makers give'
    + ' them'] }, { kind: 'head', cells: ['Product', 'Code', 'Maker, decor, spec', 'Price [zł]',
    'Unit', 'Shop, checked', 'Links', 'Sizes read from', 'Note'] }];
  for (const group of catalog.groups()) {
    rows.push({ kind: 'category', cells: [group.toUpperCase()] },
      ...catalog.productKeys(group).flatMap(key => catalog.variants(key).map(options =>
        catalog.product(key, options))).map((product): Row => {
        const links = linksOf(product);
        const spec = [product.maker, product.decor, product.spec].filter(Boolean).join('; ');
        const shop = [product.price?.shop?.name, product.price?.checked].filter(Boolean)
          .join(', ');
        return { cells: [product.name, product.code, spec || undefined, priceOf(product),
          product.unit, shop || undefined, links.length ? { text: '', links } : undefined,
          product.source, product.note] };
      }));
  }
  return { name: 'Products', columns, rows };
}

const notesSheet = (model: ModelFile): Sheet => ({ name: 'Notes',
  columns: [{ width: 120, share: 1, max: 140 }],
  rows: [{ kind: 'title', cells: [model.house.source] }, { kind: 'head', cells: ['Notes'] },
    ...model.house.notes.map((note): Row => ({ cells: [note] }))] });

/* ================= THE MODULE ================= */

export const houseDocs: HouseDocs = {
  readDocs,
  sheets: (model, house, catalog) => [roomsSheet(model), tilesSheet(model, house, catalog),
    doorsSheet(model, catalog), productsSheet(catalog), notesSheet(model)]
};
