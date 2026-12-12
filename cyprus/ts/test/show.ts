// ts/test/show.ts: how a use case tells its story. story() gives a title; show() a line: what it
// shows, what the code gives, ✓ when it is what the house expects, else ✗ and what was expected.
// Run a file of use cases with tsx; its output is kept beside it (core/geometry.txt).

const WIDTH = 46;

function text(v: unknown): string {
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (Array.isArray(v)) return `[${v.map(text).join(', ')}]`;
  if (typeof v === 'object' && v !== null) {
    const fields = Object.entries(v).map(([k, x]) => `${k}: ${text(x)}`);
    return `{ ${fields.join(', ')} }`;
  }
  return String(v);
}

function same(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-3;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => same(x, b[i]));
  }
  return text(a) === text(b);
}

export function story(title: string, tell: () => void): void {
  console.log(`\n${title}`);
  try {
    tell();
  } catch (e) {
    console.log(`  ✗ it threw: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export function show<T>(what: string, actual: T, expected: T): void {
  const line = `  ${what}`.padEnd(WIDTH) + ` ${text(actual)}`;
  console.log(same(actual, expected) ? `${line}  ✓` : `${line}  ✗ expected ${text(expected)}`);
}

/** whether a call throws, as a word to show */
export function thrown(call: () => unknown): string {
  try {
    call();
    return 'does not throw';
  } catch {
    return 'throws';
  }
}
