// ts/api/core/json.d.ts: the contract of core/json. Types only: no code, nothing to run.
//
// A file of data: JSON of a format and its version, {"format": …, "version": …, the data}. Its
// text parsed once (JSON.parse), then checked against a schema (Valibot: valibot.dev, the
// schemas written with it, beside the types they check). Checked, the data is of its type: every
// field there, of its kind, no other. Data written back as such a file's text: an object a
// field a line, a list of values on its line. The module that owns a file reads it with these;
// nothing here knows any file.
//
// A schema is Valibot's own (v.strictObject, v.array, v.picklist, v.record, v.exactOptional,
// v.pipe with v.check). An object's fields are written `satisfies Fields<T>`: the compiler sees
// that they are the type's, every one and no other, each of its field's type.
//
// Rules:
//   - a check gives its type or throws, saying where: the file, then the path in it, then what
//     is wrong (room: a.scene.json: cabinets[1].front: "S" | "E" | "N" | "W"; is "X").
//   - every operation has a caller: an operation the project does not call is not here.

import type { ExactOptionalSchema, GenericSchema } from 'valibot';
import type { Range, Vec2, Vec3 } from './geometry';

/* ================= SCHEMAS ================= */

/** what a value must be: a Valibot schema whose output is T */
export type Schema<T> = GenericSchema<unknown, T>;

/** a field that may be missing, by its schema */
export type Optional<T> = ExactOptionalSchema<Schema<T>, undefined>;

/** the keys of a type that may be missing */
type OptionalKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T];

/** an object's fields, each by its schema: one that may be missing by an Optional */
export type Fields<T> = {
  readonly [K in keyof T]-?: K extends OptionalKeys<T> ? Optional<Exclude<T[K], undefined>>
    : Schema<T[K]>;
};

/* ================= THE MODULE ================= */

export interface Jsons {
  /** a point on a plan, in space: two numbers, three */
  readonly vec2: Schema<Vec2>;
  readonly vec3: Schema<Vec3>;
  /** a range: two numbers, the low first */
  readonly range: Schema<Range>;
  /** a value in hand checked (a product's fields with its options over them): of its type, or a
      throw saying where (where: who checks it, what it is) */
  check<T>(schema: Schema<T>, value: unknown, where: string): T;
  /** the file at url: of this format and version, its data checked; where: who reads it, the
      file (room: a.scene.json) */
  read<T>(url: URL, format: string, version: number, where: string, schema: Schema<T>):
    Promise<T>;
  /** a file already in hand (an editor's draft), as read checks it */
  file<T>(value: unknown, format: string, version: number, where: string, schema: Schema<T>): T;
  /** data as a file's text, as the repo writes it: the format and version first, then its
      fields; an object opened, a field a line, as deep as the data goes, indented by one; a
      list with no object in it on its line ([2510, 2190], ["sink", "bins"]), a list of
      objects opened, an item a line. An
      object's keys in natural order (downlight2 before downlight10), a list's items as they
      are: a change, a small diff */
  stringify(format: string, version: number, data: object): string;
}
