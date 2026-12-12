// ts/test/uses.ts: what a file of use cases is given and uses. A use case knows the contracts (ts/api) only: the module
// comes in as an argument, an implementation of its contract (ts/src); the same use cases test any.

/** a result: what it shows, whether it holds */
export type Check = (what: string, ok: boolean) => void;

/** two numbers the same within a thousandth of a millimetre */
export const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-3;
/** two lists of numbers the same, each within a thousandth of a millimetre */
export const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => near(v, b[i] ?? NaN));
/** whether it throws */
export const throws = (fn: () => unknown): boolean => { try { fn(); return false; } catch { return true; } };
