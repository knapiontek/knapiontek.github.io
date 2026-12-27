// ts/show.ts: how a use case or a check tells its story. story() gives a title; show() a line:
// what it shows, what the code gives, ✓ when it is what is expected, else ✗ and what was
// expected.
// Run a file of use cases with tsx; its output is kept beside it (case/core/geometry.out).

const WIDTH = 46;

function text(value: unknown): string {
  if (typeof value === 'number') return String(Math.round(value * 1000) / 1000);
  if (Array.isArray(value)) return `[${value.map(text).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const fields = Object.entries(value).map(([key, field]) => `${key}: ${text(field)}`);
    return `{ ${fields.join(', ')} }`;
  }
  return String(value);
}

function same(first: unknown, second: unknown): boolean {
  const numbers = typeof first === 'number' && typeof second === 'number';
  if (numbers) return Math.abs(first - second) < 1e-3;
  if (Array.isArray(first) && Array.isArray(second)) {
    return first.length === second.length && first.every((item, i) => same(item, second[i]));
  }
  return text(first) === text(second);
}

export function story(title: string, tell: () => void): void {
  console.log(`\n${title}`);
  try {
    tell();
  } catch (error) {
    console.log(`  ✗ it threw: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function show<Value>(what: string, actual: Value, expected: Value): void {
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
  /* a schema (Valibot's, a Standard Schema) is a value of the module, not operations */
  if ('~standard' in value) return false;
  return Object.values(value).some(field => typeof field === 'function' || operations(field));
}

/** a module's operations, each call noted: what told() reports on */
export function covered<Module extends object>(module: Module, path = ''): Module {
  for (const [key, value] of Object.entries(module)) {
    const name = path ? `${path}.${key}` : key;
    if (typeof value === 'function') ALL.add(name);
    else if (operations(value)) covered(value, name);
  }
  /* a copy as the proxy's target: a frozen module's own fields could not be given wrapped */
  const copy = { ...module };
  return new Proxy(copy, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver);
      const name = path ? `${path}.${String(key)}` : String(key);
      if (typeof value === 'function') {
        return (...args: unknown[]): unknown => {
          TOLD.add(name);
          return Reflect.apply(value, module, args);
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
