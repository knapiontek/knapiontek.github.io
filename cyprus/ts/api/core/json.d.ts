// ts/api/core/json.d.ts: the contract of core/json. Types only: no code, nothing to run.
//
// A file of data: JSON of a format and its version, {"format": …, "version": …, the data}. Its
// data read as it is checked, and data written as such a file. The module that owns a file reads
// it with these into its own types; nothing here knows any file.
//
// Rules:
//   - a read gives its type or throws, saying where: the file, then the path in it
//     (room: a.scene.json: tiles.floor.dir: one of x, y; is "z").
//   - null in a file is a value missing.
//   - every operation has a caller: an operation the project does not call is not here.

/* ================= OPERATIONS ================= */

/** a value of a file, where it stands in it */
export interface Json {
  /** a field that must be there */
  required(key: string): Json;
  /** a field that may be missing; undefined: missing */
  optional(key: string): Json | undefined;
  /** throws, saying where: the file, this value's path, then what is wrong (a fault its module
      finds: a key not known, a colour not #rrggbb) */
  fail(what: string): never;
  string(): string;
  number(): number;
  boolean(): boolean;
  /** a text, one of these words */
  oneOf<const Word extends string>(words: readonly Word[]): Word;
  array(): readonly Json[];
  /** an object's fields, in the file's order */
  entries(): readonly (readonly [string, Json])[];
}

/** the module: what the implementation gives */
export interface Jsons {
  /** the data of the file at url, of this format and version; where: who reads it, the file */
  read(url: URL, format: string, version: number, where: string): Promise<Json>;
  /** the data of a file already in hand (an editor's), of this format and version */
  file(value: unknown, format: string, version: number, where: string): Json;
  /** data as a file, as the repo writes it: the format and version, then a field a line; an open
      field (open says which) an item or an entry a line. An object's keys in natural order
      (downlight2 before downlight10), a list's items as they are: a change, a small diff */
  fileText(format: string, version: number, data: object,
    open: (key: string, value: unknown) => boolean): string;
}
