// ts/test/room/docs.parity.ts: room/docs against the prototype, on every room with
// cabinets: the module's cut list (the house's rooms as assembled from data/) and the
// prototype's (its sheet Cut list, proto/room/docs.js, from its rooms and its docs files), a
// block by its code (FR, KO …). Each row: its name (a front's: the module names it by what it
// does, the prototype by its docs file's words, so left out), its sizes, its finished edges along
// each (banded or lacquered), how many, where. Then each room's docs file: its estimate counted,
// every note's reference found in the room. The prototype is only read.
// Run: npx tsx ts/test/room/docs.parity.ts > ts/test/room/docs.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { CutRow, RoomDocs } from '../../api/room/docs';
import { show, story } from '../../show';

console.log('room/docs parity');

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { roomDocs }: { readonly roomDocs: RoomDocs } =
  await import(new URL('room/docs.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);

/** what the prototype's modules give, as they give them */
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{ readonly rooms: PrototypeRecord }>;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}
interface PrototypeDocs {
  roomSheets(room: { readonly id: string }, catalog: unknown, assembled: unknown):
    Promise<readonly unknown[]>;
}

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const PROTO = new URL('proto/', ROOT);
const prototypeHouse: PrototypeHouse = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: PrototypeCatalog = await import(new URL('library/catalog.js', PROTO).href);
const prototypeDocs: PrototypeDocs = await import(new URL('room/docs.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const theirs = await prototypeHouse.assembleHouse(theirCatalog);

const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);

/** a row as both are compared: its name (a front's left out), its sizes, its edges along each,
    how many, where */
const signature = (code: string, name: string, size: readonly unknown[], edges: readonly unknown[],
  count: unknown, where: string): string =>
  JSON.stringify([code === 'FR' ? '' : name, ...size, ...edges, count, where]);

/** a row of the module's: its edges along its length and its width (lacquered: long, short) */
function ourRow(code: string, row: CutRow): string {
  const [a, b] = row.size;
  const along = (index: 0 | 1): number => row.edges.filter(edge => edge.along === index).length;
  const edges = row.lacquer ? (a >= b ? [row.lacquer.long, row.lacquer.short]
    : [row.lacquer.short, row.lacquer.long]) : [along(0), along(1)];
  return signature(code, row.name, [a, b], edges, row.count, row.where.join(', '));
}

/** the prototype's sheet Cut list: its rows by their label's code (KO-07: KO) */
function theirBlocks(sheet: unknown): Map<string, string[]> {
  const blocks = new Map<string, string[]>();
  for (const row of records(isRecord(sheet) ? sheet.rows : [])) {
    const cells = Array.isArray(row.cells) ? row.cells : [];
    const [label, name, a, edgesA, b, edgesB, , count] = cells;
    if (row.kind !== undefined || typeof label !== 'string' || !/^[A-Z]{2}-\d+$/.test(label)) {
      continue;
    }
    const code = label.slice(0, 2);
    blocks.set(code, [...blocks.get(code) ?? [],
      signature(code, String(name), [a, b], [edgesA, edgesB], count, String(cells[11] ?? ''))]);
  }
  return blocks;
}

const sorted = (list: readonly string[]): readonly string[] => [...list].sort();

for (const { id, room } of house.rooms) {
  if (room.cabinets === undefined) continue;
  const assembled = theirs.rooms[id];
  const sheets = await prototypeDocs.roomSheets({ id }, theirCatalog, assembled);
  const their = theirBlocks(sheets.find(sheet => isRecord(sheet) && sheet.name === 'Cut list'));
  const ours = roomDocs.cutList(room);
  story(`${id}: the cut list, a block by its code, each row as the prototype's`, () => {
    show('the prototype\'s blocks, all in the module\'s',
      [...their.keys()].filter(code => !ours.some(block => block.code === code)), []);
    show('the module\'s blocks, all in the prototype\'s', ours
      .filter(block => !their.has(block.code)).map(block => `${block.code} ${block.count}`), []);
    for (const block of ours) {
      const theirRows = their.get(block.code);
      if (theirRows === undefined) continue;
      show(`${block.code} (${block.id}): ${block.rows.length} rows, ${block.count} pieces`,
        sorted(block.rows.map(row => ourRow(block.code, row))), sorted(theirRows));
    }
  });
}

for (const { id, room } of house.rooms) {
  if (room.cabinets === undefined) continue;
  const docs = await roomDocs.read(new URL(`room/${id}.docs.json`, DATA));
  story(`${id}: its docs file: its estimate counted, its notes' references in the room`, () => {
    const estimate = roomDocs.estimate([{ id, room, docs }], [], catalog);
    show('every item counted: a quantity over 0', estimate.categories.flatMap(category =>
      category.items.filter(item => !(item.quantity > 0)).map(item => item.product.key)), []);
    show('every reference found', roomDocs.notes(room, docs, estimate).flatMap(group =>
      group.notes.flatMap(note => note.references.filter(reference => !reference.found)
        .map(reference => `${note.topic}: ${reference.id}`))), []);
  });
}
