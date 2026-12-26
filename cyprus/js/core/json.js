// ts/src/core/json.ts: the implementation of api/core/json.d.ts.
/* ================= SCHEMAS ================= */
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
/* where a value stands: the file, then the path in it. The file's own place ends with ':' */
const fieldAt = (at, key) => (at.endsWith(':') ? `${at} ${key}` : `${at}.${key}`);
const itemAt = (at, i) => `${at}[${i}]`;
/** a fault at a place: what is wrong there */
function fault(at, what) {
    throw new Error(at.endsWith(':') ? `${at} ${what}` : `${at}: ${what}`);
}
/** a value not as wanted: what was wanted, what is there */
const expected = (at, wanted, value) => fault(at, `${wanted}; is ${kind(value)}`);
/** a schema from its check */
const schemaOf = (check) => ({ check });
const number = schemaOf((value, at) => (typeof value === 'number' && Number.isFinite(value) ? value : expected(at, 'a number', value)));
const text = schemaOf((value, at) => (typeof value === 'string' ? value : expected(at, 'a text', value)));
const flag = schemaOf((value, at) => (typeof value === 'boolean' ? value : expected(at, 'a flag', value)));
const value = schemaOf((given) => given);
/** a list's items, each checked */
function itemsOf(value, at, item) {
    if (!Array.isArray(value))
        return expected(at, 'a list', value);
    const items = value;
    return items.map((each, i) => item.check(each, itemAt(at, i)));
}
function list(item) {
    return schemaOf((value, at) => itemsOf(value, at, item));
}
function pair(item) {
    return schemaOf((value, at) => {
        const items = itemsOf(value, at, item);
        const [first, second] = items;
        if (items.length !== 2 || first === undefined || second === undefined) {
            return expected(at, 'two', value);
        }
        return [first, second];
    });
}
const vec2 = schemaOf((value, at) => {
    const [x, y] = pair(number).check(value, at);
    return [x, y];
});
const vec3 = schemaOf((value, at) => {
    const items = itemsOf(value, at, number);
    const [x, y, h] = items;
    if (items.length !== 3 || x === undefined || y === undefined || h === undefined) {
        return expected(at, 'three numbers', value);
    }
    return [x, y, h];
});
const range = schemaOf((value, at) => {
    const [low, high] = pair(number).check(value, at);
    return low <= high ? [low, high] : fault(at, 'a range [low, high]');
});
function oneOf(words) {
    return schemaOf((value, at) => words.find(word => word === value) ?? expected(at, `one of ${words.join(', ')}`, value));
}
function optional(schema) {
    return { optional: schema };
}
/** a schema of a field, or an Optional */
const isOptional = (field) => 'optional' in field;
function object(fields) {
    const given = Object.entries(fields);
    const keys = given.map(([key]) => key);
    return schemaOf((value, at) => {
        const present = fieldsOf(value) ?? expected(at, 'an object', value);
        const others = [...present].filter(([key, field]) => !keys.includes(key) && !missing(field))
            .map(([key]) => key);
        if (others.length)
            fault(at, `${others.join(', ')}: not known`);
        const out = [];
        for (const [key, field] of given) {
            const there = present.get(key);
            if (isOptional(field)) {
                if (!missing(there))
                    out.push([key, field.optional.check(there, fieldAt(at, key))]);
            }
            else if (missing(there))
                fault(at, `${key} missing`);
            else
                out.push([key, field.check(there, fieldAt(at, key))]);
        }
        /* the one assertion of the project: every field of T above, each checked by its schema, no
           other; the compiler sees the fields agree with T (Fields<T>), not that a loop builds a T */
        return Object.fromEntries(out);
    });
}
function keyed(keys, item) {
    return schemaOf((value, at) => {
        const present = fieldsOf(value) ?? expected(at, 'an object', value);
        const out = {};
        for (const [name, field] of present) {
            if (missing(field))
                continue;
            const key = keys.find(each => each === name);
            if (key === undefined)
                fault(at, `${name}: not known; one of ${keys.join(', ')}`);
            else
                out[key] = item.check(field, fieldAt(at, name));
        }
        return out;
    });
}
function mapOf(item) {
    return schemaOf((value, at) => Object.fromEntries(entries(item).check(value, at)));
}
function entries(item) {
    return schemaOf((value, at) => {
        const present = fieldsOf(value) ?? expected(at, 'an object', value);
        return [...present].filter(([, field]) => !missing(field))
            .map(([key, field]) => [key, item.check(field, fieldAt(at, key))]);
    });
}
function ruled(schema, rule, what) {
    return schemaOf((value, at) => {
        const checked = schema.check(value, at);
        return rule(checked) ? checked : fault(at, what);
    });
}
/** the data of a file of this format and version, checked */
function file(value, format, version, where, schema) {
    const fields = fieldsOf(value);
    if (fields === undefined)
        throw new Error(`${where}: not a file of data; is ${kind(value)}`);
    const given = `${String(fields.get('format'))} ${String(fields.get('version'))}`;
    if (fields.get('format') !== format || fields.get('version') !== version) {
        throw new Error(`${where}: ${given}, the code reads ${format} ${version}`);
    }
    const data = [...fields].filter(([key]) => key !== 'format' && key !== 'version');
    return schema.check(Object.fromEntries(data), `${where}:`);
}
async function read(url, format, version, where, schema) {
    const response = await fetch(url);
    if (!response.ok)
        throw new Error(`${where}: ${response.status}`);
    const body = await response.text();
    let parsed;
    try {
        parsed = JSON.parse(body);
    }
    catch (error) {
        throw new Error(`${where}: ${error instanceof Error ? error.message : String(error)}`);
    }
    return file(parsed, format, version, where, schema);
}
/* ================= TEXT ================= */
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
function stringify(format, version, data, open) {
    const head = [` "format": ${quoted(format)}`, ` "version": ${line(version)}`];
    const fields = written(new Map(Object.entries(data)));
    const lines = fields.map(([key, value]) => fieldLine(key, value, open(key, value)));
    return `{\n${[...head, ...lines].join(',\n')}\n}\n`;
}
export const json = {
    number, text, flag, vec2, vec3, range, value, oneOf, pair, list, optional, object, keyed,
    mapOf, entries, ruled, read, file, stringify
};
