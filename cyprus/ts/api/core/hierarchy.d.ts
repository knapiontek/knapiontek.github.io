// ts/api/core/hierarchy.d.ts: the contract of core/hierarchy. Types only: no code, nothing to run.
//
// A tree of things placed in space: each node's axes are its parent's, moved and turned by
// quarter turns (a geometry LocalAxes). The tree answers where a node is in the root's axes,
// whose it is, what it takes from those above it, and which node a path names. It knows nothing
// of what a node is: that is the project's Data, kept and given back, never read.
//
// Rules (and those of core/geometry):
//   - a tree is built once, from its root down, and never changed: a branch is put together
//     before the tree is made of it.
//   - an id is letters, digits, - and _: one step of a path; a path is the ids from the root
//     down, joined by / (the root's path is '').
//   - wrong input throws: an id not of those characters, two siblings of one id, a node not of
//     this tree.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, LocalAxes, Turn, Vec3 } from './geometry';

/* ================= VALUES ================= */

/** a node as given to make a tree: its id, its axes in its parent's, its box there, its data */
export interface TreeNode<Data> {
  readonly id: string;
  /** its zero's offset from its parent's, in its parent's axes */
  readonly offset: Vec3;
  /** its axes: its parent's turned */
  readonly turn: Turn;
  /** its box in its own axes; none: it has none of its own (its shape gives it, elsewhere) */
  readonly extent?: Box;
  readonly data: Data;
  readonly children?: readonly TreeNode<Data>[];
}

/** a node of a tree: as given, with its path; its children are the tree's to give */
export interface Node<Data> {
  readonly id: string;
  readonly path: string;
  readonly offset: Vec3;
  readonly turn: Turn;
  readonly extent?: Box;
  readonly data: Data;
}

/** a check of a tree, for its Documents' Test: its name, what it checks and what it does not,
    what it found (none: all well) */
export interface Check {
  readonly name: string;
  readonly about: string;
  readonly items: readonly string[];
}

/* ================= OPERATIONS ================= */

/** a tree of nodes */
export interface Hierarchy<Data> {
  readonly root: Node<Data>;
  /** the node at a path; undefined: none there */
  find(path: string): Node<Data> | undefined;
  /** undefined for the root */
  parent(node: Node<Data>): Node<Data> | undefined;
  /** in the order given */
  children(node: Node<Data>): readonly Node<Data>[];
  /** from the root down to the node */
  chain(node: Node<Data>): readonly Node<Data>[];
  /** its axes in the root's */
  axes(node: Node<Data>): LocalAxes;
  /** its extent in the root's axes; undefined: it has none */
  box(node: Node<Data>): Box | undefined;
  /** what pick gives of its data, else of the nearest node above it that gives one */
  inherit<Value>(node: Node<Data>, pick: (data: Data) => Value | undefined): Value | undefined;
  /** every node, each before its children */
  nodes(): readonly Node<Data>[];
}

/** the module: what the implementation gives */
export interface Hierarchies {
  /** a tree of the root and all under it */
  create<Data>(root: TreeNode<Data>): Hierarchy<Data>;
}
