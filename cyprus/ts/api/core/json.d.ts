// ts/api/core/json.d.ts: the contract of core/json. Types only: no code, nothing to run.
//
// A file of data: JSON of a format and its version, {"format": …, "version": …, the data}. Its
// text parsed once, then checked against a schema: a description of a type, written once beside
// the type, the compiler seeing that the two agree. Checked, the data is of its type: every field
// there, of its kind, no other. Data written back as such a file's text. The module that owns a
// file reads it with these; nothing here knows any file.
//
// Rules:
//   - a check gives its type or throws, saying where: the file, then the path in it
//     (room: a.scene.json: cabinets[1].front: one of S, E, N, W; is "X").
//   - null in a file is a value missing.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Range, Vec2, Vec3 } from './geometry';

/* ================= SCHEMAS ================= */

/** what a value must be */
export interface Schema<T> {
  /** the value, checked: of its type, or a throw saying where (at: the file and the path) */
  check(value: unknown, at: string): T;
}

/** a field that may be missing, by its schema */
export interface Optional<T> {
  readonly optional: Schema<T>;
}

/** the keys of a type that may be missing */
type OptionalKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T];

/** an object's fields, each by its schema: one that may be missing by an Optional */
export type Fields<T> = {
  readonly [K in keyof T]-?: K extends OptionalKeys<T> ? Optional<Exclude<T[K], undefined>>
    : Schema<T[K]>;
};

/* ================= THE MODULE ================= */

export interface Jsons {
  readonly number: Schema<number>;
  readonly text: Schema<string>;
  readonly flag: Schema<boolean>;
  /** two numbers; three numbers; two, the first not over the second */
  readonly vec2: Schema<Vec2>;
  readonly vec3: Schema<Vec3>;
  readonly range: Schema<Range>;
  /** any value, as it is: checked later, by its owner (a product, once its options are on it) */
  readonly value: Schema<unknown>;
  /** a text, one of these words */
  oneOf<const Word extends string>(words: readonly Word[]): Schema<Word>;
  /** two of a kind */
  pair<T>(item: Schema<T>): Schema<readonly [T, T]>;
  list<T>(item: Schema<T>): Schema<readonly T[]>;
  /** a field that may be missing */
  optional<T>(schema: Schema<T>): Optional<T>;
  /** an object: these fields, no other (a key not known: a fault) */
  object<T>(fields: Fields<NoInfer<T>>): Schema<T>;
  /** an object keyed by some of these words, each value by its schema */
  keyed<const Key extends string, T>(keys: readonly Key[], item: Schema<T>):
    Schema<{ readonly [key in Key]?: T }>;
  /** an object of any keys, each value by its schema */
  mapOf<T>(item: Schema<T>): Schema<{ readonly [key: string]: T }>;
  /** an object of any keys, each value by its schema: its entries in the file's order */
  entries<T>(item: Schema<T>): Schema<readonly (readonly [string, T])[]>;
  /** a value of the schema that also keeps a rule: what it must be, said when it does not */
  ruled<T>(schema: Schema<T>, rule: (value: T) => boolean, what: string): Schema<T>;

  /** the file at url: of this format and version, its data checked; where: who reads it, the
      file (room: a.scene.json) */
  read<T>(url: URL, format: string, version: number, where: string, schema: Schema<T>):
    Promise<T>;
  /** a file already in hand (an editor's draft), as read checks it */
  file<T>(value: unknown, format: string, version: number, where: string, schema: Schema<T>): T;
  /** data as a file's text, as the repo writes it: the format and version, then a field a line;
      an open field (open says which) an item or an entry a line. An object's keys in natural
      order (downlight2 before downlight10), a list's items as they are: a change, a small diff */
  stringify(format: string, version: number, data: object,
    open: (key: string, value: unknown) => boolean): string;
}
