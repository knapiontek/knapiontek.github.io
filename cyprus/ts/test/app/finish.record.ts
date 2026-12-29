// ts/test/app/finish.record.ts: app/finish against its record (finish.record.json, made when
// it agreed with the prototype's proto/app/finish.js), on every room with a scene: the panel's
// rows (data/room/<room>.*.json, its tiles as the house lays them), as the files are and with
// another metal and another board chosen: the metal, the metals; each board with another to
// take its place (its uses, its stand-ins); each layout of tiles (its tile, pattern, direction,
// joint, grout; each surface: its name, its point, the least piece at each edge); what the
// finish's check finds; each a line, the lines sorted.
// Run: npx tsx ts/test/app/finish.record.ts > ts/test/app/finish.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { FinishPanel, FinishRows } from '../../api/app/finish';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { Choice } from '../../api/room/finish';
import { story } from '../../show';
import { record } from '../record';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const DATA = new URL('data/', ROOT);
const { finishPanels }: { readonly finishPanels: FinishPanel } =
  await import(new URL('app/finish.js', JS).href);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const rec = await record(import.meta.url);

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);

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
for (const { id, room } of house.rooms) {
  const own = files[id];
  if (!own) continue;
  const metal = finishPanels.panelOf(own, {}, catalog, room.laid).metals
    .find(each => each.key !== own.scene.metal)?.key;
  const board = finishPanels.panelOf(own, {}, catalog, room.laid).boards[0];
  const choices: readonly Choice[] = [{}, ...(metal ? [{ metal }] : []),
    ...(board ? [{ boards: { [board.from]: board.options.find(option =>
      option.key !== board.from)?.key ?? board.from } }] : [])];
  story(`${id}: the panel's rows, as the files are and finished`, () => {
    for (const choice of choices) {
      rec.check(`${id}: ${JSON.stringify(choice)}`,
        [...ours(finishPanels.panelOf(own, choice, catalog, room.laid))].sort());
    }
  });
}

await rec.done();
