// ts/src/house/docs.ts: house/docs, implemented. Its contract: api/house/docs.d.ts.
//
// In sections: a sheet's pieces; Rooms; Tiles; Doors; Notes; the module.

import type { Rect } from '../../api/core/geometry.js';
import type { Cell, Column, Row, Sheet } from '../../api/core/sheet.js';
import type { Floor, House, InnerDoor, ModelFile, RoomPlace } from '../../api/house/assembly.js';
import type { HouseDocs } from '../../api/house/docs.js';
import type { Catalog, Product } from '../../api/library/catalog.js';

/* ================= A SHEET'S PIECES ================= */

/** money as a spreadsheet writes it */
const MONEY = '#,##0.00';

/** a room's name: its number and name */
const roomName = (room: RoomPlace): string => `${room.number}. ${room.name ?? room.id}`;
const floorName = (floor: Floor): string => floor.name ?? floor.id;

/** an area in m², to 0.01, of rectangles in mm */
const areaOf = (rects: readonly Rect[]): number => Math.round(rects.reduce((sum, rect) =>
  sum + (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]), 0) / 1e4) / 100;

/** a product's price, the viewer's to change; none: not known */
const priceOf = (product: Product): Cell =>
  (product.price === undefined ? undefined : { value: product.price.amount, input: true });

/** a product's name, with its shops' links when it has any */
function named(product: Product): Cell {
  const links = product.links.flatMap(link =>
    (link.url === undefined ? [] : [{ text: link.name, href: link.url }]));
  return links.length ? { text: product.name, links } : product.name;
}

/* ================= ROOMS ================= */

function roomsSheet(model: ModelFile): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2, max: 40 },
    { width: 14, digits: 2, fix: 9 }, { width: 14, digits: 2, fix: 9 }];
  const rows: Row[] = [{ kind: 'title', cells: [model.house.name ?? model.house.id] },
    { kind: 'head', cells: ['Room', 'Model [m²]', 'Archon [m²]'] }];
  for (const floor of model.house.floors.filter(each => each.rooms.length)) {
    rows.push({ kind: 'category', cells: [floorName(floor)] });
    const first = rows.length + 1;
    for (const room of floor.rooms) {
      const area = room.area ?? [{ x: [0, room.size[0]], y: [0, room.size[1]] }];
      rows.push({ cells: [roomName(room), areaOf(area), room.drawnArea] });
    }
    const last = rows.length;
    rows.push({ kind: 'sum', cells: ['Total', { formula: `SUM(B${first}:B${last})` },
      { formula: `SUM(C${first}:C${last})` }] });
  }
  rows.push({ cells: ['The model at the blocks\' faces; archon after plaster.'] });
  return { name: 'Rooms', columns, rows };
}

/* ================= TILES ================= */

function tilesSheet(model: ModelFile, house: House, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 40, share: 3 }, { width: 24, share: 2 },
    { width: 10, share: 1 }, { width: 34, share: 2 },
    { width: 12, digits: 2, fix: 9, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY }];
  const rows: Row[] = [{ kind: 'title', cells: ['Tiles'] }, { kind: 'head',
    cells: ['Tile', 'Room', 'Where', 'Laid', 'Area [m²]', 'Price [zł/m²]', 'Value [zł]'] }];
  const first = rows.length + 1;
  for (const floor of model.house.floors) {
    for (const room of floor.rooms) {
      const laid = house.rooms.find(each => each.id === room.id)?.room.laid ?? [];
      for (const where of ['floor', 'walls']) {
        const tiles = laid.find(each => each.where === where);
        if (tiles === undefined) continue;
        const product = catalog.product(tiles.tiling.product, tiles.tiling.chosen);
        const { count } = tiles;
        const row = rows.length + 1;
        const price = priceOf(product);
        rows.push({ cells: [named(product), roomName(room), where,
          `${count.tiles} tiles: ${count.whole} whole, ${count.cut} cut`, count.area,
          price, price === undefined ? undefined : { formula: `E${row}*F${row}` }] });
      }
    }
  }
  const last = rows.length;
  rows.push({ kind: 'sum', cells: ['Total', undefined, undefined, undefined,
    { formula: `SUM(E${first}:E${last})` }, undefined, { formula: `SUM(G${first}:G${last})` }] });
  rows.push({ cells: ['As laid by the rooms\' scenes (3D); the glue, the grout, the silicone and'
    + ' the work not counted.'] });
  return { name: 'Tiles', columns, rows };
}

/* ================= DOORS ================= */

function doorsSheet(model: ModelFile, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2 }, { width: 14, share: 1 },
    { width: 50, share: 4 }, { width: 12, digits: 2, fix: 10, format: MONEY }];
  const rows: Row[] = [{ kind: 'title', cells: ['Inner doors'] },
    { kind: 'head', cells: ['Door', 'Floor', 'Bought', 'Price [zł]'] }];
  const first = rows.length + 1;
  for (const floor of model.house.floors) {
    const doors = floor.elements.flatMap(element => (element.openings ?? [])
      .filter((opening): opening is InnerDoor => opening.kind === 'door'));
    for (const door of doors) {
      const where = `${door.label} ${door.id.replace(/^door_/, '').replace(/_/g, ' ')}`;
      for (const key of [door.product, ...door.extras ?? []]) {
        const product = catalog.product(key);
        rows.push({ cells: [where, floorName(floor), product.name, priceOf(product)] });
      }
    }
  }
  rows.push({ kind: 'sum', cells: ['Total', undefined, undefined,
    { formula: `SUM(D${first}:D${rows.length})` }] });
  return { name: 'Doors', columns, rows };
}

/* ================= NOTES ================= */

const notesSheet = (model: ModelFile): Sheet => ({
  name: 'Notes', columns: [{ width: 120, share: 1, max: 140 }],
  rows: [{ kind: 'title', cells: [model.house.source] }, { kind: 'head', cells: ['Notes'] },
    ...model.house.notes.map((note): Row => ({ cells: [note] }))]
});

/* ================= THE MODULE ================= */

export const houseDocs: HouseDocs = {
  sheets: (model, house, catalog) => [roomsSheet(model), tilesSheet(model, house, catalog),
    doorsSheet(model, catalog), notesSheet(model)]
};
