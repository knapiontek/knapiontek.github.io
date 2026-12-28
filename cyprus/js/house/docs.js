// ts/src/house/docs.ts: house/docs, implemented. Its contract: api/house/docs.d.ts.
//
// In sections: the pieces; the docs files; rooms; tiles; doors; the estimate; the module.
import { roomDocs } from '../room/docs.js';
/* ================= THE PIECES ================= */
const floorName = (floor) => floor.name ?? floor.id;
/** to 0.01: an area in m², money */
const cents = (value) => Math.round(value * 100) / 100;
/** an area in m², to 0.01, of rectangles in mm */
const areaOf = (rects) => cents(rects.reduce((sum, rect) => sum + (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]), 0) / 1e6);
/** the sum of numbers, to 0.01 */
const sumOf = (values) => cents(values.reduce((sum, value) => sum + value, 0));
function areaOfRoom(room) {
    const rects = room.area ?? [{ x: [0, room.size[0]], y: [0, room.size[1]] }];
    return { id: room.id, number: room.number, ...(room.name === undefined ? {} : {
            name: room.name
        }), model: areaOf(rects), archon: room.drawnArea };
}
/* ================= THE DOCS FILES ================= */
async function readDocs(model, folder) {
    const rooms = model.house.floors.flatMap(floor => floor.rooms)
        .filter(room => room.files.includes('docs'));
    const files = await Promise.all(rooms.map(room => roomDocs.read(new URL(`${room.id}.docs.json`, folder))));
    const docs = {};
    rooms.forEach((room, i) => {
        const file = files[i];
        if (file !== undefined)
            docs[room.id] = file;
    });
    return docs;
}
/* ================= ROOMS ================= */
const rooms = (model) => model.house.floors
    .filter(floor => floor.rooms.length).map(floor => {
    const its = floor.rooms.map(areaOfRoom);
    return { floor: floorName(floor), rooms: its, model: sumOf(its.map(room => room.model)),
        archon: sumOf(its.map(room => room.archon)) };
});
/* ================= TILES ================= */
/** a room's floor, then its walls */
const WHERE = ['floor', 'walls'];
const tiles = (model, house, catalog) => model.house.floors.flatMap(floor => floor.rooms).flatMap(place => {
    const laid = house.rooms.find(each => each.id === place.id)?.room.laid ?? [];
    return WHERE.flatMap((where) => {
        const its = laid.find(each => each.where === where);
        if (its === undefined)
            return [];
        const product = catalog.product(its.tiling.product, its.tiling.options);
        const price = product.price?.amount;
        return [{ room: areaOfRoom(place), where, product, count: its.count,
                ...(price === undefined ? {} : { value: cents(its.count.area * price) }) }];
    });
});
/* ================= DOORS ================= */
const doorsOf = (floor) => floor.elements.flatMap(element => (element.openings ?? []).filter((opening) => opening.kind === 'door'));
const doors = (model, catalog) => model.house.floors.flatMap(floor => doorsOf(floor).map((door) => ({ id: door.id, label: door.label,
    floor: floorName(floor),
    products: [door.product, ...door.extras ?? []].map(key => catalog.product(key)) })));
/* ================= THE ESTIMATE ================= */
const estimate = (model, house, docs, catalog) => {
    const its = house.rooms.map(({ id, room }) => {
        const file = docs[id];
        return file === undefined ? { id, room } : { id, room, docs: file };
    });
    const bought = model.house.floors.flatMap(floor => doorsOf(floor).flatMap(door => [door.product, ...door.extras ?? []].map((product) => ({ product, quantity: 1, use: `the door ${door.label}, ${floorName(floor)}` }))));
    return roomDocs.estimate(its, bought, catalog);
};
/* ================= THE MODULE ================= */
export const houseDocs = {
    readDocs, rooms, tiles, doors, estimate,
    notes: model => ({ source: model.house.source, notes: model.house.notes })
};
