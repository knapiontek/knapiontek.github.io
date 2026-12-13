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

/* ================= EVERY OPERATION TOLD ================= */

const ALL = new Set<string>();
const TOLD = new Set<string>();

/** whether a value is a group of operations (it has functions), not data to pass on */
function operations(value: unknown): value is object {
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).some(v => typeof v === 'function' || operations(v));
}

/** a module's operations, each call noted: what told() reports on */
export function covered<T extends object>(module: T, path = ''): T {
  for (const [key, value] of Object.entries(module)) {
    const name = path ? `${path}.${key}` : key;
    if (typeof value === 'function') ALL.add(name);
    else if (operations(value)) covered(value, name);
  }
  return new Proxy(module, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver);
      const name = path ? `${path}.${String(key)}` : String(key);
      if (typeof value === 'function') {
        return (...args: unknown[]): unknown => {
          TOLD.add(name);
          return Reflect.apply(value, target, args);
        };
      }
      if (operations(value)) return covered(value, name);
      return value;
    }
  });
}

/** the last line of a module's stories: every operation of its contract told, or which are not */
export function told(): void {
  const untold = [...ALL].filter(name => !TOLD.has(name));
  const line = '\nevery operation of the contract in a story';
  console.log(untold.length ? `${line}  ✗ not told: ${untold.join(', ')}` : `${line}  ✓`);
}
