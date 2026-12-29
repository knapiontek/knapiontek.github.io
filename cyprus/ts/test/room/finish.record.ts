// ts/test/room/finish.record.ts: room/finish against its record (finish.record.json, made when
// it agreed with the prototype's proto/room/finish.js): the metals, each board's stand-ins; on
// every room's files (data/room/), each choice (as they are, each metal, each board's stand-in,
// another tile with other patterns) finished: what the files then say (the metal, each
// product, the tiles, the cabinets' hardware, appliances, materials, heights), a line each,
// sorted; what the finish's check finds.
// Run: npx tsx ts/test/room/finish.record.ts > ts/test/room/finish.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { RoomFiles } from '../../api/room/assembly';
import type { Choice, Finishes } from '../../api/room/finish';
import { story } from '../../show';
import { record } from '../record';

console.log('room/finish record');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { finishes }: { readonly finishes: Finishes } =
  await import(new URL('room/finish.js', JS).href);
const rec = await record(import.meta.url);

/** a value read: its fields */
type Fields = { readonly [field: string]: unknown };

async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));

const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const field = (value: unknown, ...path: readonly string[]): unknown =>
  path.reduce<unknown>((at, key) => (isRecord(at) ? at[key] : undefined), value);
/** a list, or an object's values (the prototype's scene: its fixtures by their ids) */
const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value
  : isRecord(value) ? Object.values(value) : []);

/** what is compared of files finished: a line each */
function said(scene: unknown, design: unknown, options: 'options' | 'chosen'): readonly string[] {
  const ref = (value: unknown): string => `${String(field(value, 'product'))}`
    + ` ${JSON.stringify(field(value, options) ?? {})}`;
  const lines = [`metal ${String(field(scene, 'metal'))}`];
  /* the prototype's built-ins are the module's fixtures; its lamps no product (the module's
     a product of the library: not compared) */
  for (const each of [...list(field(scene, 'fixtures')), ...list(field(scene, 'builtIns'))]) {
    if (typeof field(each, 'product') === 'string') lines.push(`product ${ref(each)}`);
  }
  for (const where of ['floor', 'walls']) {
    const tiling = field(scene, 'tiles', where);
    if (tiling !== undefined) {
      lines.push(`${where} ${ref(tiling)} ${String(field(tiling, 'pattern'))}`
        + ` ${String(field(tiling, 'joint'))} ${JSON.stringify(field(tiling, 'size'))}`);
    }
  }
  if (design !== undefined) {
    for (const section of ['hardware', 'appliances']) {
      const refs = field(design, 'settings', section);
      for (const [role, each] of Object.entries(isRecord(refs) ? refs : {})) {
        lines.push(`${section} ${role} ${ref(each)}`);
      }
    }
    const materials = field(design, 'materials');
    lines.push(`materials ${JSON.stringify(Object.entries(isRecord(materials) ? materials : {})
      .sort())}`);
    lines.push(`heights ${list(field(design, 'components')).map(each =>
      String(field(each, 'height'))).join(' ')}`);
  }
  return lines.sort();
}

story('The metals, each board\'s stand-ins', () => {
  rec.check('the metals', finishes.metals(catalog).map(metal => `${metal.key} ${metal.name}`)
    .sort());
  rec.check('the stand-ins of each board', Object.fromEntries(catalog.productKeys('boards')
    .map(board => [board, [...finishes.standIns(catalog, board)].sort()])));
});

for (const [id, own] of Object.entries(files)) {
  const boards = Object.values(own.cabinets?.materials ?? {}).flatMap(board =>
    (board === undefined ? [] : finishes.standIns(catalog, board).map((to): Choice =>
      ({ boards: { [board]: to } }))));
  const tile = catalog.productKeys('tiles').find(key => key !== own.scene.tiles?.floor?.product);
  const choices: readonly Choice[] = [{},
    ...finishes.metals(catalog).map((metal): Choice => ({ metal: metal.key })), ...boards,
    ...(tile === undefined ? [] : [{ floor: { product: tile, pattern: 'half', joint: 3 },
      walls: { pattern: 'third' } } satisfies Choice])];
  story(`${id}: each of ${choices.length} choices finished`, () => {
    rec.check(`${id}: each choice finished`, choices.map(choice => {
      const ours: RoomFiles = finishes.finish(own, choice, catalog);
      return { choice, files: said(ours.scene, ours.cabinets, 'options'),
        check: [...finishes.check(ours, catalog).items].sort() };
    }));
  });
}

await rec.done();
