// ts/case/house/docs.ts: the use cases of house/docs, as the house's Documents use it, on the
// house's own model, rooms, docs files and library: the rooms and their areas against archon's,
// a floor summed; the tiles laid with their prices; the inner doors as bought; the house's
// estimate (its rooms' together, its doors); the notes.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/docs.ts > ts/case/house/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { EstimateItem } from '../../api/room/docs';
import { houses } from '../../src/house/assembly';
import { houseDocs as implemented } from '../../src/house/docs';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('house/docs');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const docs = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const floors = docs.rooms(model);
const laid = docs.tiles(model, house, catalog);
const doors = docs.doors(model, catalog);
const files = await docs.readDocs(model, new URL('room/', DATA));
const priced = docs.estimate(model, house, files, catalog);
const items = priced.categories.flatMap(category => category.items);
const item = (key: string): EstimateItem | undefined =>
  items.find(each => each.product.key === key);
const cents = (value: number): number => Math.round(value * 100) / 100;

story('The rooms: a floor a block, the model\'s area against archon\'s, summed', () => {
  // prototype: house/docs.js:24 (roomsSheet)
  show('the floors', floors.map(floor => floor.floor), ['Ground', 'Upper']);
  const kitchen = floors.flatMap(floor => floor.rooms).find(room => room.number === 356);
  show('a room: its number and name, the model\'s area (its rectangles), archon\'s', kitchen,
    { id: 'room_356', number: 356, name: 'Room', model: 50.74, archon: 50.55 });
  show('a floor\'s sums: its rooms\' areas, counted here', floors.map(floor =>
    [floor.model, floor.archon]), [[91.57, 91.22], [90.43, 88]]);
});

story('The tiles as laid: each room\'s floor and walls, the area, its price, the value', () => {
  // prototype: house/docs.js:47 (tilesSheet)
  const by = (key: string): number => laid.filter(each => each.product.key === key).length;
  show('every floor and wall tiled (15): graphite, grey (the bathrooms), oak (Upper\'s rooms)',
    [by('paradyz-authority-graphite'), by('paradyz-authority-grey'),
      by('atlas-log-icon-oak-forest')], [5, 3, 7]);
  const kitchen = laid.find(each => each.room.id === 'room_356');
  show('the kitchen\'s floor: how many tiles, the area, the value', [kitchen?.where,
    kitchen?.count, kitchen?.value],
  ['floor', { area: 50.77, tiles: 76, whole: 43, cut: 33 }, 6088.34]);
  show('each value: the area × the price, to 0.01', laid.every(each => {
    const price = each.product.price?.amount;
    return price === undefined ? each.value === undefined
      : each.value === cents(each.count.area * price);
  }), true);
  show('a price not known (the oak\'s): no value, never 0', laid.find(each =>
    each.room.id === 'bedroom_2')?.value, undefined);
});

story('The inner doors as bought: each its product and its extras, its floor', () => {
  // prototype: house/docs.js:73 (doorsSheet)
  const wc = doors.find(door => door.id === 'door_hall_3_bathroom_7');
  show('a WC door: its label, its floor, its set and its handle', [wc?.label, wc?.floor,
    wc?.products.map(product => product.name)], ['900/2070', 'Ground', [
    'Porta HIDE WC 80, flush, set: leaf + concealed frame, WC lock',
    'WC handle with rosette, in the fittings\' colour']]);
  show('eleven doors, two with a WC handle', [doors.length, doors.filter(door =>
    door.products.length > 1).length], [11, 2]);
});

story('The house\'s estimate: every room\'s together, its doors; the boards bought whole once',
  () => {
    // prototype: house/docs.js:54, 83 (the house's estimate: the rooms', the doors)
    show('the rooms\' docs files: the seven rooms with cabinets', Object.keys(files).sort(), [
      'bathroom_5', 'bathroom_7', 'bedroom_6', 'room_356', 'wardrobe_3', 'wardrobe_4',
      'wardrobe_8']);
    const white = item('white-melamine-18');
    show('the white carcass board: four rooms\' 76.46 m², 13.18 sheets, and 1 for bathroom 5\'s'
      + ' casing: 15 (room by room, whole: 16)', [white?.quantity, white?.counted.length],
    [15, 5]);
    show('a door\'s set: as listed, what for', item('porta-hide-wc-80')?.use?.split('; ')[0],
      'the door 900/2070, Ground');
    show('the oak floor: rooms with no docs file, their tiles still counted',
      item('atlas-log-icon-oak-forest')?.counted.length, 7);
    show('the total: its sums', Math.abs(priced.total - priced.categories.reduce((total,
      category) => total + category.sum, 0)) < 0.01, true);
  });

story('The notes under their source', () => {
  // prototype: house/docs.js:103 (notesSheet)
  const notes = docs.notes(model);
  show('the source', notes.source.startsWith('Geometry from the archon.pl plans'), true);
  show('every note', notes.notes.length, model.house.notes.length);
});

told();
