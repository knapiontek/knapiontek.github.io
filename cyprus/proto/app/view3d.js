// @ts-check
// app/view3d.js: the 3D view (the menu's 3D): a branch of a hierarchy in three.js. Every box and prism of the branch (its
// nodes' parts, or their products' shapes) is a solid with its group (its layer and its floor): the solids' faces are welded,
// a face against a face of its own group is gone, what lies against another group is its raw material, seen while that group
// is hidden (core/surfaces.js); the pieces are batched into one mesh per group and material; edges come from the topology: no
// line on a seam, a corner always. The other forms (a cylinder) are meshes of their own. Placed by the hierarchy; the look by
// a part's look (a material of the catalog, its generated surfaces, a colour over it; 'metal': the setting metal; or a board's
// or a tile's of the library), drawn by a key of its own. Knows no house and no
// room. Without a canvas it builds the scene only (the test). three.js from its CDN.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/+esm';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/controls/OrbitControls.js/+esm';
import { lookOf, shapeOfNode } from '../library/shapes.js';
import { MM, ccw, cross3, dot3, edgesOf, hash01, intersect2, minus2, put, solidOf, sub3, turned } from '../core/geometry.js';
import { createSurfaces } from '../core/surfaces.js';
import { blockedAt, groundAt, walkMap } from '../core/walk.js';

/** @typedef {import('../core/geometry.js').Frame} Frame  a node's axes in the branch's */
/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {import('../types.js').Part} Part */
/** @typedef {import('../types.js').Light} LampLight  a lamp's light */
/** @typedef {import('../core/surfaces.js').Cell} Cell */
/** @typedef {import('../core/surfaces.js').Piece} Piece */
/** @typedef {import('../core/surfaces.js').Vec3} Vec3 */
/** @typedef {import('../core/hierarchy.js').HierarchyNode & { parts?: Part[], product?: string, options?: object, children?: Node[], [field: string]: any }} Node  parts: what is drawn of it; else its product's shape, when the product has a drawing */
/** @typedef {ReturnType<typeof import('../core/hierarchy.js').createHierarchy<Node>>} Hierarchy */
/** @typedef {{ az: number, el: number, k: number, clouds: number, night: boolean }} Sun  degrees (azimuth from East toward North); brightness; 0 clear to 1 overcast */
/**
 * @typedef {import('../core/walk.js').Walker & { speed: number, turn: number }} Walker  the walk's: a walker (core/walk.js), its pace (mm a second) and its turn (° a second)
 */
/**
 * @typedef {{ fov: [number, number], zoom: number, wheel: number }} Sight  the camera's sight up and down (°: the narrowest, as it starts, and the widest); how fast it widens or narrows: walking, Ctrl and an arrow (° a second); Shift and the wheel (° a notch)
 */
/**
 * @typedef {object} Light  the view's light (app.json: view.light)
 * @property {number} exposure
 * @property {{ intensity: number, color?: string, reach?: number }} sun  reach: m its shadow covers
 * @property {{ intensity: number, color: string, groundColor: string, gradient?: [number, string][] }} sky
 * @property {{ color: string, near: number, far: number }} fog  mm
 * @property {{ value: number, sun: number, sky: number, blur: number }} clouds  the factors of the sun, the sky and the shadow's blur at full cloud
 */
/** @typedef {{ color: string, opacity: number }} Edges  how edges are drawn */

const MM_IN_M = 0.001, DEG = Math.PI / 180;
/* our axes (x East, y North, h up: right-handed, as three's) are three's x, y, z as they are, in metres; h is up (the camera's) */
const UP = new THREE.Vector3(0, 0, 1);
const ALONG = new THREE.Vector3(0, 1, 0);   // a three.js cylinder's own axis
const FACING = new THREE.Vector3(0, 0, 1);  // the way a three.js ring, disc, plane faces; a torus's axis
const NIGHT = { fog: '#141a26', gradient: [[0, '#070b16'], [0.36, '#121a2e'], [0.47, '#24304a'], [0.5, '#3a3f52'], [0.52, '#151a22'], [1, '#0b0e13']], stars: 420 };

/* triangles of the pieces' convex polygons, batched into one mesh; a fan around the centre: no thin triangles */
class Batch {
  constructor() {
    /** @type {number[]} */
    this.p = [];
    /** @type {number[]} */
    this.n = [];
    /** @type {number[]} */
    this.uv = [];
  }
  /** @param {Vec3[]} points @param {Vec3} n @param {(v: Vec3) => number[]} uv */
  polygon(points, n, uv) {
    const c = [0, 1, 2].map(i => points.reduce((s, v) => s + v[i], 0) / points.length);
    for (let i = 0; i < points.length; i++) {
      let b = points[i], d = points[(i + 1) % points.length];
      if (dot3(cross3(sub3(b, c), sub3(d, c)), n) < 0) [b, d] = [d, b];
      for (const v of [c, b, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(...n); this.uv.push(...uv(v)); }
    }
  }
  /** @param {any} material */
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const m = new THREE.Mesh(g, material); m.castShadow = !material.transparent; m.receiveShadow = true;
    return m;
  }
}

/**
 * What covers a room seen from above: the floors over its floor (floors: the panel's, from the ground up); on its floor, the
 * layers whose every node lies over the room's top (its ceiling's slab, its ring beams).
 * @param {Hierarchy} H @param {string} path  the room's @param {string[]} floors @returns {string[]}
 */
export function coversOf(H, path, floors) {
  const room = H.node(path);
  if (!room) return [];
  const floor = H.floor(room), top = H.box(room)[5], over = floors.slice(floors.indexOf(/** @type {string} */ (floor)) + 1);
  /** @type {Map<string, boolean>} a layer of the floor: wholly over the room */
  const layers = new Map();
  H.walk((/** @type {any} */ n) => {
    const l = H.layer(n);
    if (!l || !n.parts || H.floor(n) !== floor) return;
    layers.set(l, (layers.get(l) ?? true) && H.box(n)[4] >= top - 1);
  });
  return [...over, ...[...layers].filter(([, v]) => v).map(([k]) => k)];
}

/**
 * The 3D view.
 * @param {{ catalog: Catalog, canvas?: HTMLCanvasElement, light?: Light, edges?: Edges, sight: Sight, walker: Walker }} options  sight: the camera's (app.json: view.sight); walker: the walk's (app.json: view.walk)
 */
export function createView3d({ catalog, canvas, light, edges, sight, walker }) {
  const scene = new THREE.Scene(), world = new THREE.Group();
  scene.backgroundRotation.set(Math.PI / 2, 0, 0); scene.environmentRotation.set(Math.PI / 2, 0, 0);   // the sky's pictures are made y up: turned to h up
  world.scale.setScalar(MM_IN_M);
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(sight.fov[0], 1, 0.1, 500);
  /** the sight widened (more than 0) or narrowed by d degrees, within its range: changed */
  const widen = (/** @type {number} */ d) => {
    const fov = Math.min(sight.fov[1], Math.max(sight.fov[0], camera.fov + d)), changed = fov !== camera.fov;
    camera.fov = fov; camera.updateProjectionMatrix();
    return changed;
  };
  camera.up.copy(UP);
  const page = typeof document !== 'undefined';   // a page draws pictures; the test's worker does not

  /* ================= MATERIALS: a library look, its generated surface (uv in mm) ================= */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  /** @type {Map<string, HTMLCanvasElement>} a picture drawn once for its key */
  const CANVASES = new Map();
  /** @param {number} w @param {number} h @param {(g: CanvasRenderingContext2D, w: number, h: number) => void} draw @param {boolean} [srgb] @param {string | null} [key] */
  function canvasTexture(w, h, draw, srgb = true, key = null) {
    let c = key ? CANVASES.get(key) : undefined;
    if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; draw(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), w, h); if (key) CANVASES.set(key, c); }
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; if (renderer) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  /* specks darker and lighter over what is drawn: squares of size px, blended into the pixels */
  /** @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {number} strength @param {number} size */
  function specks(g, w, h, strength, size) {
    const im = g.getImageData(0, 0, w, h), d = im.data;
    for (let i = 0; i < w * h / (size * size) * 0.9; i++) {
      const dark = rnd() < 0.5, a = dark ? strength * 0.22 * rnd() : strength * 0.3 * rnd(), to = dark ? 0 : 255;
      const x0 = Math.floor(rnd() * w), y0 = Math.floor(rnd() * h);
      for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) {
        const k = ((y % h) * w + (x % w)) * 4;
        for (let c = 0; c < 3; c++) d[k + c] += (to - d[k + c]) * a;
      }
    }
    g.putImageData(im, 0, 0);
  }
  /** @param {string} src @param {(im: HTMLImageElement) => void} fn */
  const loadImage = (src, fn) => { const im = new Image(); im.onload = () => fn(im); im.src = src; };
  /** @type {Record<string, (d: any, m: any, def: any) => void>} generated surfaces: each sets the map of a material */
  const SURFACES = {
    texture(d, m) {
      m.map = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); specks(g, w, h, d.strength, d.grain); }, false, `texture:${d.strength}:${d.grain}`);
      m.map.repeat.set(1 / d.tile, 1 / d.tile);
    },
    /* a speckled stone (the sink's quartz composite): its ground, dots over it in layers (by chance: above a share, a colour,
       its alpha), size the canvas in px, dot the dots' radius, tile the mm one canvas covers */
    speckle(d, m) {
      m.map = canvasTexture(d.size, d.size, (g, w, h) => {
        g.fillStyle = d.background; g.fillRect(0, 0, w, h);
        for (let i = 0; i < d.count; i++) {
          const k = rnd(), L = /** @type {{ above: number, color: string, alpha?: number[] }[]} */ (d.dots).find(l => k > l.above);
          if (!L) continue;
          const a = L.alpha ? L.alpha[0] + rnd() * (L.alpha[1] - L.alpha[0]) : 1;
          g.fillStyle = L.color.startsWith('rgba') ? L.color : `rgba(${L.color},${a})`;
          g.beginPath(); g.arc(rnd() * w, rnd() * h, d.dot[0] + rnd() * (d.dot[1] - d.dot[0]), 0, 2 * Math.PI); g.fill();
        }
      }, true, 'speckle:' + d.background + ':' + d.count);
      m.map.repeat.set(1 / d.tile, 1 / d.tile); m.color.set(0xffffff);
    },
    chipboard(d, m, def) {
      const base = new THREE.Color(def.color);
      m.map = canvasTexture(256, 256, (g, w, h) => {
        g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) {
          const c = base.clone().offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.32);
          g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * Math.PI);
          g.fillStyle = '#' + c.getHexString(); g.fillRect(0, 0, 2 + rnd() * 9, 1 + rnd() * 2.5); g.restore();
        }
        specks(g, w, h, 1, 1);
      }, true, 'chipboard:' + def.color);
      m.map.repeat.set(1 / d.tile, 1 / d.tile); m.color.set(0xffffff);
    },
    grass(d, m, def) {
      m.map = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = def.color; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${80 + rnd() * 30},${30 + rnd() * 25}%,${25 + rnd() * 25}%,0.5)`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3); } });
      m.map.repeat.set(1 / d.tile, 1 / d.tile); m.color.set(0xffffff);
    },
    slabs(d, m, def) {
      m.map = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = def.color; g.fillRect(0, 0, w, h); specks(g, w, h, 0.5, 2); g.fillStyle = d.joint; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); }, true, `slabs:${def.color}:${d.joint}`);
      m.map.repeat.set(1 / d.size, 1 / d.size); m.color.set(0xffffff);
    },
    wood(d, m) {                           // boards cut at random from the decor's photo, with a dark joint
      catalog.texture(d.decor).then(T => loadImage(T.faces[0], im => {
        const boards = 8, len = T.size[0], px = 0.4, across = boards * d.board * px, along = len * px, sh = im.height * d.board / T.size[1];
        const t = canvasTexture(d.vertical ? across : along, d.vertical ? along : across, g => {
          for (let i = 0; i < boards; i++) {
            const sy = rnd() * (im.height - sh);
            g.save();
            if (d.vertical) { g.translate(i * d.board * px, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, sy, im.width, sh, 0, -d.board * px, along, d.board * px); }
            else g.drawImage(im, 0, sy, im.width, sh, 0, i * d.board * px, along, d.board * px);
            g.restore();
            g.fillStyle = 'rgba(20,14,8,0.55)';
            if (d.vertical) g.fillRect(i * d.board * px, 0, 2, along); else g.fillRect(0, i * d.board * px, along, 2);
          }
        });
        t.repeat.set(d.vertical ? 1 / (boards * d.board) : 1 / len, d.vertical ? 1 / len : 1 / (boards * d.board));
        m.map = t; m.color.set(0xffffff); m.needsUpdate = true; redraw();
      }));
    },
    image(d, m) {                          // a photo of textures, its size in mm; turn: its u along the face's v; sheet: tiles laid of it
      catalog.texture(d.key).then(T => loadImage(T.faces[0], im => {
        if (d.sheet) { m.map = tileSheet(d.sheet, T, im); m.needsUpdate = true; redraw(); return; }
        const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
        if (d.turn) { t.repeat.set(1 / T.size[1], 1 / T.size[0]); t.rotation = Math.PI / 2; } else t.repeat.set(1 / T.size[0], 1 / T.size[1]);
        t.needsUpdate = true; m.map = t; m.needsUpdate = true; redraw();
      }));
    }
  };
  /**
   * Tiles laid, as a texture (uv in mm from where they are laid from): a tile at its size, the joint round it in the grout's
   * colour, the rows each shifted along the length by a part of a tile; its photo the whole tile (stone), or a piece of it
   * (wood, a plank's, the same row by row). One period of the pattern: a tile and its joint along, its rows across.
   * @param {{ size: number[], joint: number, shift: number, along: 0 | 1, grout: string }} s @param {any} T  the texture's data @param {HTMLImageElement} im
   */
  function tileSheet(s, T, im) {
    const a = s.size[s.along], b = s.size[1 - s.along], J = s.joint, rows = s.shift ? Math.round(1 / s.shift) : 1;
    const Pa = a + J, Pb = (b + J) * rows, k = Math.min(1, 2048 / Math.max(Pa, Pb));   // the period (mm); pixels a mm
    const canvas = document.createElement('canvas'), ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    [canvas.width, canvas.height] = (s.along === 0 ? [Pa, Pb] : [Pb, Pa]).map(v => Math.max(1, Math.round(v * k)));
    if (s.along === 0) ctx.setTransform(k, 0, 0, k, 0, 0); else ctx.setTransform(0, k, k, 0, 0, 0);   // drawn along (a) and across (b)
    ctx.fillStyle = s.grout; ctx.fillRect(0, 0, Pa, Pb);
    const px = im.width / T.size[0];   // the photo's pixels a mm
    for (let r = 0; r < rows; r++) for (const c of [-1, 0, 1]) {
      const a0 = (c + r * (s.shift || 0)) * Pa, b0 = r * (b + J);
      if (T.kind === 'stone') ctx.drawImage(im, a0, b0, a, b);
      else ctx.drawImage(im, hash01(r, 1) * Math.max(0, im.width - a * px), hash01(r, 2) * Math.max(0, im.height - b * px), Math.min(im.width, a * px), Math.min(im.height, b * px), a0, b0, a, b);
    }
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / (s.along === 0 ? Pa : Pb), 1 / (s.along === 0 ? Pb : Pa));
    return t;
  }
  /** @type {Map<string, any>} the three.js material of a look, by its key */
  const MATERIALS = new Map();
  /** @typedef {{ material?: string, color?: string, product?: string, tile?: { size: number[], joint: number, shift: number, along: 0 | 1 }, bare?: boolean, turned?: boolean }} Look
   *  a look as drawn: a part's (types.js Part), in the fittings' metal where it is 'metal'; a board's face its bare core (bare), its photo turned a quarter (turned) */
  /** @type {Map<string, Look>} every look drawn, by its key */
  const LOOKS = new Map();
  /** the key a look is drawn by (one material, one batch each), the look kept by it @param {Look} look @returns {string} */
  const keyOf = look => { const k = JSON.stringify(look); if (!LOOKS.has(k)) LOOKS.set(k, look); return k; };
  /** a product's look (the library's lookOf: a photo or a colour, its finish) as a material's: a board's, its bare core, its photo turned; tiles laid of its photo (tileSheet), the joints in its colour @param {Look} look @returns {Record<string, any>} */
  function productLook({ product, tile, color, bare, turned }) {
    const L = lookOf(catalog.product(/** @type {string} */ (product)));
    if (bare && L.core) return L.core.surface === 'chipboard' ? { color: L.core.color, roughness: 0.95, reflect: 0.3, chipboard: { tile: 120 } }   // the chips of a bare edge, plain to see
      : { color: L.core.color, roughness: 0.92, reflect: 0.3, texture: { strength: 0.6, grain: 1, tile: 60 } };
    return {
      decor: { color: '#ffffff', image: { key: L.texture, ...(turned ? { turn: 1 } : {}) }, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.55, reflect: 0.5 },
      tile: { color: '#ffffff', image: { key: L.texture, ...(tile ? { sheet: { ...tile, grout: color || '#808080' } } : {}) }, roughness: 0.45, reflect: 0.6 },
      lacquer: { color: L.color, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.45, reflect: 0.7 },
      matt: { color: L.color, roughness: 0.8, reflect: 0.45 }
    }[L.finish];
  }
  /** the three.js material of a look, made once: a product's look, or a material of the catalog with a colour over it
   * @param {string} key  a look's (keyOf) */
  function material(key) {
    if (MATERIALS.has(key)) return MATERIALS.get(key);
    const look = /** @type {Look} */ (LOOKS.get(key));
    const def = look.product ? productLook(look) : { ...catalog.material(/** @type {string} */ (look.material)), ...(look.color ? { color: look.color } : {}) };
    /** @type {Record<string, any>} */
    const o = { color: def.color || '#ffffff', roughness: def.roughness ?? 0.9, metalness: def.metalness || 0, envMapIntensity: def.reflect ?? 1,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };   // the faces a little back: an edge on them shows, one behind them does not
    if (def.ahead) Object.assign(o, { polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    if (def.emissive) Object.assign(o, { emissive: def.emissive, emissiveIntensity: def.glow ?? 1 });
    const m = def.clearcoat === undefined ? new THREE.MeshStandardMaterial(o)
      : new THREE.MeshPhysicalMaterial(Object.assign(o, { clearcoat: def.clearcoat, clearcoatRoughness: def.clearcoatRoughness ?? 0.5 }));
    if (def.opacity !== undefined) Object.assign(m, { transparent: true, opacity: def.opacity, depthWrite: false });
    if (page) for (const [k, make] of Object.entries(SURFACES)) if (def[k]) make(def[k], m, def);
    MATERIALS.set(key, m);
    return m;
  }
  const edgeLook = edges && new THREE.LineBasicMaterial({ color: edges.color, transparent: true, opacity: edges.opacity });

  /* ================= THE BRANCH SHOWN ================= */
  /** @type {Hierarchy | null} */
  let H = null;
  /** @type {Node | null} the node drawn: its axes the view's */
  let DRAWN = null;
  /** @type {string | null} what the cameras frame when on no node (a path: the house on its site); none: all that is shown */
  let AROUND = null;
  /** @type {{ mesh: any, layer?: string, floor?: string, cabinets?: string, room?: string, finish: { layer: string, on: any, off: any } | null, base: any }[]} the meshes, each of one group */
  let MESHES = [];
  /** @type {{ mesh: any, layer?: string, floor?: string, cabinets?: string, room?: string, hideWhen: { layer?: string, floor?: string, cabinets?: string, room?: string }[][] }[]} */
  let LINES = [];
  /** @type {Map<string, { layer?: string, floor?: string, cabinets?: string, room?: string }>} a group's layer, floor, cabinet group (its path) and the room it stands in (its path: furniture) */
  let GROUPS = new Map();
  /** @type {{ light: any, layer?: string, floor?: string, cabinets?: string, room?: string }[]} the lamps' lights, each of one group: lit at night, while its group shows */
  let LIGHTS = [];
  let showEdges = true, skipped = 0, pieceCount = 0, night = false;
  /** @type {any} where what is drawn goes: the world, or a moving part's group */
  let into = world;
  /**
   * The moving parts drawn: each a pivot (on its axis, in the branch's axes) and the group of what moves with it; how far open
   * (progress 0 … 1, eased) and where it goes (goal); behind: the mover that opens first.
   * @typedef {{ key: string, m: import('../types.js').Mover, pivot: any, inner: any, axis: Vec3, progress: number, goal: number, behind: ViewMover | null, after: ViewMover[] }} ViewMover  inner: the group of what moves with it
   */
  /** @type {Map<string, ViewMover>} */
  let MOVERS = new Map();
  /** @type {{ pts: Vec3[], n: Vec3, uvAt: Vec3, look: string, layer: string }[]} the tiles of what is drawn: where they lie, a texture on what they cover */
  let TILED = [];
  /** @type {any} the surfaces being drawn (their welded points) */
  let CURRENT = null;
  /** @type {(key: string | undefined) => boolean} */
  let ON = () => true;
  /** @type {string | undefined} the room picked (its path): only its furniture shown; none: the house, all of it */
  let ROOM;
  /** what stands in a room, its furniture: its cabinets and its products (not its tiles, built-ins, lamps) */
  const FURNITURE = ['cabinetGroup', 'product'];
  /** a group shown: its layer, its floor and its cabinet group on, its furniture in the room picked (or the house) @param {{ layer?: string, floor?: string, cabinets?: string, room?: string }} g */
  const shown = g => !!ON(g.layer) && !!ON(g.floor) && !!ON(g.cabinets) && (!ROOM || !g.room || g.room === ROOM);
  function clear() {
    for (const o of [...world.children]) { world.remove(o); o.traverse((/** @type {any} */ x) => x.geometry?.dispose()); }
    for (const { light } of LIGHTS) { scene.remove(light); if (light.target) scene.remove(light.target); light.dispose(); }
    MESHES = []; LINES = []; LIGHTS = []; GROUPS = new Map(); MOVERS = new Map(); SOLIDS = []; skipped = 0; pieceCount = 0; into = world;
  }
  /** a group's key @param {string | undefined} layer @param {string | undefined} floor @param {string | undefined} cabinets  the cabinet group it is in (its path) @param {string | undefined} room  the room it stands in (its path) */
  const groupOf = (layer, floor, cabinets, room) => { const k = [layer, floor, cabinets, room].map(v => v ?? '').join('|'); if (!GROUPS.has(k)) GROUPS.set(k, { layer, floor, cabinets, room }); return k; };

  /**
   * Draws the branch of node, in node's axes; the camera to the front, or where it is (keep: the same house drawn again);
   * around: the node (a path) the cameras frame when on no node (the house on its site).
   * @param {Hierarchy} hierarchy @param {Node} node @param {{ keep?: boolean, around?: string }} [options]
   */
  function show(hierarchy, node, options = {}) {
    clear(); H = hierarchy; DRAWN = node; AROUND = options.around ?? null;
    const h = hierarchy, F = createSurfaces();
    CURRENT = F; TILED = [];
    /** @type {Cell[]} */ const still = [];
    /** @type {Map<string, Cell[]>} the solids of each moving part, apart: they turn on their own */
    const moving = new Map();
    /** @type {Map<string, { part: Part, look: string, at: Frame, group: string }[]>} the other forms of each moving part */
    const movingOther = new Map();
    /** @type {Map<Node, import('../types.js').Shape | null>} each product's shape, once */
    const SHAPES = new Map();
    const shapeOnce = (/** @type {Node} */ n) => {
      if (!SHAPES.has(n)) SHAPES.set(n, shapeOfNode(n, catalog));
      return SHAPES.get(n) || null;
    };
    /** a node's movers: its own, its shape's @param {Node} n @returns {import('../types.js').Mover[]} */
    const moversOf = n => [...(n.movers || []), ...(shapeOnce(n)?.movers || [])];
    /** the node that has the mover id, the nearest round n: n, else up its parents, in each the nearest below it; null: none @param {Node} n @param {string} id @returns {Node | null} */
    const owner = (n, id) => {
      for (let a = /** @type {Node | null} */ (n); a; a = h.parent(a)) {
        const queue = [a];
        while (queue.length) { const x = /** @type {Node} */ (queue.shift()); if (moversOf(x).some(m => m.id === id)) return x; queue.push(...(x.children || [])); }
        if (a === node) break;
      }
      return null;
    };
    /** the moving part a node's things move with: the one named (id: the nearest of that id round it), else the one its parent's things move with @param {Node} n @param {string | undefined} id @param {string | undefined} inherited @returns {string | undefined} */
    const moverKey = (n, id, inherited) => {
      if (!id) return inherited;
      const o = owner(n, id);
      if (!o) return inherited;
      const key = h.path(o) + '#' + id;
      if (!MOVERS.has(key)) MOVERS.set(key, /** @type {any} */ ({ key, owner: o, id }));   // its pivot made once all is collected
      return key;
    };
    /** @type {Map<Node, string | undefined>} the moving part each node moves with, all of it */
    const NODE_MOVER = new Map();
    /** @type {Map<Node, string | undefined>} the cabinet group each node is in (its path) */
    const CABINETS = new Map();
    /** @type {Map<Node, string | undefined>} the room each node of its furniture stands in (its path) */
    const STANDS = new Map();
    /** @param {Node} n */
    (function collect(n) {
      const shape = shapeOnce(n);
      const cabinets = n.type === 'cabinetGroup' ? h.path(n) : CABINETS.get(/** @type {Node} */ (h.parent(n)));
      CABINETS.set(n, cabinets);
      const up = /** @type {Node | undefined} */ (h.parent(n)), room = up?.area && FURNITURE.includes(n.type) ? h.path(up) : up && STANDS.get(up);
      STANDS.set(n, room);
      const parts = n.parts || shape?.parts || null;
      const nodeMover = moverKey(n, n.mover, n === node ? undefined : NODE_MOVER.get(/** @type {Node} */ (h.parent(n))));
      NODE_MOVER.set(n, nodeMover);
      /** @type {Frame} n's axes in node's: its zero, its quarter turns */
      const at = { at: h.fromRoot(node, h.place(n)), turn: (h.turnOf(n) - h.turnOf(node) + 4) % 4 };
      for (const part of parts || []) {
        const look = keyOf({ material: part.material === 'metal' ? metalOf(n) : part.material, color: part.color, product: part.product, tile: part.tile });
        if (part.form === 'face') { TILED.push({ pts: /** @type {Vec3[]} */ (part.points).map(p => put(at, p)), n: turned(/** @type {Vec3} */ (part.n), at.turn), uvAt: put(at, /** @type {Vec3} */ (part.uvAt)), look, layer: /** @type {string} */ (part.layer ?? h.layer(n)) }); continue; }
        const group = groupOf(part.layer ?? h.layer(n), part.floor ?? h.floor(n), cabinets, room);
        const S = solidOf(part, at), key = part.mover ? moverKey(n, part.mover, nodeMover) : nodeMover;
        if (!S) {
          if (key) (movingOther.get(key) || movingOther.set(key, []).get(key))?.push({ part, look, at, group });
          else other(part, look, at, group);
          continue;
        }
        const F2 = part.faces, eaves = part.eaves && at.turn === 0 ? part.eaves.map(y => y + at.at[1]) : undefined, bare = boardFaces(part, at.turn);
        /** @type {Cell} */
        const cell = { S, group, edges: part.edges !== false, owner: n, part: part.mover ? h.path(n) + '#' + part.mover : undefined, ...(part.uvAt ? { uvAt: put(at, part.uvAt) } : {}),   // a part of its own: its joint with the rest a line
          ...(F2 ? { faceMaterial: (/** @type {Vec3} */ v, /** @type {Vec3[]} */ pts) => faceLook(F2, eaves, v, pts) }
            : bare ? { faceMaterial: bare } : { material: look }),
          ...(part.raw ? { raw: keyOf({ material: part.raw }), finish: part.finish } : {}) };
        if (key) (moving.get(key) || moving.set(key, []).get(key))?.push(cell); else still.push(cell);
        SOLIDS.push({ S, group, ...(key ? { mover: key } : {}) });   // the walk's: every solid (one stands on any; what is shown is in the way)
      }
      for (const l of /** @type {LampLight[]} */ (n.lights || shape?.lights || [])) lamp(l, at, groupOf(h.layer(n), h.floor(n), cabinets, room));
      (n.children || []).forEach(collect);
    })(node);
    draw(F.conform(tiled(F.piecesOf(still))));   // the tiles' pieces welded to their neighbours: where they meet a seam, no edge
    /* the moving parts: each a pivot on its axis (in the branch's axes), what moves with it in it, closed; one inside another's
       node in that one's group (it moves with it) */
    for (const v of /** @type {any[]} */ ([...MOVERS.values()])) {
      const o = /** @type {Node} */ (v.owner), m = /** @type {import('../types.js').Mover} */ (moversOf(o).find(x => x.id === v.id));
      const f = { at: h.fromRoot(node, h.place(o)), turn: (h.turnOf(o) - h.turnOf(node) + 4) % 4 };
      Object.assign(v, { m, pivot: new THREE.Group(), inner: new THREE.Group(), axis: turned(m.axis, f.turn), progress: 0, goal: 0, behind: null, after: [], at: put(f, m.pivot) });
      v.pivot.position.set(...v.at); v.inner.position.set(-v.at[0], -v.at[1], -v.at[2]); v.pivot.add(v.inner);
      v.pivot.userData.mover = v;
    }
    for (const v of /** @type {any[]} */ ([...MOVERS.values()])) {
      const up = NODE_MOVER.get(v.owner);   // the owner moves with another: its pivot in that one's group
      (up && up !== v.key ? /** @type {any} */ (MOVERS.get(up)).inner : world).add(v.pivot);
      if (v.m.behind) { const b = MOVERS.get(/** @type {string} */ (moverKey(v.owner, v.m.behind, undefined))); if (b) { v.behind = b; b.after.push(v); } }
      into = v.inner;
      draw(F.piecesOf(moving.get(v.key) || []));
      for (const o of movingOther.get(v.key) || []) other(o.part, o.look, o.at, o.group);
      into = world;
    }
    world.updateMatrixWorld(true);
    visible(ON);
    resize();
    if (!options.keep) view('front');
    else redraw();
  }
  /**
   * A board's faces: its two big faces and its finished edges (banded) in its board's look, the other faces its bare core
   * (bare; a part with no banded: none bare); a decor's photo with its grain along the part's grain (x: along its run, h: up),
   * else along the longer side of the face (turned: the photo turned). null: no product's look, or plain all over.
   * @param {Part} part @param {number} turn  its node's quarter turns in the branch's axes @returns {((n: Vec3) => string) | null}
   */
  function boardFaces(part, turn) {
    if (!part.box || !part.product) return null;
    const L = lookOf(catalog.product(part.product)), bare = !!(part.banded && L.core), decor = L.finish === 'decor';
    if (!bare && !decor) return null;
    const own = keyOf({ product: part.product }), core = keyOf({ product: part.product, bare: true }), photoTurned = keyOf({ product: part.product, turned: true });
    const b = part.box, size = [b[1] - b[0], b[3] - b[2], b[5] - b[4]], thin = size.indexOf(Math.min(...size)), banded = part.banded || [];
    const odd = ((turn % 2) + 2) % 2 === 1, world = odd ? [size[1], size[0], size[2]] : size;   // its sizes along the branch's axes
    const grain = part.grain === 'h' ? 2 : part.grain === 'x' ? (odd ? 1 : 0) : null;
    return n => {
      const v = turned(n, -turn), k = [0, 1, 2].reduce((a, i) => (Math.abs(v[i]) > Math.abs(v[a]) ? i : a), 0);
      if (bare && k !== thin && !banded.some(e => e[k] !== 0 && Math.sign(e[k]) === Math.sign(v[k]))) return core;
      if (!decor) return own;
      const w = [0, 1, 2].reduce((a, i) => (Math.abs(n[i]) > Math.abs(n[a]) ? i : a), 0), [ua, va] = w === 0 ? [1, 2] : w === 1 ? [0, 2] : [0, 1];   // the face's uv axes (core/surfaces.js)
      const g = grain === ua || grain === va ? grain : world[ua] >= world[va] ? ua : va;
      return g === va ? photoTurned : own;
    };
  }
  /** a face's material by its side @param {Record<string, string>} F @param {number[] | undefined} eaves @param {Vec3} n @param {Vec3[]} pts */
  function faceLook(F, eaves, n, pts) {
    const side = n[2] > 0.3 ? F.top : n[2] < -0.3 ? F.bottom : Math.abs(n[0]) > 0.5 ? F.ends
      : eaves && pts.every(q => q[1] <= eaves[0] + MM || q[1] >= eaves[1] - MM) ? F.eaves : F.reveals;
    return keyOf({ material: side });
  }
  /* the tiles: a texture on what they cover, as a facade on its EPS: a face in a tile's plane takes, where the tile lies, the
     tile's look from where it is laid; with the tiles' layer off its own (raw) */
  /** @param {Piece[]} pieces @returns {Piece[]} */
  function tiled(pieces) {
    if (!TILED.length) return pieces;
    /** @type {Piece[]} */ const out = [];
    for (const f of pieces) {
      const w = [0, 1, 2].reduce((a, i) => (Math.abs(f.n[i]) > Math.abs(f.n[a]) ? i : a), 0), d = f.poly[0][w];
      const on = TILED.filter(t => dot3(t.n, f.n) > 1 - 1e-9 && Math.abs(t.pts[0][w] - d) < MM);
      if (!on.length) { out.push(f); continue; }
      const [a, b] = w === 0 ? [1, 2] : w === 1 ? [0, 2] : [0, 1];   // the face's uv axes (core/surfaces.js)
      const to2 = (/** @type {number[]} */ v) => [v[a], v[b]];
      const to3 = (/** @type {number[]} */ q) => { const v = [0, 0, 0]; v[a] = q[0]; v[b] = q[1]; v[w] = d; return CURRENT.weld(v); };
      let rest = [ccw(f.poly.map(to2))];
      for (const t of on) {
        const T = ccw(t.pts.map(to2)), o = to2(t.uvAt), /** @type {number[][][]} */ next = [];
        for (const R of rest) {
          const I = intersect2(R, T);
          if (!I) { next.push(R); continue; }
          out.push({ ...f, poly: I.map(to3), uv: v => { const q = to2(v); return [q[0] - o[0], q[1] - o[1]]; }, material: t.look, cell: { ...f.cell, finish: t.layer, raw: f.material } });
          next.push(...minus2(R, T));
        }
        rest = next;
      }
      for (const R of rest) out.push({ ...f, poly: R.map(to3) });
    }
    return out;
  }
  /** the pieces as meshes (one per group, material, finish) and their edges @param {Piece[]} pieces */
  function draw(pieces) {
    pieceCount += pieces.length;
    /** @type {Map<string, { cell: any, material: string, batch: Batch }>} */
    const batches = new Map();
    for (const f of pieces) {
      const k = f.group + '|' + f.material + '|' + (f.cell.finish || '') + '|' + (f.cell.raw || '');
      if (!batches.has(k)) batches.set(k, { cell: f.cell, material: f.material, batch: new Batch() });
      batches.get(k)?.batch.polygon(f.poly, f.n, f.uv);
    }
    for (const { cell, material: key, batch } of batches.values()) {
      const mesh = batch.mesh(material(key)), g = GROUPS.get(cell.group) || {};
      into.add(mesh);
      const finish = cell.finish && key !== cell.raw ? { layer: cell.finish, on: material(key), off: material(cell.raw) } : null;
      MESHES.push({ mesh, layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room, finish, base: mesh.material });
      Object.assign(mesh.userData, { layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room, look: LOOKS.get(key) });
    }
    if (edgeLook) lines(pieces);
  }
  /* Edges from the topology of the pieces. For each segment between two welded points and each group on it: two pieces of the
     group in one plane are a seam (no line) unless they are of two parts; two outside pieces at an angle are a corner (always a
     line); the group's pieces in one plane, continued in it by another group's face (open, or itself against a third solid: a
     wall behind a tread's end), make a joint: it hides while that group shows, whatever lies against them; otherwise the line
     hides exactly while every group that closes it is shown. */
  /** @param {Piece[]} pieces */
  function lines(pieces) {
    /** @type {Map<string, { a: any, b: any, on: Piece[] }>} */
    const segs = new Map();
    for (const f of pieces) {
      if (!f.cell.edges) continue;
      for (const [a, b] of edgesOf(f.poly)) {
        const k = Math.min(Number(a.id), Number(b.id)) + '-' + Math.max(Number(a.id), Number(b.id));
        if (!segs.has(k)) segs.set(k, { a, b, on: [] });
        segs.get(k)?.on.push(f);
      }
    }
    const same = (/** @type {Vec3} */ m, /** @type {Vec3} */ n) => dot3(m, n) > 1 - 1e-9;
    /** @type {Map<string, { group: string, hideWhen: string[][], p: number[] }>} */
    const out = new Map();
    for (const s of segs.values()) {
      /** @type {Map<string, Piece[]>} */
      const groups = new Map();
      for (const f of s.on) (groups.get(f.group) || groups.set(f.group, []).get(f.group))?.push(f);
      for (const [g, fs] of groups) {
        if (fs.length === 2 && same(fs[0].n, fs[1].n) && fs[0].cell.part === fs[1].cell.part) continue;   // a seam
        const outside = fs.filter(f => !f.cover), covers = /** @type {string[]} */ ([...new Set(fs.filter(f => f.cover).map(f => f.cover))]);
        /** the face of another group that continues a plane of this group on the segment, open or against a third solid @param {Vec3} n */
        const nextTo = n => s.on.find(o => o.group !== g && same(o.n, n));
        /** @type {string[][]} each a set of groups that, all shown, hide the line */
        const hideWhen = [];
        if (outside.length < 2) {
          if (!outside.length && covers.length) hideWhen.push(covers);                         // inside what covers it
          const planes = fs.filter((f, i) => fs.findIndex(o => same(o.n, f.n)) === i);
          if (planes.length === 1) { const next = nextTo(planes[0].n); if (next) hideWhen.push([next.group]); }   // a joint in one plane
          else if (planes.length === 2) for (const [a, b] of [[planes[0], planes[1]], [planes[1], planes[0]]]) {   // a corner: one side goes on in another group, the other is covered
            const next = nextTo(a.n), cover = fs.filter(f => same(f.n, b.n)).every(f => f.cover) ? fs.filter(f => same(f.n, b.n)).map(f => /** @type {string} */ (f.cover)) : null;
            if (next && cover) hideWhen.push([...new Set([next.group, ...cover])]);
          }
        }
        const k = g + '!' + hideWhen.map(h => h.sort().join('+')).sort().join('/');
        if (!out.has(k)) out.set(k, { group: g, hideWhen, p: [] });
        out.get(k)?.p.push(s.a[0], s.a[1], s.a[2], s.b[0], s.b[1], s.b[2]);
      }
    }
    for (const v of out.values()) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v.p, 3));
      const mesh = new THREE.LineSegments(geo, edgeLook); into.add(mesh);
      const g = GROUPS.get(v.group) || {};
      LINES.push({ mesh, layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room, hideWhen: v.hideWhen.map(h => h.map(k => GROUPS.get(k) || {})) });
      Object.assign(mesh.userData, { layer: g.layer, floor: g.floor, hideWhen: v.hideWhen });
    }
  }
  /**
   * Another form: a mesh of its own, in its group; made in its node's axes, set in the branch's by the node's zero and turn.
   * cylinder, ring, disc, plane, text (facing its axis), sphere (its poles on its axis, its arc down from the top), torus (round its axis), extrude (its outline [y, h] along x),
   * tube (along its points), mesh (its points through its matrix).
   * @param {Part} p @param {string} look @param {Frame} at @param {string} group
   */
  function other(p, look, at, group) {
    const r = /** @type {number[]} */ (p.radius || []), seg = p.segments || 24, arc = p.arc || [0, 2 * Math.PI];
    const facing = (/** @type {any} */ o, /** @type {any} */ from) => o.quaternion.setFromUnitVectors(from, new THREE.Vector3(...(p.axis || [0, 0, 1])).normalize());
    let m = material(look);
    if (p.side === 'double' || p.side === 'back') { m = m.clone(); m.side = p.side === 'double' ? THREE.DoubleSide : THREE.BackSide; }
    /** @type {any} */
    let geometry = null;
    /** @type {any} */
    let materials = m;
    const AT = /** @type {number[]} */ (p.at || [0, 0, 0]);
    switch (p.form) {
      case 'cylinder': geometry = new THREE.CylinderGeometry(r[1] ?? r[0], r[0], p.length, seg, 1, !!p.open, arc[0], arc[1] - arc[0]); break;
      case 'ring': geometry = new THREE.RingGeometry(r[0], r[1], seg); break;
      case 'disc': geometry = new THREE.CircleGeometry(r[0], seg, arc[0], arc[1] - arc[0]); break;
      case 'plane': geometry = new THREE.PlaneGeometry(...(/** @type {number[]} */ (p.size))); break;
      case 'sphere': geometry = new THREE.SphereGeometry(r[0], seg, Math.max(6, seg >> 1), 0, 2 * Math.PI, ...(p.arc || [0, Math.PI])); break;
      case 'torus': geometry = new THREE.TorusGeometry(r[0], /** @type {number} */ (p.tube), 12, seg); break;
      case 'text': {
        const [w, h] = /** @type {number[]} */ (p.size);
        if (!page) { geometry = new THREE.PlaneGeometry(w, h); break; }   // no page: no letters
        const c = document.createElement('canvas');
        c.width = 512; c.height = Math.max(16, Math.round(512 * h / w));
        const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
        g.fillStyle = '#d8dde2'; g.font = `${Math.round(c.height * 0.7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(p.text), c.width / 2, c.height / 2);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        materials = new THREE.MeshBasicMaterial({ map: t, transparent: true });
        geometry = new THREE.PlaneGeometry(w, h);
        break;
      }
      case 'extrude': {   /* the outline (y, h) along x from at: x ← the extrusion, y ← the outline's first, h ← its second */
        const shape = new THREE.Shape(/** @type {number[][]} */ (p.outline).map(([y, h]) => new THREE.Vector2(y, h)));
        geometry = new THREE.ExtrudeGeometry(shape, { depth: p.length, bevelEnabled: false });
        geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
        if (p.ends) materials = [material(keyOf({ material: p.ends })), m];
        break;
      }
      case 'tube': {
        const pts = /** @type {number[][]} */ (p.points).map(q => new THREE.Vector3(...q)), path = new THREE.CurvePath();
        for (let k = 0; k + 1 < pts.length; k++) path.add(new THREE.LineCurve3(pts[k], pts[k + 1]));
        geometry = new THREE.TubeGeometry(path, Math.max(8, 8 * (pts.length - 1)), r[0], 12, false);
        break;
      }
      case 'mesh': {
        geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(/** @type {number[]} */ (p.positions), 3));
        geometry.setIndex(/** @type {number[]} */ (p.index));
        const M = /** @type {number[]} */ (p.matrix);
        geometry.applyMatrix4(new THREE.Matrix4().set(...M, 0, 0, 0, 1));
        geometry.computeVertexNormals();
        break;
      }
      default: skipped++; return;
    }
    const mesh = new THREE.Mesh(geometry, materials);
    if (!['extrude', 'tube', 'mesh'].includes(p.form)) {
      mesh.position.set(AT[0], AT[1], AT[2]);
      if (p.form === 'cylinder' || p.form === 'sphere') facing(mesh, ALONG); else facing(mesh, FACING);   // a sphere's poles on its axis (h): its arc from the top down
    } else if (p.form === 'extrude') mesh.position.set(AT[0], AT[1], AT[2]);
    mesh.castShadow = mesh.receiveShadow = p.form !== 'text';
    const node = new THREE.Group();   /* the node's axes in the branch's */
    node.position.set(...at.at); node.rotation.z = at.turn * Math.PI / 2;
    node.add(mesh); into.add(node);
    const g = GROUPS.get(group) || {};
    MESHES.push({ mesh, layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room, finish: null, base: mesh.material });
    Object.assign(mesh.userData, { layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room, look: LOOKS.get(look) });
  }
  /**
   * A lamp's light, in its group: a point or a spot (to its target), in the node's axes; lit at night (setSun).
   * @param {LampLight} l @param {Frame} at @param {string} group
   */
  function lamp(l, at, group) {
    const color = new THREE.Color(l.color), p = put(at, l.at);
    const light = l.kind === 'spot' ? new THREE.SpotLight(color, l.intensity, l.distance, l.angle ?? Math.PI / 3, l.penumbra ?? 0, l.decay) : new THREE.PointLight(color, l.intensity, l.distance, l.decay);
    light.position.set(p[0] * MM_IN_M, p[1] * MM_IN_M, p[2] * MM_IN_M);   // the world is in mm, scaled to m
    if (l.kind === 'spot') { const t = put(at, l.target || [l.at[0], l.at[1], 0]); light.target.position.set(t[0] * MM_IN_M, t[1] * MM_IN_M, t[2] * MM_IN_M); scene.add(light.target); }
    light.castShadow = false;
    scene.add(light);
    const g = GROUPS.get(group) || {};
    LIGHTS.push({ light, layer: g.layer, floor: g.floor, cabinets: g.cabinets, room: g.room });
  }
  /** the fittings' metal where node stands: the setting metal @param {Node} n */
  function metalOf(n) {
    const m = H?.setting(n, 'metal')?.value;
    if (typeof m !== 'string') throw new Error(`scene: ${H?.path(n)}: a part in the fittings' metal, and no setting metal`);
    return m;
  }

  /* ================= WHAT THE PANEL SWITCHES =================
     A mesh shows when its layer, its floor and its cabinet group are on and, a room picked, it is no other room's furniture; with
     its finish's layer off, its raw material; a line also hides while all the groups of one of its hiding sets show. */
  /** @param {(key: string | undefined) => boolean} on  a layer's, a floor's or a cabinet group's key, or none (on) */
  function visible(on) {
    ON = on;
    for (const g of MESHES) { g.mesh.visible = shown(g); g.mesh.material = g.finish ? (on(g.finish.layer) ? g.finish.on : g.finish.off) : g.base; }
    for (const l of LINES) l.mesh.visible = showEdges && shown(l) && !l.hideWhen.some(h => h.every(shown));
    for (const l of LIGHTS) l.light.visible = night && shown(l);
    if (WALK) WALK.block = walkMap(SOLIDS.filter(s => shown(GROUPS.get(/** @type {string} */ (s.group)) || {})));   // walking: what is shown is in the way
    redraw();
  }
  /** @param {boolean} on */
  function showEdgesOf(on) { showEdges = on; visible(ON); }
  /** the room picked (its path): only its furniture shown; none: the house, all of it @param {string | undefined} path */
  function pickRoom(path) { ROOM = path; visible(ON); }

  /* ================= THE CAMERAS: from the front (West), from the garden (East), from above (North up on the screen) ================= */
  /**
   * The camera on what is shown, or on a node (focus: its path; a room): from the front, the garden or above; on a node from
   * higher up, to look into it over its walls.
   * @param {'front' | 'garden' | 'above'} name @param {string} [focus]
   */
  function view(name, focus) {
    if (WALK) walk(false);
    const box = new THREE.Box3(), n = focus && H && DRAWN ? H.node(focus) : null, around = !n && AROUND && H ? H.node(AROUND) : null;
    if ((n || around) && H && DRAWN) {
      const b = H.box(/** @type {Node} */ (n || around)), h = H, d = /** @type {Node} */ (DRAWN);
      for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) box.expandByPoint(new THREE.Vector3(...h.fromRoot(d, [x, y, z])).multiplyScalar(MM_IN_M));
    } else for (const g of MESHES) if (g.mesh.visible) box.expandByObject(g.mesh);
    if (box.isEmpty()) return;
    /* far enough that the box's sphere fits the narrower of the two angles of view */
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const v = camera.fov * DEG, narrow = Math.min(v, 2 * Math.atan(Math.tan(v / 2) * camera.aspect)), d = r / Math.sin(narrow / 2);
    const dir = new THREE.Vector3(...(n ? { front: [-1, -0.25, 1.1], garden: [1, 0.25, 1.1], above: [0, -0.01, 1] } : { front: [-1, -0.25, 0.35], garden: [1, 0.25, 0.35], above: [0, -0.01, 1] })[name]).normalize();
    camera.position.copy(c).addScaledVector(dir, d);
    camera.lookAt(c);
    if (controls) { controls.target.copy(c); controls.update(); }
    redraw();
  }

  /* ================= THE RENDERER, THE SKY, THE LIGHT, THE SUN: only with a canvas ================= */
  /** @type {any} */ let renderer = null;
  /** @type {any} */ let controls = null;
  /** @type {any} */ let hemi = null;
  /** @type {any} */ let sun = null;
  /** @type {any} */ let skyTexture = null;
  /** @type {any} */ let nightTexture = null;
  /** @type {any} */ let dayEnvironment = null;
  let frame = 0;
  function redraw() { if (renderer && !frame) frame = requestAnimationFrame(() => { frame = 0; renderer.render(scene, camera); }); }

  /* ================= THE MOVING PARTS: opened and closed ================= */
  const OPENING = 1.8;   // of the whole way, a second
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;   // then at once
  const ease = (/** @type {number} */ t) => t * t * (3 - 2 * t);
  /** a mover where its progress puts it: slid along its axis, or turned about it @param {ViewMover} v */
  function pose(v) {
    const e = ease(v.progress), m = v.m;
    if (m.slide) v.pivot.position.set(...v.axis.map((/** @type {number} */ a, /** @type {number} */ i) => /** @type {any} */ (v).at[i] + e * m.sign * m.travel * a));
    else v.pivot.quaternion.setFromAxisAngle(new THREE.Vector3(...v.axis), e * m.sign * m.travel * Math.PI / 180);
  }
  let moving = 0, last = 0;
  /** every mover a step toward its goal, till all are there @param {number} now */
  function step(now) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    let busy = false;
    for (const v of MOVERS.values()) if (v.progress !== v.goal) {
      v.progress = reducedMotion ? v.goal : v.goal > v.progress ? Math.min(v.goal, v.progress + OPENING * dt) : Math.max(v.goal, v.progress - OPENING * dt);
      pose(v); busy = busy || v.progress !== v.goal;
    }
    if (renderer) renderer.render(scene, camera);
    moving = busy ? requestAnimationFrame(step) : 0;
    if (!busy) last = 0;
  }
  const go = () => {
    if (reducedMotion || typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') { for (const v of MOVERS.values()) if (v.progress !== v.goal) { v.progress = v.goal; pose(v); } if (renderer) renderer.render(scene, camera); return; }   // at once: no frames (no page)
    if (!moving) moving = requestAnimationFrame(step);
  };
  /**
   * A moving part opened (on true), closed (false) or switched (none). One behind a closed one (a drawer behind its door) opens
   * that one first; closing one closes what is behind it.
   * @param {ViewMover} v @param {boolean} [on]
   */
  function toggle(v, on) {
    const goal = on === undefined ? (v.goal ? 0 : 1) : on ? 1 : 0;
    if (goal && v.behind && !v.behind.goal) { toggle(v.behind, true); return; }
    v.goal = goal;
    if (!goal) for (const a of v.after) toggle(a, false);
    go();
  }
  /** every moving part opened (on) or closed @param {boolean} on */
  function toggleAll(on) { for (const v of MOVERS.values()) v.goal = on ? 1 : 0; go(); }
  /** the moving part under a point of the canvas (pixels from its top left), before anything else drawn; null: none @param {number} x @param {number} y @returns {ViewMover | null} */
  function moverAt(x, y) {
    if (!canvas) return null;
    const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), camera);
    const shown = MESHES.map(g => g.mesh).filter(m => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; });
    const hit = ray.intersectObjects(shown, false)[0];
    for (let o = hit?.object; o; o = o.parent) if (o.userData.mover) return o.userData.mover;
    return null;
  }
  /** the sky behind: a gradient by day; by night a dark sky with stars @param {[number, string][] | null} gradient */
  function setSky(gradient) {
    if (!gradient) {
      if (!nightTexture) {
        let s = 7;
        const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
        nightTexture = canvasTexture(4096, 2048, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of NIGHT.gradient) gr.addColorStop(/** @type {number} */ (t), /** @type {string} */ (c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
          for (let i = 0; i < NIGHT.stars; i++) { const y = (0.12 + 0.34 * random()) * h; g.fillStyle = `rgba(255,255,255,${0.45 + 0.55 * random()})`; g.fillRect(random() * w, y, 2, 2); }
        });
        nightTexture.mapping = THREE.EquirectangularReflectionMapping; nightTexture.generateMipmaps = false; nightTexture.minFilter = THREE.LinearFilter;
      }
      scene.background = nightTexture; return redraw();
    }
    if (!skyTexture) {
      skyTexture = canvasTexture(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of gradient) gr.addColorStop(t, c); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      skyTexture.mapping = THREE.EquirectangularReflectionMapping;
    }
    scene.background = skyTexture; redraw();
  }
  if (canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    controls = new OrbitControls(camera, canvas);
    controls.addEventListener('change', redraw);
    /* the point turned about: on the line of sight, as deep as what is under the hand (nothing there: where it was), so the view
       does not jump and turns round what one points at */
    canvas.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
      if (e.button !== 0 || WALK || !controls.enabled) return;
      const r = canvas.getBoundingClientRect(), p = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(p, camera);
      const hit = ray.intersectObjects(MESHES.filter(g => g.mesh.visible).map(g => g.mesh).concat([...MOVERS.values()].map(v => v.pivot)), true)[0];
      if (!hit) return;
      const dir = camera.getWorldDirection(new THREE.Vector3()), depth = hit.point.clone().sub(camera.position).dot(dir);
      if (depth > camera.near) { controls.target.copy(camera.position).addScaledVector(dir, depth); controls.update(); }
    });
    if (light) {
      renderer.toneMappingExposure = light.exposure;
      if (light.sky.gradient) {
        setSky(light.sky.gradient);
        dayEnvironment = scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(skyTexture).texture;
      } else scene.background = new THREE.Color(light.fog.color);
      scene.fog = new THREE.Fog(light.fog.color, light.fog.near * MM_IN_M, light.fog.far * MM_IN_M);
      hemi = new THREE.HemisphereLight(light.sky.color, light.sky.groundColor, light.sky.intensity * Math.PI);
      hemi.position.copy(UP);
      sun = new THREE.DirectionalLight(light.sun.color ?? '#ffffff', light.sun.intensity * Math.PI);
      const reach = light.sun.reach ?? 16;
      sun.shadow.camera.up.copy(UP);
      sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 80 });
      scene.add(hemi, sun, sun.target);
    }
    new ResizeObserver(resize).observe(canvas);
    navigation(canvas);
  }

  /* ================= NAVIGATION =================
     The wheel zooms toward the surface under the cursor. A drag with the left button turns the view about the point under the
     cursor where the drag starts (a ball marks it while it turns; on no surface, about the point it turned about last); the
     right button moves the view at the depth of what is under the cursor. Never over the top: h stays up on the screen. */
  const ZOOM_IN = 0.2, ZOOM_OUT = 0.25, NEAREST = 0.05, SPEED = 2 * Math.PI;   // a wheel notch's share of the way; closest, m
  const ray = new THREE.Raycaster();
  /** @param {HTMLCanvasElement} canvas */
  function navigation(canvas) {
    const ndcOf = (/** @type {MouseEvent} */ e) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
    /** the first surface shown along the ray through a point of the screen @param {any} ndc */
    const surfaceAt = ndc => {
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(MESHES.filter(g => g.mesh.visible).map(g => g.mesh), false)[0];
      return hit ? hit.point : null;
    };
    const viewAxis = () => new THREE.Vector3().subVectors(controls.target, camera.position).normalize();
    /** the target slides along the view axis to the point's depth: the view does not jump @param {any} point */
    const seatTarget = (point, dir = viewAxis()) => {
      const depth = Math.max(new THREE.Vector3().subVectors(point, camera.position).dot(dir), NEAREST);
      controls.target.copy(camera.position).addScaledVector(dir, depth);
    };
    /** @type {HTMLElement} */ (canvas.parentElement).addEventListener('wheel', e => {   // before the controls
      if (e.target !== canvas) return;
      e.preventDefault(); e.stopPropagation();
      /* Shift: the sight widened (back) or narrowed (forward), the camera where it is (walking too); its wheel turned, some
         browsers give the turn across (deltaX) */
      const turned = e.deltaY || e.deltaX, notches = Math.min(Math.abs(turned) * (e.deltaMode === 1 ? 33 : 1) / 100, 3);   // a mouse notch is 1, a touchpad many small ones
      if (e.shiftKey) { if (widen(Math.sign(turned) * notches * sight.wheel)) redraw(); return; }
      if (WALK) return;   // the walk: no zoom
      const p = surfaceAt(ndcOf(e)) || ray.ray.at(camera.position.distanceTo(controls.target), new THREE.Vector3());
      const k = e.deltaY < 0 ? 1 - Math.pow(1 - ZOOM_IN, notches) : 1 - Math.pow(1 + ZOOM_OUT, notches);
      if (k > 0 && camera.position.distanceTo(p) * (1 - k) < NEAREST) return;
      const dir = viewAxis();
      camera.position.lerp(p, k);
      seatTarget(p, dir); controls.update(); redraw();
    }, { capture: true, passive: false });
    controls.enableRotate = false;   // the turn is ours: about the point under the cursor
    /* the ball: a globe fixed in the world (its poles on h), so it turns with the drawing; segments of two tones and their
       meridians and parallels show the turn; lit from the viewer's upper left with a highlight, whatever the scene's light */
    const globe = new THREE.SphereGeometry(1, 48, 32);
    globe.rotateX(Math.PI / 2);
    const ball = new THREE.Mesh(globe, new THREE.ShaderMaterial({
      depthTest: false, transparent: true,
      vertexShader: 'varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying vec3 vN;
        void main() {
          vec3 n = normalize(vN), L = normalize(vec3(-0.45, 0.6, 0.65));
          float lon = vUv.x * 12.0, lat = vUv.y * 6.0;
          float tone = mod(floor(lon) + floor(lat), 2.0);
          vec3 base = mix(vec3(0.85, 0.51, 0.17), vec3(0.98, 0.80, 0.52), tone);
          float line = max(1.0 - smoothstep(0.0, 0.06, min(fract(lon), 1.0 - fract(lon))), 1.0 - smoothstep(0.0, 0.08, min(fract(lat), 1.0 - fract(lat))));
          base = mix(base, vec3(0.45, 0.22, 0.05), line * 0.6);
          float diffuse = max(dot(n, L), 0.0), spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
          float rim = pow(1.0 - max(n.z, 0.0), 3.0);
          gl_FragColor = vec4(base * (0.32 + 0.78 * diffuse) + vec3(spec * 0.6) + vec3(0.25, 0.18, 0.1) * rim, 0.94);
        }`
    }));
    ball.renderOrder = 999; ball.visible = false; scene.add(ball);
    const showBall = (/** @type {any} */ p) => { ball.position.copy(p); ball.scale.setScalar(Math.max(camera.position.distanceTo(p) * 0.012, 0.006)); ball.visible = true; redraw(); };
    const pointers = new Set();
    /** @type {{ x: number, y: number } | null} */ let orbit = null;
    /** @type {any} */ let pivot = null;
    /** @type {{ x: number, y: number } | null} */ let look = null;
    canvas.addEventListener('pointerdown', e => {
      if (WALK) { look = { x: e.clientX, y: e.clientY }; return; }   // the walk: a drag looks round
      pointers.add(e.pointerId);
      if (pointers.size > 1) { orbit = null; ball.visible = false; redraw(); return; }   // two fingers: the controls zoom and move
      const p = surfaceAt(ndcOf(e));
      if (e.button === 2) { if (p) { seatTarget(p); controls.update(); } return; }       // the move follows what is under the cursor
      if (e.button !== 0) return;
      pivot = p || pivot || controls.target.clone();
      orbit = { x: e.clientX, y: e.clientY };
      showBall(pivot);
    });
    canvas.addEventListener('pointermove', e => {
      if (WALK) { if (look) { walkLook(e.clientX - look.x, e.clientY - look.y); look = { x: e.clientX, y: e.clientY }; } return; }
      if (!orbit) return;
      const h = canvas.clientHeight || 1, yaw = -SPEED * (e.clientX - orbit.x) / h, pitch = -SPEED * (e.clientY - orbit.y) / h;
      orbit.x = e.clientX; orbit.y = e.clientY;
      const turn = (/** @type {any} */ axis, /** @type {number} */ angle) => {
        const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        camera.position.sub(pivot).applyQuaternion(q).add(pivot);
        camera.quaternion.premultiply(q);
      };
      turn(UP, yaw);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      if (Math.abs(forward.clone().applyAxisAngle(right, pitch).dot(UP)) < 0.995) turn(right, pitch);
      const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      controls.target.copy(camera.position).addScaledVector(ahead, Math.max(camera.position.distanceTo(pivot), NEAREST));
      controls.update(); showBall(pivot);
    });
    const end = (/** @type {PointerEvent} */ e) => { look = null; pointers.delete(e.pointerId); if (orbit) { orbit = null; ball.visible = false; redraw(); } };
    for (const k of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(k, /** @type {any} */ (end));
  }
  /* ================= THE WALK =================
     The eye at its height (stooping: lower; app.json: view.walk) over where one stands, the highest top within a step of any solid, shown or not
     (core/walk.js); nothing shown within reach from a step over the feet to the head, along the whole way of a move (no wall
     passed in one frame); a layer off lets one through it; a door's leaf open lets one by. W / ↑ and S / ↓ go, ← → turn,
     A D step aside, a drag looks round; Ctrl ↓ widens the sight, Ctrl ↑ narrows it (as long as held), Shift and the wheel too;
     Space opens or closes the door ahead, else stoops or stands up (where the head clears); Esc ends the walk. */
  /** @type {import('../core/walk.js').Solid[]} the solids drawn, by their branch's axes (mm) */
  let SOLIDS = [];
  /** @type {any} */ let WALK = null;
  const PAGE = typeof window !== 'undefined' && typeof requestAnimationFrame === 'function';   // keys and frames: in a page only
  const isOpen = (/** @type {string} */ k) => (MOVERS.get(k)?.progress ?? 0) > 0.5;
  /** @type {Record<string, string>} Ctrl and an arrow: the sight widened (↓, as a step back) or narrowed (↑) */
  const SIGHT = { ArrowDown: 'wider', ArrowUp: 'narrower' };
  /** the walker's eye where it stands, its sight by its turn and its look up or down */
  function walkCamera() {
    const W = WALK;
    camera.position.set(W.x * MM_IN_M, W.y * MM_IN_M, (W.feet + W.eye) * MM_IN_M);
    const d = new THREE.Vector3(Math.cos(W.yaw) * Math.cos(W.pitch), Math.sin(W.yaw) * Math.cos(W.pitch), Math.sin(W.pitch));
    camera.lookAt(camera.position.clone().add(d));
  }
  /** a move to a point, if one may stand at every point of the way (half a reach apart): where one stands then @param {number} x @param {number} y */
  function stepTo(x, y) {
    const W = WALK, n = Math.max(1, Math.ceil(Math.hypot(x - W.x, y - W.y) / (walker.reach / 2)));
    let feet = W.feet;
    for (let i = 1; i <= n; i++) {
      const px = W.x + (x - W.x) * i / n, py = W.y + (y - W.y) * i / n, f = groundAt(W.map, walker, px, py, feet, isOpen);
      if (f === null || blockedAt(W.block, walker, px, py, f, f + W.eye + walker.head, isOpen)) return false;
      feet = f;
    }
    W.x = x; W.y = y; W.feet = feet; return true;
  }
  /** the door ahead within 1.5 m (its mover), else null */
  function doorAhead() {
    const hit = new THREE.Raycaster(camera.position, camera.getWorldDirection(new THREE.Vector3()), 0, 1.5).intersectObjects(MESHES.map(g => g.mesh).concat([...MOVERS.values()].map(v => v.pivot)), true)[0];
    for (let o = hit?.object; o; o = o.parent) if (o.userData.mover) return o.userData.mover;
    return null;
  }
  /**
   * The walk begun (on) where the camera looks, on the floor there; ended, the camera where the walker stood.
   * @param {boolean} on @returns {boolean} walking
   */
  function walk(on) {
    if (!on || WALK) {
      if (WALK) {
        if (PAGE) { removeEventListener('keydown', WALK.down); removeEventListener('keyup', WALK.up); cancelAnimationFrame(WALK.raf); }
        if (controls) { controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 2); controls.enabled = true; controls.update(); }
        camera.near = 0.1; camera.updateProjectionMatrix(); WALK = null; redraw();
      }
      return false;
    }
    const t = controls ? controls.target : new THREE.Vector3(), d = camera.getWorldDirection(new THREE.Vector3());
    WALK = { map: walkMap(SOLIDS), block: walkMap(SOLIDS.filter(s => shown(GROUPS.get(/** @type {string} */ (s.group)) || {}))), x: t.x / MM_IN_M, y: t.y / MM_IN_M, feet: t.z / MM_IN_M, eye: walker.eye, yaw: Math.atan2(d.y, d.x), pitch: 0, keys: new Set(), last: 0, raf: 0 };
    /* where one may stand: at the camera's mark, else round it (up to 3 m), on the floor under it */
    const W = WALK, x0 = W.x, y0 = W.y, start = W.feet;
    let placed = false;
    for (let r = 0; r <= 3000 && !placed; r += 250) for (let a = 0; a < 2 * Math.PI && !placed; a += r ? 250 / r : 7) { W.feet = start; W.x = x0 + r * Math.cos(a); W.y = y0 + r * Math.sin(a); placed = stepTo(W.x, W.y); }
    if (!placed) { WALK = null; return false; }
    if (controls) controls.enabled = false;
    camera.near = 0.05; camera.updateProjectionMatrix();
    W.down = (/** @type {KeyboardEvent} */ e) => {
      if (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { walk(false); return; }
      if (e.key === ' ') {
        e.preventDefault();
        const v = doorAhead();
        if (v) toggle(v);
        else if (W.eye === walker.eye) W.eye = walker.low;
        else if (!blockedAt(W.block, walker, W.x, W.y, W.feet, W.feet + walker.eye + walker.head, isOpen)) W.eye = walker.eye;
        W.looked = true;
        return;
      }
      if (e.ctrlKey && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); W.keys.delete(e.key.toLowerCase()); W.keys.add(SIGHT[e.key]); return; }
      if (/^(Arrow|[wasdWASD]$)/.test(e.key)) { e.preventDefault(); W.keys.add(e.key.toLowerCase()); }
    };
    W.up = (/** @type {KeyboardEvent} */ e) => {
      W.keys.delete(e.key.toLowerCase());
      for (const [key, sight] of Object.entries(SIGHT)) if (e.key === key || e.key === 'Control') W.keys.delete(sight);
    };
    if (PAGE) { addEventListener('keydown', W.down); addEventListener('keyup', W.up); }
    const tick = (/** @type {number} */ now) => {
      if (WALK !== W) return;
      const dt = W.last ? Math.min((now - W.last) / 1000, 0.1) : 0, k = W.keys;
      W.last = now;
      const turn = ((k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0)) * walker.turn * DEG * dt;
      W.yaw += turn;
      const widened = widen(((k.has('wider') ? 1 : 0) - (k.has('narrower') ? 1 : 0)) * sight.zoom * dt);
      const go = ((k.has('arrowup') || k.has('w') ? 1 : 0) - (k.has('arrowdown') || k.has('s') ? 1 : 0)) * walker.speed * dt, side = ((k.has('a') ? 1 : 0) - (k.has('d') ? 1 : 0)) * walker.speed * 0.7 * dt;
      const dx = Math.cos(W.yaw) * go - Math.sin(W.yaw) * side, dy = Math.sin(W.yaw) * go + Math.cos(W.yaw) * side;
      const was = [W.x, W.y, W.feet, W.eye].join();
      if (dx || dy) { if (!stepTo(W.x + dx, W.y + dy)) { if (!stepTo(W.x + dx, W.y)) stepTo(W.x, W.y + dy); } }
      /* drawn only when the view changes (a step, a turn, a look, a stoop): standing still costs nothing */
      if (turn || widened || W.looked || [W.x, W.y, W.feet, W.eye].join() !== was) { W.looked = false; walkCamera(); if (renderer) renderer.render(scene, camera); }
      W.raf = requestAnimationFrame(tick);
    };
    walkCamera(); redraw();
    if (PAGE) W.raf = requestAnimationFrame(tick);
    return true;
  }
  /** the walker's look turned by a drag (pixels): the scene follows the hand, as it does round the view's centre (a drag right turns left, a drag down looks up), about the eye @param {number} dx @param {number} dy */
  function walkLook(dx, dy) {
    if (!WALK || !canvas) return;
    const h = canvas.clientHeight || 1;
    WALK.yaw += 2 * dx / h; WALK.pitch = Math.max(-1.2, Math.min(1.2, WALK.pitch + 2 * dy / h)); WALK.looked = true;
  }

  function resize() {
    if (!renderer || !canvas) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); redraw();
  }
  /**
   * The sun: azimuth from +x toward +y, elevation, brightness, clouds (the light's factors in proportion); by night none, a faint
   * sky, the night sky and its fog.
   * @param {Sun} s
   */
  function setSun(s) {
    if (!sun || !light) return;
    const az = s.az * DEG, el = s.el * DEG, box = new THREE.Box3();
    for (const g of MESHES) box.expandByObject(g.mesh);
    const centre = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el));
    sun.position.copy(centre).addScaledVector(dir, 40); sun.target.position.copy(centre);
    const C = light.clouds, toward = (/** @type {number} */ full) => 1 + (full - 1) * s.clouds;
    sun.visible = !s.night;
    night = !!s.night;
    for (const l of LIGHTS) l.light.visible = night && (!ON || (!!ON(l.layer) && !!ON(l.floor)));
    scene.environment = s.night ? null : dayEnvironment;
    sun.intensity = light.sun.intensity * Math.PI * s.k * toward(C.sun);
    hemi.intensity = light.sky.intensity * Math.PI * (s.night ? 0.14 : (0.6 + 0.4 * s.k) * toward(C.sky));
    sun.shadow.radius = toward(C.blur);
    if (light.sky.gradient) setSky(s.night ? null : light.sky.gradient);
    if (scene.fog) scene.fog.color.set(s.night ? NIGHT.fog : light.fog.color);
    redraw();
  }
  function dispose() { clear(); controls?.dispose(); renderer?.dispose(); for (const m of MATERIALS.values()) m.dispose(); }

  return {
    show, visible, view, resize, dispose, sun: setSun, edges: showEdgesOf, room: pickRoom,
    /** the view's camera */
    camera,
    /** the meshes drawn, each of one group and one material (userData: layer, floor, cabinets, material) */
    meshes: () => MESHES.map(g => g.mesh),
    /** the edges drawn, each a set of lines of one group */
    lines: () => LINES.map(l => l.mesh),
    /** what is drawn: the pieces of faces, the meshes, the sets of lines, parts of a form not drawn yet */
    count: () => ({ pieces: pieceCount, meshes: MESHES.length, lines: LINES.length, skipped }),
    /** the moving parts drawn: each by its key (its owner's path # its id), how far open (0 … 1) and where it goes */
    movers: () => [...MOVERS.values()],
    toggle, toggleAll, moverAt,
    /** the walk begun or ended (core/walk.js): walking */
    walk,
    /** walking now */
    walking: () => !!WALK,
    /** walking: a move to a point (mm, the branch's axes), made if nothing shown is in its way: made */
    walkTo: (/** @type {number} */ x, /** @type {number} */ y) => !!WALK && stepTo(x, y),
    /** walking: where the walker stands (mm) */
    walker: () => (WALK ? [WALK.x, WALK.y, WALK.feet] : null),
    /** the solids drawn, for the walk (by the branch's axes, mm) */
    solids: () => SOLIDS
  };
}
