// @ts-check
// core/tools.js: short pieces that belong to no one file: how numbers are written (the same on every page); a file of
// a format read and checked, and written as the repo writes it. Knows no project.

const LOCALE = 'en-GB';

/** a number with exactly d decimals: fmt(12, 2) = '12.00', fmt(1234.5, 1) = '1,234.5' @param {number} v @param {number} d */
export const fmt = (v, d) => v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });

/**
 * Data of a format and its version, checked: else it throws, saying where.
 * @param {any} data @param {string} format @param {number} version @param {string} where  who reads it, the file @returns {any}
 */
export function checkFormat(data, format, version, where) {
  if (data?.format !== format || data.version !== version) throw new Error(`${where}: ${data?.format} ${data?.version}, the code reads ${format} ${version}`);
  return data;
}
/** @param {any} data @returns {any} the data, frozen through: nothing changes it (rule 1) */
export function frozen(data) {
  if (data && typeof data === 'object' && !Object.isFrozen(data)) { Object.values(data).forEach(frozen); Object.freeze(data); }
  return data;
}
/**
 * A file of a format, read and checked (checkFormat), frozen: what is made of it is made of it, never written into it.
 * @param {URL} url @param {string} format @param {number} version @param {string} where  who reads it, the file @returns {Promise<any>}
 */
export async function readFormat(url, format, version, where) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${where}: ${response.status}`);
  return frozen(checkFormat(await response.json(), format, version, where));
}

/** a value on one line: ", " and ": " between @param {any} v @returns {string} */
const line = v => Array.isArray(v) ? `[${v.map(line).join(', ')}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')}}` : JSON.stringify(v);
/**
 * A file's data as the repo writes it: a field a line; a field open (its format says which) an item or an entry a line.
 * @param {Record<string, any>} data @param {(key: string, value: any) => boolean} open @returns {string}
 */
export function jsonText(data, open) {
  const out = Object.entries(data).map(([k, v]) => {
    if (!open(k, v)) return ` ${JSON.stringify(k)}: ${line(v)}`;
    if (Array.isArray(v)) return ` ${JSON.stringify(k)}: [\n${v.map(x => '  ' + line(x)).join(',\n')}\n ]`;
    return ` ${JSON.stringify(k)}: {\n${Object.entries(v).map(([s, x]) => `  ${JSON.stringify(s)}: ${line(x)}`).join(',\n')}\n }`;
  });
  return `{\n${out.join(',\n')}\n}\n`;
}
