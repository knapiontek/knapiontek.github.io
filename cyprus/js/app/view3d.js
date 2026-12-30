// ts/src/app/view3d.ts: app/view3d, implemented. Its contract: api/app/view3d.d.ts.
//
// In sections: the batches of triangles; what covers a room; the view: its materials, the branch
// shown (its cells, its boards' and roofs' faces, its tiles, its meshes, its edges, its other
// forms, its lamps), what the panel switches, the cameras, the moving parts, the renderer and
// the sky, the navigation, the walk, the sun.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geometry } from '../core/geometry.js';
import { surfaces } from '../core/surfaces.js';
import { walks } from '../core/walk.js';
import { shapes } from '../library/shapes.js';
const { axes, region, solid, vector } = geometry;
const MM = 1;
const MM_IN_M = 0.001;
const DEG = Math.PI / 180;
/* our axes (x East, y North, h up: right-handed, as three's) are three's x, y, z as they are,
   in metres; h is up (the camera's) */
const UP = new THREE.Vector3(0, 0, 1);
/** a three.js cylinder's own axis */
const ALONG = new THREE.Vector3(0, 1, 0);
/** the way a three.js ring, plane faces */
const FACING = new THREE.Vector3(0, 0, 1);
const NIGHT = {
    fog: '#141a26', stars: 420,
    gradient: [[0, '#070b16'], [0.36, '#121a2e'], [0.47, '#24304a'], [0.5, '#3a3f52'],
        [0.52, '#151a22'], [1, '#0b0e13']]
};
/* ================= BATCHES ================= */
/** triangles of the pieces' convex polygons, batched into one mesh; a fan round the centre: no
    thin triangles */
class Batch {
    positions = [];
    normals = [];
    uvs = [];
    polygon(points, normal, uv) {
        const count = points.length;
        const centre = vector.scale(points.reduce((sum, point) => vector.add(sum, point), [0, 0, 0]), 1 / count);
        for (let i = 0; i < count; i++) {
            let b = points[i];
            let d = points[(i + 1) % count];
            if (b === undefined || d === undefined)
                continue;
            if (vector.dot(vector.cross(vector.subtract(b, centre), vector.subtract(d, centre)), normal) < 0)
                [b, d] = [d, b];
            for (const point of [centre, b, d]) {
                this.positions.push(...point);
                this.normals.push(...normal);
                this.uvs.push(...uv(point));
            }
        }
    }
    mesh(material) {
        const made = new THREE.BufferGeometry();
        made.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
        made.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
        made.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
        const mesh = new THREE.Mesh(made, material);
        mesh.castShadow = !material.transparent;
        mesh.receiveShadow = true;
        return mesh;
    }
}
/* ================= WHAT COVERS A ROOM ================= */
function coversOf(model, path, floors) {
    const room = model.find(path);
    if (room === undefined)
        return [];
    const floor = room.data.floor;
    const top = model.box(room)?.h[1] ?? 0;
    const over = floor === undefined ? [] : floors.slice(floors.indexOf(floor) + 1);
    /** a layer of the floor: wholly over the room */
    const layers = new Map();
    for (const node of model.nodes()) {
        const { layer } = node.data;
        if (!layer || !node.data.parts.length || node.data.floor !== floor)
            continue;
        const box = model.box(node);
        layers.set(layer, (layers.get(layer) ?? true) && box !== undefined && box.h[0] >= top - 1);
    }
    return [...over, ...[...layers].filter(([, wholly]) => wholly).map(([layer]) => layer)];
}
/** the axis a vector lies most along */
const mainAxis = (vectorOf) => (Math.abs(vectorOf[0]) >= Math.abs(vectorOf[1]) && Math.abs(vectorOf[0]) >= Math.abs(vectorOf[2])
    ? 0 : Math.abs(vectorOf[1]) >= Math.abs(vectorOf[2]) ? 1 : 2);
/** a face's uv axes, by the axis it faces along (core/surfaces) */
const UV_AXES = [[1, 2], [0, 2], [0, 1]];
const at = (vec, axis) => vec[axis];
/** a hash of whole numbers in [0, 1) */
function hash01(...keys) {
    let h = 2166136261;
    for (const key of keys) {
        h ^= (key | 0) + 0x9e3779b9;
        h = Math.imul(h, 16777619);
        h ^= h >>> 13;
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
}
function create(options) {
    const { catalog, canvas, light, edges, sight, walk: walker } = options;
    const scene = new THREE.Scene();
    const world = new THREE.Group();
    /* the sky's pictures are made y up: turned to h up */
    scene.backgroundRotation.set(Math.PI / 2, 0, 0);
    scene.environmentRotation.set(Math.PI / 2, 0, 0);
    world.scale.setScalar(MM_IN_M);
    scene.add(world);
    const camera = new THREE.PerspectiveCamera(sight.fov[0], 1, 0.1, 500);
    /** the sight widened (more than 0) or narrowed by degrees, within its range: changed */
    const widen = (degrees) => {
        const fov = Math.min(sight.fov[1], Math.max(sight.fov[0], camera.fov + degrees));
        const changed = fov !== camera.fov;
        camera.fov = fov;
        camera.updateProjectionMatrix();
        return changed;
    };
    camera.up.copy(UP);
    /** a page draws pictures; a test does not */
    const page = typeof document !== 'undefined';
    /* ================= MATERIALS: a look of the library, its surface drawn (uv in mm) ======== */
    let seed = 7;
    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    /** a picture drawn once for its key */
    const CANVASES = new Map();
    let renderer;
    function canvasTexture(width, height, draw, srgb = true, key) {
        let picture = key === undefined ? undefined : CANVASES.get(key);
        if (picture === undefined) {
            picture = document.createElement('canvas');
            picture.width = width;
            picture.height = height;
            const context = picture.getContext('2d');
            if (context)
                draw(context, width, height);
            if (key !== undefined)
                CANVASES.set(key, picture);
        }
        const texture = new THREE.CanvasTexture(picture);
        if (srgb)
            texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        if (renderer)
            texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        return texture;
    }
    /** specks darker and lighter over what is drawn: squares of size px, blended in */
    function specks(context, width, height, strength, size) {
        const image = context.getImageData(0, 0, width, height);
        const data = image.data;
        for (let i = 0; i < width * height / (size * size) * 0.9; i++) {
            const dark = random() < 0.5;
            const amount = dark ? strength * 0.22 * random() : strength * 0.3 * random();
            const to = dark ? 0 : 255;
            const x0 = Math.floor(random() * width);
            const y0 = Math.floor(random() * height);
            for (let y = y0; y < y0 + size; y++) {
                for (let x = x0; x < x0 + size; x++) {
                    const k = ((y % height) * width + (x % width)) * 4;
                    for (let c = 0; c < 3; c++) {
                        const was = data[k + c] ?? 0;
                        data[k + c] = was + (to - was) * amount;
                    }
                }
            }
        }
        context.putImageData(image, 0, 0);
    }
    const loadImage = (source, then) => {
        const image = new Image();
        image.onload = () => then(image);
        image.src = source;
    };
    /** the surfaces drawn on a material: each sets its map */
    function surface(definition, made) {
        const { noise, speckle, grass, slabs, wood, image, chipboard, sheet } = definition;
        const color = definition.color ?? '#ffffff';
        if (noise) {
            made.map = canvasTexture(256, 256, (context, width, height) => {
                context.fillStyle = '#f2f2f2';
                context.fillRect(0, 0, width, height);
                specks(context, width, height, noise.strength, noise.grain);
            }, false, `texture:${noise.strength}:${noise.grain}`);
            made.map.repeat.set(1 / noise.tile, 1 / noise.tile);
        }
        if (speckle) {
            made.map = canvasTexture(speckle.size, speckle.size, (context, width, height) => {
                context.fillStyle = speckle.background;
                context.fillRect(0, 0, width, height);
                for (let i = 0; i < speckle.count; i++) {
                    const k = random();
                    const dots = speckle.dots.find(each => k > each.above);
                    if (!dots)
                        continue;
                    const alpha = dots.alpha ? dots.alpha[0] + random() * (dots.alpha[1] - dots.alpha[0]) : 1;
                    context.fillStyle = dots.color.startsWith('rgba') ? dots.color
                        : `rgba(${dots.color},${alpha})`;
                    context.beginPath();
                    context.arc(random() * width, random() * height, speckle.dot[0] + random() * (speckle.dot[1] - speckle.dot[0]), 0, 2 * Math.PI);
                    context.fill();
                }
            }, true, `speckle:${speckle.background}:${speckle.count}`);
            made.map.repeat.set(1 / speckle.tile, 1 / speckle.tile);
            made.color.set(0xffffff);
        }
        if (chipboard) {
            const base = new THREE.Color(color);
            made.map = canvasTexture(256, 256, (context, width, height) => {
                context.fillStyle = `#${base.getHexString()}`;
                context.fillRect(0, 0, width, height);
                for (let i = 0; i < 2600; i++) {
                    const chip = base.clone().offsetHSL((random() - 0.5) * 0.03, (random() - 0.5) * 0.15, (random() - 0.5) * 0.32);
                    context.save();
                    context.translate(random() * width, random() * height);
                    context.rotate(random() * Math.PI);
                    context.fillStyle = `#${chip.getHexString()}`;
                    context.fillRect(0, 0, 2 + random() * 9, 1 + random() * 2.5);
                    context.restore();
                }
                specks(context, width, height, 1, 1);
            }, true, `chipboard:${color}`);
            made.map.repeat.set(1 / chipboard.tile, 1 / chipboard.tile);
            made.color.set(0xffffff);
        }
        if (grass) {
            made.map = canvasTexture(256, 256, (context, width, height) => {
                context.fillStyle = color;
                context.fillRect(0, 0, width, height);
                for (let i = 0; i < 9000; i++) {
                    context.fillStyle = `hsla(${80 + random() * 30},${30 + random() * 25}%,`
                        + `${25 + random() * 25}%,0.5)`;
                    context.fillRect(random() * width, random() * height, 1, 2 + random() * 3);
                }
            });
            made.map.repeat.set(1 / grass.tile, 1 / grass.tile);
            made.color.set(0xffffff);
        }
        if (slabs) {
            made.map = canvasTexture(256, 256, (context, width, height) => {
                context.fillStyle = color;
                context.fillRect(0, 0, width, height);
                specks(context, width, height, 0.5, 2);
                context.fillStyle = slabs.jointColor;
                context.fillRect(0, 0, width, 2);
                context.fillRect(0, 0, 2, height);
            }, true, `slabs:${color}:${slabs.jointColor}`);
            made.map.repeat.set(1 / slabs.size, 1 / slabs.size);
            made.color.set(0xffffff);
        }
        if (wood) {
            /* boards cut at random from the decor's photo, with a dark joint */
            void catalog.texture(wood.decor).then(texture => loadImage(texture.faces[0] ?? '', picture => {
                const boards = 8;
                const length = texture.size[0];
                const px = 0.4;
                const across = boards * wood.board * px;
                const along = length * px;
                const high = picture.height * wood.board / texture.size[1];
                const drawn = canvasTexture(wood.vertical ? across : along, wood.vertical ? along : across, context => {
                    for (let i = 0; i < boards; i++) {
                        const from = random() * (picture.height - high);
                        context.save();
                        if (wood.vertical) {
                            context.translate(i * wood.board * px, 0);
                            context.rotate(Math.PI / 2);
                            context.drawImage(picture, 0, from, picture.width, high, 0, -wood.board * px, along, wood.board * px);
                        }
                        else {
                            context.drawImage(picture, 0, from, picture.width, high, 0, i * wood.board * px, along, wood.board * px);
                        }
                        context.restore();
                        context.fillStyle = 'rgba(20,14,8,0.55)';
                        if (wood.vertical)
                            context.fillRect(i * wood.board * px, 0, 2, along);
                        else
                            context.fillRect(0, i * wood.board * px, along, 2);
                    }
                });
                drawn.repeat.set(wood.vertical ? 1 / (boards * wood.board) : 1 / length, wood.vertical ? 1 / length : 1 / (boards * wood.board));
                made.map = drawn;
                made.color.set(0xffffff);
                made.needsUpdate = true;
                redraw();
            }));
        }
        if (image) {
            /* a photo of textures, its size in mm; turned: its u along the face's v; a sheet: tiles
               laid of it */
            void catalog.texture(image.key).then(texture => loadImage(texture.faces[0] ?? '', picture => {
                if (sheet) {
                    made.map = tileSheet(sheet, texture.kind, texture.size, picture);
                }
                else {
                    const photo = new THREE.Texture(picture);
                    photo.colorSpace = THREE.SRGBColorSpace;
                    photo.wrapS = photo.wrapT = THREE.RepeatWrapping;
                    if (image.turn) {
                        photo.repeat.set(1 / texture.size[1], 1 / texture.size[0]);
                        photo.rotation = Math.PI / 2;
                    }
                    else
                        photo.repeat.set(1 / texture.size[0], 1 / texture.size[1]);
                    photo.needsUpdate = true;
                    made.map = photo;
                }
                made.needsUpdate = true;
                redraw();
            }));
        }
    }
    /** tiles laid, as a texture (uv in mm from where they are laid from): a tile at its size, the
        joint round it in the grout's colour, the rows each shifted along by a part of a tile; its
        photo the whole tile (stone) or a piece of it (wood). One period: a tile and its joint
        along, its rows across */
    function tileSheet(sheet, kind, size, picture) {
        const a = sheet.size[sheet.along];
        const b = sheet.size[sheet.along === 0 ? 1 : 0];
        const joint = sheet.joint;
        const rows = sheet.shift ? Math.round(1 / sheet.shift) : 1;
        const periodA = a + joint;
        const periodB = (b + joint) * rows;
        const k = Math.min(1, 2048 / Math.max(periodA, periodB));
        const picturePx = picture.width / size[0];
        const drawn = document.createElement('canvas');
        const [width, height] = (sheet.along === 0 ? [periodA, periodB] : [periodB, periodA])
            .map(value => Math.max(1, Math.round(value * k)));
        drawn.width = width ?? 1;
        drawn.height = height ?? 1;
        const context = drawn.getContext('2d');
        if (context) {
            if (sheet.along === 0)
                context.setTransform(k, 0, 0, k, 0, 0);
            else
                context.setTransform(0, k, k, 0, 0, 0);
            context.fillStyle = sheet.grout;
            context.fillRect(0, 0, periodA, periodB);
            for (let row = 0; row < rows; row++) {
                for (const column of [-1, 0, 1]) {
                    const a0 = (column + row * sheet.shift) * periodA;
                    const b0 = row * (b + joint);
                    if (kind === 'stone')
                        context.drawImage(picture, a0, b0, a, b);
                    else {
                        context.drawImage(picture, hash01(row, 1) * Math.max(0, picture.width - a * picturePx), hash01(row, 2) * Math.max(0, picture.height - b * picturePx), Math.min(picture.width, a * picturePx), Math.min(picture.height, b * picturePx), a0, b0, a, b);
                    }
                }
            }
        }
        const texture = new THREE.CanvasTexture(drawn);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1 / (sheet.along === 0 ? periodA : periodB), 1 / (sheet.along === 0 ? periodB : periodA));
        return texture;
    }
    /** the three.js material of a look, by its key */
    const MATERIALS = new Map();
    /** every look drawn, by its key */
    const LOOKS = new Map();
    /** the key a look is drawn by (one material, one batch each), the look kept by it */
    const keyOf = (look) => {
        const key = JSON.stringify(look);
        if (!LOOKS.has(key))
            LOOKS.set(key, look);
        return key;
    };
    /** a product's look as a material's: a board's, its bare core, its photo turned; tiles laid of
        its photo, the joints in its colour */
    function productLook(look) {
        const product = catalog.product(look.product ?? '');
        const seen = product.look;
        if (seen === undefined)
            throw new Error(`view3d: ${product.key}: no look`);
        if (look.bare && seen.finish !== 'tile' && seen.core) {
            return seen.core.surface === 'chipboard'
                ? { color: seen.core.color, roughness: 0.95, reflect: 0.3, chipboard: { tile: 120 } }
                : { color: seen.core.color, roughness: 0.92, reflect: 0.3,
                    noise: { strength: 0.6, grain: 1, tile: 60 } };
        }
        switch (seen.finish) {
            case 'decor':
                return { color: '#ffffff', image: { key: seen.texture, turn: look.turned === true },
                    roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.55, reflect: 0.5 };
            case 'tile': {
                const tile = look.tile;
                return { color: '#ffffff', image: { key: seen.texture, turn: false },
                    ...(tile ? { sheet: { size: tile.size, joint: tile.joint, shift: tile.shift,
                            along: tile.lengthAlong === 'x' ? 0 : 1, grout: look.color ?? '#808080' } } : {}),
                    roughness: 0.45, reflect: 0.6 };
            }
            case 'lacquer':
                return { color: seen.color, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.45,
                    reflect: 0.7 };
            default:
                return { color: seen.color, roughness: 0.8, reflect: 0.45 };
        }
    }
    /** the three.js material of a look, made once: a product's look, or a material of the
        catalog with a colour over it */
    function material(key) {
        const known = MATERIALS.get(key);
        if (known)
            return known;
        const look = LOOKS.get(key);
        if (look === undefined)
            throw new Error(`view3d: a look not drawn: ${key}`);
        const definition = look.product ? productLook(look)
            : { ...catalog.material(look.material ?? ''), ...(look.color ? { color: look.color } : {}) };
        const parameters = {
            color: definition.color ?? '#ffffff', roughness: definition.roughness ?? 0.9,
            metalness: definition.metalness ?? 0, envMapIntensity: definition.reflect ?? 1,
            /* the faces a little back: an edge on them shows, one behind them does not */
            polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
            ...(definition.emissive ? { emissive: definition.emissive,
                emissiveIntensity: definition.glow ?? 1 } : {})
        };
        const made = definition.clearcoat === undefined ? new THREE.MeshStandardMaterial(parameters)
            : new THREE.MeshPhysicalMaterial({ ...parameters, clearcoat: definition.clearcoat,
                clearcoatRoughness: definition.clearcoatRoughness ?? 0.5 });
        if (definition.opacity !== undefined) {
            made.transparent = true;
            made.opacity = definition.opacity;
            made.depthWrite = false;
        }
        if (page)
            surface(definition, made);
        MATERIALS.set(key, made);
        return made;
    }
    const edgeLook = edges && new THREE.LineBasicMaterial({ color: edges.color, transparent: true,
        opacity: edges.opacity });
    /* ================= THE BRANCH SHOWN ================= */
    let model;
    /** the node drawn: its axes the view's */
    let drawnNode;
    /** what the cameras frame when on no node (a path); none: all that is shown */
    let around;
    let MESHES = [];
    let LINES = [];
    /** each group's layer, floor, group of cabinets and room, by its key */
    let GROUPS = new Map();
    /** the lamps' lights, each of one group: lit at night, while its group shows */
    let LIGHTS = [];
    let showEdges = true;
    /** the lines between two pieces in one plane too (two boards side by side) */
    let showJoints = false;
    let skipped = 0;
    let pieceCount = 0;
    let night = false;
    /** where what is drawn goes: the world, or a moving part's group */
    let into = world;
    let MOVERS = new Map();
    /** a mesh's moving part, for what the hand points at */
    let MOVED = new Map();
    let TILED = [];
    let current;
    let on = () => true;
    /** the room picked (its path): only its furniture shown; none: all of it */
    let picked;
    let SOLIDS = [];
    /** a group shown: its layer, its floor and its group of cabinets on, a furniture in the room
        picked (or none picked) */
    const shown = (group) => on(group.layer) && on(group.floor)
        && on(group.cabinets) && (!picked || !group.room || group.room === picked);
    const groupAt = (key) => GROUPS.get(key) ?? {};
    function clear() {
        for (const object of [...world.children]) {
            world.remove(object);
            object.traverse(each => {
                if (each instanceof THREE.Mesh || each instanceof THREE.LineSegments) {
                    each.geometry.dispose();
                }
            });
        }
        for (const { light: lamp } of LIGHTS) {
            scene.remove(lamp);
            if (lamp instanceof THREE.SpotLight)
                scene.remove(lamp.target);
            lamp.dispose();
        }
        MESHES = [];
        LINES = [];
        LIGHTS = [];
        GROUPS = new Map();
        MOVERS = new Map();
        MOVED = new Map();
        SOLIDS = [];
        skipped = 0;
        pieceCount = 0;
        into = world;
    }
    /** a group's key: its layer, its floor, its group of cabinets, its room */
    const groupOf = (group) => {
        const key = [group.layer, group.floor, group.cabinets, group.room].map(value => value ?? '')
            .join('|');
        if (!GROUPS.has(key))
            GROUPS.set(key, group);
        return key;
    };
    /** a node's axes in the branch's */
    const axesIn = (branch, node) => {
        if (!model)
            throw new Error('view3d: nothing shown');
        return axes.compose(axes.inverse(model.axes(branch)), model.axes(node));
    };
    function show(shownModel, path, choice = {}) {
        clear();
        const branch = shownModel.find(path);
        if (branch === undefined)
            throw new Error(`view3d: ${path}: no such node`);
        model = shownModel;
        drawnNode = branch;
        around = choice.around;
        const made = surfaces.create();
        current = made;
        TILED = [];
        const still = [];
        /** the solids of each moving part, apart: they turn on their own */
        const moving = new Map();
        /** the other forms of each moving part */
        const movingOther = new Map();
        /** the node that has the mover id, the nearest round a node: it, else up its parents, in
            each the nearest below it */
        const owner = (node, id) => {
            for (let above = node; above; above = shownModel.parent(above)) {
                const queue = [above];
                for (let next = queue.shift(); next; next = queue.shift()) {
                    if (next.data.movers.some(each => each.id === id))
                        return next;
                    queue.push(...shownModel.children(next));
                }
                if (above === branch)
                    break;
            }
            return undefined;
        };
        /** the moving part a node's things move with: the one named, else its parent's */
        const moverKey = (node, id, inherited) => {
            if (!id)
                return inherited;
            const found = owner(node, id);
            if (!found)
                return inherited;
            const key = `${found.path}#${id}`;
            if (!MOVERS.has(key)) {
                const mover = found.data.movers.find(each => each.id === id);
                if (mover) {
                    MOVERS.set(key, { key, owner: found, id, mover, pivot: new THREE.Group(),
                        inner: new THREE.Group(), progress: 0, goal: 0, axis: [0, 0, 1], at: [0, 0, 0],
                        behind: undefined, after: [] });
                }
            }
            return key;
        };
        /** the moving part each node moves with, the group of cabinets it is in, the room it stands
            in */
        const NODE_MOVER = new Map();
        const CABINETS = new Map();
        const STANDS = new Map();
        const collect = (node) => {
            const up = node === branch ? undefined : shownModel.parent(node);
            const data = node.data;
            const cabinets = data.cabinets ? node.path : up && CABINETS.get(up);
            CABINETS.set(node, cabinets);
            const room = data.furniture && up ? up.path : up && STANDS.get(up);
            STANDS.set(node, room);
            const nodeMover = moverKey(node, data.mover, up && NODE_MOVER.get(up));
            NODE_MOVER.set(node, nodeMover);
            const at = axesIn(branch, node);
            const groupFor = (layer, floor) => groupOf({ ...(layer === undefined ? {} : { layer }),
                ...(floor === undefined ? {} : { floor }),
                ...(cabinets === undefined ? {} : { cabinets }),
                ...(room === undefined ? {} : { room }) });
            data.parts.forEach(part => {
                if (part.form === 'tiles') {
                    TILED.push({ points: part.points.map(point => axes.place(at, point)),
                        normal: axes.rotate(at, part.normal), uvAt: axes.place(at, part.look.from),
                        look: keyOf({ product: part.look.product, tile: { size: part.look.size,
                                joint: part.look.joint, shift: part.look.shift, lengthAlong: part.look.lengthAlong },
                            color: part.look.grout }), layer: part.layer });
                    return;
                }
                const group = groupFor(part.layer ?? data.layer, (part.form === 'solid' ? part.floor
                    : undefined) ?? data.floor);
                const key = part.mover ? moverKey(node, part.mover, nodeMover) : nodeMover;
                const ownSolid = part.form === 'solid' ? part.solid : shapes.solid(part);
                if (ownSolid === undefined || part.form !== 'solid' && part.form !== 'box'
                    && part.form !== 'extrude') {
                    if (part.form === 'solid')
                        return;
                    const look = keyOf({ material: part.material });
                    const other = { part, look, at, group };
                    if (key)
                        movingOther.set(key, [...movingOther.get(key) ?? [], other]);
                    else
                        drawOther(part, look, at, group);
                    return;
                }
                const placed = solid.place(at, ownSolid);
                /* the piece it is of: each board of a node one, the rest of a node one */
                const piece = `${node.path}:${part.form === 'solid' ? part.piece ?? '' : ''}`;
                const cell = { ...cellOf(part, ownSolid, placed, at, group, part.mover ? `${node.path}#${part.mover}` : undefined), piece };
                if (key)
                    moving.set(key, [...moving.get(key) ?? [], cell]);
                else
                    still.push(cell);
                SOLIDS.push({ solid: placed, group, ...(key ? { mover: key } : {}) });
            });
            for (const lampLight of data.lights)
                lamp(lampLight, at, groupFor(data.layer, data.floor));
            shownModel.children(node).forEach(collect);
        };
        collect(branch);
        /* the tiles' pieces welded to their neighbours: where they meet a seam, no edge */
        const stillDrawn = made.conform(tiled(made.pieces(still)));
        draw(stillDrawn);
        if (edgeLook)
            outlines(made, still, stillDrawn, edgeLook);
        /* the moving parts: each a pivot on its axis (in the branch's axes), what moves with it in
           it, closed; one inside another's node in that one's group (it moves with it) */
        for (const each of MOVERS.values()) {
            const toBranch = axesIn(branch, each.owner);
            const { mover } = each;
            if ('direction' in mover) {
                each.axis = axes.rotate(toBranch, mover.direction);
                each.at = axes.place(toBranch, [0, 0, 0]);
            }
            else {
                each.axis = axes.rotate(toBranch, mover.axis);
                each.at = axes.place(toBranch, mover.pivot);
            }
            each.pivot.position.set(...each.at);
            each.inner.position.set(-each.at[0], -each.at[1], -each.at[2]);
            each.pivot.add(each.inner);
            MOVED.set(each.pivot, each);
        }
        for (const each of MOVERS.values()) {
            /* the owner moves with another: its pivot in that one's group */
            const up = NODE_MOVER.get(each.owner);
            const parent = up && up !== each.key ? MOVERS.get(up)?.inner : undefined;
            (parent ?? world).add(each.pivot);
            const { mover } = each;
            if ('direction' in mover && mover.after) {
                const behindKey = moverKey(each.owner, mover.after, undefined);
                const behind = behindKey === undefined ? undefined : MOVERS.get(behindKey);
                if (behind) {
                    each.behind = behind;
                    behind.after.push(each);
                }
            }
            into = each.inner;
            const movingDrawn = made.pieces(moving.get(each.key) ?? []);
            draw(movingDrawn);
            if (edgeLook)
                outlines(made, moving.get(each.key) ?? [], movingDrawn, edgeLook);
            for (const other of movingOther.get(each.key) ?? []) {
                drawOther(other.part, other.look, other.at, other.group);
            }
            into = world;
        }
        world.updateMatrixWorld(true);
        visible(on);
        resize();
        if (!choice.keep)
            view('front');
        else
            redraw();
    }
    /** a solid as drawn: its look (a material's; a board's faces; a roof's by side), its edges,
        the part it is of, where its texture starts, its raw material under a finish */
    function cellOf(part, own, placed, at, group, of) {
        const base = { solid: placed, group, ...(of ? { part: of } : {}) };
        if (part.form !== 'solid') {
            return { ...base, edges: true, material: keyOf({ material: part.material }) };
        }
        const { look } = part;
        const raw = part.raw ? { raw: keyOf({ material: part.raw }),
            ...(part.finish ? { finish: part.finish } : {}) } : {};
        const shared = { ...base, edges: part.edges !== false, ...raw,
            ...(part.uvAt ? { uvAt: axes.place(at, part.uvAt) } : {}) };
        if (typeof look === 'string')
            return { ...shared, material: keyOf({ material: look }) };
        if ('board' in look) {
            const faces = boardFaces(look, own, at.turn);
            return faces ? { ...shared, materialOf: faces }
                : { ...shared, material: keyOf({ product: look.board }) };
        }
        const eaves = at.turn === 0 ? [look.eavesAt[0] + at.offset[1], look.eavesAt[1] + at.offset[1]]
            : undefined;
        return { ...shared, materialOf: (normal, corners) => faceLook(look, eaves, normal, corners) };
    }
    /** a board's faces: its two big faces and its finished edges in its board's look, the other
        faces its bare core; a decor's photo with its grain along the part's grain (x: along its
        run, h: up), else along the longer side of the face (turned: the photo turned). None: no
        bare edge and no decor */
    function boardFaces(look, own, turn) {
        const seen = catalog.product(look.board).look;
        if (seen === undefined)
            return undefined;
        const bare = look.finished !== undefined && seen.finish !== 'tile' && seen.core !== undefined;
        const decor = seen.finish === 'decor';
        if (!bare && !decor)
            return undefined;
        const box = solid.bounds(own);
        if (box === undefined)
            return undefined;
        const mine = keyOf({ product: look.board });
        const core = keyOf({ product: look.board, bare: true });
        const turned = keyOf({ product: look.board, turned: true });
        const size = [box.x[1] - box.x[0], box.y[1] - box.y[0], box.h[1] - box.h[0]];
        const thin = size.indexOf(Math.min(...size));
        const finished = look.finished ?? [];
        const odd = ((turn % 2) + 2) % 2 === 1;
        /** its sizes along the branch's axes */
        const branchSize = odd ? [size[1], size[0], size[2]] : size;
        const grain = look.grain === 'h' ? 2 : look.grain === 'x' ? (odd ? 1 : 0) : undefined;
        const back = { offset: [0, 0, 0], turn: turn % 4 === 0 ? 0 : turn % 4 === 1 ? 3
                : turn % 4 === 2 ? 2 : 1 };
        return normal => {
            const own = axes.rotate(back, normal);
            const k = mainAxis(own);
            if (bare && k !== thin && !finished.some(edge => edge[k] !== 0
                && Math.sign(edge[k]) === Math.sign(own[k])))
                return core;
            if (!decor)
                return mine;
            const facing = mainAxis(normal);
            const [ua, va] = UV_AXES[facing] ?? [0, 1];
            const along = grain === ua || grain === va ? grain : at(branchSize, ua) >= at(branchSize, va)
                ? ua : va;
            return along === va ? turned : mine;
        };
    }
    /** a face's material by its side */
    function faceLook(look, eaves, normal, corners) {
        const low = eaves?.[0];
        const high = eaves?.[1];
        const side = normal[2] > 0.3 ? look.top : normal[2] < -0.3 ? look.bottom
            : Math.abs(normal[0]) > 0.5 ? look.ends
                : low !== undefined && high !== undefined
                    && corners.every(corner => corner[1] <= low + MM || corner[1] >= high - MM)
                    ? look.eaves : look.reveals;
        return keyOf({ material: side });
    }
    /* the tiles: a texture on what they cover, as a facade on its EPS: a face in a tile's plane
       takes, where the tile lies, the tile's look from where it is laid; with the tiles' layer off
       its own (raw) */
    function tiled(pieces) {
        if (!TILED.length || !current)
            return pieces;
        const welding = current;
        const out = [];
        for (const piece of pieces) {
            const facing = mainAxis(piece.normal);
            const first = piece.points[0];
            if (!first)
                continue;
            const depth = first.position[facing];
            const lying = TILED.filter(tiles => vector.dot(tiles.normal, piece.normal) > 1 - 1e-9
                && Math.abs((tiles.points[0]?.[facing] ?? Infinity) - depth) < MM);
            if (!lying.length) {
                out.push(piece);
                continue;
            }
            const [a, b] = UV_AXES[facing] ?? [0, 1];
            const to2 = (point) => [point[a], point[b]];
            const to3 = (point) => {
                const values = [0, 0, 0];
                values[a] = point[0];
                values[b] = point[1];
                values[facing] = depth;
                return welding.weld([values[0] ?? 0, values[1] ?? 0, values[2] ?? 0]);
            };
            let rest = region.ofPolygon(piece.points.map(point => to2(point.position)));
            for (const tiles of lying) {
                const area = region.ofPolygon(tiles.points.map(to2));
                const from = to2(tiles.uvAt);
                const common = region.intersect(rest, area);
                for (const polygon of region.polygons(common)) {
                    out.push({ points: polygon.map(to3), normal: piece.normal, group: piece.group,
                        ...(piece.cover === undefined ? {} : { cover: piece.cover }),
                        uv: point => {
                            const flat = to2(point);
                            return [flat[0] - from[0], flat[1] - from[1]];
                        },
                        material: tiles.look,
                        cell: { ...piece.cell, finish: tiles.layer, raw: piece.material } });
                }
                rest = region.minus(rest, area);
            }
            for (const polygon of region.polygons(rest)) {
                out.push({ ...pieceFields(piece), points: polygon.map(to3) });
            }
        }
        return out;
    }
    /** a piece's fields, as given */
    const pieceFields = (piece) => ({ points: piece.points, normal: piece.normal,
        uv: point => piece.uv(point), cell: piece.cell, group: piece.group, material: piece.material,
        ...(piece.cover === undefined ? {} : { cover: piece.cover }) });
    /** the pieces as meshes (one per group, material, finish) and their edges */
    function draw(pieces) {
        pieceCount += pieces.length;
        const batches = new Map();
        for (const piece of pieces) {
            const key = `${piece.group}|${piece.material}|${piece.cell.finish ?? ''}|`
                + `${piece.cell.raw ?? ''}`;
            let batch = batches.get(key);
            if (!batch) {
                batch = { cell: piece.cell, material: piece.material, batch: new Batch() };
                batches.set(key, batch);
            }
            batch.batch.polygon(piece.points.map(point => point.position), piece.normal, piece.uv);
        }
        for (const { cell, material: key, batch } of batches.values()) {
            const mesh = batch.mesh(material(key));
            into.add(mesh);
            const finish = cell.finish && cell.raw && key !== cell.raw
                ? { layer: cell.finish, on: material(key), off: material(cell.raw) } : undefined;
            MESHES.push({ mesh, group: groupAt(cell.group), look: LOOKS.get(key) ?? {}, finish,
                base: mesh.material });
        }
        if (edgeLook)
            lines(pieces, edgeLook);
    }
    /* Edges from the topology of the pieces. For each segment between two welded points and each
       group on it: two pieces of the group in one plane are a seam (no line) unless they are of
       two parts; two outside pieces at an angle are a corner (always a line); the group's pieces
       in one plane, continued in it by another group's face (open, or itself against a third
       solid: a wall behind a tread's end), make a joint: it hides while that group shows,
       whatever lies against them; otherwise the line hides exactly while every group that closes
       it is shown. */
    function lines(pieces, look) {
        const segments = new Map();
        for (const piece of pieces) {
            if (!piece.cell.edges)
                continue;
            piece.points.forEach((a, i) => {
                const b = piece.points[(i + 1) % piece.points.length];
                if (!b)
                    return;
                const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
                let segment = segments.get(key);
                if (!segment) {
                    segment = { a, b, on: [] };
                    segments.set(key, segment);
                }
                segment.on.push(piece);
            });
        }
        const same = (m, n) => vector.dot(m, n) > 1 - 1e-9;
        const out = new Map();
        for (const segment of segments.values()) {
            const groups = new Map();
            for (const piece of segment.on) {
                groups.set(piece.group, [...groups.get(piece.group) ?? [], piece]);
            }
            for (const [group, on] of groups) {
                const [first, second] = on;
                /* a seam: no line */
                if (on.length === 2 && first && second && same(first.normal, second.normal)
                    && first.cell.part === second.cell.part)
                    continue;
                const outside = on.filter(piece => !piece.cover);
                const covers = [...new Set(on.flatMap(piece => (piece.cover ? [piece.cover] : [])))];
                /** the face of another group that continues a plane of this group on the segment */
                const nextTo = (normal) => segment.on.find(other => other.group !== group && same(other.normal, normal));
                /** each a set of groups that, all shown, hide the line */
                const hideWhen = [];
                if (outside.length < 2) {
                    /* inside what covers it */
                    if (!outside.length && covers.length)
                        hideWhen.push(covers);
                    const planes = on.filter((piece, i) => on.findIndex(other => same(other.normal, piece.normal)) === i);
                    const [one, two] = planes;
                    if (planes.length === 1 && one) {
                        /* a joint in one plane */
                        const next = nextTo(one.normal);
                        if (next)
                            hideWhen.push([next.group]);
                    }
                    else if (planes.length === 2 && one && two) {
                        /* a corner: one side goes on in another group, the other is covered */
                        for (const [a, b] of [[one, two], [two, one]]) {
                            if (!a || !b)
                                continue;
                            const next = nextTo(a.normal);
                            const side = on.filter(piece => same(piece.normal, b.normal));
                            const cover = side.every(piece => piece.cover)
                                ? side.flatMap(piece => (piece.cover ? [piece.cover] : [])) : undefined;
                            if (next && cover)
                                hideWhen.push([...new Set([next.group, ...cover])]);
                        }
                    }
                }
                const key = `${group}!${hideWhen.map(sets => [...sets].sort().join('+')).sort().join('/')}`;
                let line = out.get(key);
                if (!line) {
                    line = { group, hideWhen, points: [] };
                    out.set(key, line);
                }
                line.points.push(...segment.a.position, ...segment.b.position);
            }
        }
        for (const line of out.values()) {
            segmentsOf(line.group, line.hideWhen, line.points, look, true);
        }
    }
    /** lines drawn: their group, each set of groups that, all shown, hides them, their ends; the
        surface's (without the joints) or not (the pieces' outlines) */
    function segmentsOf(group, hideWhen, points, look, surface) {
        const made = new THREE.BufferGeometry();
        made.setAttribute('position', new THREE.Float32BufferAttribute([...points], 3));
        const segmentsDrawn = new THREE.LineSegments(made, look);
        into.add(segmentsDrawn);
        LINES.push({ lines: segmentsDrawn, group: groupAt(group), key: group,
            hideWhen: hideWhen.map(sets => sets.map(groupAt)), hideBy: hideWhen,
            ...(surface ? { surface } : {}) });
    }
    /* The joints: each piece alone, its outline: every edge of its faces but those its own faces
       share in one plane (one piece's solids: one outline); then what the drawn surface does not
       show: an edge on no piece drawn (inside), or only on pieces against another solid (hidden
       while what covers them shows). What lies behind a face, the depth hides. */
    function outlines(made, cells, drawn, look) {
        const byPiece = new Map();
        for (const cell of cells) {
            if (!cell.edges)
                continue;
            const key = cell.piece ?? '';
            byPiece.set(key, [...byPiece.get(key) ?? [], cell]);
        }
        const flat = (m, n) => Math.abs(vector.dot(m, n)) > 1 - 1e-9;
        const onSurface = surfaceAt(drawn);
        const byGroup = new Map();
        for (const own of byPiece.values()) {
            const segments = new Map();
            for (const piece of made.conform(made.pieces(own))) {
                piece.points.forEach((a, i) => {
                    const b = piece.points[(i + 1) % piece.points.length];
                    if (!b)
                        return;
                    const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
                    const segment = segments.get(key) ?? { a, b, on: [] };
                    segment.on.push(piece);
                    segments.set(key, segment);
                });
            }
            for (const { a, b, on } of segments.values()) {
                const [first] = on;
                /* flat there (every face on it in one plane, either way: a floor's top under the next
                   floor's bottom too): no edge */
                if (!first || on.length > 1 && on.every(piece => flat(piece.normal, first.normal))) {
                    continue;
                }
                /* each stretch of the edge between the drawn pieces' outlines, on its own: on none,
                   none; else shown, or hidden while what covers it shows */
                const near = onSurface(a.position, b.position);
                const at = (t) => vector.add(a.position, vector.scale(vector.subtract(b.position, a.position), t));
                const cuts = [...new Set([0, 1, ...near.flatMap(piece => crossings(piece, a.position, b.position))])].sort((m, n) => m - n);
                cuts.slice(1).forEach((to, i) => {
                    const from = cuts[i] ?? 0;
                    if (to - from < 1e-6)
                        return;
                    const middle = at((from + to) / 2);
                    const under = near.filter(piece => within(piece, middle));
                    if (!under.length)
                        return;
                    const covers = under.every(piece => piece.cover) ? [...new Set(under.flatMap(piece => (piece.cover ? [piece.cover] : [])))].sort() : [];
                    const key = `${first.group}!${covers.join('+')}`;
                    const line = byGroup.get(key) ?? { group: first.group,
                        hideWhen: covers.length ? [covers] : [], points: [], drawn: new Set() };
                    /* an edge two pieces share: drawn once */
                    const ends = [at(from), at(to)].map(end => end.map(Math.round).join()).sort().join();
                    if (!line.drawn.has(ends))
                        line.points.push(...at(from), ...at(to));
                    line.drawn.add(ends);
                    byGroup.set(key, line);
                });
            }
        }
        for (const line of byGroup.values()) {
            segmentsOf(line.group, line.hideWhen, line.points, look);
        }
    }
    /** the pieces drawn whose plane holds an edge (both its ends, within a millimetre); found
        by plane */
    function surfaceAt(drawn) {
        const planes = new Map();
        const keyOf = (normal, offset) => `${normal.map(n => Math.round(n * 1e4)).join()}|${Math.round(offset)}`;
        const first = (piece) => piece.points[0]?.position ?? [0, 0, 0];
        for (const piece of drawn) {
            const key = keyOf(piece.normal, vector.dot(piece.normal, first(piece)));
            planes.set(key, [...planes.get(key) ?? [], piece]);
        }
        const normals = [...new Map(drawn.map(piece => [piece.normal.map(n => Math.round(n * 1e4)).join(), piece.normal])).values()];
        const inPlane = (piece, point) => Math.abs(vector.dot(piece.normal, vector.subtract(point, first(piece)))) < 1;
        return (a, b) => normals.flatMap(normal => {
            const offset = vector.dot(normal, a);
            return [-1, 0, 1].flatMap(step => planes.get(keyOf(normal, Math.round(offset) + step))
                ?? []);
        }).filter(piece => inPlane(piece, a) && inPlane(piece, b));
    }
    /** a point of a piece's plane in two dimensions: the axis the plane faces most dropped */
    function flatOf(piece) {
        const n = piece.normal.map(Math.abs);
        const drop = (n[0] ?? 0) >= (n[1] ?? 0) && (n[0] ?? 0) >= (n[2] ?? 0) ? 0
            : (n[1] ?? 0) >= (n[2] ?? 0) ? 1 : 2;
        const [u, v] = [0, 1, 2].filter(k => k !== drop);
        return point => [point[u ?? 0] ?? 0, point[v ?? 1] ?? 0];
    }
    /** where an edge in a piece's plane crosses the piece's outline: each place along it (0 at
        its start, 1 at its end) */
    function crossings(piece, a, b) {
        const flat = flatOf(piece);
        const [ax, ay] = flat(a);
        const [bx, by] = flat(b);
        const corners = piece.points.map(each => flat(each.position));
        return corners.flatMap((p, i) => {
            const [px, py] = p;
            const [qx, qy] = corners[(i + 1) % corners.length] ?? p;
            const across = (bx - ax) * (qy - py) - (by - ay) * (qx - px);
            if (Math.abs(across) < 1e-9)
                return [];
            const t = ((px - ax) * (qy - py) - (py - ay) * (qx - px)) / across;
            const s = ((px - ax) * (by - ay) - (py - ay) * (bx - ax)) / across;
            return t > 0 && t < 1 && s >= 0 && s <= 1 ? [t] : [];
        });
    }
    /** whether a point in a piece's plane lies in its outline or on it (a millimetre's give) */
    function within(piece, point) {
        const flat = flatOf(piece);
        const [x, y] = flat(point);
        const corners = piece.points.map(each => flat(each.position));
        let inside = false;
        for (let i = 0; i < corners.length; i++) {
            const [ax, ay] = corners[i] ?? [0, 0];
            const [bx, by] = corners[(i + 1) % corners.length] ?? [0, 0];
            const dx = bx - ax;
            const dy = by - ay;
            const length2 = dx * dx + dy * dy;
            const t = length2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2)) : 0;
            if ((ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2 < 1)
                return true;
            if ((ay > y) !== (by > y) && x < ax + (y - ay) * dx / dy)
                inside = !inside;
        }
        return inside;
    }
    /** another form: a mesh of its own, in its group; made in its node's axes, set in the
        branch's by the node's zero and turn: a cylinder, a ring, a rectangle, a text (facing its
        axis), an extrusion (its outline [y, h] along x), a tube (along its points), a mesh (its
        points through its matrix) */
    function drawOther(part, look, placedAt, group) {
        const own = material(look);
        let made;
        let materials = own;
        let position;
        let faceFrom;
        let axisOf = [0, 0, 1];
        switch (part.form) {
            case 'cylinder':
                made = new THREE.CylinderGeometry(part.radius[1], part.radius[0], part.length, part.segments);
                position = part.at;
                axisOf = part.axis;
                faceFrom = ALONG;
                break;
            case 'ring':
                made = new THREE.RingGeometry(part.radius[0], part.radius[1], part.segments);
                position = part.at;
                axisOf = part.axis;
                faceFrom = FACING;
                break;
            case 'rectangle':
                made = new THREE.PlaneGeometry(part.size[0], part.size[1]);
                position = part.at;
                axisOf = part.axis;
                faceFrom = FACING;
                break;
            case 'text': {
                const [width, height] = part.size;
                made = new THREE.PlaneGeometry(width, height);
                position = part.at;
                axisOf = part.axis;
                faceFrom = FACING;
                /* no page: no letters */
                if (page) {
                    const picture = document.createElement('canvas');
                    picture.width = 512;
                    picture.height = Math.max(16, Math.round(512 * height / width));
                    const context = picture.getContext('2d');
                    if (context) {
                        context.fillStyle = '#d8dde2';
                        context.font = `${Math.round(picture.height * 0.7)}px sans-serif`;
                        context.textAlign = 'center';
                        context.textBaseline = 'middle';
                        context.fillText(part.text, picture.width / 2, picture.height / 2);
                    }
                    const texture = new THREE.CanvasTexture(picture);
                    texture.colorSpace = THREE.SRGBColorSpace;
                    materials = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
                }
                break;
            }
            case 'extrude': {
                /* the outline (y, h) along x from at: x the extrusion, y its first, h its second */
                const outline = new THREE.Shape(part.outline.map(([y, h]) => new THREE.Vector2(y, h)));
                made = new THREE.ExtrudeGeometry(outline, { depth: part.length, bevelEnabled: false });
                made.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
                if (part.ends)
                    materials = [material(keyOf({ material: part.ends })), own];
                position = part.at;
                break;
            }
            case 'tube': {
                const path = new THREE.CurvePath();
                const points = part.points.map(point => new THREE.Vector3(...point));
                for (let k = 0; k + 1 < points.length; k++) {
                    const from = points[k];
                    const to = points[k + 1];
                    if (from && to)
                        path.add(new THREE.LineCurve3(from, to));
                }
                made = new THREE.TubeGeometry(path, Math.max(8, 8 * (points.length - 1)), part.radius, 12, false);
                break;
            }
            case 'mesh': {
                made = new THREE.BufferGeometry();
                made.setAttribute('position', new THREE.Float32BufferAttribute([...part.positions], 3));
                made.setIndex([...part.index]);
                const m = part.matrix;
                const element = (i) => m[i] ?? 0;
                made.applyMatrix4(new THREE.Matrix4().set(element(0), element(1), element(2), element(3), element(4), element(5), element(6), element(7), element(8), element(9), element(10), element(11), 0, 0, 0, 1));
                made.computeVertexNormals();
                break;
            }
            default:
                skipped++;
                return;
        }
        const mesh = new THREE.Mesh(made, materials);
        if (position)
            mesh.position.set(...position);
        if (faceFrom) {
            mesh.quaternion.setFromUnitVectors(faceFrom, new THREE.Vector3(...axisOf).normalize());
        }
        mesh.castShadow = mesh.receiveShadow = part.form !== 'text';
        /* the node's axes in the branch's */
        const node = new THREE.Group();
        node.position.set(...placedAt.offset);
        node.rotation.z = placedAt.turn * Math.PI / 2;
        node.add(mesh);
        into.add(node);
        MESHES.push({ mesh, group: groupAt(group), look: LOOKS.get(look) ?? {}, finish: undefined,
            base: mesh.material });
    }
    /** a lamp's light, in its group: a spot to its target or a point, in the node's axes; lit at
        night */
    function lamp(given, placedAt, group) {
        const color = new THREE.Color(given.color);
        const p = axes.place(placedAt, given.at);
        let made;
        if (given.kind === 'spot') {
            const spot = new THREE.SpotLight(color, given.intensity, given.distance, given.angle, given.penumbra, given.decay);
            const target = axes.place(placedAt, given.target);
            spot.target.position.set(target[0] * MM_IN_M, target[1] * MM_IN_M, target[2] * MM_IN_M);
            scene.add(spot.target);
            made = spot;
        }
        else
            made = new THREE.PointLight(color, given.intensity, given.distance, given.decay);
        /* the world is in mm, scaled to m */
        made.position.set(p[0] * MM_IN_M, p[1] * MM_IN_M, p[2] * MM_IN_M);
        made.castShadow = false;
        scene.add(made);
        LIGHTS.push({ light: made, group: groupAt(group) });
    }
    /* ================= WHAT THE PANEL SWITCHES =================
       A mesh shows when its layer, its floor and its group of cabinets are on and, a room picked,
       it is no other room's furniture; with its finish's layer off, its raw material; a line also
       hides while all the groups of one of its hiding sets show. */
    function visible(switched) {
        on = switched;
        for (const each of MESHES) {
            each.mesh.visible = shown(each.group);
            each.mesh.material = each.finish ? (switched(each.finish.layer) ? each.finish.on
                : each.finish.off) : each.base;
        }
        for (const each of LINES) {
            each.lines.visible = showEdges && (each.surface ? !showJoints : showJoints)
                && shown(each.group)
                && !each.hideWhen.some(sets => sets.every(shown));
        }
        for (const each of LIGHTS)
            each.light.visible = night && shown(each.group);
        /* walking: what is shown is in the way */
        if (walking)
            walking.block = walks.map(SOLIDS.filter(each => shown(groupAt(each.group))));
        redraw();
    }
    function edgesShown(onOrOff, joints) {
        showEdges = onOrOff;
        showJoints = joints;
        visible(on);
    }
    function room(path) {
        picked = path;
        visible(on);
    }
    /* ================= THE CAMERAS: from the front (West), the garden (East), above ======== */
    function view(name, focus) {
        if (walking)
            walk(false);
        const box = new THREE.Box3();
        const node = focus && model ? model.find(focus) : undefined;
        const round = !node && around && model ? model.find(around) : undefined;
        const target = node ?? round;
        if (target && model && drawnNode) {
            const extent = model.box(target);
            const back = axes.inverse(model.axes(drawnNode));
            if (extent) {
                for (const x of extent.x) {
                    for (const y of extent.y) {
                        for (const h of extent.h) {
                            box.expandByPoint(new THREE.Vector3(...axes.place(back, [x, y, h]))
                                .multiplyScalar(MM_IN_M));
                        }
                    }
                }
            }
        }
        else
            for (const each of MESHES)
                if (each.mesh.visible)
                    box.expandByObject(each.mesh);
        if (box.isEmpty())
            return;
        /* far enough that the box's sphere fits the narrower of the two angles of view */
        const centre = box.getCenter(new THREE.Vector3());
        const radius = box.getSize(new THREE.Vector3()).length() / 2;
        const angle = camera.fov * DEG;
        const narrow = Math.min(angle, 2 * Math.atan(Math.tan(angle / 2) * camera.aspect));
        const distance = radius / Math.sin(narrow / 2);
        const ways = node
            ? { front: [-1, -0.25, 1.1], garden: [1, 0.25, 1.1], above: [0, -0.01, 1] }
            : { front: [-1, -0.25, 0.35], garden: [1, 0.25, 0.35], above: [0, -0.01, 1] };
        const direction = new THREE.Vector3(...ways[name]).normalize();
        camera.position.copy(centre).addScaledVector(direction, distance);
        camera.lookAt(centre);
        if (controls) {
            controls.target.copy(centre);
            controls.update();
        }
        redraw();
    }
    let frame = 0;
    function redraw() {
        if (renderer && !frame) {
            frame = requestAnimationFrame(() => {
                frame = 0;
                renderer?.render(scene, camera);
            });
        }
    }
    /* ================= THE MOVING PARTS ================= */
    /** of the whole way, a second */
    const OPENING = 1.8;
    /** then at once */
    const reducedMotion = typeof matchMedia === 'function'
        && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ease = (t) => t * t * (3 - 2 * t);
    /** a moving part where its progress puts it: slid along its axis, or turned about it */
    function pose(each) {
        const e = ease(each.progress);
        const { mover } = each;
        if ('direction' in mover) {
            each.pivot.position.set(...vector.add(each.at, vector.scale(each.axis, e * mover.distance)));
        }
        else {
            each.pivot.quaternion.setFromAxisAngle(new THREE.Vector3(...each.axis), e * mover.sign * mover.travel * DEG);
        }
    }
    let animation = 0;
    let last = 0;
    /** every moving part a step toward its goal, till all are there */
    function step(now) {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        let busy = false;
        for (const each of MOVERS.values()) {
            if (each.progress === each.goal)
                continue;
            each.progress = reducedMotion ? each.goal : each.goal > each.progress
                ? Math.min(each.goal, each.progress + OPENING * dt)
                : Math.max(each.goal, each.progress - OPENING * dt);
            pose(each);
            busy = busy || each.progress !== each.goal;
        }
        renderer?.render(scene, camera);
        animation = busy ? requestAnimationFrame(step) : 0;
        if (!busy)
            last = 0;
    }
    const go = () => {
        /* at once: no frames (no page) */
        if (reducedMotion || !page || typeof requestAnimationFrame !== 'function') {
            for (const each of MOVERS.values()) {
                if (each.progress !== each.goal) {
                    each.progress = each.goal;
                    pose(each);
                }
            }
            renderer?.render(scene, camera);
            return;
        }
        if (!animation)
            animation = requestAnimationFrame(step);
    };
    const movingOf = (given) => MOVERS.get(given.key);
    function toggle(given, onOrOff) {
        const each = movingOf(given);
        if (!each)
            return;
        const goal = onOrOff === undefined ? (each.goal ? 0 : 1) : onOrOff ? 1 : 0;
        if (goal && each.behind && !each.behind.goal) {
            toggle(each.behind, true);
            return;
        }
        each.goal = goal;
        if (!goal)
            for (const after of each.after)
                toggle(after, false);
        go();
    }
    function toggleAll(onOrOff) {
        for (const each of MOVERS.values())
            each.goal = onOrOff ? 1 : 0;
        go();
    }
    /** the moving part an object is drawn with */
    const moverOf = (object) => {
        for (let each = object; each; each = each.parent ?? undefined) {
            const found = MOVED.get(each);
            if (found)
                return found;
        }
        return undefined;
    };
    function moverAt(x, y) {
        if (!canvas)
            return undefined;
        const rect = canvas.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1), camera);
        const visibleMeshes = MESHES.map(each => each.mesh).filter(mesh => {
            for (let each = mesh; each; each = each.parent) {
                if (!each.visible)
                    return false;
            }
            return true;
        });
        return moverOf(ray.intersectObjects(visibleMeshes, false)[0]?.object);
    }
    /* ================= THE RENDERER, THE SKY, THE LIGHT, THE SUN: with a canvas ========== */
    let controls;
    let hemisphere;
    let sunLight;
    let skyTexture;
    let nightTexture;
    let dayEnvironment = null;
    /** the sky behind: a gradient by day; by night a dark sky with stars */
    function setSky(gradient) {
        if (!gradient) {
            if (!nightTexture) {
                let s = 7;
                const starRandom = () => (s = (s * 16807) % 2147483647) / 2147483647;
                nightTexture = canvasTexture(4096, 2048, (context, width, height) => {
                    const fill = context.createLinearGradient(0, 0, 0, height);
                    for (const [t, c] of NIGHT.gradient)
                        fill.addColorStop(t, c);
                    context.fillStyle = fill;
                    context.fillRect(0, 0, width, height);
                    for (let i = 0; i < NIGHT.stars; i++) {
                        const y = (0.12 + 0.34 * starRandom()) * height;
                        context.fillStyle = `rgba(255,255,255,${0.45 + 0.55 * starRandom()})`;
                        context.fillRect(starRandom() * width, y, 2, 2);
                    }
                });
                nightTexture.mapping = THREE.EquirectangularReflectionMapping;
                nightTexture.generateMipmaps = false;
                nightTexture.minFilter = THREE.LinearFilter;
            }
            scene.background = nightTexture;
            redraw();
            return;
        }
        if (!skyTexture) {
            skyTexture = canvasTexture(16, 256, (context, width, height) => {
                const fill = context.createLinearGradient(0, 0, 0, height);
                for (const [t, c] of gradient)
                    fill.addColorStop(t, c);
                context.fillStyle = fill;
                context.fillRect(0, 0, width, height);
            });
            skyTexture.mapping = THREE.EquirectangularReflectionMapping;
        }
        scene.background = skyTexture;
        redraw();
    }
    if (canvas) {
        const made = new THREE.WebGLRenderer({ canvas, antialias: true });
        renderer = made;
        made.setPixelRatio(Math.min(devicePixelRatio, 2));
        made.toneMapping = THREE.ACESFilmicToneMapping;
        made.shadowMap.enabled = true;
        made.shadowMap.type = THREE.PCFShadowMap;
        const orbit = new OrbitControls(camera, canvas);
        controls = orbit;
        orbit.addEventListener('change', redraw);
        if (light) {
            made.toneMappingExposure = light.exposure;
            if (light.sky.gradient) {
                setSky(light.sky.gradient);
                if (skyTexture) {
                    dayEnvironment = new THREE.PMREMGenerator(made).fromEquirectangular(skyTexture).texture;
                    scene.environment = dayEnvironment;
                }
            }
            else
                scene.background = new THREE.Color(light.fog.color);
            scene.fog = new THREE.Fog(light.fog.color, light.fog.near * MM_IN_M, light.fog.far * MM_IN_M);
            hemisphere = new THREE.HemisphereLight(light.sky.color, light.sky.groundColor, light.sky.intensity * Math.PI);
            hemisphere.position.copy(UP);
            sunLight = new THREE.DirectionalLight(light.sun.color ?? '#ffffff', light.sun.intensity * Math.PI);
            const reach = light.sun.reach ?? 16;
            sunLight.shadow.camera.up.copy(UP);
            sunLight.castShadow = true;
            sunLight.shadow.mapSize.set(4096, 4096);
            sunLight.shadow.bias = -0.0004;
            sunLight.shadow.normalBias = 0.02;
            Object.assign(sunLight.shadow.camera, { left: -reach, right: reach, top: reach,
                bottom: -reach, near: 1, far: 80 });
            scene.add(hemisphere, sunLight, sunLight.target);
        }
        new ResizeObserver(resize).observe(canvas);
        navigation(canvas, orbit);
    }
    /* ================= NAVIGATION =================
       The wheel zooms toward the surface under the cursor. A drag with the left button turns the
       view about the point under the cursor where the drag starts (a ball marks it while it
       turns; on no surface, about the point it turned about last); the right button moves the
       view at the depth of what is under the cursor. Never over the top: h stays up. */
    /** a wheel notch's share of the way in, out; the closest (m); a turn a screen's height */
    const ZOOM_IN = 0.2;
    const ZOOM_OUT = 0.25;
    const NEAREST = 0.05;
    const SPEED = 2 * Math.PI;
    const ray = new THREE.Raycaster();
    function navigation(drawnOn, orbit) {
        const ndcOf = (event) => {
            const rect = drawnOn.getBoundingClientRect();
            return new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
        };
        /** the first surface shown along the ray through a point of the screen */
        const surfaceAt = (ndc) => {
            ray.setFromCamera(ndc, camera);
            return ray.intersectObjects(MESHES.filter(each => each.mesh.visible)
                .map(each => each.mesh), false)[0]?.point;
        };
        const viewAxis = () => new THREE.Vector3().subVectors(orbit.target, camera.position).normalize();
        /** the target slides along the view axis to the point's depth: the view does not jump */
        const seatTarget = (point, direction = viewAxis()) => {
            const depth = Math.max(new THREE.Vector3().subVectors(point, camera.position)
                .dot(direction), NEAREST);
            orbit.target.copy(camera.position).addScaledVector(direction, depth);
        };
        /* the point turned about: on the line of sight, as deep as what is under the hand (nothing
           there: where it was), so the view does not jump */
        drawnOn.addEventListener('pointerdown', event => {
            if (event.button !== 0 || walking || !orbit.enabled)
                return;
            ray.setFromCamera(ndcOf(event), camera);
            const hit = ray.intersectObjects(MESHES.filter(each => each.mesh.visible)
                .map((each) => each.mesh)
                .concat([...MOVERS.values()].map(each => each.pivot)), true)[0];
            if (!hit)
                return;
            const direction = camera.getWorldDirection(new THREE.Vector3());
            const depth = hit.point.clone().sub(camera.position).dot(direction);
            if (depth > camera.near) {
                orbit.target.copy(camera.position).addScaledVector(direction, depth);
                orbit.update();
            }
        });
        drawnOn.parentElement?.addEventListener('wheel', event => {
            if (event.target !== drawnOn)
                return;
            event.preventDefault();
            event.stopPropagation();
            /* Shift: the sight widened (back) or narrowed (forward), the camera where it is; its
               wheel turned, some browsers give the turn across (deltaX) */
            const turned = event.deltaY || event.deltaX;
            const notches = Math.min(Math.abs(turned) * (event.deltaMode === 1 ? 33 : 1) / 100, 3);
            if (event.shiftKey) {
                if (widen(Math.sign(turned) * notches * sight.wheel))
                    redraw();
                return;
            }
            /* the walk: no zoom */
            if (walking)
                return;
            const point = surfaceAt(ndcOf(event))
                ?? ray.ray.at(camera.position.distanceTo(orbit.target), new THREE.Vector3());
            const k = event.deltaY < 0 ? 1 - Math.pow(1 - ZOOM_IN, notches)
                : 1 - Math.pow(1 + ZOOM_OUT, notches);
            if (k > 0 && camera.position.distanceTo(point) * (1 - k) < NEAREST)
                return;
            const direction = viewAxis();
            camera.position.lerp(point, k);
            seatTarget(point, direction);
            orbit.update();
            redraw();
        }, { capture: true, passive: false });
        /* the turn is ours: about the point under the cursor */
        orbit.enableRotate = false;
        /* the ball: a globe fixed in the world (its poles on h), so it turns with the drawing */
        const globe = new THREE.SphereGeometry(1, 48, 32);
        globe.rotateX(Math.PI / 2);
        const ball = new THREE.Mesh(globe, new THREE.ShaderMaterial({
            depthTest: false, transparent: true,
            vertexShader: 'varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; '
                + 'vN = normalize(normalMatrix * normal); '
                + 'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vUv; varying vec3 vN;
        void main() {
          vec3 n = normalize(vN), L = normalize(vec3(-0.45, 0.6, 0.65));
          float lon = vUv.x * 12.0, lat = vUv.y * 6.0;
          float tone = mod(floor(lon) + floor(lat), 2.0);
          vec3 base = mix(vec3(0.85, 0.51, 0.17), vec3(0.98, 0.80, 0.52), tone);
          float line = max(1.0 - smoothstep(0.0, 0.06, min(fract(lon), 1.0 - fract(lon))),
            1.0 - smoothstep(0.0, 0.08, min(fract(lat), 1.0 - fract(lat))));
          base = mix(base, vec3(0.45, 0.22, 0.05), line * 0.6);
          float diffuse = max(dot(n, L), 0.0),
            spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
          float rim = pow(1.0 - max(n.z, 0.0), 3.0);
          gl_FragColor = vec4(base * (0.32 + 0.78 * diffuse) + vec3(spec * 0.6)
            + vec3(0.25, 0.18, 0.1) * rim, 0.94);
        }`
        }));
        ball.renderOrder = 999;
        ball.visible = false;
        scene.add(ball);
        const showBall = (point) => {
            ball.position.copy(point);
            ball.scale.setScalar(Math.max(camera.position.distanceTo(point) * 0.012, 0.006));
            ball.visible = true;
            redraw();
        };
        const pointers = new Set();
        let turning;
        let pivot;
        let look;
        drawnOn.addEventListener('pointerdown', event => {
            /* the walk: a drag looks round */
            if (walking) {
                look = { x: event.clientX, y: event.clientY };
                return;
            }
            pointers.add(event.pointerId);
            /* two fingers: the controls zoom and move */
            if (pointers.size > 1) {
                turning = undefined;
                ball.visible = false;
                redraw();
                return;
            }
            const point = surfaceAt(ndcOf(event));
            /* the move follows what is under the cursor */
            if (event.button === 2) {
                if (point) {
                    seatTarget(point);
                    orbit.update();
                }
                return;
            }
            if (event.button !== 0)
                return;
            pivot = point ?? pivot ?? orbit.target.clone();
            turning = { x: event.clientX, y: event.clientY };
            showBall(pivot);
        });
        drawnOn.addEventListener('pointermove', event => {
            if (walking) {
                if (look) {
                    walkLook(event.clientX - look.x, event.clientY - look.y);
                    look = { x: event.clientX, y: event.clientY };
                }
                return;
            }
            if (!turning || !pivot)
                return;
            const about = pivot;
            const height = drawnOn.clientHeight || 1;
            const yaw = -SPEED * (event.clientX - turning.x) / height;
            const pitch = -SPEED * (event.clientY - turning.y) / height;
            turning = { x: event.clientX, y: event.clientY };
            const turn = (axisOf, angle) => {
                const q = new THREE.Quaternion().setFromAxisAngle(axisOf, angle);
                camera.position.sub(about).applyQuaternion(q).add(about);
                camera.quaternion.premultiply(q);
            };
            turn(UP, yaw);
            const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
            if (Math.abs(forward.clone().applyAxisAngle(right, pitch).dot(UP)) < 0.995) {
                turn(right, pitch);
            }
            const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
            orbit.target.copy(camera.position).addScaledVector(ahead, Math.max(camera.position.distanceTo(about), NEAREST));
            orbit.update();
            showBall(about);
        });
        const end = (event) => {
            look = undefined;
            pointers.delete(event.pointerId);
            if (turning) {
                turning = undefined;
                ball.visible = false;
                redraw();
            }
        };
        drawnOn.addEventListener('pointerup', end);
        drawnOn.addEventListener('pointercancel', end);
        drawnOn.addEventListener('pointerleave', end);
    }
    /* ================= THE WALK =================
       The eye at its height (stooping: lower) over where one stands, the highest top within a
       step of any solid, shown or not (core/walk); nothing shown within reach from a step over the
       feet to the head, along the whole way of a move; a layer off lets one through it; a door's
       leaf open lets one by. W / ↑ and S / ↓ go, ← → turn, A D step aside, a drag looks round;
       Ctrl ↓ widens the sight, Ctrl ↑ narrows it, Shift and the wheel too; Space opens or closes
       the door ahead, else stoops or stands up (where the head clears); Esc ends the walk. */
    let walking;
    /** keys and frames: in a page only */
    const PAGE = typeof window !== 'undefined' && typeof requestAnimationFrame === 'function';
    const opened = () => new Set([...MOVERS.values()].filter(each => each.progress > 0.5).map(each => each.key));
    /** Ctrl and an arrow: the sight widened (↓, a step back) or narrowed (↑) */
    const SIGHT = { ArrowDown: 'wider', ArrowUp: 'narrower' };
    /** the walker's eye where it stands, its sight by its turn and its look up or down */
    function walkCamera(walker3) {
        camera.position.set(walker3.x * MM_IN_M, walker3.y * MM_IN_M, (walker3.feet + walker3.eye) * MM_IN_M);
        const direction = new THREE.Vector3(Math.cos(walker3.yaw) * Math.cos(walker3.pitch), Math.sin(walker3.yaw) * Math.cos(walker3.pitch), Math.sin(walker3.pitch));
        camera.lookAt(camera.position.clone().add(direction));
    }
    /** a move to a point, if one may stand at every point of the way (half a reach apart) */
    function stepTo(walker3, x, y) {
        const count = Math.max(1, Math.ceil(Math.hypot(x - walker3.x, y - walker3.y)
            / (walker.reach / 2)));
        let feet = walker3.feet;
        const open = opened();
        for (let i = 1; i <= count; i++) {
            const point = [walker3.x + (x - walker3.x) * i / count,
                walker3.y + (y - walker3.y) * i / count];
            const ground = walks.groundAt(walker3.map, walker, point, feet, open);
            if (ground === undefined || walks.blockedAt(walker3.block, walker, point, ground, ground + walker3.eye + walker.head, open))
                return false;
            feet = ground;
        }
        walker3.x = x;
        walker3.y = y;
        walker3.feet = feet;
        return true;
    }
    /** the door ahead within 1.5 m (its moving part) */
    function doorAhead() {
        const hit = new THREE.Raycaster(camera.position, camera.getWorldDirection(new THREE.Vector3()), 0, 1.5)
            .intersectObjects(MESHES.map((each) => each.mesh)
            .concat([...MOVERS.values()].map(each => each.pivot)), true)[0];
        return moverOf(hit?.object);
    }
    function walk(onOrOff) {
        if (!onOrOff || walking) {
            const was = walking;
            if (was) {
                if (PAGE) {
                    if (was.down)
                        removeEventListener('keydown', was.down);
                    if (was.up)
                        removeEventListener('keyup', was.up);
                    cancelAnimationFrame(was.frame);
                }
                if (controls) {
                    controls.target.copy(camera.position)
                        .addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 2);
                    controls.enabled = true;
                    controls.update();
                }
                camera.near = 0.1;
                camera.updateProjectionMatrix();
                walking = undefined;
                redraw();
            }
            return false;
        }
        const target = controls ? controls.target : new THREE.Vector3();
        const direction = camera.getWorldDirection(new THREE.Vector3());
        const begun = { map: walks.map(SOLIDS),
            block: walks.map(SOLIDS.filter(each => shown(groupAt(each.group)))),
            x: target.x / MM_IN_M, y: target.y / MM_IN_M, feet: target.z / MM_IN_M, eye: walker.eye,
            yaw: Math.atan2(direction.y, direction.x), pitch: 0, keys: new Set(), last: 0, frame: 0,
            looked: false };
        /* where one may stand: at the camera's mark, else round it (up to 3 m), on the floor */
        const x0 = begun.x;
        const y0 = begun.y;
        const start = begun.feet;
        let placed = false;
        for (let r = 0; r <= 3000 && !placed; r += 250) {
            for (let a = 0; a < 2 * Math.PI && !placed; a += r ? 250 / r : 7) {
                begun.feet = start;
                begun.x = x0 + r * Math.cos(a);
                begun.y = y0 + r * Math.sin(a);
                placed = stepTo(begun, begun.x, begun.y);
            }
        }
        if (!placed)
            return false;
        walking = begun;
        if (controls)
            controls.enabled = false;
        camera.near = 0.05;
        camera.updateProjectionMatrix();
        begun.down = event => {
            const { target: into3 } = event;
            if (into3 instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(into3.tagName))
                return;
            if (event.key === 'Escape') {
                walk(false);
                return;
            }
            if (event.key === ' ') {
                event.preventDefault();
                const door = doorAhead();
                if (door)
                    toggle(door);
                else if (begun.eye === walker.eye)
                    begun.eye = walker.low;
                else if (!walks.blockedAt(begun.block, walker, [begun.x, begun.y], begun.feet, begun.feet + walker.eye + walker.head, opened()))
                    begun.eye = walker.eye;
                begun.looked = true;
                return;
            }
            const sightKey = SIGHT[event.key];
            if (event.ctrlKey && sightKey) {
                event.preventDefault();
                begun.keys.delete(event.key.toLowerCase());
                begun.keys.add(sightKey);
                return;
            }
            if (/^(Arrow|[wasdWASD]$)/.test(event.key)) {
                event.preventDefault();
                begun.keys.add(event.key.toLowerCase());
            }
        };
        begun.up = event => {
            begun.keys.delete(event.key.toLowerCase());
            for (const [key, sightKey] of Object.entries(SIGHT)) {
                if (event.key === key || event.key === 'Control')
                    begun.keys.delete(sightKey);
            }
        };
        if (PAGE) {
            addEventListener('keydown', begun.down);
            addEventListener('keyup', begun.up);
        }
        const tick = (now) => {
            if (walking !== begun)
                return;
            const dt = begun.last ? Math.min((now - begun.last) / 1000, 0.1) : 0;
            const keys = begun.keys;
            begun.last = now;
            const has = (key) => (keys.has(key) ? 1 : 0);
            const turn = (has('arrowleft') - has('arrowright')) * walker.turn * DEG * dt;
            begun.yaw += turn;
            const widened = widen((has('wider') - has('narrower')) * sight.zoom * dt);
            const forward = (Math.max(has('arrowup'), has('w')) - Math.max(has('arrowdown'), has('s')))
                * walker.speed * dt;
            const side = (has('a') - has('d')) * walker.speed * 0.7 * dt;
            const dx = Math.cos(begun.yaw) * forward - Math.sin(begun.yaw) * side;
            const dy = Math.sin(begun.yaw) * forward + Math.cos(begun.yaw) * side;
            const was = [begun.x, begun.y, begun.feet, begun.eye].join();
            if (dx || dy) {
                if (!stepTo(begun, begun.x + dx, begun.y + dy)) {
                    if (!stepTo(begun, begun.x + dx, begun.y))
                        stepTo(begun, begun.x, begun.y + dy);
                }
            }
            /* drawn only when the view changes: standing still costs nothing */
            if (turn || widened || begun.looked
                || [begun.x, begun.y, begun.feet, begun.eye].join() !== was) {
                begun.looked = false;
                walkCamera(begun);
                renderer?.render(scene, camera);
            }
            begun.frame = requestAnimationFrame(tick);
        };
        walkCamera(begun);
        redraw();
        if (PAGE)
            begun.frame = requestAnimationFrame(tick);
        return true;
    }
    /** the walker's look turned by a drag (pixels): a drag right turns left, a drag down looks up */
    function walkLook(dx, dy) {
        if (!walking || !canvas)
            return;
        const height = canvas.clientHeight || 1;
        walking.yaw += 2 * dx / height;
        walking.pitch = Math.max(-1.2, Math.min(1.2, walking.pitch + 2 * dy / height));
        walking.looked = true;
    }
    function resize() {
        if (!renderer || !canvas)
            return;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height)
            return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        redraw();
    }
    /** the sun: azimuth from +x toward +y, elevation, brightness, clouds (the light's factors in
        proportion); by night none, a faint sky, the night sky and its fog */
    function setSun(given) {
        if (!sunLight || !light || !hemisphere)
            return;
        const azimuth = given.az * DEG;
        const elevation = given.el * DEG;
        const box = new THREE.Box3();
        for (const each of MESHES)
            box.expandByObject(each.mesh);
        const centre = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
        const direction = new THREE.Vector3(Math.cos(azimuth) * Math.cos(elevation), Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation));
        sunLight.position.copy(centre).addScaledVector(direction, 40);
        sunLight.target.position.copy(centre);
        const clouds = light.clouds;
        const toward = (full) => 1 + (full - 1) * given.clouds;
        sunLight.visible = !given.night;
        night = given.night === true;
        for (const each of LIGHTS) {
            each.light.visible = night && on(each.group.layer) && on(each.group.floor);
        }
        scene.environment = given.night ? null : dayEnvironment;
        sunLight.intensity = light.sun.intensity * Math.PI * given.k * toward(clouds.sun);
        hemisphere.intensity = light.sky.intensity * Math.PI * (given.night ? 0.14
            : (0.6 + 0.4 * given.k) * toward(clouds.sky));
        sunLight.shadow.radius = toward(clouds.blur);
        if (light.sky.gradient)
            setSky(given.night ? undefined : light.sky.gradient);
        if (scene.fog instanceof THREE.Fog) {
            scene.fog.color.set(given.night ? NIGHT.fog : light.fog.color);
        }
        redraw();
    }
    function dispose() {
        clear();
        controls?.dispose();
        renderer?.dispose();
        for (const each of MATERIALS.values())
            each.dispose();
    }
    return {
        show, visible, edges: edgesShown, room, view, sun: setSun, resize, dispose, camera,
        meshes: () => MESHES.map(({ mesh, group, look }) => ({ mesh, group, look })),
        lines: () => LINES.map(({ lines: drawnLines, group, hideWhen, surface }) => ({ lines: drawnLines, group, hideWhen, ...(surface ? { surface } : {}) })),
        count: () => ({ pieces: pieceCount, meshes: MESHES.length, lines: LINES.length,
            skipped }),
        movers: () => [...MOVERS.values()],
        toggle, toggleAll, moverAt,
        walk,
        walking: () => walking !== undefined,
        walkTo: (x, y) => walking !== undefined && stepTo(walking, x, y),
        walker: () => (walking ? [walking.x, walking.y, walking.feet] : undefined)
    };
}
export const views3d = { create, coversOf };
