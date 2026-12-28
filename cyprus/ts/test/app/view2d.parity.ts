// ts/test/app/view2d.parity.ts: app/view2d against the prototype: the house's plan, the
// prototype's (proto/app/view2d.js, its house assembled by its own modules) and the module's (the
// house's file and its model in 3D), in app.json's settings. Compared: the note; what is drawn,
// element by element as SVG's text, but what the cut meets (the prototype cuts each prism, the
// module each solid: its pieces split elsewhere): its area by its fill. Not as the prototype: the
// kitchen's hood, its lowest point at the ground's cut (2020): over it, dashed; the prototype's
// reaches 2 mm lower (its filter and light strips, not drawn by library/shapes): under it. The
// prototype is only read.
// Run: npx tsx ts/test/app/view2d.parity.ts > ts/test/app/view2d.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { PlanSettings, Views2d } from '../../api/app/view2d';
import type { Hierarchies } from '../../api/core/hierarchy';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import type { Catalogs } from '../../api/library/catalog';
import { show, story } from '../../show';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const DATA = new URL('data/', ROOT);
const PROTO = new URL('proto/', ROOT);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { hierarchy }: { readonly hierarchy: Hierarchies } =
  await import(new URL('core/hierarchy.js', JS).href);
const { views2d }: { readonly views2d: Views2d } = await import(new URL('app/view2d.js', JS).href);

/** what the prototype gives */
const prototypeView: {
  planOf(hierarchy: unknown, catalog: unknown, settings: PlanSettings):
    { readonly svg: string; readonly note: string }
} = await import(new URL('app/view2d.js', PROTO).href);
const prototypeHouse: {
  assembleHouse(catalog: unknown): Promise<{ readonly hierarchy: unknown }>
} = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: { openCatalog(): Promise<unknown> } =
  await import(new URL('library/catalog.js', PROTO).href);

const app: { readonly view: { readonly plan: PlanSettings } } =
  JSON.parse(await readFile(new URL('app/app.json', PROTO), 'utf8'));
const settings = app.view.plan;
const theirCatalog = await prototypeLibrary.openCatalog();
const { hierarchy: theirHouse } = await prototypeHouse.assembleHouse(theirCatalog);
const theirs = prototypeView.planOf(theirHouse, theirCatalog, settings);

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model.house)));
const ours = views2d.plan(model, model3d, catalog, settings);

/** an SVG's elements, each its text */
const elements = (svg: string): readonly string[] => svg.match(/<[a-z]+[^>]*>/g) ?? [];

/** what the cut meets: a polygon filled, no stroke */
const isCut = (element: string): boolean => element.startsWith('<polygon')
  && !element.includes('stroke=');
/** a polygon's area (m²), by its points */
function areaOf(element: string): number {
  const points = (element.match(/points="([^"]*)"/)?.[1] ?? '').split(' ')
    .map(pair => pair.split(',').map(Number));
  let twice = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length] ?? p;
    twice += (p[0] ?? 0) * (q[1] ?? 0) - (q[0] ?? 0) * (p[1] ?? 0);
  });
  return Math.abs(twice) / 2 / 1e6;
}
const cutAreas = (svg: string): readonly string[] => {
  const areas = new Map<string, number>();
  for (const element of elements(svg).filter(isCut)) {
    const fill = element.match(/fill="([^"]*)"/)?.[1] ?? '';
    areas.set(fill, (areas.get(fill) ?? 0) + areaOf(element));
  }
  return [...areas].sort().map(([fill, area]) => `${fill} ${area.toFixed(3)}`);
};
/** the hood: over the cut, dashed (ours); under it (the prototype's) */
const HOOD = 'points="-15730,-25197 -15340,-25197 -15340,-24599 -15730,-24599"';

story('The plan: its note, what it draws', () => {
  show('the note', ours.note, theirs.note);
  const mine = elements(ours.svg).filter(each => !isCut(each));
  const their = elements(theirs.svg).filter(each => !isCut(each));
  show('all but the cut: as many', mine.length, their.length);
  show('all but the cut: only ours', mine.filter(each => !their.includes(each)), [
    `<polygon ${HOOD} fill="none" stroke="#8a8d88" stroke-width="6" stroke-dasharray="70 50"/>`]);
  show('all but the cut: only the prototype\'s', their.filter(each => !mine.includes(each)),
    [`<polygon ${HOOD} fill="#fbfaf7" stroke="#7b827e" stroke-width="6"/>`]);
  show('what the cut meets: its area (m²) by its fill', cutAreas(ours.svg), cutAreas(theirs.svg));
});
