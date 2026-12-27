// ts/src/core/json.ts: the implementation of api/core/json.d.ts.
//
// In sections: the schemas made here (a point, a range); what is wrong, in words;
// a file read and checked; data written as a file's text.

import * as v from 'valibot';
import type { Range, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Jsons, Schema } from '../../api/core/json.js';

/* ================= SCHEMAS ================= */

const vec2: Schema<Vec2> = v.strictTuple([v.number(), v.number()]);
const vec3: Schema<Vec3> = v.strictTuple([v.number(), v.number(), v.number()]);
const range: Schema<Range> = v.pipe(v.strictTuple([v.number(), v.number()]),
  v.check(([low, high]) => low <= high, 'the low first'));

/* ================= WHAT IS WRONG ================= */

/** where in the data: its keys by a dot, its items by their number in brackets */
function pathOf(issue: v.BaseIssue<unknown>): string {
  return (issue.path ?? []).reduce((path, step) => (typeof step.key === 'number'
    ? `${path}[${step.key}]` : `${path}${path ? '.' : ''}${String(step.key)}`), '');
}

/** what is wrong, in words: a key missing, a key not known, a value not as it must be */
function whatOf(issue: v.BaseIssue<unknown>): string {
  if (issue.type === 'strict_object' && issue.expected === 'never') return 'not known';
  if (issue.type === 'strict_tuple' && issue.expected === 'never') return 'one too many';
  if (issue.received === 'undefined') return 'missing';
  if (issue.kind === 'validation') return `${issue.message}; is ${JSON.stringify(issue.input)}`;
  const expected = (issue.expected ?? '').replace(/^\((.*)\)$/, '$1');
  return `${expected}; is ${issue.received}`;
}

/** the value checked, or a throw saying where and what is wrong (the first fault) */
function checked<T>(schema: Schema<T>, value: unknown, where: string): T {
  const result = v.safeParse(schema, value, { abortEarly: true });
  if (result.success) return result.output;
  const issue = result.issues[0];
  const path = issue ? pathOf(issue) : '';
  throw new Error(`${
    where
  }: ${path ? `${path}: ` : ''}${issue ? whatOf(issue) : 'not as it must be'}`);
}

/* ================= A FILE READ ================= */

function file<T>(value: unknown, format: string, version: number, where: string,
  schema: Schema<T>): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${where}: not a file of data`);
  }
  const fields = new Map(Object.entries(value));
  const given = `${String(fields.get('format'))} ${String(fields.get('version'))}`;
  if (fields.get('format') !== format || fields.get('version') !== version) {
    throw new Error(`${where}: ${given}, the code reads ${format} ${version}`);
  }
  fields.delete('format');
  fields.delete('version');
  return checked(schema, Object.fromEntries(fields), where);
}

async function read<T>(url: URL, format: string, version: number, where: string,
  schema: Schema<T>): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${where}: ${response.status}`);
  const body = await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    throw new Error(`${where}: ${error instanceof Error ? error.message : String(error)}`);
  }
  return file(parsed, format, version, where, schema);
}

/* ================= DATA AS TEXT ================= */

/** keys in natural order: a run of digits by its number (2 before 10), the rest by code unit */
function natural(first: string, second: string): number {
  const runs = (key: string): readonly string[] => key.match(/\d+|\D+/g) ?? [];
  const firstRuns = runs(first);
  const secondRuns = runs(second);
  for (let i = 0; i < Math.min(firstRuns.length, secondRuns.length); i++) {
    const firstRun = firstRuns[i] ?? '';
    const secondRun = secondRuns[i] ?? '';
    if (firstRun === secondRun) continue;
    const digits = /^\d/.test(firstRun) && /^\d/.test(secondRun);
    const difference = Number(firstRun) - Number(secondRun);
    if (digits && difference !== 0) return difference;
    if (digits) return firstRun.length - secondRun.length;
    return firstRun < secondRun ? -1 : 1;
  }
  return firstRuns.length - secondRuns.length;
}

/** a value as written: an object's keys in natural order, its fields undefined left out, as
    deep as it goes; a number that is no number, a value that is no data, throws */
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return items.map(ordered);
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error(`json: ${value} is not data`);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)
      .sort(([first], [second]) => natural(first, second))
      .map(([key, field]) => [key, ordered(field)]));
  }
  if (['string', 'number', 'boolean'].includes(typeof value)) return value;
  throw new Error(`json: ${typeof value} is not data`);
}

/** an object, or a list with one in it, as deep as it goes */
function holdsObject(value: unknown): boolean {
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return items.some(holdsObject);
  }
  return typeof value === 'object' && value !== null;
}

/** an object opened, a field a line; a list opened, an item a line, unless it holds no
    object: then on its line */
function written(value: unknown, indent: string): string {
  const inner = `${indent} `;
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    if (!items.some(holdsObject)) return `[${items.map(item => written(item, inner)).join(', ')}]`;
    return `[\n${items.map(item => inner + written(item, inner)).join(',\n')}\n${indent}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const lines = Object.entries(value)
      .map(([key, field]) => `${inner}${JSON.stringify(key)}: ${written(field, inner)}`);
    return lines.length ? `{\n${lines.join(',\n')}\n${indent}}` : '{}';
  }
  return JSON.stringify(value);
}

function stringify(format: string, version: number, data: object): string {
  const fields = ordered(data);
  const all = { format, version, ...(typeof fields === 'object' ? fields : {}) };
  return `${written(all, '')}\n`;
}

export const json: Jsons = { vec2, vec3, range, check: checked, read, file, stringify };
