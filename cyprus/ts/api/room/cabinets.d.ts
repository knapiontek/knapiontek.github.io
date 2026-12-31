// ts/api/room/cabinets.d.ts: the contract of room/cabinets: a room's cabinets, assembled from
// their design.
//
// A design is the designer's file, for the maker: groups (runs) of columns, components stacked
// in them from the floor, carcasses by name, the materials and settings of them all. Assembled
// once,
// it gives its views: the layout (2D: the components in their columns, the carcasses), the model
// (3D: a tree for each group: what runs along it, the carcasses, their modules and fronts, every
// product placed and drawn by its kind), the making (what to cut, how each front opens, what is
// counted) and the issues in it. Knows no house and no room but the ceiling's height.
//
// A group's axes (right-handed): zero at the wall (an island: the back of its worktop), at its
// left end as one faces the fronts, on the floor; x along it, h up, y toward the wall: what
// stands before the wall is at negative y. A depth the design gives is a distance from the wall,
// as the maker measures it (positive). The scene places a group in the room.
//
// Rules:
//   - mm, whole: a design's sizes are whole mm.
//   - a fault in the design's materials, settings or products, or a group without its columns:
//     assemble throws, saying each. A fault in a component is a problem: the component is
//     skipped, or assembled and the fault said.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Range, Vec2, Vec3 } from '../core/geometry';
import type { Check, TreeNode } from '../core/hierarchy';
import type {
  ApplianceHeights, Catalog, ProductRef, Product
} from '../library/catalog';
import type {
  Hand, HolePurpose, Mover, Part, Shape, Slide, SolidPart
} from '../library/shapes';

/* ================= THE VOCABULARY ================= */

/** what a component is */
export type ComponentType =
  | 'space' | 'plasterboard' | 'plinth' | 'worktop' | 'endPanel' | 'wallPanel' | 'frontPanel'
  | 'strip' | 'cabinet' | 'drawer' | 'oven' | 'microwave';

/** how its front closes a place (none: a front laid over the carcass): open, no front; inset,
    a drawer's front in its carcass's opening, flush with it; fixed, a drawer's front that does
    not move, nothing behind it */
export type FrontTag = 'open' | 'inset' | 'fixed';

/** what is behind a front (none: a door's shelves, a drawer's one box): drawers behind a door;
    a drawer's inner drawer behind the same front; its waste bins */
export type InsideTag = 'drawers' | 'inner' | 'bins';

/** the appliance a cabinet holds: behind our front on its door (fridge, freezer, dishwasher), on
    a pull-out shelf behind the door (coffee, airfryer) */
export type ApplianceTag = 'fridge' | 'freezer' | 'dishwasher' | 'coffee' | 'airfryer';

/** what the top over a place holds */
export type TopTag = 'sink' | 'hob' | 'basin';

/** what a worktop is: an island's, standing free; banded all round */
export type WorktopTag = 'island' | 'banded';

/** what a component has, beyond its type: a tag answers one question, at most one tag each */
export type Tag = FrontTag | InsideTag | ApplianceTag | TopTag | WorktopTag;

/** what a drawer's box is: of a system, bought; of drawerBox board on ball runners */
export type DrawerBox = 'system' | 'board';

/** what a cut-out in a top is for */
export type CutoutPurpose = 'sink' | 'hob' | 'basin';

/** a side of a front: where its handle is */
export type Side = 'top' | 'bottom' | 'left' | 'right';

/** what a board is used for: a component's type with a board, a part the assembly adds in a
    carcass, an island's own */
export type Use =
  | 'worktop' | 'endPanel' | 'wallPanel' | 'plinth' | 'frontPanel' | 'strip' | 'cabinet' | 'drawer'
  | 'islandWorktop' | 'islandEndPanel' | 'carcass' | 'backPanel' | 'drawerBox' | 'hobPanel';

/** a piece of hardware's role in the design */
export type HardwareRole =
  | 'shelfPin' | 'hinge' | 'bumper' | 'drawer' | 'drawerM' | 'innerDrawer' | 'runner' | 'pullOut'
  | 'bins' | 'handle' | 'leg' | 'plinthGrille';

/** an appliance's role in the design */
export type ApplianceRole =
  | 'sink' | 'sinkTap' | 'trap' | 'hob' | 'basin' | 'basinTap' | 'oven' | 'microwave'
  | 'fridgeFreezer' | 'dishwasher' | 'hood' | 'coffee' | 'airfryer';

/** each tag: the types it is for */
export type TagTypes = { readonly [tag in Tag]: readonly ComponentType[] };

/** what a component may be, for a page that edits a design: its types, the types each tag is
    for, the types with a front, a handle's sides, a door's hinges' sides; the boards' uses, in
    the order they are shown (a file's keys in any order) */
export interface Vocabulary {
  readonly types: readonly ComponentType[];
  readonly tags: TagTypes;
  readonly fronts: readonly ComponentType[];
  readonly handleSides: readonly Side[];
  readonly hingeSides: readonly Hand[];
  readonly uses: readonly Use[];
}

/* ================= THE DESIGN ================= */

/** an appliance chosen; the height of the feet it stands on (an oven's, a dishwasher's) */
export interface ApplianceRef extends ProductRef {
  readonly feetHeight?: number;
}

/** mm from a module's edges to its front */
export interface Gaps {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** each piece of hardware's product, by its role */
export type Hardware = { readonly [role in HardwareRole]?: ProductRef };
/** each appliance's product, by its role */
export type Appliances = { readonly [role in ApplianceRole]?: ApplianceRef };
/** each cut-out's back from the worktop's back, by what it is for */
export type Cutouts = { readonly [purpose in CutoutPurpose]?: { readonly fromBack: number } };

/** the design's settings, by section. A section the design's components need must be there
    (assemble throws); the others may be */
export interface Settings {
  readonly hardware: Hardware;
  readonly appliances: Appliances;
  /** a carcass's depth, the gap before its front, its legs' height; its back from the wall (a
      group may give its own) */
  readonly carcass: {
    readonly depth: number;
    readonly frontGap: number;
    readonly legHeight: number;
    readonly backFromWall?: number;
  };
  /** the back's inset from the carcass's edges */
  readonly backPanel: { readonly inset: number };
  /** a shelf's setback from the front and clearance each side; its pins from the carcass's front
      and back; how many shelves behind a door by its front's height (the last: any height), or
      the room's grid of shelves (from, every pitch, each fixedEvery-th fixed); the air behind a
      shelf over an appliance */
  readonly shelf: {
    readonly setback: number;
    readonly clearance: number;
    readonly pins: { readonly fromFront: number; readonly fromBack: number };
    readonly perDoor?: readonly { readonly frontUpTo?: number; readonly count: number }[];
    readonly grid?: { readonly from: number; readonly pitch: number; readonly fixedEvery: number };
    readonly ventGap?: number;
  };
  /** the rails under a worktop: their depth; the front one's over a hob, the gap behind the
      panel under it */
  readonly crossRails?: {
    readonly depth: number;
    readonly hobFront: number;
    readonly hobPanelGap: number;
  };
  /** the drawers: their box; of a system, a front up to drawerMUpTo high takes
      hardware.drawerM, a higher one hardware.drawer. A box of board (a drawer's, those behind a
      door): its lift over the board under it, as much under the one over it; a drawer's box's
      setback behind the carcass's front (behind an inset front: against it), the air behind
      it; how many boxes behind a door */
  readonly drawers?: {
    readonly box: DrawerBox;
    readonly drawerMUpTo?: number;
    readonly lift?: number;
    readonly setback?: number;
    readonly backClearance?: number;
    readonly perDoor?: number;
  };
  /** how far a worktop reaches before the fronts; an end panel back from the worktop's edge */
  readonly worktop?: { readonly overhang: number; readonly endPanelOverhang: number };
  /** a cut-out's back from the worktop's back */
  readonly cutouts?: Cutouts;
  /** where a handle goes (its axis from the front's edge; on a side, from the front's bottom),
      a leg (from the carcass's side, back, front), a plinth's grille (its bottom from the floor) */
  readonly hardwareLayout?: {
    readonly handle?: { readonly fromEdge: number; readonly fromBottom: number };
    readonly leg?: {
      readonly fromSide: number;
      readonly fromBack: number;
      readonly fromFront: number;
    };
    readonly plinthGrille?: { readonly fromFloor: number };
  };
  /** a plinth's setback behind the fronts */
  readonly plinth?: { readonly setback: number };
  /** a machine's pull-out shelf: its lift over the board under it, the spacer over it, the
      height kept for the machine, the shelves over that */
  readonly pullOutShelf?: {
    readonly lift: number;
    readonly spacerAbove: number;
    readonly machineHeight: number;
    readonly shelvesAbove: number;
  };
  /** a strip's depth (it stands on its edge) */
  readonly strip?: { readonly depth: number };
  /** a plasterboard casing: its depth, its studs' spacing, its boards' layers */
  readonly plasterboard?: {
    readonly depth: number;
    readonly studSpacing: number;
    readonly layers: number;
  };
  /** a sink's tap from the worktop's back; a hood's bottom from the floor */
  readonly installation?: {
    readonly sink?: { readonly tapFromBack: number };
    readonly hood?: { readonly bottomHeight: number };
  };
}

/** a group (a run) as designed: its number, its name, its columns' widths from the left; its
    carcasses' back from the wall, their depth, their drawers' runner (none: the settings') */
export interface GroupEntry {
  readonly group: number;
  readonly name: string;
  readonly columns: readonly number[];
  readonly carcass?: {
    readonly backFromWall?: number;
    readonly depth?: number;
    readonly runner?: ProductRef;
  };
}

/** a component as designed: in which group and columns, its height, what it is; its carcass's
    name, its handle's side, its hinges' side, its front's gaps, the designer's note. Its tags
    and type as written: one not known is a problem */
export interface ComponentEntry {
  readonly group: number;
  readonly column: number;
  readonly span: number;
  readonly height: number;
  readonly type: string;
  readonly tags?: readonly string[];
  readonly carcass?: string;
  readonly handle?: string;
  readonly hinge?: string;
  readonly gaps?: Partial<Gaps>;
  readonly note?: string;
}

/** a note of the designer's */
export interface Note {
  readonly name: string;
  readonly description: string;
  readonly details: string;
}

/** each use's board, a product of the library */
export type Materials = { readonly [use in Use]?: string };

/** a room's cabinets as the designer gives them: its file */
export interface CabinetsFile {
  /** a use: its board, a product of the library */
  readonly materials: Materials;
  readonly settings: Settings;
  readonly groups: readonly GroupEntry[];
  readonly components: readonly ComponentEntry[];
  readonly notes?: readonly Note[];
}

/* ================= THE LAYOUT (2D) ================= */

/** the clear height in a carcass: the tops of the board under, the underside of the one over */
export interface ClearHeight {
  readonly bottom: number;
  readonly top: number;
}

/** a component placed in its columns */
export interface Placement {
  /** its row in the design's components */
  readonly index: number;
  readonly group: number;
  readonly column: number;
  readonly span: number;
  readonly type: ComponentType;
  readonly tags: readonly Tag[];
  readonly x: Range;
  readonly h: Range;
  readonly carcass?: string;
  readonly handle?: Side;
  readonly hinge?: Hand;
  readonly gaps?: Gaps;
  readonly note?: string;
  /** in a carcass: the clear height between the boards lying flat under and over its middle */
  readonly clear?: ClearHeight;
  /** its appliance in it: its heights from the floor */
  readonly appliance?: ApplianceHeights;
}

/** what a carcass has: a sink, a basin, a hob, a fridge, a machine on a pull-out shelf,
    drawers behind its door */
export type CarcassFlag =
  'sink' | 'basin' | 'hob' | 'fridge' | 'coffee' | 'airfryer' | 'drawers';

/** a carcass: every component with its name, in one group */
export interface Carcass {
  readonly name: string;
  readonly group: number;
  readonly column: number;
  readonly span: number;
  readonly x: Range;
  readonly h: Range;
  /** base: a worktop on it; tall: on a plinth, none on it; wall: neither */
  readonly kind: 'base' | 'tall' | 'wall';
  /** on a plinth; on the wall with nothing under it */
  readonly onPlinth: boolean;
  readonly hung: boolean;
  readonly flags: readonly CarcassFlag[];
  /** its modules (of a type with a carcass), bottom up; every component with its name */
  readonly modules: readonly Placement[];
  readonly members: readonly Placement[];
  /** a grille in the plinth before it (an oven's, a fridge's air) */
  readonly grille: boolean;
}

/** a group's depths, from the wall: its carcasses' back and front, the fronts' face, the
    plinth's face, a front panel's face */
export interface GroupDepths {
  readonly carcassBack: number;
  readonly carcassFront: number;
  readonly frontFace: number;
  readonly plinthFace: number;
  readonly panelFace: number;
}

/** a worktop along a group: from the wall (an island: its back) to its front, its depth; its
    underside and top; its board's use */
export interface WorktopRun {
  readonly fromWall: Range;
  readonly h: Range;
  readonly use: 'worktop' | 'islandWorktop';
}

/** a group laid out */
export interface GroupLayout {
  readonly group: number;
  readonly name: string;
  /** each column's x, left to right */
  readonly columns: readonly Range[];
  readonly island: boolean;
  readonly depths: GroupDepths;
  readonly components: readonly Placement[];
  readonly carcasses: readonly Carcass[];
  readonly worktop?: WorktopRun;
}

/** the components in their columns */
export interface Layout {
  readonly groups: readonly GroupLayout[];
}

/* ================= THE MODEL (3D) ================= */

/** a node of a group's tree */
export type NodeKind =
  | 'group' | 'worktop' | 'endPanel' | 'wallPanel' | 'plasterboard' | 'strip' | 'plinth'
  | 'frontPanel' | 'islandBackPanel' | 'carcass' | 'module' | 'front' | 'drawer' | 'bay'
  | 'product';

/** a board of a node: a piece of the cut list once (its name as the cut list has it; none:
    not cut as a piece), its box in its node's axes, its board (a product of the library), its
    decor's grain (along x or up), its faces finished (banded, lacquered, the maker's), each the
    way it faces (none: not cut as a piece, no bare edge); as its board draws it (Board.solids:
    a worktop less its cut-outs, a shaker front's frame and panel) */
export interface BoardPart {
  readonly form: 'board';
  readonly name?: string;
  readonly box: Box;
  readonly board: string;
  readonly layer: string;
  readonly grain?: 'x' | 'h';
  readonly finished?: readonly Vec3[];
  readonly solids: readonly SolidPart[];
}

/** a node's data: what it is, its name, its layer; its boards and other parts, in its own axes;
    a product: what it is and its shape, from its kind; what moves in it, the mover it moves
    with; a hood's chimney reaches the ceiling */
export interface CabinetNode {
  readonly kind: NodeKind;
  readonly name: string;
  readonly layer?: string;
  readonly parts: readonly (BoardPart | Part)[];
  readonly product?: Product;
  readonly shape?: Shape;
  readonly movers: readonly (Mover | Slide)[];
  readonly moves?: string;
}

/* ================= THE MAKING (documents) ================= */

/** a finished edge of a piece: the side it is on (seen from the front; a lying piece: front,
    back, left, right), its length, which of the piece's two sizes it runs along */
export interface Edge {
  readonly side: Side | 'front' | 'back';
  readonly length: number;
  readonly along: 0 | 1;
}

/** a hole in a piece: what it is for, its size; on the piece from the edges its holesFrom
    names (into an edge: along it from its bottom); in the group's axes, and its axis */
export interface PieceHole {
  readonly purpose: HolePurpose;
  readonly diameter: number;
  readonly depth: number;
  readonly on: Vec2;
  readonly inEdge: boolean;
  readonly at: Vec3;
  readonly axis: Vec3;
}

/** a cut-out in a top: its left back corner (a round one: its centre) from the piece's left end
    and its back, its size */
export interface Cutout {
  readonly purpose: CutoutPurpose;
  readonly round: boolean;
  readonly on: Vec2;
  readonly size: Vec2;
}

/** what a piece is */
export type PieceKind =
  | 'side' | 'bottomBoard' | 'crossRail' | 'topBoard' | 'backPanel' | 'fixedShelf'
  | 'adjustableShelf' | 'insetPanel' | 'hobPanel' | 'hingePost' | 'spacer' | 'pullOutShelf'
  | 'backStrip' | 'drawerBottom' | 'drawerBack' | 'drawerSide' | 'drawerEnd' | 'front' | 'strip'
  | 'plinth' | 'frontPanel' | 'islandBackPanel' | 'wallPanel' | 'worktop' | 'endPanel'
  | 'plasterboard';

/** a board to cut: what it is, its name as the maker reads it, its use and board (none: a
    plasterboard's), its two sizes (its thickness left out, 0.1 mm), its box in its group's
    axes; where it is: its group, its carcass (a front: its module's), its place (G1[4], its
    carcass's or its component's), its component; its finished edges: banded, lacquered (how
    many along its long and its short sides; the sides), the maker's; its hand (a side's, a
    hinge post's, a door's hinges' side); its holes and the edges they are given from; its
    cut-outs; a drawer's board: an inner drawer's */
export interface Piece {
  readonly kind: PieceKind;
  readonly name: string;
  readonly use?: Use;
  readonly board?: string;
  readonly size: Vec2;
  readonly box: Box;
  readonly group: number;
  readonly carcass?: string;
  readonly place: string;
  readonly component?: Placement;
  readonly edges: readonly Edge[];
  readonly lacquer?: {
    readonly long: number;
    readonly short: number;
    readonly sides: readonly (Side | 'front' | 'back')[];
  };
  readonly factoryEdges: readonly (Side | 'front' | 'back')[];
  readonly hand?: Hand;
  readonly holes: readonly PieceHole[];
  readonly holesFrom?: { readonly x: 'front' | 'hinge' | 'left'; readonly y: 'bottom' | 'back' };
  readonly cutouts: readonly Cutout[];
  readonly inner: boolean;
}

/** how a front opens */
export type Opening = 'door' | 'drawer' | 'fixed' | 'fridge' | 'dishwasher' | 'open';

/** a drawer behind a front: its system's role (or board), with bins, an inner drawer over it;
    a drawer of board: its runner's length, its box's width and height */
export interface FrontDrawer {
  readonly system: 'drawer' | 'drawerM' | 'board';
  readonly bins: boolean;
  readonly inner: boolean;
  readonly board?: {
    readonly runnerLength: number;
    readonly width: number;
    readonly height: number;
  };
}

/** drawers behind a door: how many, their runners' length, a box's width and height */
export interface DoorDrawers {
  readonly count: number;
  readonly runnerLength: number;
  readonly width: number;
  readonly height: number;
}

/** a front, or an open place (no panel): its component, where it is, how it opens, its
    hinges' side and heights, its bumpers, what is behind it */
export interface Front {
  readonly component: Placement;
  readonly group: number;
  readonly carcass?: string;
  readonly x: Range;
  readonly h: Range;
  readonly opening: Opening;
  readonly hand?: Hand;
  readonly hinges: readonly number[];
  readonly bumpers: number;
  readonly drawer?: FrontDrawer;
  readonly doorDrawers?: DoorDrawers;
}

/** how many of each key */
export type CountsBy<Key extends string> = { readonly [key in Key]?: number };

/** the drawers by their system: of each system's role, of board */
export interface DrawerCounts {
  readonly drawer: number;
  readonly drawerM: number;
  readonly board: number;
}

/** what the cabinets hold, counted: carcasses, those hung; drawers by system, inner, behind
    doors; shelves; the strips' wall brackets and joints (screwed, from inside); a plasterboard's
    profiles (UD, CD) and its edges, mm; each product placed, by its role; each component's type
    and tag */
export interface Counts {
  readonly carcasses: number;
  readonly hungCarcasses: number;
  readonly drawers: DrawerCounts;
  readonly innerDrawers: number;
  readonly doorDrawers: number;
  readonly adjustableShelves: number;
  readonly pullOutShelves: number;
  readonly shelfPins: number;
  readonly wallBrackets: number;
  readonly jointLength: { readonly screwed: number; readonly fromInside: number };
  readonly udProfileLength: number;
  readonly cdProfileLength: number;
  readonly plasterEdgeLength: number;
  readonly placed: CountsBy<HardwareRole | ApplianceRole>;
  readonly types: CountsBy<ComponentType>;
  readonly tags: CountsBy<Tag>;
}

/** what to cut, how each front opens, what is counted */
export interface Making {
  readonly pieces: readonly Piece[];
  readonly fronts: readonly Front[];
  readonly counts: Counts;
}

/* ================= THE BUILD ================= */

/** an issue, for the designer: its row in the design's components (none: the design's own),
    where it is (a component's place, G1[4]; a carcass, K12; a group, G1), what it is (a list in
    it: an item a line, after a dash); skipped: not assembled */
export interface Issue {
  readonly index?: number;
  readonly where?: string;
  readonly text: string;
  readonly skipped: boolean;
}

/** a design assembled: its views */
export interface Cabinets {
  readonly layout: Layout;
  /** a tree for each group, its zero the group's */
  readonly model: readonly TreeNode<CabinetNode>[];
  readonly making: Making;
  readonly issues: readonly Issue[];
}

/** the module: what the implementation gives */
export interface CabinetsModule {
  readonly vocabulary: Vocabulary;
  /** a cabinets file read and checked (its format, its version, every field of its kind, no
      other) */
  read(url: URL): Promise<CabinetsFile>;
  /** a cabinets file as its text: a field a line; settings, groups, components and notes an
      entry a line */
  stringify(file: CabinetsFile): string;
  /** the cabinets of a file assembled: their boards cut, their products from the catalog
      placed, a hood's chimney up to the ceiling */
  assemble(file: CabinetsFile, catalog: Catalog, ceilingHeight: number): Cabinets;
  /** a place as written: G1[4] group 1, column 4; G1[1-3] over columns 1 to 3 */
  placeLabel(group: number, column: number, span: number): string;
  /** the check of rooms' cabinets (one room, or the house's): each issue in their files,
      'room: where: text', '(skipped)' when built without it */
  check(rooms: readonly { readonly id: string; readonly issues: readonly Issue[] }[]): Check;
}
