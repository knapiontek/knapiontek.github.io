// ts/test/project/layers.ts: the direction of the project's dependencies. The modules stand in
// layers, the lowest first: core (geometry, hierarchy, json, paint, plan, surfaces, walk, ui),
// library (catalog, shapes), room (its assembly, cabinets, tiles, docs, finish), house (its assembly,
// shapes, docs), app (the views). A module may use one of a lower layer or of its own, never
// one above it: a room knows no house, the library no room, core no project. What is read:
// every import of every file of api/ and src/ (import, import type, export … from, import()),
// a contract's and its code's alike: a type of a module above is a dependency on it too. Two
// checks: no import up a layer; no circle of modules (a imports b … imports a), within a layer
// too. Each import against the rule, each circle, said where it is.
// Run: npx tsx ts/test/project/layers.ts > ts/test/project/layers.out

/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { show, story } from '../../show';

console.log('project layers');

/** the layers, the lowest first */
const LAYERS: readonly string[] = ['core', 'library', 'room', 'house', 'app'];
const TS = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** every file of a folder, under it */
const filesOf = (folder: string): readonly string[] => readdirSync(folder, { withFileTypes: true })
  .flatMap(entry => (entry.isDirectory() ? filesOf(join(folder, entry.name))
    : entry.name.endsWith('.ts') ? [join(folder, entry.name)] : []));

/** a file's module: its layer and name (api/room/docs.d.ts, src/room/docs.ts: room/docs) */
const moduleOf = (file: string, root: string): string =>
  relative(root, file).replace(/\.d\.ts$|\.ts$|\.js$/, '').split('\\').join('/');

/** an import of a module: where it is, the module importing, the module imported */
interface Import {
  readonly at: string;
  readonly from: string;
  readonly to: string;
}
const IMPORT = /(?:import|export)\s[^;]*?\bfrom\s+'([^']+)'|import\(\s*'([^']+)'\s*\)/g;
const imports: Import[] = [];
for (const part of ['api', 'src']) {
  const root = join(TS, part);
  for (const file of filesOf(root)) {
    const from = moduleOf(file, root);
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(IMPORT)) {
      const target = match[1] ?? match[2];
      /* a library's (valibot, xlsx, alpinejs): none of the project's */
      if (target === undefined || !target.startsWith('.')) continue;
      const resolved = join(dirname(file), target);
      /* src imports the contracts of api/: the module of either */
      const under = [join(TS, 'api'), join(TS, 'src')].find(each =>
        !relative(each, resolved).startsWith('..'));
      if (under === undefined) continue;
      const to = moduleOf(resolved, under);
      const line = text.slice(0, match.index).split('\n').length;
      if (to !== from) imports.push({ at: `${part}/${from}:${line}`, from, to });
    }
  }
}
const layerOf = (module: string): number => LAYERS.indexOf(module.split('/')[0] ?? '');

story('No module uses one of a layer above it', () => {
  show('the modules, each in a layer', [...new Set(imports.flatMap(each => [each.from, each.to]))]
    .filter(module => layerOf(module) < 0), []);
  show(`${imports.length} imports, those up a layer`, imports.filter(each =>
    layerOf(each.to) > layerOf(each.from)).map(each => `${each.at}: ${each.from} → ${each.to}`),
  []);
});

story('No circle of modules', () => {
  const uses = new Map<string, Set<string>>();
  for (const each of imports) uses.set(each.from, (uses.get(each.from) ?? new Set()).add(each.to));
  const circles = new Set<string>();
  const walk = (module: string, path: readonly string[]): void => {
    if (path.includes(module)) {
      const circle = path.slice(path.indexOf(module));
      /* a circle said once, from its least module */
      const least = circle.indexOf([...circle].sort()[0] ?? module);
      circles.add([...circle.slice(least), ...circle.slice(0, least)].join(' → '));
      return;
    }
    for (const next of uses.get(module) ?? []) walk(next, [...path, module]);
  };
  for (const module of uses.keys()) walk(module, []);
  show('the circles', [...circles], []);
});
