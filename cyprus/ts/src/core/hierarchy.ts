// ts/src/core/hierarchy.ts: core/hierarchy, implemented. Its contract: ts/api/core/hierarchy.ts.
//
// The tree is read once into nodes, each with its parent, children and frame in the root's axes
// kept beside it; every question after is a lookup.

import type { Box, Frame } from '../../api/core/geometry';
import type { Hierarchies, Hierarchy, Node, NodeIn } from '../../api/core/hierarchy';
import { geometry } from './geometry';

/** letters, digits, - and _ */
const ID = /^[A-Za-z0-9_-]+$/;

/** hierarchies.create */
function create<D>(rootIn: NodeIn<D>): Hierarchy<D> {
  const PARENT = new Map<Node<D>, Node<D> | undefined>();
  const CHILDREN = new Map<Node<D>, readonly Node<D>[]>();
  const FRAME = new Map<Node<D>, Frame>();
  const BY_PATH = new Map<string, Node<D>>();
  const ORDER: Node<D>[] = [];

  /** a node read, under its parent at its path, and all under it */
  function read(n: NodeIn<D>, parent: Node<D> | undefined, path: string): Node<D> {
    const extent = n.extent ? { extent: n.extent } : {};
    const node: Node<D> = Object.freeze({ id: n.id, path, at: n.at, turn: n.turn, data: n.data,
      ...extent });
    const own: Frame = { at: n.at, turn: n.turn };
    const frame = parent ? geometry.frame.compose(frameOf(parent), own) : own;
    PARENT.set(node, parent);
    FRAME.set(node, frame);
    BY_PATH.set(path, node);
    ORDER.push(node);
    const ids = new Set<string>();
    const children = (n.children ?? []).map(c => {
      const where = path || '(root)';
      if (!ID.test(c.id)) throw new Error(`hierarchy: ${where}: an id ${JSON.stringify(c.id)}`);
      if (ids.has(c.id)) throw new Error(`hierarchy: ${where}: two children ${c.id}`);
      ids.add(c.id);
      return read(c, node, path ? `${path}/${c.id}` : c.id);
    });
    CHILDREN.set(node, children);
    return node;
  }

  /** a node of this tree, or it throws */
  function known(n: Node<D>): Node<D> {
    if (!FRAME.has(n)) throw new Error(`hierarchy: ${n.path || n.id}: a node not of this tree`);
    return n;
  }

  function frameOf(n: Node<D>): Frame {
    const frame = FRAME.get(known(n));
    if (!frame) throw new Error(`hierarchy: ${n.path}: no frame`);
    return frame;
  }

  function chain(n: Node<D>): readonly Node<D>[] {
    const out: Node<D>[] = [];
    for (let m: Node<D> | undefined = known(n); m; m = PARENT.get(m)) out.unshift(m);
    return out;
  }

  function box(n: Node<D>): Box | undefined {
    const extent = known(n).extent;
    return extent ? geometry.frame.box(frameOf(n), extent) : undefined;
  }

  function inherit<T>(n: Node<D>, pick: (data: D) => T | undefined): T | undefined {
    for (let m: Node<D> | undefined = known(n); m; m = PARENT.get(m)) {
      const value = pick(m.data);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  if (!ID.test(rootIn.id)) throw new Error(`hierarchy: the root's id ${JSON.stringify(rootIn.id)}`);
  const root = read(rootIn, undefined, '');
  return {
    root,
    find: path => BY_PATH.get(path),
    parent: n => PARENT.get(known(n)),
    children: n => CHILDREN.get(known(n)) ?? [],
    chain,
    frame: frameOf,
    box,
    inherit,
    nodes: () => ORDER
  };
}

/* ================= THE MODULE ================= */

export const hierarchy: Hierarchies = { create };
