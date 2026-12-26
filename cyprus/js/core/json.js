// ts/src/core/json.ts: the implementation of api/core/json.d.ts.
/* ================= READ ================= */
/** what a value of a file is, in words */
function kind(value) {
    if (value === undefined || value === null)
        return 'nothing';
    if (typeof value === 'string')
        return `"${value}"`;
    if (typeof value === 'number')
        return String(value);
    if (typeof value === 'boolean')
        return 'a flag';
    if (Array.isArray(value))
        return 'a list';
    return typeof value === 'object' ? 'an object' : typeof value;
}
/** an object's fields; undefined: not an object */
function fieldsOf(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return undefined;
    return new Map(Object.entries(value));
}
/** missing: not there, or null in the file (JSON's only way to say so) */
const missing = (value) => value === undefined || value === null;
/** a value of a file at its path; where: the file */
function valueAt(value, where, path) {
    const here = path ? `${where}: ${path}` : where;
    const expected = (wanted) => {
        throw new Error(`${here}: ${wanted}; is ${kind(value)}`);
    };
    const child = (key) => (path ? `${path}.${key}` : key);
    const fields = () => fieldsOf(value) ?? expected('an object');
    const self = {
        required(key) {
            const field = fields().get(key);
            if (missing(field))
                throw new Error(`${here}: ${key} missing`);
            return valueAt(field, where, child(key));
        },
        optional(key) {
            const field = fields().get(key);
            return missing(field) ? undefined : valueAt(field, where, child(key));
        },
        fail(what) {
            throw new Error(`${here}: ${what}`);
        },
        string() {
            return typeof value === 'string' ? value : expected('a text');
        },
        number() {
            return typeof value === 'number' && Number.isFinite(value) ? value : expected('a number');
        },
        boolean() {
            return typeof value === 'boolean' ? value : expected('a flag');
        },
        oneOf(words) {
            const word = words.find(candidate => candidate === value);
            return word ?? expected(`one of ${words.join(', ')}`);
        },
        array() {
            if (!Array.isArray(value))
                return expected('a list');
            const items = value;
            return items.map((item, i) => valueAt(item, where, `${path}[${i}]`));
        },
        entries() {
            const present = [...fields()].filter(([, field]) => !missing(field));
            const entry = ([key, field]) => [key, valueAt(field, where, child(key))];
            return present.map(entry);
        }
    };
    return self;
}
/** the data of a file of this format and version: the file less its format and version */
function file(value, format, version, where) {
    const fields = fieldsOf(value);
    if (fields === undefined)
        throw new Error(`${where}: not a file of data; is ${kind(value)}`);
    const given = `${String(fields.get('format'))} ${String(fields.get('version'))}`;
    if (fields.get('format') !== format || fields.get('version') !== version) {
        throw new Error(`${where}: ${given}, the code reads ${format} ${version}`);
    }
    const data = [...fields].filter(([key]) => key !== 'format' && key !== 'version');
    return valueAt(Object.fromEntries(data), where, '');
}
async function read(url, format, version, where) {
    const response = await fetch(url);
    if (!response.ok)
        throw new Error(`${where}: ${response.status}`);
    const body = await response.text();
    let value;
    try {
        value = JSON.parse(body);
    }
    catch (error) {
        throw new Error(`${where}: ${error instanceof Error ? error.message : String(error)}`);
    }
    return file(value, format, version, where);
}
/* ================= WRITE ================= */
const quoted = (key) => JSON.stringify(key);
/** keys in natural order: a run of digits by its number (2 before 10), the rest by code unit */
function natural(first, second) {
    const runs = (key) => key.match(/\d+|\D+/g) ?? [];
    const firstRuns = runs(first);
    const secondRuns = runs(second);
    for (let i = 0; i < Math.min(firstRuns.length, secondRuns.length); i++) {
        const firstRun = firstRuns[i] ?? '';
        const secondRun = secondRuns[i] ?? '';
        if (firstRun === secondRun)
            continue;
        const digits = /^\d/.test(firstRun) && /^\d/.test(secondRun);
        const difference = Number(firstRun) - Number(secondRun);
        if (digits && difference !== 0)
            return difference;
        if (digits)
            return firstRun.length - secondRun.length;
        return firstRun < secondRun ? -1 : 1;
    }
    return firstRuns.length - secondRuns.length;
}
/** an object's fields to write: those not undefined, their keys in natural order */
function written(value) {
    const present = [...value].filter(([, field]) => field !== undefined);
    return present.sort(([first], [second]) => natural(first, second));
}
/** a value on one line: ", " and ": " between; a field undefined is not written */
function line(value) {
    if (typeof value === 'string' || typeof value === 'boolean')
        return JSON.stringify(value);
    if (typeof value === 'number') {
        if (!Number.isFinite(value))
            throw new Error(`json: ${value} is not data`);
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        const items = value;
        return `[${items.map(line).join(', ')}]`;
    }
    const fields = fieldsOf(value);
    if (fields === undefined)
        throw new Error(`json: ${kind(value)} is not data`);
    const pairs = written(fields).map(([key, field]) => `${quoted(key)}: ${line(field)}`);
    return `{${pairs.join(', ')}}`;
}
/** a field of the file: on its line, or open: an item or an entry a line */
function fieldLine(key, value, open) {
    if (!open)
        return ` ${quoted(key)}: ${line(value)}`;
    if (Array.isArray(value)) {
        const items = value;
        return ` ${quoted(key)}: [\n${items.map(item => `  ${line(item)}`).join(',\n')}\n ]`;
    }
    const fields = fieldsOf(value);
    if (fields === undefined)
        return ` ${quoted(key)}: ${line(value)}`;
    const entries = written(fields).map(([name, entry]) => `  ${quoted(name)}: ${line(entry)}`);
    return ` ${quoted(key)}: {\n${entries.join(',\n')}\n }`;
}
function fileText(format, version, data, open) {
    const head = [` "format": ${quoted(format)}`, ` "version": ${line(version)}`];
    const fields = written(new Map(Object.entries(data)));
    const lines = fields.map(([key, value]) => fieldLine(key, value, open(key, value)));
    return `{\n${[...head, ...lines].join(',\n')}\n}\n`;
}
export const json = { read, file, fileText };
