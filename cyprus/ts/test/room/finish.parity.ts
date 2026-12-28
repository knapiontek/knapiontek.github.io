// ts/test/room/finish.parity.ts: room/finish against the prototype: every room with a scene,
// its files finished by both (proto/room/finish.js, from its files; the module from data/),
// for each choice: every metal of the library; each board of a cabinets file in place of each
// of its stand-ins; the floor's and the walls' tiles another product, in a half bond, a joint
// of 3. What is compared: the metals, the stand-ins, and of the files finished: the scene's
// metal, every product named (its key and its options: the prototype's chosen; a lamp's not:
// the prototype's lamps name none), the tiles' product, pattern, joint and size, the cabinets'
// materials and the components' heights; the check's items. Each as a set: the module's
// library and files in their keys' order, the prototype's in its files'. The prototype is only
// read.
// Run: npx tsx ts/test/room/finish.parity.ts > ts/test/room/finish.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { RoomFiles } from '../../api/room/assembly';
import type { Choice, Finishes } from '../../api/room/finish';
import { show, story } from '../../show';

console.log('room/finish parity');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { finishes }: { readonly finishes: Finishes } =
  await import(new URL('room/finish.js', JS).href);

/** a value of the prototype's: its fields, as it gives them */
type Record = { readonly [field: string]: unknown };
interface PrototypeFinish {
  metalsOf(catalog: unknown): readonly { readonly k: string; readonly name: string }[];
  standIns(catalog: unknown, key: string): readonly string[];
  finishOf(files: unknown, choice: unknown, catalog: unknown): unknown;
  finishChecks(files: unknown, catalog: unknown): readonly { readonly items: readonly string[] }[];
  readFiles(id: string): Promise<unknown>;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}

async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const PROTO = new URL('proto/', ROOT);
const prototype: PrototypeFinish = await import(new URL('room/finish.js', PROTO).href);
const prototypeLibrary: PrototypeCatalog = await import(new URL('library/catalog.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));

const isRecord = (value: unknown): value is Record =>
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
  show('the metals', finishes.metals(catalog).map(metal => `${metal.key} ${metal.name}`).sort(),
    prototype.metalsOf(theirCatalog).map(metal => `${metal.k} ${metal.name}`).sort());
  const boards = catalog.productKeys('boards');
  show(`the stand-ins of each of the ${boards.length} boards`, boards.filter(board =>
    JSON.stringify([...finishes.standIns(catalog, board)].sort())
      !== JSON.stringify([...prototype.standIns(theirCatalog, board)].sort())), []);
});

for (const [id, own] of Object.entries(files)) {
  const theirs = await prototype.readFiles(id);
  const boards = Object.values(own.cabinets?.materials ?? {}).flatMap(board =>
    (board === undefined ? [] : finishes.standIns(catalog, board).map((to): Choice =>
      ({ boards: { [board]: to } }))));
  const tile = catalog.productKeys('tiles').find(key => key !== own.scene.tiles?.floor?.product);
  const choices: readonly Choice[] = [{},
    ...finishes.metals(catalog).map((metal): Choice => ({ metal: metal.key })), ...boards,
    ...(tile === undefined ? [] : [{ floor: { product: tile, pattern: 'half', joint: 3 },
      walls: { pattern: 'third' } } satisfies Choice])];
  story(`${id}: each of ${choices.length} choices finished as the prototype finishes it`, () => {
    const differ = choices.flatMap(choice => {
      const ours: RoomFiles = finishes.finish(own, choice, catalog);
      const their = prototype.finishOf(theirs, choice, theirCatalog);
      const a = said(ours.scene, ours.cabinets, 'options');
      const b = said(field(their, 'scene'), field(their, 'cabinets'), 'chosen');
      const checks = [[...finishes.check(ours, catalog).items].sort().join('; '),
        prototype.finishChecks(their, theirCatalog).flatMap(each => each.items).sort().join('; ')];
      return [...a.filter(line => !b.includes(line)).map(line =>
        `${JSON.stringify(choice)}: ${line}, not the prototype's`),
      ...b.filter(line => !a.includes(line)).map(line =>
        `${JSON.stringify(choice)}: the prototype's ${line}, not the module's`),
      ...(checks[0] === checks[1] ? [] : [`${JSON.stringify(choice)}: check ${checks[0]} vs`
        + ` ${checks[1]}`])];
    });
    show('those not as the prototype\'s', differ, []);
  });
}
