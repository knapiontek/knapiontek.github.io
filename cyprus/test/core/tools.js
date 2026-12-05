// @ts-check
// test/core/tools.js: core/tools.js by use cases: a number written in a document; a file written as the repo writes it; a file
// of a format read and checked.

import * as tools from '../../core/tools.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(tools);

  /* --- use case: a number in a document: exactly the decimals asked, thousands grouped --- */
  check('a price, an area: the decimals asked, thousands grouped', $.fmt(12, 2) === '12.00' && $.fmt(1234.5, 1) === '1,234.5');

  /* --- use case: a file written as the repo writes it: a field a line, an open one an item or an entry a line --- */
  {
    const data = { format: 'x', version: 1, list: [{ a: 1, b: [2, 3] }, 'c'], map: { p: { q: 'r' } }, shut: { s: 1 } };
    const text = $.jsonText(data, k => k === 'list' || k === 'map');
    check('fields a line; the open ones an item, an entry a line', text === '{\n "format": "x",\n "version": 1,\n "list": [\n  {"a": 1, "b": [2, 3]},\n  "c"\n ],\n "map": {\n  "p": {"q": "r"}\n },\n "shut": {"s": 1}\n}\n');
    check('its text the same data', JSON.stringify(JSON.parse(text)) === JSON.stringify(data));
  }

  /* --- use case: a module reads its file of a format (the house's model.json, a room's scene): checked, else it says where --- */
  {
    const data = { format: 'scene', version: 1, tiles: {} };
    check('data of its format and version: given back', $.checkFormat(data, 'scene', 1, 'room: x.scene.json') === data);
    let said = '';
    try { $.checkFormat({ format: 'scene', version: 2 }, 'scene', 1, 'room: x.scene.json'); } catch (e) { said = String(e); }
    check('another version: it throws, saying where and what it reads', said.includes('room: x.scene.json: scene 2, the code reads scene 1'));
    const house = await $.readFormat(new URL('../../house/model.json', import.meta.url), 'house', 1, 'house: model.json');
    check('a file read and checked (the house\'s model)', house.format === 'house' && Array.isArray(house.children));
    said = '';
    try { await $.readFormat(new URL('../../house/none.json', import.meta.url), 'house', 1, 'house: none.json'); } catch (e) { said = String(e); }
    check('no file: it says where', said.includes('house: none.json: 404'));
  }

  /* --- use case: a file read stays as it was read (rule 1): frozen through --- */
  {
    const data = $.frozen({ a: [1, { b: 2 }] });
    let said = '';
    try { data.a[1].b = 3; } catch (e) { said = String(e); }
    check('frozen: nothing in it changes; a change throws (strict mode)', data.a[1].b === 2 && said.includes('read only'));
  }

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
