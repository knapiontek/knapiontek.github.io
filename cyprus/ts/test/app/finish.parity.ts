// ts/test/app/finish.parity.ts: app/finish against the prototype, on every room with a scene:
// the panel's rows of the module's (data/room/<room>.*.json, its tiles as the house lays them)
// and of the prototype's (proto/app/finish.js, its room's files, its tiles as its house lays
// them), as the files are and with another metal and another board chosen. Compared: the metal,
// the metals; each board with another to take its place (its uses, its stand-ins); each layout
// of tiles (its tile, pattern, direction, joint, grout; each surface: its name, its point, the
// least piece at each edge); what the finish's check finds; each a line, the lines and each list
// sorted (the files give them in another order). The prototype is only read.
// Run: npx tsx ts/test/app/finish.parity.ts > ts/test/app/finish.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { FinishPanel, FinishRows } from '../../api/app/finish';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { Choice } from '../../api/room/finish';
import { show, story } from '../../show';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const PROTO = new URL('proto/', ROOT);
const DATA = new URL('data/', ROOT);
const { finishPanels }: { readonly finishPanels: FinishPanel } =
  await import(new URL('app/finish.js', JS).href);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);

/** what the prototype gives */
type PrototypeRecord = { readonly [field: string]: unknown };
const prototype: {
  panelOf(files: unknown, choice: unknown, catalog: unknown, laid: unknown): PrototypeRecord
} = await import(new URL('app/finish.js', PROTO).href);
const prototypeRoom: { readFiles(id: string): Promise<unknown> } =
  await import(new URL('room/assembly.js', PROTO).href);
const prototypeHouse: {
  assembleHouse(catalog: unknown): Promise<{ readonly laid: readonly PrototypeRecord[] }>
} = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: { openCatalog(): Promise<unknown> } =
  await import(new URL('library/catalog.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const { laid: theirLaid } = await prototypeHouse.assembleHouse(theirCatalog);

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);

const isRecord = (value: unknown): value is PrototypeRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);
const text = (value: unknown): string => (typeof value === 'string' || typeof value === 'number'
  ? String(value) : JSON.stringify(value) ?? '');

/** the rows as lines */
function ours(rows: FinishRows): readonly string[] {
  return [`metal ${rows.metal ?? ''}`,
    `metals ${rows.metals.map(each => each.key).sort().join(',')}`,
    ...rows.boards.map(board => `board ${board.from}: ${board.uses}: ${board.value}: `
      + board.options.map(option => option.key).sort().join(',')),
    ...rows.tiles.flatMap(tiles => [`tiles ${tiles.where}: ${tiles.product} ${tiles.pattern}`
      + ` ${tiles.lengthAlong} ${tiles.joint} ${tiles.grout}`, ...tiles.surfaces.map(surface =>
      `surface ${surface.id} ${surface.name} ${surface.from.join(',')} cuts ${surface.cuts.low[0]}`
      + ` ${surface.cuts.high[0]} ${surface.cuts.low[1]} ${surface.cuts.high[1]}`)]),
    ...rows.checks.flatMap(check => check.items.map(item => `check ${item}`))];
}
function theirs(rows: PrototypeRecord): readonly string[] {
  return [`metal ${text(rows.metal ?? '')}`, `metals ${records(rows.metals).map(each =>
    text(each.k)).sort().join(',')}`,
  ...records(rows.boards).map(board => `board ${text(board.from)}: ${text(board.uses)}:`
    + ` ${text(board.value)}: `
    + records(board.options).map(option => text(option.k)).sort().join(',')),
  ...records(rows.tiles).flatMap(tiles => [`tiles ${text(tiles.k)}: ${text(tiles.product)}`
    + ` ${text(tiles.pattern)} ${text(tiles.dir)} ${text(tiles.joint)} ${text(tiles.grout)}`,
  ...records(tiles.surfaces).map(surface => {
    const cuts = isRecord(surface.cuts) ? surface.cuts : {};
    const at = Array.isArray(surface.offset) ? surface.offset.join(',') : '';
    return `surface ${text(surface.id)} ${text(surface.name)} ${at} cuts ${text(cuts.x0)}`
      + ` ${text(cuts.x1)} ${text(cuts.y0)} ${text(cuts.y1)}`;
  })]),
  ...records(rows.checks).flatMap(check => (Array.isArray(check.items) ? check.items : [])
    .map(item => `check ${text(item)}`))];
}

for (const { id, room } of house.rooms) {
  const own = files[id];
  if (!own) continue;
  const theirFiles = await prototypeRoom.readFiles(id);
  const laid = theirLaid.filter(each => each.room === id);
  const metal = finishPanels.panelOf(own, {}, catalog, room.laid).metals
    .find(each => each.key !== own.scene.metal)?.key;
  const board = finishPanels.panelOf(own, {}, catalog, room.laid).boards[0];
  const choices: readonly Choice[] = [{}, ...(metal ? [{ metal }] : []),
    ...(board ? [{ boards: { [board.from]: board.options.find(option =>
      option.key !== board.from)?.key ?? board.from } }] : [])];
  story(`${id}: the panel's rows, as the files are and finished`, () => {
    for (const choice of choices) {
      show(JSON.stringify(choice),
        [...ours(finishPanels.panelOf(own, choice, catalog, room.laid))].sort(),
        [...theirs(prototype.panelOf(theirFiles, choice, theirCatalog, laid))].sort());
    }
  });
}
