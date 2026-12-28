// ts/src/core/hierarchy.ts: core/hierarchy, implemented. Its contract: api/core/hierarchy.d.ts.
//
// The tree is read once into nodes, each with its parent, children and frame in the root's axes
// kept beside it; every question after is a lookup.

import type { Box, Frame } from '../../api/core/geometry.js';
import type { Hierarchies, Hierarchy, Node, TreeNode } from '../../api/core/hierarchy.js';
import { geometry } from './geometry.js';

/** letters, digits, - and _ */
const ID = /^[A-Za-z0-9_-]+$/;

/** hierarchies.create */
function create<Data>(rootIn: TreeNode<Data>): Hierarchy<Data> {
  const PARENT = new Map<Node<Data>, Node<Data> | undefined>();
  const CHILDREN = new Map<Node<Data>, readonly Node<Data>[]>();
  const FRAME = new Map<Node<Data>, Frame>();
  const BY_PATH = new Map<string, Node<Data>>();
  const ORDER: Node<Data>[] = [];

  /** a node read, under its parent at its path, and all under it */
  function read(given: TreeNode<Data>, parent: Node<Data> | undefined, path: string): Node<Data> {
    const extent = given.extent ? { extent: given.extent } : {};
    const node: Node<Data> = Object.freeze({
      id: given.id, path, offset: given.offset, turn: given.turn, data: given.data, ...extent
    });
    const own: Frame = { offset: given.offset, turn: given.turn };
    const frame = parent ? geometry.frame.compose(frameOf(parent), own) : own;
    PARENT.set(node, parent);
    FRAME.set(node, frame);
    BY_PATH.set(path, node);
    ORDER.push(node);
    const ids = new Set<string>();
    const children = (given.children ?? []).map(child => {
      const where = path || '(root)';
      const id = JSON.stringify(child.id);
      if (!ID.test(child.id)) throw new Error(`hierarchy: ${where}: an id ${id}`);
      if (ids.has(child.id)) throw new Error(`hierarchy: ${where}: two children ${child.id}`);
      ids.add(child.id);
      return read(child, node, path ? `${path}/${child.id}` : child.id);
    });
    CHILDREN.set(node, children);
    return node;
  }

  /** a node of this tree, or it throws */
  function known(node: Node<Data>): Node<Data> {
    const named = node.path || node.id;
    if (!FRAME.has(node)) throw new Error(`hierarchy: ${named}: a node not of this tree`);
    return node;
  }

  function frameOf(node: Node<Data>): Frame {
    const frame = FRAME.get(known(node));
    if (!frame) throw new Error(`hierarchy: ${node.path}: no frame`);
    return frame;
  }

  function chain(node: Node<Data>): readonly Node<Data>[] {
    const out: Node<Data>[] = [];
    for (let above: Node<Data> | undefined = known(node); above; above = PARENT.get(above)) {
      out.unshift(above);
    }
    return out;
  }

  function box(node: Node<Data>): Box | undefined {
    const extent = known(node).extent;
    return extent ? geometry.frame.placeBox(frameOf(node), extent) : undefined;
  }

  function inherit<Value>(node: Node<Data>,
    pick: (data: Data) => Value | undefined): Value | undefined {
    for (let above: Node<Data> | undefined = known(node); above; above = PARENT.get(above)) {
      const value = pick(above.data);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  if (!ID.test(rootIn.id)) throw new Error(`hierarchy: the root's id ${JSON.stringify(rootIn.id)}`);
  const root = read(rootIn, undefined, '');
  return {
    root,
    find: path => BY_PATH.get(path),
    parent: node => PARENT.get(known(node)),
    children: node => CHILDREN.get(known(node)) ?? [],
    chain,
    frame: frameOf,
    box,
    inherit,
    nodes: () => ORDER
  };
}

/* ================= THE MODULE ================= */

export const hierarchy: Hierarchies = { create };
