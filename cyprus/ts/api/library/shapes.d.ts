// ts/api/library/shapes.d.ts: the contract of library/shapes: the shapes of the products.
//
// A product as parts to draw, in its own axes (right-handed: zero at its back, its left end as
// one sees its front, its bottom; x from the left, y toward its back, so its front is at
// negative y; h up). A product's file names its shape, one of Shapes; many products may have
// the same shape, each with its own dimensions. Only library/catalog draws them: a room asks
// its product's kind for its shape and gives what it knows of where it stands (the side, the
// gap, the room it fits in); the catalog gives the product's dimensions. A view draws the parts;
// a room places the shape by its anchor. A board too is drawn here, cut to the size the room
// gives (a carcass's side, a worktop with its cut-outs, a shaker front): its board's kind draws
// it (library/catalog: Board.solids).
//
// A model in 3D: what a view shows (app/view3d, app/view2d), whatever it is of (a house, its
// rooms): a tree of nodes, each with its parts (a form of a shape, a solid already made, tiles
// on a face), its lights and its moving parts. Its layer and floor, and what it shows and hides
// with (a group of cabinets, a room's furniture), are given; a view reads nothing else.
//
// Rules:
//   - a shape is drawn from its maker's dimensions and the room's own, each a parameter named
//     and typed; nothing is guessed for the room.
//   - every type is a type a caller reads: a part's form not drawn here is not here.

import type { Box, Range, Solid, Vec2, Vec3 } from '../core/geometry';
import type { TreeNode } from '../core/hierarchy';

/* ================= PARTS ================= */

/** what every part has: its look (a material's key; 'metal': the fittings' metal, as finished),
    the moving part it moves with (a mover's id), its own layer (holes: a drill's marker) */
interface AbstractPart {
  readonly material: string;
  readonly mover?: string;
  readonly layer?: string;
}

/** a box, as its ranges */
export interface BoxPart extends AbstractPart {
  readonly form: 'box';
  readonly box: Box;
}
/** a cylinder: its middle, its axis, its length; its radius at its bottom and its top */
export interface CylinderPart extends AbstractPart {
  readonly form: 'cylinder';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly length: number;
  readonly radius: readonly [number, number];
  readonly segments: number;
}
/** a flat ring: its middle, the way it faces, its radii inside and out */
export interface RingPart extends AbstractPart {
  readonly form: 'ring';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly radius: readonly [number, number];
  readonly segments: number;
}
/** a flat rectangle: its middle, the way it faces, its width and height */
export interface RectanglePart extends AbstractPart {
  readonly form: 'rectangle';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly size: Vec2;
}
/** a section of [y, h] points pushed along the axis from at, length long; its ends' material */
export interface ExtrudePart extends AbstractPart {
  readonly form: 'extrude';
  readonly outline: readonly Vec2[];
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly length: number;
  readonly ends: string;
}
/** a text on a display: its middle, the way it faces, its width and height */
export interface TextPart extends AbstractPart {
  readonly form: 'text';
  readonly text: string;
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly size: Vec2;
}
/** a round tube along its points */
export interface TubePart extends AbstractPart {
  readonly form: 'tube';
  readonly points: readonly Vec3[];
  readonly radius: number;
  readonly segments: number;
}
/** triangles: x, y, h of each point, three points each; set in the product's axes by matrix
    (rows x, y, h of [a, b, c, d]: x = a·px + b·py + c·pz + d) */
export interface MeshPart extends AbstractPart {
  readonly form: 'mesh';
  readonly positions: readonly number[];
  readonly index: readonly number[];
  readonly matrix: readonly number[];
}

/** one solid of a shape */
export type Part =
  BoxPart | CylinderPart | RingPart | RectanglePart | ExtrudePart | TextPart | TubePart | MeshPart;

/* ================= WHAT MOVES, LIGHTS, IS DRILLED ================= */

/** a moving part: it turns about the axis through its pivot toward sign, travel degrees */
export interface Mover {
  readonly id: string;
  readonly pivot: Vec3;
  readonly axis: Vec3;
  readonly sign: 1 | -1;
  readonly travel: number;
}

/** a part that slides: toward direction, distance mm; after the mover it opens after (a
    drawer behind a door: its door) */
export interface Slide {
  readonly id: string;
  readonly direction: Vec3;
  readonly distance: number;
  readonly after?: string;
}

/** a light a product carries (a hood's, a lamp's), lit at night: a spot, at, toward target, its
    cone's angle and soft edge; a point, at, all round; its colour, strength, reach (0: no
    end), fall with distance */
export type Light = SpotLight | PointLight;

export interface SpotLight {
  readonly kind: 'spot';
  readonly at: Vec3;
  readonly target: Vec3;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly angle: number;
  readonly penumbra: number;
  readonly decay: number;
}

export interface PointLight {
  readonly kind: 'point';
  readonly at: Vec3;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly decay: number;
}

/** what a hole is for */
export type HolePurpose = 'cup' | 'plate' | 'bumper' | 'runner' | 'shelfPin' | 'handle';

/** a hole a fitting needs drilled: its centre on the drilled face, its axis into the part; the
    mover it moves with (a cup in a door) */
export interface Hole {
  readonly purpose: HolePurpose;
  readonly diameter: number;
  readonly depth: number;
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly mover?: string;
}

/** a product as drawn: its outer size, its parts; the point a room places it by */
export interface Shape {
  readonly size: Size;
  readonly parts: readonly Part[];
  readonly movers: readonly Mover[];
  readonly lights: readonly Light[];
  readonly holes: readonly Hole[];
  readonly anchor: Vec3;
}

/* ================= A MODEL IN 3D ================= */

/** how tiles look where they lie: their product, their size across a face (along its x, y),
    their joint, a row's shift (a part of a tile's length), the axis their length runs along,
    the grout's colour; the point they are laid from, in their node's axes */
export interface TileLook {
  readonly product: string;
  readonly size: Vec2;
  readonly joint: number;
  readonly shift: number;
  readonly lengthAlong: 'x' | 'y';
  readonly grout: string;
  readonly from: Vec3;
}

/** a board's faces: its board (a product of the library), the faces finished (banded,
    lacquered: the directions they face, the part's axes; its edges not among them its bare
    core where the board has one; none: no bare edge), its decor's grain (along x or up; none:
    along the longer side of a face) */
export interface BoardLook {
  readonly board: string;
  readonly finished?: readonly Vec3[];
  readonly grain?: 'x' | 'h';
}
/** faces by the side they face: up, down, along x (its ends), and across y those at its eaves
    (y in its node's axes: within a millimetre of either end of the range) or else its
    reveals; each a material's key (a roof's) */
export interface SideLook {
  readonly top: string;
  readonly bottom: string;
  readonly ends: string;
  readonly eaves: string;
  readonly reveals: string;
  readonly eavesAt: Range;
}

/** a solid already made, in its node's axes, and how it looks: a material's key, a board's, by
    side; the material of its cut faces (a plan's); its own layer and floor (none: its node's);
    under a finish, its raw material and the layer of the finish (the raw shows with that layer
    off); drawn without its edges (glass); the moving part it moves with; where its texture
    starts (none: its axes' zero); the piece it is of (a board's solids: of one piece, no edge
    between them; none: of its node's) */
export interface SolidPart {
  readonly form: 'solid';
  readonly solid: Solid;
  readonly look: string | BoardLook | SideLook;
  readonly cap?: string;
  readonly layer?: string;
  readonly floor?: string;
  readonly raw?: string;
  readonly finish?: string;
  readonly edges?: false;
  readonly mover?: string;
  readonly uvAt?: Vec3;
  readonly piece?: number;
}

/** tiles on a face (they have no thickness): its outline and the way it faces, in its node's
    axes; how they look; their layer (with it off, what they lie on shows its own) */
export interface TilesPart {
  readonly form: 'tiles';
  readonly points: readonly Vec3[];
  readonly normal: Vec3;
  readonly look: TileLook;
  readonly layer: string;
}

/** a part of a model: a form of a shape (its material never 'metal': the metal given), a solid,
    tiles */
export type Model3dPart = Part | SolidPart | TilesPart;

/** a node of a model: its name; its layer and its floor (none: on none); a group of cabinets
    (what is under it shows and hides with it); a room's furniture (shown with that room picked,
    or none picked: its parent the room); seen from above as one box round it and what is under
    it, but what is past its front or under it (a carcass, its fronts); the product it is (none:
    none); its parts, its lights, its moving parts; the moving part it moves with (a mover's id:
    the nearest of that id round it) */
export interface Model3dNode {
  readonly name: string;
  readonly layer?: string;
  readonly floor?: string;
  readonly cabinets?: true;
  readonly furniture?: true;
  readonly wholeFromAbove?: true;
  readonly product?: string;
  readonly parts: readonly Model3dPart[];
  readonly lights: readonly Light[];
  readonly movers: readonly (Mover | Slide)[];
  readonly mover?: string;
}

/** a model in 3D: a tree of its nodes, each in its parent's axes */
export type Model3d = TreeNode<Model3dNode>;

/* ================= SIZES ================= */

/** a product's size: along x, along y, up */
export interface Size {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** the side a fitting is on, a door turns on */
export type Hand = 'left' | 'right';

/* ================= THE DIMENSIONS EACH SHAPE IS DRAWN WITH ================= */

/* ---------- shared by several shapes ---------- */

/** a hole a fitting needs: across, how deep */
export interface Drilling {
  readonly diameter: number;
  readonly depth: number;
}
/** a row of a fitting's holes: each from its front */
export interface HoleRow extends Drilling {
  readonly fromFront: readonly number[];
}
/** a width and a depth: a sink's top, a hob's glass, a hood's chimney */
export interface Footprint {
  readonly width: number;
  readonly depth: number;
}
/** a built-in appliance's fascia: so wide, so high, so thick; its bottom over the body's */
export interface Fascia {
  readonly width: number;
  readonly height: number;
  readonly thickness: number;
  readonly bottom: number;
}
/** a door: the edge it turns on, how far it opens (degrees) */
export interface HingedDoor {
  readonly hinge: 'left' | 'right' | 'bottom';
  readonly angle: number;
}
/** a fridge's or a freezer's door: its bottom and top over the body's bottom */
export interface DoorSpan {
  readonly bottom: number;
  readonly top: number;
}

/* ---------- each shape's own ---------- */

/** a concealed hinge: its cup (across, its hole's depth, its middle in from the door's edge, how
    far it stands in the door); its mounting plate (so high, so thick, from the carcass's front
    to where; its holes: apart, from the front, across, how deep) */
export interface HingeDimensions {
  readonly cup: Drilling & { readonly fromEdge: number; readonly inDoor: number };
  readonly plate: {
    readonly height: number;
    readonly thickness: number;
    readonly fromFront: Range;
    readonly holes: Drilling & { readonly spacing: number; readonly fromFront: number };
  };
}

/** a drawer system: its sides, in from the carcass's side, so thick, so high; its runners short
    of the carcass's back and front; their holes, so far under the drawer's bottom; whether it
    has a D drawer's gallery; whether it is an inner drawer */
export interface DrawerSystemDimensions {
  readonly sideFromCarcass: number;
  readonly sideThickness: number;
  readonly sideHeight: number;
  readonly fromBack: number;
  readonly fromFront: number;
  readonly holes: HoleRow & { readonly belowDrawer: number };
  readonly hasGallery: boolean;
  readonly isInner: boolean;
}

/** waste bins in a drawer: so many, so high */
export interface BinsDimensions {
  readonly count: number;
  readonly height: number;
}

/** a pair of ball runners: so long, so high, the clearance each takes beside the box; their
    holes, so far over the box's bottom */
export interface BallRunnersDimensions {
  readonly length: number;
  readonly height: number;
  readonly clearance: number;
  readonly holes: HoleRow & { readonly aboveBottom: number };
}

/** a pull-out shelf's runners: so long; their holes, so far under the shelf */
export interface PullOutRunnersDimensions {
  readonly length: number;
  readonly holes: HoleRow & { readonly belowShelf: number };
}

/** a shelf pin: its hole, so far under the shelf */
export interface ShelfPinDimensions {
  readonly hole: Drilling;
  readonly belowShelf: number;
}

/** a cup handle: so long, so wide, so deep; its holes, apart, across */
export interface CupHandleDimensions {
  readonly length: number;
  readonly width: number;
  readonly depth: number;
  readonly holes: { readonly spacing: number; readonly diameter: number };
}

/** a carcass's leg: its column's radius, its foot's radius and height */
export interface LegDimensions {
  readonly radius: number;
  readonly footRadius: number;
  readonly footHeight: number;
}

/** a lamp set into the ceiling: its tube's diameter, its depth in the ceiling */
export interface DownlightDimensions {
  readonly diameter: number;
  readonly depth: number;
}

/** a lamp hanging on its cable: its shade's diameter */
export interface PendantDimensions {
  readonly shadeDiameter: number;
}

/** a grille in a plinth: so wide at the most, so high */
export interface PlinthGrilleDimensions {
  readonly width: number;
  readonly height: number;
}

/** an oven built in: its body, its fascia, its door; its control panel over the door, so high */
export interface OvenDimensions {
  readonly body: Size;
  readonly fascia: Fascia;
  readonly door: HingedDoor;
  readonly controlPanelHeight: number;
}
/** a microwave built in: its body, its fascia, its door; its control column right of the
    door, so wide */
export interface MicrowaveDimensions {
  readonly body: Size;
  readonly fascia: Fascia;
  readonly door: HingedDoor;
  readonly controlColumnWidth: number;
}

/** a sink: its top; its bowl (so wide, so deep down, so deep back to front); its rim's height
    over the worktop; its walls' thickness */
export interface SinkDimensions {
  readonly body: Footprint;
  readonly bowl: { readonly width: number; readonly height: number; readonly depth: number };
  readonly rimHeight: number;
  readonly wallThickness: number;
}

/** an induction hob: its body under the worktop, its glass on it */
export interface HobDimensions {
  readonly body: Size;
  readonly glass: Footprint;
}

/** a chimney hood: its body, its chimney */
export interface HoodDimensions {
  readonly body: Size;
  readonly chimney: Footprint;
}

/** a built-in fridge-freezer: its body, its doors' depth; its doors (the freezer's, the
    fridge's; how far they open, degrees) */
export interface FridgeFreezerDimensions {
  readonly body: Size;
  readonly doorDepth: number;
  readonly doors: { readonly freezer: DoorSpan; readonly fridge: DoorSpan; readonly angle: number };
}

/** a built-in dishwasher: its body; its door (so high, how far it opens, degrees) */
export interface DishwasherDimensions {
  readonly body: Size;
  readonly door: { readonly height: number; readonly angle: number };
}

/** a kitchen tap: so high, so long back to front; its body (across, so high); its tube's
    diameter, how far it bends forward; its spout (its outlet's height, how far it reaches from
    the tap's back); its lever (its top's height, so long) */
export interface KitchenTapDimensions {
  readonly height: number;
  readonly length: number;
  readonly base: { readonly diameter: number; readonly height: number };
  readonly tubeDiameter: number;
  readonly bendReach: number;
  readonly spout: { readonly height: number; readonly reach: number };
  readonly lever: { readonly height: number; readonly length: number };
}

/** a sink's trap: its drain's diameter; how far it drops and reaches, as its maker allows; its
    outlet (its axis's height, so long, across, its socket's diameter) */
export interface TrapDimensions {
  readonly drain: { readonly diameter: number };
  readonly drop: Range;
  readonly reach: Range;
  readonly outlet: {
    readonly height: number;
    readonly length: number;
    readonly diameter: number;
    readonly socketDiameter: number;
  };
}

/** a basin standing on a top: its body, its walls' thickness, its shelf at the back (the tap's),
    so deep; its material */
export interface BasinDimensions {
  readonly body: Size;
  readonly wallThickness: number;
  readonly shelfDepth: number;
  readonly material: string;
}

/** a basin's tap: so high, its spout so long */
export interface BasinTapDimensions {
  readonly height: number;
  readonly spoutLength: number;
}

/** a glass door hung in a niche: its body, its material, how far it opens (degrees) */
export interface GlassDoorDimensions {
  readonly body: Size;
  readonly material: string;
  readonly angle: number;
}

/** a towel rail: its upright tubes' radius; its brackets (radius, heights); its inlet (radius,
    its bottom to its top); its bars (radius, length, pitch, their groups from, to) */
export interface TowelRailDimensions {
  readonly rail: { readonly radius: number };
  readonly bracket: { readonly radius: number; readonly heights: readonly number[] };
  readonly inlet: { readonly radius: number; readonly heights: Range };
  readonly bar: {
    readonly radius: number;
    readonly length: number;
    readonly pitch: number;
    readonly groups: readonly Range[];
  };
}

/** a WC's frame in the wall: its button plate (so wide, so high, its centre's height, so thick;
    its slot, width and height); its steel (its profile's size, from the wall back and front,
    its rail's height); its cistern (in from the frame's sides, from the wall, its bottom to its
    top); its feet (so wide, from the wall, so high). From the wall: positive */
export interface WcFrameDimensions {
  readonly plate: {
    readonly width: number;
    readonly height: number;
    readonly centreHeight: number;
    readonly thickness: number;
    readonly slot: Vec2;
  };
  readonly frame: {
    readonly profileSize: number;
    readonly fromWall: Range;
    readonly railHeight: number;
  };
  readonly cistern: {
    readonly inset: number;
    readonly fromWall: Range;
    readonly heights: Range;
  };
  readonly feet: { readonly width: number; readonly fromWall: Range; readonly height: number };
}

/** a corner shower: its glass's thickness, its front line from the wall, the front's width,
    the side pane's length, the fixed pane's width, the panes' height; its door (how far it
    opens, degrees; which way) */
export interface ShowerCornerDimensions {
  readonly glassThickness: number;
  readonly frontFromWall: number;
  readonly frontWidth: number;
  readonly sideLength: number;
  readonly fixedWidth: number;
  readonly paneHeight: number;
  readonly door: { readonly angle: number; readonly sign: 1 | -1 };
}

/** a shower set: its arm (along the wall, its height, how far out, how much it rises); its rain
    head's radius; its thermostat (along the wall from, to; its height); its hand shower (along
    the wall, its holder's height) */
export interface ShowerSetDimensions {
  readonly arm: { readonly x: number; readonly h: number; readonly reach: number;
    readonly rise: number };
  readonly head: { readonly radius: number };
  readonly thermostat: { readonly x: Range; readonly h: number };
  readonly handset: { readonly x: number; readonly h: number };
}

/** a bath tap standing on the floor: its column (along, its radius, so high); its plate's
    radius; its spout (how far it reaches, its height) */
export interface FloorTapDimensions {
  readonly column: { readonly x: number; readonly radius: number; readonly height: number };
  readonly plate: { readonly radius: number };
  readonly spout: { readonly reach: number; readonly h: number };
}

/** a freestanding bath: its rim's width, its floor's height inside, its material */
export interface BathDimensions {
  readonly rimWidth: number;
  readonly floorHeight: number;
  readonly material: string;
}

/** a wall-hung WC bowl: its rim's top's height; its bolts (in from its sides, over its rim);
    its material */
export interface WcBowlDimensions {
  readonly rimHeight: number;
  readonly bolts: { readonly inset: number; readonly h: number };
  readonly material: string;
}

/** a pipe: its facets round, its material */
export interface PipeDimensions {
  readonly segments: number;
  readonly material: string;
}

/** a riser: its facets round; its socket (its radius, so high, its centre's height); its
    material */
export interface RiserDimensions {
  readonly segments: number;
  readonly socket: { readonly radius: number; readonly height: number;
    readonly centreHeight: number };
  readonly material: string;
}

/* ================= THE SHAPES ================= */

/** the shapes of the products, each by its name: drawn from its maker's dimensions and what the
    room gives of where it stands. A fitting is drawn round its anchor, its zero at its left,
    its back, its bottom. Drawn by library/catalog only: a room asks its product's kind */
export interface Shapes {
  /** a board cut to a box (in its node's axes), as drawn, with the board's look: one solid less
      its cut-outs (each a box through it: a sink's, a hob's, a basin's holes); framed (frame:
      its board's frame width, the panel inside it at least 20 each way): the frame and the
      panel in it, set back half the board's thickness from the front */
  board(box: Box, look: BoardLook, frame: number, cutouts: readonly Box[]):
    readonly SolidPart[];
  /** the solid a part fills, in its axes: a box; an extrusion along x (a casing under a slope, a
      hood's body). None: a part round or flat (a cylinder, a ring, a rectangle, a tube, a text,
      a mesh), or an extrusion along another axis: not a solid a check looks at */
  solid(part: Part): Solid | undefined;
  /** its mounting plate and arm, its cup in the door (turning with it); their holes. Anchor:
      the side's face, the carcass's front, the hinge's height. The room: the side it is on (left:
      the carcass's inside toward +x), the door's back before the carcass's front, the door's
      hinged edge in from the side's face */
  hinge(hinge: HingeDimensions, hand: Hand, doorGap: number, edgeOffset: number): Shape;
  /** in the carcass's front edge, up to the door; its hole. Anchor: its axis at the carcass's
      front. The room: the door's back before the carcass's front */
  bumper(hole: Drilling, doorGap: number): Shape;
  /** its runners, its sides, a gallery's rails, an inner drawer's front and insert; the
      runners' holes. Anchor: the carcass's inner left side, its back, the drawer's bottom. The
      room: the carcass's inside, side to side, back to front */
  drawerSystem(system: DrawerSystemDimensions, insideWidth: number, insideDepth: number): Shape;
  /** side by side, open at the top. Anchor: the drawer's inner left, the carcass's back, the
      drawer's bottom board's top. The room: the carcass's inside */
  bins(bins: BinsDimensions, insideWidth: number, insideDepth: number): Shape;
  /** beside a drawer's box; the holes in the carcass's sides. Anchor: the box's left, its back,
      its bottom. The room: the box's width */
  ballRunners(runners: BallRunnersDimensions, boxWidth: number): Shape;
  /** between a shelf and the sides; their holes. Anchor: the shelf's left, the carcass's front,
      the shelf's bottom. The room: the shelf's width, from it to the side on each hand */
  pullOutRunners(runners: PullOutRunnersDimensions, shelfWidth: number, leftGap: number,
    rightGap: number): Shape;
  /** under a shelf, in the side; its hole. Anchor: the side's face, the pin's axis, the shelf's
      underside. The room: the side it is in */
  shelfPin(pin: ShelfPinDimensions, hand: Hand): Shape;
  /** a flange on the front, the shell over it open toward the hand (lying: down; by an edge:
      toward it); its holes through the front. Anchor: its middle on the front's face. The room:
      lying or the edge it is by, the front's thickness */
  cupHandle(handle: CupHandleDimensions, hand: Hand | 'lying', frontThickness: number): Shape;
  /** its column and its foot. Anchor: its axis on the floor. The room: the carcass's bottom
      over the floor */
  leg(leg: LegDimensions, height: number): Shape;
  /** set into the ceiling, its light down. Anchor: under it, on the floor. The room: its
      ceiling's height */
  downlight(downlight: DownlightDimensions, ceilingHeight: number): Shape;
  /** on its cable from the ceiling, its shade's rim so high, its light down. Anchor: under it,
      on the floor. The room: its ceiling's height, the shade's */
  pendant(pendant: PendantDimensions, ceilingHeight: number, shadeHeight: number): Shape;
  /** its frame and slats, as wide as the room allows. Anchor: its middle, on the plinth's face,
      its bottom. The room: the most it may be wide */
  plinthGrille(grille: PlinthGrilleDimensions, maxWidth: number): Shape;
  /** built into a carcass: its body on its feet, its fascia, its door. Anchor: the fascia's
      middle, at the carcass's front, on the board under it. The room: its feet's height */
  oven(oven: OvenDimensions, feetHeight: number): Shape;
  /** built into a carcass, as an oven; its door beside its control column */
  microwave(microwave: MicrowaveDimensions, feetHeight: number): Shape;
  /** in its worktop's cut-out: its rim, its bowl. Anchor: its middle, on the worktop */
  sink(sink: SinkDimensions): Shape;
  /** its glass on the worktop, its body under it. Anchor: its middle, on the worktop */
  hob(hob: HobDimensions): Shape;
  /** on the wall, its chimney up to the ceiling; its lights toward the worktop. Anchor: its
      middle, at the wall, its bottom. The room: the worktop so far under its bottom; from its
      bottom up to the ceiling (its body's height at the least) */
  hood(hood: HoodDimensions, worktopBelow: number, toCeiling: number): Shape;
  /** its body, its doors turning on the hand's side. Anchor: its middle, at its front, on the
      board under it. The room: the side its doors turn on */
  fridgeFreezer(fridge: FridgeFreezerDimensions, hand: Hand): Shape;
  /** its tub and racks, its door turning on its bottom edge. Anchor: its middle, at its front,
      on the floor */
  dishwasher(dishwasher: DishwasherDimensions): Shape;
  /** standing on a shelf. Anchor: its middle, at its front, on the shelf */
  coffeeMachine(body: Size): Shape;
  /** standing on a shelf, its drawer at the front. Anchor: its middle, at its front, on the
      shelf */
  airFryer(body: Size): Shape;
  /** on the worktop, its spout over the sink. Anchor: its axis, on the worktop */
  kitchenTap(tap: KitchenTapDimensions): Shape;
  /** under a sink's drain, its outlet toward the wall. Anchor: the drain's axis, on the bowl's
      bottom. The room: from the drain's rim to the trap's bottom, from the drain's axis to the
      trap's, the pipe from the outlet to the wall (as the catalog's trap lays it out) */
  trap(trap: TrapDimensions, drop: number, reach: number, toWall: number): Shape;
  /** standing on a top: its walls, its bottom, the shelf at its back, the plug. Anchor: its
      middle, at its back, on the top */
  basin(basin: BasinDimensions): Shape;
  /** its body, its spout toward the front, its lever toward the back. Anchor: its axis, on the
      basin */
  basinTap(tap: BasinTapDimensions): Shape;
  /** the glass on a frame of light, in the size the room gives */
  mirror(size: Size): Shape;
  /** its carcass, open at the front, and its door, in the size the room gives */
  wallCabinet(material: string, size: Size): Shape;
  /** its pane, turning about its edge on the hand's side, out to the front */
  glassDoor(door: GlassDoorDimensions, hand: Hand): Shape;
  /** across the shower, in the size the room gives: its fixed pane at the end, its door on it,
      opening out a quarter turn */
  showerScreen(fixedWidth: number, size: Size): Shape;
  /** its frame and grate, in the size the room gives */
  linearDrain(size: Size): Shape;
  /** its rails, brackets, inlets and bars, in the size the room gives */
  towelRail(rail: TowelRailDimensions, size: Size): Shape;
  /** its button plate on the wall's face, its steel, its cistern, its feet, in the size the
      room gives (its depth: from its back to the wall's face) */
  wcFrame(frame: WcFrameDimensions, size: Size): Shape;
  /** its panes, posts and profiles, its door turning at the fixed pane's end */
  showerCorner(shower: ShowerCornerDimensions, size: Size): Shape;
  /** its arm to the rain head, its thermostat, its hand shower on its hose */
  showerSet(set: ShowerSetDimensions, size: Size): Shape;
  /** its plate, its column, its spout over the bath, its lever, its hand shower */
  floorTap(tap: FloorTapDimensions, size: Size): Shape;
  /** its shell lofted up its outside to its rim and down its inside, its waste */
  bath(bath: BathDimensions, size: Size): Shape;
  /** its bowl, its rim, its seat, lofted from the wall out; its bolts into the frame */
  wcBowl(bowl: WcBowlDimensions, size: Size): Shape;
  /** a box its size (an access hatch) */
  box(material: string, size: Size): Shape;
  /** lying along its length, as thick as its size's depth */
  pipe(pipe: PipeDimensions, size: Size): Shape;
  /** standing its height, as thick as its size's width; its socket round it */
  riser(riser: RiserDimensions, size: Size): Shape;
}
