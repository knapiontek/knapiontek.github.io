// ts/api/core/hierarchy.ts: the contract of core/hierarchy. Types only: no code, nothing to run.
//
// A tree of things placed in space: each node's axes are its parent's, moved and turned by
// quarter turns (a geometry Frame). The tree answers where a node is in the root's axes, whose it
// is, what it takes from those above it, and which node a path names. It knows nothing of what a
// node is: that is the project's data, D, kept and given back, never read.
//
// Rules (and those of core/geometry):
//   - a tree is built once, from its root down, and never changed: a branch is put together
//     before the tree is made of it.
//   - an id is letters, digits, - and _: one step of a path; a path is the ids from the root
//     down, joined by / (the root's path is '').
//   - wrong input throws: an id not of those characters, two siblings of one id, a node not of
//     this tree.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Frame, Turn, Vec3 } from './geometry';

/* ================= VALUES ================= */

/** a node as given to make a tree: its id, its axes in its parent's, its box there, its data */
export interface NodeIn<D> {
  readonly id: string;
  /** its zero in its parent's axes */
  readonly at: Vec3;
  /** its axes: its parent's turned */
  readonly turn: Turn;
  /** its box in its own axes; none: it has none of its own (its shape gives it, elsewhere) */
  readonly extent?: Box;
  readonly data: D;
  readonly children?: readonly NodeIn<D>[];
}

/** a node of a tree: as given, with its path; its children are the tree's to give */
export interface Node<D> {
  readonly id: string;
  readonly path: string;
  readonly at: Vec3;
  readonly turn: Turn;
  readonly extent?: Box;
  readonly data: D;
}

/* ================= OPERATIONS ================= */

/** a tree of nodes */
export interface Hierarchy<D> {
  readonly root: Node<D>;
  /** the node at a path; undefined: none there */
  find(path: string): Node<D> | undefined;
  /** undefined for the root */
  parent(n: Node<D>): Node<D> | undefined;
  /** in the order given */
  children(n: Node<D>): readonly Node<D>[];
  /** from the root down to n */
  chain(n: Node<D>): readonly Node<D>[];
  /** its axes in the root's */
  frame(n: Node<D>): Frame;
  /** its extent in the root's axes; undefined: it has none */
  box(n: Node<D>): Box | undefined;
  /** what pick gives of its data, else of the nearest node above it that gives one */
  inherit<T>(n: Node<D>, pick: (data: D) => T | undefined): T | undefined;
  /** every node, each before its children */
  nodes(): readonly Node<D>[];
}

/** the module: what the implementation gives */
export interface Hierarchies {
  /** a tree of the root and all under it */
  create<D>(root: NodeIn<D>): Hierarchy<D>;
}
