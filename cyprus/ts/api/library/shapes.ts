// ts/api/library/shapes.ts: the contract of library/shapes: the shapes of the products.
//
// A product as parts to draw, in its own axes (right-handed: zero at its back, its left end as
// one sees its front, its bottom; x from the left, y toward its back, so its front is at
// negative y; h up). A product's file names its shape, one of Shapes; many products may have
// the same shape, each with its own dimensions. Only library/catalog draws them: a room asks
// its product's kind for its shape and gives what it knows of where it stands (the side, the
// gap, the room it fits in); the catalog gives the product's dimensions. A view draws the parts;
// a room places the shape by its anchor.
//
// Rules:
//   - a shape is drawn from its maker's dimensions and the room's own, each a parameter named
//     and typed; nothing is guessed for the room.
//   - every type is a type a caller reads: a part's form not drawn here is not here.

import type { Box, Range, Vec2, Vec3 } from '../core/geometry';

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

/** a spot a product carries (a hood's), lit at night: at, toward target */
export interface Light {
  readonly at: Vec3;
  readonly target: Vec3;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly angle: number;
  readonly penumbra: number;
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

/** a hole a fitting needs: across, how deep */
export interface Drilling {
  readonly diameter: number;
  readonly depth: number;
}
/** a row of a fitting's holes: each from its front */
export interface HoleRow extends Drilling {
  readonly fromFront: readonly number[];
}

/** a concealed hinge's cup: across, its hole's depth, its middle in from the door's edge, how
    far it stands in the door */
export interface HingeCup extends Drilling {
  readonly fromEdge: number;
  readonly inDoor: number;
}
/** a hinge's mounting plate's holes: apart, from the carcass's front */
export interface PlateHoles extends Drilling {
  readonly spacing: number;
  readonly fromFront: number;
}
/** a hinge's mounting plate: so high, so thick, from the carcass's front to where; its holes */
export interface HingePlate {
  readonly height: number;
  readonly thickness: number;
  readonly fromFront: Range;
  readonly holes: PlateHoles;
}
/** a concealed hinge */
export interface HingeDimensions {
  readonly cup: HingeCup;
  readonly plate: HingePlate;
}

/** a door's bumper: its hole */
export interface BumperDimensions {
  readonly hole: Drilling;
}

/** a drawer system's holes for its runners, so far under the drawer's bottom */
export interface DrawerHoles extends HoleRow {
  readonly belowDrawer: number;
}
/** a drawer system: its sides, in from the carcass's side, so thick, so high; its runners short
    of the carcass's back and front; their holes; a D drawer's gallery; an inner drawer */
export interface DrawerSystemDimensions {
  readonly sideFromCarcass: number;
  readonly sideThickness: number;
  readonly sideHeight: number;
  readonly fromBack: number;
  readonly fromFront: number;
  readonly holes: DrawerHoles;
  readonly gallery: boolean;
  readonly inner: boolean;
}

/** waste bins in a drawer: so many, so high */
export interface BinsDimensions {
  readonly count: number;
  readonly height: number;
}

/** ball runners' holes, so far over the drawer box's bottom */
export interface BallRunnerHoles extends HoleRow {
  readonly aboveBottom: number;
}
/** a pair of ball runners: so long, so high, the gap each takes beside the box; their holes */
export interface BallRunnersDimensions {
  readonly length: number;
  readonly height: number;
  readonly clearance: number;
  readonly holes: BallRunnerHoles;
}

/** a pull-out shelf's runners' holes, so far under the shelf */
export interface PullOutHoles extends HoleRow {
  readonly belowShelf: number;
}
/** a pull-out shelf's runners: so long; their holes */
export interface PullOutRunnersDimensions {
  readonly length: number;
  readonly holes: PullOutHoles;
}

/** a shelf pin: its hole, so far under the shelf */
export interface ShelfPinDimensions {
  readonly hole: Drilling;
  readonly belowShelf: number;
}

/** a cup handle's holes: apart, across */
export interface HandleHoles {
  readonly spacing: number;
  readonly diameter: number;
}
/** a cup handle: so long, so wide, so deep; its holes */
export interface CupHandleDimensions {
  readonly length: number;
  readonly width: number;
  readonly depth: number;
  readonly holes: HandleHoles;
}

/** a carcass's leg: its column's radius, its foot's radius and height */
export interface LegDimensions {
  readonly radius: number;
  readonly footRadius: number;
  readonly footHeight: number;
}

/** a grille in a plinth: so wide at the most, so high */
export interface PlinthGrilleDimensions {
  readonly width: number;
  readonly height: number;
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

/** a sink's bowl: so wide, so deep down, so deep back to front */
export interface Bowl {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}
/** a sink: its top, its bowl, its rim's height, its walls' thickness */
export interface SinkDimensions {
  readonly body: Footprint;
  readonly bowl: Bowl;
  readonly rim: number;
  readonly wall: number;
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

/** a fridge's or a freezer's door: its bottom and top over the body's bottom */
export interface DoorSpan {
  readonly bottom: number;
  readonly top: number;
}
/** a fridge-freezer's doors: the freezer's, the fridge's; how far they open (degrees) */
export interface FridgeDoors {
  readonly freezer: DoorSpan;
  readonly fridge: DoorSpan;
  readonly angle: number;
}
/** a built-in fridge-freezer: its body, its doors' depth, its doors */
export interface FridgeFreezerDimensions {
  readonly body: Size;
  readonly doorDepth: number;
  readonly doors: FridgeDoors;
}

/** a dishwasher's door: so high, how far it opens (degrees) */
export interface DishwasherDoor {
  readonly height: number;
  readonly angle: number;
}
/** a built-in dishwasher: its body, its door */
export interface DishwasherDimensions {
  readonly body: Size;
  readonly door: DishwasherDoor;
}

/** a coffee machine: its body */
export interface CoffeeMachineDimensions {
  readonly body: Size;
}

/** a tap's body on the worktop: across, so high */
export interface TapBase {
  readonly diameter: number;
  readonly height: number;
}
/** a tap's spout: its outlet's height, how far it reaches from the tap's back */
export interface Spout {
  readonly height: number;
  readonly reach: number;
}
/** a tap's lever: its top's height, so long */
export interface Lever {
  readonly height: number;
  readonly length: number;
}
/** a kitchen tap: so high, so long back to front; its body, its tube across and how far it
    bends forward, its spout, its lever */
export interface KitchenTapDimensions {
  readonly height: number;
  readonly length: number;
  readonly base: TapBase;
  readonly tube: number;
  readonly bend: number;
  readonly spout: Spout;
  readonly lever: Lever;
}

/** a trap's outlet: its axis's height, so long, across, its socket across */
export interface TrapOutlet {
  readonly height: number;
  readonly length: number;
  readonly diameter: number;
  readonly socket: number;
}
/** a sink's trap: its drain across; how far it drops and reaches, as its maker allows; its
    outlet */
export interface TrapDimensions {
  readonly drain: { readonly diameter: number };
  readonly drop: Range;
  readonly reach: Range;
  readonly outlet: TrapOutlet;
}

/** a basin standing on a top: its body, its walls' thickness, its shelf at the back (the tap's),
    its material */
export interface BasinDimensions {
  readonly body: Size;
  readonly wall: number;
  readonly shelf: number;
  readonly material: string;
}

/** a basin's tap: so high, its spout so long */
export interface BasinTapDimensions {
  readonly height: number;
  readonly spout: number;
}

/** what a product drawn to the room's size is made of: a wall cabinet's, a bath's, a box's */
export interface MaterialDimensions {
  readonly material: string;
}

/** a glass door hung in a niche: its body, its material, how far it opens (degrees) */
export interface GlassDoorDimensions {
  readonly body: Size;
  readonly material: string;
  readonly angle: number;
}

/** a walk-in shower screen: its fixed pane's width, at its end */
export interface ShowerScreenDimensions {
  readonly fixed: number;
}

/** a towel rail's upright tubes: their radius */
export interface RailTube {
  readonly radius: number;
}
/** a towel rail's brackets: their radius, their heights */
export interface RailBracket {
  readonly radius: number;
  readonly at: readonly number[];
}
/** a towel rail's inlet: its radius, from its bottom to its top */
export interface RailInlet {
  readonly radius: number;
  readonly heights: Range;
}
/** a towel rail's bars: their radius, their length, their pitch, their groups (from, to) */
export interface RailBars {
  readonly radius: number;
  readonly length: number;
  readonly pitch: number;
  readonly groups: readonly Range[];
}
/** a towel rail */
export interface TowelRailDimensions {
  readonly rail: RailTube;
  readonly bracket: RailBracket;
  readonly inlet: RailInlet;
  readonly bar: RailBars;
}

/** a WC frame's button plate: so wide, so high, its middle's height, so thick; its slot
    (width, height) */
export interface ButtonPlate {
  readonly width: number;
  readonly height: number;
  readonly centre: number;
  readonly thickness: number;
  readonly slot: Vec2;
}
/** a WC frame's steel: its profile, from the wall (back, front), its rail's height */
export interface FrameSteel {
  readonly profile: number;
  readonly fromWall: Range;
  readonly rail: number;
}
/** a WC frame's cistern: in from the frame's sides, from the wall, its bottom to its top */
export interface Cistern {
  readonly inset: number;
  readonly fromWall: Range;
  readonly heights: Range;
}
/** a WC frame's feet: so wide, from the wall, so high */
export interface FrameFeet {
  readonly width: number;
  readonly fromWall: Range;
  readonly height: number;
}
/** a WC's frame in the wall */
export interface WcFrameDimensions {
  readonly plate: ButtonPlate;
  readonly frame: FrameSteel;
  readonly cistern: Cistern;
  readonly feet: FrameFeet;
}

/** a corner shower's door: how far it opens (degrees), which way */
export interface CornerDoor {
  readonly angle: number;
  readonly sign: 1 | -1;
}
/** a corner shower: its glass's thickness, its front line from the wall, the front's width, the
    side pane's length, the fixed pane's width, the panes' height, its door */
export interface ShowerCornerDimensions {
  readonly glass: number;
  readonly front: number;
  readonly width: number;
  readonly side: number;
  readonly fixed: number;
  readonly height: number;
  readonly door: CornerDoor;
}

/** a shower set's arm: along the wall, its height, how far out, how much it rises */
export interface ShowerArm {
  readonly x: number;
  readonly h: number;
  readonly reach: number;
  readonly rise: number;
}
/** a shower set's thermostat: along the wall from, to; its height */
export interface Thermostat {
  readonly x: Range;
  readonly h: number;
}
/** a shower set's hand shower: along the wall, its holder's height */
export interface Handset {
  readonly x: number;
  readonly h: number;
}
/** a shower set: its arm, its rain head's radius, its thermostat, its hand shower */
export interface ShowerSetDimensions {
  readonly arm: ShowerArm;
  readonly head: { readonly radius: number };
  readonly thermostat: Thermostat;
  readonly handset: Handset;
}

/** a floor tap's column: along, its radius, so high */
export interface TapColumn {
  readonly x: number;
  readonly radius: number;
  readonly height: number;
}
/** a floor tap's spout: how far it reaches, its height */
export interface FloorSpout {
  readonly reach: number;
  readonly h: number;
}
/** a bath tap standing on the floor: its column, its plate's radius, its spout */
export interface FloorTapDimensions {
  readonly column: TapColumn;
  readonly plate: { readonly radius: number };
  readonly spout: FloorSpout;
}

/** a freestanding bath: its rim's width, its floor's height inside, its material */
export interface BathDimensions {
  readonly rim: number;
  readonly floor: number;
  readonly material: string;
}

/** a WC bowl's bolts: in from its sides, over its rim */
export interface BowlBolts {
  readonly inset: number;
  readonly h: number;
}
/** a wall-hung WC bowl: its rim's top's height, its bolts, its material */
export interface WcBowlDimensions {
  readonly rim: number;
  readonly bolts: BowlBolts;
  readonly material: string;
}

/** a pipe: its facets round, its material */
export interface PipeDimensions {
  readonly segments: number;
  readonly material: string;
}

/** a riser's socket: its radius, so high, its middle's height */
export interface Socket {
  readonly radius: number;
  readonly height: number;
  readonly at: number;
}
/** a riser: its facets round, its socket, its material */
export interface RiserDimensions {
  readonly segments: number;
  readonly socket: Socket;
  readonly material: string;
}

/* ================= THE SHAPES ================= */

/** the shapes of the products, each by its name: drawn from its maker's dimensions and what the
    room gives of where it stands. A fitting is drawn round its anchor, its zero at its left,
    its back, its bottom. Drawn by library/catalog only: a room asks its product's kind */
export interface Shapes {
  /** its mounting plate and arm, its cup in the door (turning with it); their holes. Anchor:
      the side's face, the carcass's front, the hinge's height. The room: the side it is on (left:
      the carcass's inside toward +x), the door's back before the carcass's front, the door's
      hinged edge in from the side's face */
  hinge(hinge: HingeDimensions, hand: Hand, gap: number, edge: number): Shape;
  /** in the carcass's front edge, up to the door; its hole. Anchor: its axis at the carcass's
      front. The room: the door's back before the carcass's front */
  bumper(bumper: BumperDimensions, gap: number): Shape;
  /** its runners, its sides, a gallery's rails, an inner drawer's front and insert; the
      runners' holes. Anchor: the carcass's inner left side, its back, the drawer's bottom. The
      room: the carcass's inside, side to side, back to front */
  drawerSystem(system: DrawerSystemDimensions, width: number, depth: number): Shape;
  /** side by side, open at the top. Anchor: the drawer's inner left, the carcass's back, the
      drawer's bottom board's top. The room: the carcass's inside */
  bins(bins: BinsDimensions, width: number, depth: number): Shape;
  /** beside a drawer's box; the holes in the carcass's sides. Anchor: the box's left, its back,
      its bottom. The room: the box's width */
  ballRunners(runners: BallRunnersDimensions, width: number): Shape;
  /** between a shelf and the sides; their holes. Anchor: the shelf's left, the carcass's front,
      the shelf's bottom. The room: the shelf's width, from it to the side on each hand */
  pullOutRunners(runners: PullOutRunnersDimensions, width: number, left: number, right: number):
    Shape;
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
  /** its frame and slats, as wide as the room allows. Anchor: its middle, on the plinth's face,
      its bottom. The room: the most it may be wide */
  plinthGrille(grille: PlinthGrilleDimensions, width: number): Shape;
  /** built into a carcass: its body on its feet, its fascia, its door. Anchor: the fascia's
      middle, at the carcass's front, on the board under it. The room: its feet's height */
  oven(oven: OvenDimensions, feet: number): Shape;
  /** built into a carcass, as an oven; its door beside its control column */
  microwave(microwave: MicrowaveDimensions, feet: number): Shape;
  /** in its worktop's cut-out: its rim, its bowl. Anchor: its middle, on the worktop */
  sink(sink: SinkDimensions): Shape;
  /** its glass on the worktop, its body under it. Anchor: its middle, on the worktop */
  hob(hob: HobDimensions): Shape;
  /** on the wall, its chimney up to the ceiling; its lights toward the worktop. Anchor: its
      middle, at the wall, its lowest point. The room: the worktop so far under its lowest point;
      from its zero up to the ceiling (its body's at the least) */
  hood(hood: HoodDimensions, worktop: number, height: number): Shape;
  /** its body, its doors turning on the hand's side. Anchor: its middle, at its front, on the
      board under it. The room: the side its doors turn on */
  fridgeFreezer(fridge: FridgeFreezerDimensions, hand: Hand): Shape;
  /** its tub and racks, its door turning on its bottom edge. Anchor: its middle, at its front,
      on the floor */
  dishwasher(dishwasher: DishwasherDimensions): Shape;
  /** standing on a shelf. Anchor: its middle, at its front, on the shelf */
  coffeeMachine(machine: CoffeeMachineDimensions): Shape;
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
  wallCabinet(cabinet: MaterialDimensions, size: Size): Shape;
  /** its pane, turning about its edge on the hand's side, out to the front */
  glassDoor(door: GlassDoorDimensions, hand: Hand): Shape;
  /** across the shower, in the size the room gives: its fixed pane at the end, its door on it.
      The room: which way the door opens, how far (degrees) */
  showerScreen(screen: ShowerScreenDimensions, size: Size, opens: 'in' | 'out', angle: number):
    Shape;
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
  box(box: MaterialDimensions, size: Size): Shape;
  /** lying along its length, as thick as its size's depth */
  pipe(pipe: PipeDimensions, size: Size): Shape;
  /** standing its height, as thick as its size's width; its socket round it */
  riser(riser: RiserDimensions, size: Size): Shape;
}
