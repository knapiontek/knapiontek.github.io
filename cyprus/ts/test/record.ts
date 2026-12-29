// ts/test/record.ts: a test's record: what the module gave when it was last known right, kept
// beside the test (test/core/walk.record.ts: test/core/walk.record.json). Each value checked
// against its record by what it shows: the same, ✓; else ✗ and where it is not (its first
// few places, each the value and the record's). A value never recorded, a record never
// checked: ✗. Recorded again only on purpose: RECORD=1 (each value as it is now, ✓). The
// records were made when every test still agreed with the prototype, so a ✗ is a change from
// what the prototype did, or from what was recorded since.

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';

const WIDTH = 46;

/** a value as a record keeps it: as JSON has it, a number to 0.001 */
function kept(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value ?? null, (_, each: unknown) =>
    (typeof each === 'number' && Number.isFinite(each) ? Math.round(each * 1000) / 1000
      : each)));
}

/** a value in short: a list's length, an object's fields, else itself */
function short(value: unknown): string {
  if (Array.isArray(value)) return `${value.length} items`;
  if (typeof value === 'object' && value !== null) return `${Object.keys(value).length} fields`;
  const text = JSON.stringify(value);
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

/** where two values differ: their places (a.3.name), each value and the record's */
function differences(now: unknown, was: unknown, at = ''): string[] {
  if (JSON.stringify(now) === JSON.stringify(was)) return [];
  const branch = (value: unknown): value is { readonly [key: string]: unknown } =>
    typeof value === 'object' && value !== null;
  if (branch(now) && branch(was) && Array.isArray(now) === Array.isArray(was)) {
    const keys = [...new Set([...Object.keys(now), ...Object.keys(was)])];
    return keys.flatMap(key => differences(now[key], was[key], at ? `${at}.${key}` : key));
  }
  return [`${at || '(all)'}: ${JSON.stringify(now) ?? 'none'} / ${JSON.stringify(was) ?? 'none'}`];
}

export interface Record {
  /** a value against its record: by what it shows, once */
  check(what: string, value: unknown): void;
  /** the end: the records never checked; recording, the file written */
  done(): Promise<void>;
}

/** the record of a test (its import.meta.url) */
export async function record(test: string): Promise<Record> {
  const file = new URL(test.replace(/\.ts$/, '.json'));
  const recording = process.env.RECORD === '1';
  const known: { [what: string]: unknown } = recording ? {}
    : JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
  const made: { [what: string]: unknown } = {};
  return {
    check(what, value) {
      if (what in made) throw new Error(`record: ${what}: checked twice`);
      const now = kept(value);
      made[what] = now;
      const line = `  ${what}`.padEnd(WIDTH) + ` ${short(now)}`;
      if (recording) {
        console.log(`${line}  ✓ recorded`);
        return;
      }
      if (!(what in known)) {
        console.log(`${line}  ✗ not recorded`);
        return;
      }
      const found = differences(now, known[what]);
      console.log(found.length ? `${line}  ✗ ${found.length} not as recorded:\n`
        + found.slice(0, 5).map(each => `      ${each.slice(0, 300)}`).join('\n') : `${line}  ✓`);
    },
    async done() {
      if (recording) {
        /* a value a line: a change, a line of the diff */
        await writeFile(file, `{\n${Object.entries(made).map(([what, value]) =>
          ` ${JSON.stringify(what)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`);
        return;
      }
      const unchecked = Object.keys(known).filter(what => !(what in made));
      console.log(`\nevery record checked${unchecked.length ? `  ✗ not: ${unchecked.join(', ')}`
        : '  ✓'}`);
    }
  };
}
