// ts/diagram/make.ts: the project's diagrams made again from its code: doc/project.svg (the
// folders, their modules, what each reads and imports), doc/flow.svg (the data from the files
// through the operations, each handing its result on), doc/types.svg (the house's tree as it is
// assembled: each kind of node under its parent's, how many; the types of the contracts, what
// each refers to). Nothing is listed by hand: the modules, their operations, their types, the
// calls and the reads are the TypeScript compiler's reading of api/ and src/ (diagram/code.ts),
// the tree is the house assembled (js/); laid out by ELK (diagram/render.ts).
// Run: npx tsx ts/diagram/make.ts

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { TreeNode } from '../api/core/hierarchy';
import type { HouseNode, Houses } from '../api/house/assembly';
import type { Catalogs } from '../api/library/catalog';
import type { RoomNode } from '../api/room/assembly';
import { codeOf } from './code';
import type { Module, Operation } from './code';
import { draw, wrap } from './render';
import type { Box, Cluster, Edge } from './render';

const ROOT = new URL('../../', import.meta.url);
const code = codeOf(fileURLToPath(ROOT));
const id = (text: string): string => text.replace(/[^\w]/g, '_');
const FOLDERS = ['core', 'library', 'room', 'house'];
const folderOf = (path: string): string => path.slice(0, path.indexOf('/'));
const dataId = (format: string): string => `data_${format}`;
const footer = 'Made by ts/diagram/make.ts from the code (the TypeScript compiler reading api/ and'
  + ' src/), nothing written by hand; laid out by ELK (elkjs, layered, orthogonal).';

/** a module's operations, those giving the same as five or more others as one */
interface Step {
  readonly id: string;
  readonly module: string;
  readonly title: string;
  readonly operations: readonly Operation[];
}
function stepsOf(module: Module): readonly Step[] {
  const byGives = new Map<string, Operation[]>();
  for (const operation of module.operations) {
    const key = operation.gives.join() || operation.name;
    byGives.set(key, [...byGives.get(key) ?? [], operation]);
  }
  return [...byGives].flatMap(([gives, operations]): Step[] => (operations.length > 5
    ? [{ id: id(`${module.path}/${gives}`), module: module.path, operations,
      title: `${operations.length} operations` }]
    : operations.map(operation => ({ id: id(`${module.path}/${operation.name}`),
      module: module.path, title: operation.name, operations: [operation] }))));
}

/* ================= THE PROJECT ================= */

async function projectSvg(): Promise<string> {
  const edges: Edge[] = [];
  const reads = new Map<string, Set<string>>();
  for (const module of code.modules) {
    for (const imported of module.imports) {
      edges.push({ from: id(module.path), to: id(imported), kind: 'import' });
    }
    for (const library of module.libraries) {
      edges.push({ from: id(module.path), to: id(`npm_${library}`), kind: 'ref' });
    }
    for (const format of new Set(module.operations.flatMap(operation => operation.reads))) {
      reads.set(format, new Set([...reads.get(format) ?? [], module.path]));
      edges.push({ from: dataId(format), to: id(module.path), kind: 'read' });
    }
  }
  const unread = code.data.filter(files => !reads.has(files.format));
  const libraries = [...new Set(code.modules.flatMap(module => module.libraries))].sort();
  const versions = await Promise.all(libraries.map(async name => {
    const text = await readFile(new URL(`node_modules/${name}/package.json`, ROOT), 'utf8');
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && 'version' in parsed
      ? String(parsed.version) : '?';
  }));
  const clusters: Cluster[] = FOLDERS.map(folder => ({
    id: `dir_${folder}`, title: `${folder}/`,
    children: code.modules.filter(module => folderOf(module.path) === folder).map((module): Box =>
      ({
      id: id(module.path), kind: 'module', title: module.path.slice(folder.length + 1),
      lines: [...wrap(module.note.split(' '), 46, ' '),
        ...module.offers.length ? wrap(module.offers, 46).slice(0, 4) : ['types only']]
    }))
  }));
  return draw({
    title: 'Cyprus: the project',
    subtitle: 'The folders of ts/src, their modules (each its contract\'s note, its operations),'
      + ' the data each reads, the libraries; an arrow: who imports whom.'
      + (unread.length ? ` Read by none: ${unread.map(each => each.pattern).join(', ')}.`
        : ' Every data file is read.'),
    legend: [{ box: 'module', text: 'a module (api/ + src/)' }, { box: 'data', text: 'data/' },
      { box: 'library', text: 'a library (npm)' }, { edge: 'import', text: 'imports' },
      { edge: 'read', text: 'reads' }, { edge: 'ref', text: 'uses' }],
    children: [
      { id: 'dir_data', title: 'data/', children: code.data.map((files): Box => ({
        id: dataId(files.format), kind: 'data', title: files.pattern,
        lines: [`format ${files.format}${files.count > 1 ? `, ${files.count} files` : ''}`] })) },
      ...clusters,
      { id: 'dir_npm', title: 'libraries',
        note: 'node_modules beside; in the page: its import map',
        children: libraries.map((name, i): Box => ({ id: id(`npm_${name}`), kind: 'library',
          title: `${name} ${versions[i] ?? ''}`, lines: [] })) }
    ],
    edges, footer
  });
}

/* ================= THE FLOW ================= */

async function flowSvg(): Promise<string> {
  const modules = code.modules.filter(module => !module.path.startsWith('core/'));
  const steps = modules.flatMap(stepsOf);
  const stepOf = new Map(steps.flatMap(step =>
    step.operations.map(operation => [`${operation.module}/${operation.name}`, step])));
  const edges: Edge[] = [];
  const seen = new Set<string>();
  const add = (edge: Edge): void => {
    const key = `${edge.from}>${edge.to}`;
    if (seen.has(key) || edge.from === edge.to) return;
    seen.add(key);
    edges.push(edge);
  };
  for (const step of steps) {
    for (const operation of step.operations) {
      for (const format of operation.reads) {
        add({ from: dataId(format), to: step.id, kind: 'read' });
      }
      for (const called of operation.calls) {
        const from = stepOf.get(called);
        if (from === undefined) continue;
        const gives = from.operations[0]?.gives.join(', ');
        add({ from: from.id, to: step.id, kind: 'flow', ...gives ? { label: gives } : {} });
      }
    }
  }
  /* a result handed on: what one gives, another takes, not called by it */
  for (const step of steps) {
    for (const other of steps) {
      if (step === other) continue;
      const gives = new Set(step.operations.flatMap(operation => operation.gives));
      const handed = [...new Set(other.operations.flatMap(operation => operation.takes))]
        .filter(type => gives.has(type));
      if (handed.length) {
        add({ from: step.id, to: other.id, kind: 'ref', label: handed.join(', ') });
      }
    }
  }
  const out = new Set(edges.map(edge => edge.from));
  const used = new Set(edges.flatMap(edge => [edge.from, edge.to]));
  const read = new Set(modules.flatMap(module => module.operations.flatMap(each => each.reads)));
  const ends = steps.filter(step => used.has(step.id) && !out.has(step.id));
  const clusters: Cluster[] = FOLDERS.filter(folder => folder !== 'core').map(folder => ({
    id: `dir_${folder}`, title: `${folder}/`,
    children: modules.filter(module => folderOf(module.path) === folder).flatMap(module => {
      const own = steps.filter(step => step.module === module.path && used.has(step.id));
      return own.length ? [{ id: `m_${id(module.path)}`, title: module.path,
        children: own.map((step): Box => {
          const [first] = step.operations;
          const signature = step.operations.length > 1
            ? wrap(step.operations.map(each => each.name), 40).slice(0, 2)
            : [`(${first?.takesText ?? ''})`];
          return { id: step.id, kind: ends.includes(step) ? 'output' : 'operation',
            title: step.title, lines: [...signature,
              `→ ${first?.gives.join(', ') || first?.givesText || ''}`] };
        }) }] : [];
    })
  }));
  return draw({
    title: 'Cyprus: the flow of the data',
    subtitle: 'From the data files through the operations of the modules: what each reads, whom it'
      + ' calls (its result into the caller), what it gives that another takes (handed on by the'
      + ' caller of both). An end: what no operation takes yet (the views of app/ are to come).',
    legend: [{ box: 'data', text: 'data/' }, { box: 'operation', text: 'an operation' },
      { box: 'output', text: 'an end' }, { edge: 'read', text: 'reads' },
      { edge: 'flow', text: 'called: its result into the caller' },
      { edge: 'ref', text: 'its result taken by another' }],
    children: [
      { id: 'dir_data', title: 'data/', children: code.data.filter(files => read.has(files.format))
        .map((files): Box => ({ id: dataId(files.format), kind: 'data', title: files.pattern,
          lines: [`format ${files.format}`] })) },
      ...clusters
    ],
    edges, footer, layer: 56
  });
}

/* ================= THE TYPES ================= */

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}

async function typesSvg(): Promise<string> {
  globalThis.fetch = fromDisk;
  const JS = new URL('js/', ROOT);
  const { houses }: { readonly houses: Houses } =
    await import(new URL('house/assembly.js', JS).href);
  const { catalogs }: { readonly catalogs: Catalogs } =
    await import(new URL('library/catalog.js', JS).href);
  const DATA = new URL('data/', ROOT);
  const catalog = await catalogs.open(new URL('library/', DATA));
  const model = await houses.read(new URL('house/model.json', DATA));
  const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
    catalog);
  /* each kind of node: how many, under which parent's kind, how many times */
  const counts = new Map<string, number>();
  const under = new Map<string, number>();
  const walk = (node: TreeNode<HouseNode | RoomNode>, parent: string | undefined): void => {
    const { kind } = node.data;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const key = `${parent ?? ''}>${kind}`;
    if (parent !== undefined) under.set(key, (under.get(key) ?? 0) + 1);
    for (const child of node.children ?? []) walk(child, kind);
  };
  walk(house.tree, undefined);
  const tree: Cluster = { id: 'tree', title: 'the house as assembled (house/assembly)',
    note: 'each kind of node: how many; under its parent\'s kind: how many times',
    children: [...counts].map(([kind, count]): Box => ({ id: `k_${id(kind)}`, kind: 'node',
      title: kind, lines: [`×${count}`] })) };
  const treeEdges: Edge[] = [...under].filter(([key]) => key.split('>')[0] !== key.split('>')[1])
    .map(([key, count]) => ({ from: `k_${id(key.split('>')[0] ?? '')}`,
      to: `k_${id(key.split('>')[1] ?? '')}`, kind: 'child', label: `×${count}` }));
  /* the contracts' types, a module a cluster, one under another; an arrow: a type of the same
     module a field is of; another module's: named in its lines */
  const moduleOf = new Map(code.modules.flatMap(module =>
    module.contracts.map(contract => [contract.name, module.path])));
  const typeId = (module: string, name: string): string => `t_${id(module)}_${name}`;
  const withTypes = code.modules.filter(module => module.contracts.length);
  const contracts: Cluster = { id: 'contracts', title: 'the contracts (api/): their types',
    note: 'each its fields; an arrow: a field of a type of its module; others: named',
    children: withTypes.map((module): Cluster => ({
      id: `c_${id(module.path)}`, title: module.path, children: module.contracts.map(
        (contract): Box => {
          const others = contract.refers.filter(name => moduleOf.get(name) !== module.path)
            .map(name => `${name} (${moduleOf.get(name) ?? ''})`);
          return { id: typeId(module.path, contract.name), kind: 'type', title: contract.name,
            lines: [...wrap(contract.fields, 40).slice(0, 3),
              ...others.length ? wrap([`uses ${others[0] ?? ''}`, ...others.slice(1)], 40)
                .slice(0, 2) : []] };
        }) })) };
  const refEdges: Edge[] = withTypes.flatMap(module => module.contracts.flatMap(contract =>
    contract.refers.filter(name => moduleOf.get(name) === module.path).map((name): Edge => ({
      from: typeId(module.path, contract.name), to: typeId(module.path, name), kind: 'ref' }))));
  const column: Edge[] = withTypes.slice(1).map((module, i) => ({
    from: `c_${id(withTypes[i]?.path ?? '')}`, to: `c_${id(module.path)}`, kind: 'order' }));
  return draw({
    title: 'Cyprus: the types',
    subtitle: 'Above: the house\'s tree as house/assembly builds it from data/ (each kind of node,'
      + ' how many, who holds whom). Below: every type of the contracts, its fields, the types they'
      + ' are of.',
    legend: [{ box: 'node', text: 'a kind of node: ×count' }, { edge: 'child', text: 'holds' },
      { box: 'type', text: 'a type: its fields' }, { edge: 'ref', text: 'a field of that type' }],
    children: [tree, contracts],
    edges: [...treeEdges, ...refEdges, ...column,
      { from: 'tree', to: 'contracts', kind: 'order' }],
    footer: 'Made by ts/diagram/make.ts: the tree by assembling the house (js/), the types by the'
      + ' TypeScript compiler reading api/; laid out by ELK (elkjs, layered, orthogonal).',
    spacing: 16, layer: 34
  });
}

for (const [name, svg] of [['project', await projectSvg()], ['flow', await flowSvg()],
  ['types', await typesSvg()]]) {
  await writeFile(new URL(`doc/${name}.svg`, ROOT), svg ?? '');
  console.log(`doc/${name}.svg`);
}
