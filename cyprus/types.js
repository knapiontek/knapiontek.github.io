// @ts-check
// types.js: the contracts between the modules of the project: only what one module counts on from another. Types only: no
// code runs here; a module takes a type by import('…/types.js') in a comment, which the browser never loads. core takes only a product's
// geometry from here (Vec, Part, Mover, Shape); nothing of the catalog.
// @diagram types.js: the contracts between modules (types only)

/* ---------- the library's catalog: what is bought, how a material looks ---------- */

/** @typedef {{ group: string, name: string, unit?: string, price?: number | null, priced?: string, shop?: string, metal?: string, material?: string, options?: Record<string, Record<string, Record<string, unknown>>> } & Record<string, unknown>} Product  a product as bought: price in zł gross per unit (null: not known), as last checked: priced, the month (YYYY-MM; none: not known), shop, where; draw, the drawing it is drawn by (library/shapes.js), its sizes its own; options, what may be chosen of it, by field (metal, material, code, length), each by its value: its own fields (its value among them: the key), over the product's when chosen; the other fields of its group pass through as the shop and the maker give them */
/** @typedef {Product & { thickness: number, length?: number, width?: number }} Board  a board (group boards), as an estimate and the cabinets read it: a sheet length × width */
/** @typedef {Product & { texture: string, len: number, wid: number, joint: number, pattern: string }} Tile  a tile (group tiles), as a layout reads it: len × wid, the joint */
/** @typedef {Record<string, unknown>} Material  how a material looks; the scene reads it (its type comes with the scene) */
/** @typedef {{ kind: 'wood' | 'stone', size: number[], faces: string[] }} Texture  an image: size, mm one image covers [along, across]; faces, data URLs */
/** @typedef {{ name: string }} Shop */

/**
 * @typedef {object} Catalog  what the catalog gives the other modules
 * @property {string[]} groups  the product groups, in order
 * @property {(group: string) => string[]} products  the keys of a group's products, in order
 * @property {(key: string, chosen?: Record<string, string>) => Product} product  a product by its key; chosen: an option by its field (metal: 'brass'), the option's fields over the product's; an unknown key or option throws
 * @property {() => string[]} materials  every material's key
 * @property {(key: string) => Material} material  a material by its key; an unknown key throws
 * @property {(key: string) => Promise<Texture>} texture  an image by its key, read once
 * @property {(key: string) => Shop} shop  a shop by its key; an unknown key throws
 */
/** @typedef {() => Promise<Catalog>} OpenCatalog  the catalog, its files read */

/* ---------- parts: what is drawn of a node, in its own axes (a product's: library/shapes.js; an element's: its builder); the
   scene places them and gives them their look ---------- */

/** @typedef {number[]} Vec  [x, y, h], mm, in the node's own axes, 0 its zero; the model's axes, right-handed (core/tools.js): a product's or a run of cabinets': zero at its back (the wall), its left end as one sees its front, bottom; x to the right, y toward the wall (the front at negative y), h up */
/**
 * @typedef {object} Part  one solid of a node
 * @property {'box' | 'prism' | 'face' | 'cylinder' | 'ring' | 'disc' | 'plane' | 'sphere' | 'torus' | 'extrude' | 'tube' | 'mesh' | 'text'} form
 * @property {string} [material]  its look: a key of materials.json, or 'metal': the fittings' metal, set by Finish
 * @property {string} [product]  or its look a product's of the library: a board's (its decor, lacquer or colour; its core on a bare edge), a tile's (its photo)
 * @property {{ size: number[], joint: number, shift: number, along: 0 | 1 }} [tile]  tiles': a tile's size on the face (u, v; mm), the joint between, a row's shift (a part of a tile) along u (0) or v (1); its color the grout's
 * @property {string} [color]  over its material's colour (a grout's, the scene's)
 * @property {string} [layer]  its own layer, before its node's
 * @property {string} [floor]  its own floor, before its node's (what lies over both floors, split)
 * @property {string} [mover]  the id of the moving part it moves with: one of the shape's movers, or the nearest one round its node (up its parents, then down: a hinge's cup with the door it hangs; a fridge's door with the front on it); none: it stands
 * @property {import('./core/geometry.js').Box} [box]  box: [x0, x1, y0, y1, h0, h1]
 * @property {number[]} [x]  prism: [x1, x2], along x
 * @property {number[][]} [poly]  prism: its section, a convex polygon of [y, h] points, counter-clockwise
 * @property {Record<string, string>} [faces]  prism: a face's material by its side: top, bottom, ends (along x), eaves (a side at an eaves' y), reveals (the other sides)
 * @property {number[]} [eaves]  prism: the y of its outer edges, where a side is an eave
 * @property {string} [raw]  the material when its finish's layer is off (EPS under its facade)
 * @property {string} [finish]  the layer of its finish
 * @property {string} [cap]  the material of its cut, in a section (2D)
 * @property {Vec} [at]  the others' middle (extrude: the start of its depth)
 * @property {Vec} [axis]  cylinder, torus, extrude: along it; ring, disc, plane, text: the way it faces
 * @property {number[]} [radius]  cylinder: [bottom, top]; ring: [inner, outer]; disc, sphere, torus, tube: [r]
 * @property {number} [length]  cylinder: its length; extrude: its depth
 * @property {number[]} [size]  plane, text: [width, height]
 * @property {number} [tube]  torus: the tube's radius
 * @property {number[]} [arc]  sphere: [from, to] of the angle down from the top, radians; cylinder, disc: [from, to] round it
 * @property {boolean} [open]  cylinder: no ends
 * @property {'back' | 'double'} [side]  the faces drawn: inside, or both; none: outside
 * @property {number[][]} [outline]  extrude: [y, h] points of its section
 * @property {string} [ends]  extrude: the material of its two ends
 * @property {Vec[]} [points]  tube: the line it follows; face: its outline, a convex polygon in one plane: where tiles lie (no thickness), drawn as a texture on what it covers
 * @property {Vec} [n]  face: the way it looks (along x, y or h)
 * @property {number[]} [positions]  mesh: x, y, h of each point
 * @property {number[]} [index]  mesh: three points per triangle
 * @property {number[]} [matrix]  mesh: its rows x, y, h of the product: [a, b, c, d] each, x = a·px + b·py + c·pz + d
 * @property {Vec} [uvAt]  where its texture starts, in its node's axes (a tile's corner: the tile's photo from there)
 * @property {string} [text]  text: what it shows
 * @property {number} [segments]  round forms: the facets round
 * @property {false} [edges]  false: drawn without its edges (the lawn)
 * @property {'x' | 'h'} [grain]  a board in a decor: its photo's grain along x (a worktop's run) or up (a front); none: along the longer side of each face
 * @property {Vec[]} [banded]  a board cut from a sheet: its finished edges, the way each faces (its node's axes); its two big faces in
 *   its decor too, every other face its bare core (none: all of it in its decor)
 */
/** @typedef {{ id: string, pivot: Vec, axis: Vec, sign: 1 | -1, travel: number, slide?: true, behind?: string }} Mover  a moving part: turning about the axis through its pivot, toward sign, travel degrees; slide: along the axis, travel mm (a drawer); behind: a mover that opens first (a door before the drawers behind it) */
/** @typedef {{ kind: 'spot' | 'point', at: Vec, target?: Vec, color: string, intensity: number, distance: number, angle?: number, penumbra?: number, decay: number, shadow: boolean }} Light  a light a product carries, lit at night */
/** @typedef {{ kind: string, diameter: number, depth: number, at: Vec, axis: Vec, mover?: string }} Hole  a hole a fitting needs drilled: kind (cup, plate, bumper, runner, shelfPin, handle), its centre on the drilled face, axis: into the part; mover: it moves with */
/** @typedef {{ size: Vec, parts: Part[], movers: Mover[], lights: Light[], holes?: Hole[], anchor?: Vec }} Shape  a product as drawn: size, its outer box; holes: what it needs drilled; anchor: the point the room places it by (none: its zero) */
/** @typedef {{ feet?: number, worktop?: number, opens?: 'in' | 'out', angle?: number, drop?: number, reach?: number, toWall?: number, hand?: 'left' | 'right' | 'lying', gap?: number, edge?: number, width?: number, depth?: number, left?: number, right?: number, front?: number, height?: number }} ShapeOptions  what the room decides: an oven's feet (mm), how far below a hood the worktop is, which way a shower door opens and how far (degrees); a trap's drop and reach (within its maker's ranges) and its pipe to the wall; a fitting's hand (the side it is on), the gap before a door, a hinge's door edge from the side, the room it fits in (width, depth, left, right), a front's thickness, a leg's height */

/* ---------- a room: what its cabinets (room/cabinets.js), its tiles (room/tiles.js, room/assembly.js) and its finish
   (room/finish.js) give the house, the documents and the modes ---------- */

/* its cabinets: cabinetsOf's outcome; the file's components as read, laid out, their pieces to cut, their fronts */
/** @typedef {{ index: number | null, text: string, skipped: boolean }} Problem  a fault in the file: its component's row (none: the file's), skipped: not built */
/** @typedef {{ left: number, right: number, top: number, bottom: number }} Gaps  mm from the module's edges to its front */
/**
 * A component of the file, read; placed (x0 … h1) once stacked in its columns.
 * @typedef {object} Item
 * @property {number} index  its row in components
 * @property {number} group
 * @property {number} column
 * @property {number} span
 * @property {number} height
 * @property {string} type
 * @property {string[]} tags
 * @property {string[]} unknownTags
 * @property {string} carcass  its carcass's name; '' none
 * @property {string} handle
 * @property {string} hinge
 * @property {Gaps | null} gaps
 * @property {string} note
 * @property {number} x0
 * @property {number} x1
 * @property {number} h0
 * @property {number} h1
 * @property {Fit} [fit]  how its appliance sits in it (heights from the floor)
 * @property {{ bottom: number, top: number }} [space]  the clear space round it in its carcass: the nearest boards lying flat
 *   under and over its middle (NaN: none)
 */
/** @typedef {{ feet?: number, bodyH0: number, bodyH1: number, fasciaH0?: number, fasciaH1?: number, doorH0?: number, doorH1?: number }} Fit  an appliance in its place (library/shapes.js: fitOf) */
/**
 * @typedef {object} Carcass
 * @property {string} name
 * @property {number} group
 * @property {number} column
 * @property {number} span
 * @property {number} x0
 * @property {number} x1
 * @property {number} h0
 * @property {number} h1
 * @property {Item[]} boxes  its modules (types with a carcass), bottom up
 * @property {Item[]} members  every component with its name
 * @property {boolean} floor  on a plinth
 * @property {boolean} base  a worktop on it
 * @property {boolean} hung  on the wall, nothing under it
 * @property {'base' | 'tall' | 'wall'} kind
 * @property {string[]} flags  of CARCASS_FLAGS
 * @property {number} legs
 * @property {boolean} grille  in the plinth under it
 */
/**
 * A group, laid out; its geometry and its worktop's y0, y1: distances from the wall (as the maker measures), not coordinates.
 * @typedef {object} Group
 * @property {number} group
 * @property {string} name
 * @property {number[]} widths
 * @property {number[]} columnX  the columns' left ends and the group's end
 * @property {number} length
 * @property {Item[]} items
 * @property {boolean} island
 * @property {Carcass[]} carcasses
 * @property {{ carcassBack: number, carcassFront: number, carcassDepth: number, frontFace: number, plinthFace: number, panelFace: number }} geometry
 * @property {{ y0: number, y1: number, depth: number, h0: number, h1: number, use: string } | null} worktop  from the wall (an island: its back) to its front
 */
/** @typedef {{ side: string, length: number, along: 'a' | 'b' }} Edge  a finished edge of a piece: the side it is on (seen from the front; a lying piece: front, back, left, right), its length, the size it runs along */
/** @typedef {{ kind: string, diameter: number, depth: number, x: number, y: number, at: number[], axis: number[], from?: string }} PieceHole  a hole in a piece: x, y from the edges its holeFrom names (a hole in an edge: x along it from its end from, y 0); at, axis: in the group's axes */
/** @typedef {{ kind: string, width: number, depth: number, x: number, y: number, round?: boolean }} Cutout  a cut-out in a worktop: its left back corner (a round one: its centre) from the piece's left end and its back */
/**
 * A part to cut (doc/cabinets.md § 8): what the cut list, the assembly cards and the estimate count; made where its body is.
 * @typedef {object} Piece
 * @property {string} id  its kind: side, bottomBoard, crossRail, topBoard, backPanel, fixedShelf, adjustableShelf, insetPanel, hobPanel, hingePost, spacer,
 *   pullOutShelf, backStrip, drawerBottom, drawerBack, drawerSide, drawerEnd, doorDrawerFront, doorDrawerBottom, doorDrawerSide, doorDrawerBack, front, strip,
 *   plinth, frontPanel, islandBackPanel, wallPanel, worktop, endPanel, plasterboard
 * @property {string} name  as the maker reads it
 * @property {string} use  its material's use ('' none: the plasterboard)
 * @property {string} material  the library's board; '' none
 * @property {number} a  its sizes, its thickness left out (0.1 mm)
 * @property {number} b
 * @property {import('./core/geometry.js').Box} box  in its group's axes (before the wall: negative y)
 * @property {number} group
 * @property {string} carcass  its carcass's name (a front: its module's); '' none
 * @property {string} place  where it is: its carcass's or its component's place (G1[4])
 * @property {number} column
 * @property {Item} [item]  its component
 * @property {Edge[]} edges  banded
 * @property {{ long: number, short: number } | null} lacquer  its lacquered edges: how many along its long and its short sides
 * @property {string[]} lacqueredSides
 * @property {string[]} factoryEdges  finished by the maker (a worktop's front)
 * @property {'left' | 'right' | ''} hand  a side's, a hinge post's, a door's (its hinges' side), seen from the front
 * @property {PieceHole[]} holes
 * @property {{ x: string, y: string } | null} holeFrom  the edges the holes are given from: front | hinge | left, bottom | back
 * @property {Cutout[]} cutouts
 * @property {Front} [front]  a front's
 * @property {number} [inner]  a drawer's board: 1 an inner drawer's
 */
/**
 * A front, or an open drawer (no panel): how it opens, its hinges and bumpers, what is behind it.
 * @typedef {object} Front
 * @property {Item} item
 * @property {number} group
 * @property {string} carcass
 * @property {number} x0
 * @property {number} x1
 * @property {number} h0
 * @property {number} h1
 * @property {number} width
 * @property {number} height
 * @property {string} opening  door, drawer, fixed, fridge, dishwasher
 * @property {boolean} open  a drawer without a front
 * @property {'left' | 'right' | ''} hand  a door's hinges' side
 * @property {number[]} hinges  their heights
 * @property {number} bumpers
 * @property {{ system: string, bins: boolean, inner: boolean, runnerLength?: number, boxWidth?: number, boxHeight?: number } | null} drawer  system: the hardware's role (drawer, drawerM) or board
 * @property {{ count: number, runnerLength: number, boxWidth: number, boxHeight: number } | null} doorDrawers
 */
/** @typedef {Record<string, any>} Counts  what the cabinets hold (doc/cabinets.md § 8): carcasses, fronts, hinges, drawersD … type.<type>, tag.<tag> */
/** @typedef {Omit<import('./core/hierarchy.js').HierarchyNode, 'children'> & { children?: CabinetNode[], parts?: Part[] }} CabinetNode  a node of the furniture; parts: its bodies, in its axes */
/** @typedef {{ groups: CabinetNode[], layout: Group[], problems: Problem[], pieces: Piece[], fronts: Front[], counts: Counts }} Cabinets */

/* its tiles: as laid, beside the tree */
/** @typedef {import('./core/geometry.js').Rect} Rect  a rectangle over a surface: [u0, u1, v0, v1] */
/** @typedef {{ len: number, wid: number, joint: number }} TileSize  the tile as laid: len along dir, wid across */
/** @typedef {import('./core/geometry.js').Line} Line  a limit over a surface (a sloped ceiling over a wall, over a casing's top) */
/** @typedef {number[]} Point  [x, y] mm, a point of a surface: a floor's, the room's x and y; a wall's (a casing's face), x along it in the room's axes, y up from the floor */
/** @typedef {{ id: string, name: string, offset: Point, cuts: { x0: number, x1: number, y0: number, y1: number } }} LaidSurface  a surface tiled: its id and name, its point, the smallest piece at each edge (x0 its start along x, … y1 its top), mm */
/** @typedef {{ room: string, where: 'floor' | 'walls', tiles: NonNullable<NonNullable<SceneFile['tiles']>['floor']>, count: { area: number, tiles: number, whole: number, cut: number }, surfaces: LaidSurface[] }} Laid  a room's tiles as laid: the scene's (product, size …), counted, each surface */
/** @typedef {Problem & { room: string }} RoomProblem  a fault in a room's cabinets file, by its room */

/* its finish: what the viewer chooses (Finish), over the room's files */
/** @typedef {{ product?: string, pattern?: string, dir?: 'x' | 'y', joint?: number, offset?: Record<string, Point>, grout?: string }} TilesChoice  a layout's tiles (the floor's, the walls'): what changes (offset: a surface's point, by its id) */
/** @typedef {{ metal?: string, boards?: Record<string, string>, floor?: TilesChoice, walls?: TilesChoice }} Choice  a room's finish: the metal, a board in place of a board (by the file's board), the floor's tiles, the walls' */
/* its files: their formats (room/project.md; doc/cabinets.md), as read */
/** @typedef {{ product: string, chosen?: Record<string, string> }} ChosenProduct  a product of the library as a file names it: its key, the options chosen of it */
/**
 * @typedef {object} CabinetSettings  a cabinets file's settings, by section; mm. A section the file's cabinets need is checked
 *   there (room/cabinets.js: what stops the build); the others only when it holds what needs them
 * @property {Record<string, ChosenProduct>} [hardware]  a kind (hinge, runner, drawer …): its product and what is chosen of it
 * @property {Record<string, ChosenProduct & { feet?: number }>} [appliances]  a role (oven, sink, basinTap …): its product, what is chosen
 *   of it, the feet it stands on (an oven's, a dishwasher's)
 * @property {{ depth: number, frontGap: number, legs: number, offset?: number }} carcass  a carcass's depth, the gap before its
 *   front, its legs' height; its back from the wall (a group may give its own)
 * @property {{ inset: number }} backPanel  the back's inset from the carcass's back
 * @property {{ setback: number, clearance: number, pins: { fromFront: number, fromBack: number }, perDoor?: { maxHeight?: number,
 *   count: number }[], grid?: { from: number, pitch: number, fixedEvery: number }, ventGap?: number }} shelf  a shelf's setback
 *   and clearance, its pins; how many behind a door by its height, or on a grid; the gap round an appliance
 * @property {{ depth: number, hobFront: number, hobPanelGap: number }} [crossRails]  under a worktop
 * @property {{ frontAbove?: number, box?: 'board', board?: { sideHeight: number, lift: number, setback: number, backClearance: number } }} [drawers]
 *   a drawer system's front above which the deeper sides; or drawers of board, their box
 * @property {{ overhang: number, endPanelOverhang: number }} [worktop]
 * @property {Partial<Record<'basin' | 'sink' | 'hob', { fromBack: number }>>} [cutouts]  a cut-out's back from the worktop's back
 * @property {{ handle?: { axis: number, sideHeight: number }, leg?: { fromSide: number, fromBack: number, fromFront: number },
 *   plinthGrille?: { bottom: number } }} [hardwareLayout]  where a handle, a leg, a grille goes (how far a door or a drawer
 *   opens: its hinge's angle, its runner's length, an appliance's door its own)
 * @property {{ setback: number }} [plinth]
 * @property {{ lift: number, spacerAbove: number, machineHeight: number, shelvesAbove: number }} [pullOutShelf]  a coffee machine's
 * @property {{ count: number, sideHeight: number, lift: number }} [doorDrawers]  drawers behind a door
 * @property {{ depth: number }} [strip]
 * @property {{ depth: number, studSpacing: number, layers: number }} [plasterboard]  a casing
 * @property {{ sink?: { tapFromBack: number }, hood?: { bottom: number } }} [installation]
 */
/**
 * @typedef {object} CabinetsFile  room/<room>.cabinets.json: the designer's cabinets for the maker. x and h as drawn, depths from
 * the wall (distances, positive)
 * @property {'cabinets'} format
 * @property {number} version
 * @property {Record<string, string>} materials  a use (carcass, cabinet, worktop …): its product in the library
 * @property {CabinetSettings} settings  by section (doc/cabinets.md)
 * @property {{ group: number, name: string, carcass?: { offset?: number, depth?: number, runner?: ChosenProduct }, columns: number[] }[]} groups  a run:
 *   its carcasses' offset from the wall, depth and drawers' runner (none: the settings'), its columns' widths from the left
 * @property {{ group: number, column: number, span: number, type: string, height: number, carcass?: string, tags?: string[],
 *   handle?: string, hinge?: string, gaps?: Partial<Gaps>, note?: string }[]} components  stacked in the columns, from the floor
 * @property {{ name: string, description: string, details: string }[]} [notes]  the designer's
 */
/**
 * @typedef {object} SceneFile  room/<room>.scene.json: where things stand in the room, in its axes
 * @property {'scene'} format
 * @property {number} version
 * @property {string} [metal]  the room's one metal
 * @property {Partial<Record<'floor' | 'walls', { product: string, size?: number[], dir: 'x' | 'y', pattern: string, joint?: number,
 *   offset: Record<string, Point>, grout: string }>>} [tiles]  each: its product (a size of its), the way it runs, its pattern, the
 *   joint's width (none: the product's), each surface's point its tiles are laid from (room/tiles.js: by the surface's id), the
 *   grout's colour (the tiles have no thickness)
 * @property {Record<string, { offset: number[], front: 'N' | 'E' | 'S' | 'W' }>} [cabinets]  a group of the cabinets file (by its
 *   number): its zero in the room (at the wall), the way its fronts face
 * @property {Record<string, { product: string, chosen?: Record<string, string>, layer: string, offset: number[], front: 'N' | 'E' | 'S' | 'W', length?: number,
 *   depth?: number, height?: number, inFloor?: boolean, hand?: 'left' | 'right' }>} [fixtures]  a product of the library by its anchor (its drawing's; none: its zero), the way it faces;
 *   its sizes as built here; inFloor: set into the floor; hand: the side a door of it hangs on, seen from its front
 * @property {{ name: string, box: import('./core/geometry.js').Box, cuts?: import('./core/geometry.js').Box[], material: string }[]} [builtIns]  what the owner builds: a box less
 *   its cuts
 * @property {Record<string, { kind: 'downlight' | 'pendant', at: number[], bottom?: number }>} [lamps]  at [x, y]; bottom: a
 *   pendant's, from the floor
 */
/**
 * @typedef {object} DocsFile  room/<room>.docs.json: what a room's Documents say beyond the model and the library
 * @property {'docs'} format
 * @property {number} version
 * @property {{ title: string, heading: string, info: string, excluded: string[] }} page
 * @property {Record<string, number | string>} params  waste, sheet, reserve: a number or a formula
 * @property {Record<string, any>} values
 * @property {Record<string, any>} labels
 * @property {{ id: string, code: string, title: string, columns?: string[], cut?: boolean }[]} blocks
 * @property {{ name: string, appliances?: boolean, items: Record<string, any>[] }[]} categories
 * @property {Record<string, string>} [formulas]
 * @property {{ name: string, notes: Record<string, any>[] }[]} notes
 */
/** @typedef {{ scene: SceneFile, cabinets?: CabinetsFile }} Files  a room's files, as read */
/** @typedef {import('./core/geometry.js').FootprintSide & { openings: { box: number[], type: string }[] }} RoomWall  a side of a room's footprint, as the house tells it: the openings of its walls on it, each its box in the room's axes and its type as the model names it (door, window …) */
/** @typedef {{ files: Files, cabinets: Cabinets | null }} AssembledRoom  a room as assembled: its files as read (or the drafts in their place), its cabinets built from them once (none: no cabinets file); what the documents take */

export {};
