// ts/src/core/json.ts: the implementation of api/core/json.ts.

import type { Json, Jsons } from '../../api/core/json';

/* ================= READ ================= */

/** what a value of a file is, in words */
function kind(value: unknown): string {
  if (value === undefined || value === null) return 'nothing';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return 'a flag';
  if (Array.isArray(value)) return 'a list';
  return typeof value === 'object' ? 'an object' : typeof value;
}

/** an object's fields; undefined: not an object */
function fieldsOf(value: unknown): Map<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  return new Map(Object.entries(value));
}

/** missing: not there, or null in the file (JSON's only way to say so) */
const missing = (value: unknown): boolean => value === undefined || value === null;

/** a value of a file at its path; where: the file */
function valueAt(value: unknown, where: string, path: string): Json {
  const here = path ? `${where}: ${path}` : where;
  const expected = (wanted: string): never => {
    throw new Error(`${here}: ${wanted}; is ${kind(value)}`);
  };
  const child = (key: string): string => (path ? `${path}.${key}` : key);
  const fields = (): Map<string, unknown> => fieldsOf(value) ?? expected('an object');

  const self: Json = {
    at(key) {
      const field = fields().get(key);
      if (missing(field)) throw new Error(`${here}: ${key} missing`);
      return valueAt(field, where, child(key));
    },
    maybe(key) {
      const field = fields().get(key);
      return missing(field) ? undefined : valueAt(field, where, child(key));
    },
    fail(what) {
      throw new Error(`${here}: ${what}`);
    },
    text() {
      return typeof value === 'string' ? value : expected('a text');
    },
    number() {
      return typeof value === 'number' && Number.isFinite(value) ? value : expected('a number');
    },
    flag() {
      return typeof value === 'boolean' ? value : expected('a flag');
    },
    oneOf(words) {
      const word = words.find(w => w === value);
      return word ?? expected(`one of ${words.join(', ')}`);
    },
    list() {
      if (!Array.isArray(value)) return expected('a list');
      const items: readonly unknown[] = value;
      return items.map((item, i) => valueAt(item, where, `${path}[${i}]`));
    },
    entries() {
      const present = [...fields()].filter(([, field]) => !missing(field));
      const entry = ([key, field]: readonly [string, unknown]): readonly [string, Json] =>
        [key, valueAt(field, where, child(key))];
      return present.map(entry);
    }
  };
  return self;
}

/** the data of a file of this format and version: the file less its format and version */
function file(value: unknown, format: string, version: number, where: string): Json {
  const fields = fieldsOf(value);
  if (fields === undefined) throw new Error(`${where}: not a file of data; is ${kind(value)}`);
  const its = `${String(fields.get('format'))} ${String(fields.get('version'))}`;
  if (fields.get('format') !== format || fields.get('version') !== version) {
    throw new Error(`${where}: ${its}, the code reads ${format} ${version}`);
  }
  const data = [...fields].filter(([key]) => key !== 'format' && key !== 'version');
  return valueAt(Object.fromEntries(data), where, '');
}

async function read(url: URL, format: string, version: number, where: string): Promise<Json> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${where}: ${response.status}`);
  const body = await response.text();
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch (e) {
    throw new Error(`${where}: ${e instanceof Error ? e.message : String(e)}`);
  }
  return file(value, format, version, where);
}

/* ================= WRITE ================= */

const quoted = (key: string): string => JSON.stringify(key);

/** keys in natural order: a run of digits by its number (2 before 10), the rest by code unit */
function natural(a: string, b: string): number {
  const runs = (key: string): readonly string[] => key.match(/\d+|\D+/g) ?? [];
  const ra = runs(a);
  const rb = runs(b);
  for (let i = 0; i < Math.min(ra.length, rb.length); i++) {
    const x = ra[i] ?? '';
    const y = rb[i] ?? '';
    if (x === y) continue;
    const digits = /^\d/.test(x) && /^\d/.test(y);
    if (digits && Number(x) !== Number(y)) return Number(x) - Number(y);
    if (digits) return x.length - y.length;
    return x < y ? -1 : 1;
  }
  return ra.length - rb.length;
}

/** an object's fields to write: those not undefined, their keys in natural order */
function written(value: Map<string, unknown>): readonly (readonly [string, unknown])[] {
  const present = [...value].filter(([, field]) => field !== undefined);
  return present.sort(([a], [b]) => natural(a, b));
}

/** a value on one line: ", " and ": " between; a field undefined is not written */
function line(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`json: ${value} is not data`);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return `[${items.map(line).join(', ')}]`;
  }
  const fields = fieldsOf(value);
  if (fields === undefined) throw new Error(`json: ${kind(value)} is not data`);
  const pairs = written(fields).map(([key, field]) => `${quoted(key)}: ${line(field)}`);
  return `{${pairs.join(', ')}}`;
}

/** a field of the file: on its line, or open: an item or an entry a line */
function field(key: string, value: unknown, open: boolean): string {
  if (!open) return ` ${quoted(key)}: ${line(value)}`;
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return ` ${quoted(key)}: [\n${items.map(item => `  ${line(item)}`).join(',\n')}\n ]`;
  }
  const fields = fieldsOf(value);
  if (fields === undefined) return ` ${quoted(key)}: ${line(value)}`;
  const entries = written(fields).map(([name, entry]) => `  ${quoted(name)}: ${line(entry)}`);
  return ` ${quoted(key)}: {\n${entries.join(',\n')}\n }`;
}

function text(format: string, version: number, data: object,
  open: (key: string, value: unknown) => boolean): string {
  const head = [` "format": ${quoted(format)}`, ` "version": ${line(version)}`];
  const fields = written(new Map(Object.entries(data)));
  const lines = fields.map(([key, value]) => field(key, value, open(key, value)));
  return `{\n${[...head, ...lines].join(',\n')}\n}\n`;
}

export const json: Jsons = { read, file, text };
