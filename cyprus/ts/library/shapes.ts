// ts/library/shapes.ts: the geometry the library gives the other modules: a shape, its parts, what moves, lights, holes.
// The model's axes: x from the left, y toward the wall (the front at −y), h up; mm; angles in degrees.

/** [x, y, h] */
export type Vec = [number, number, number];
/** [x0, x1, y0, y1, h0, h1] */
export type Box = [number, number, number, number, number, number];

/** one solid, by its form; its look by a material's key or a product's key */
export type Part = {
  material?: string;
  product?: string;
  color?: string;
  /** the moving part it moves with: a Mover's id */
  mover?: string;
} & (
  | { form: 'box'; box: Box }
  | { form: 'prism'; x: [number, number]; poly: [number, number][] }
  | { form: 'face'; points: Vec[]; n: Vec }
  | { form: 'cylinder'; at: Vec; axis: Vec; radius: [number, number]; length: number }
  | { form: 'ring' | 'disc' | 'sphere' | 'torus'; at: Vec; axis: Vec; radius: number[]; tube?: number }
  | { form: 'plane' | 'text'; at: Vec; axis: Vec; size: [number, number]; text?: string }
  | { form: 'extrude'; at: Vec; axis: Vec; outline: [number, number][]; length: number }
  | { form: 'tube'; points: Vec[]; radius: number }
  | { form: 'mesh'; positions: number[]; index: number[] }
);

/** a moving part: turning about the axis through its pivot, travel degrees; slide: along the axis, travel mm */
export interface Mover { id: string; pivot: Vec; axis: Vec; sign: 1 | -1; travel: number; slide: boolean }

/** a light a product carries */
export interface Light { kind: 'spot' | 'point'; at: Vec; target?: Vec; color: string; intensity: number }

/** a hole drilled for a fitting: its centre on the face, axis into the part */
export interface Hole { kind: 'cup' | 'plate' | 'bumper' | 'runner' | 'shelfPin' | 'handle'; diameter: number; depth: number; at: Vec; axis: Vec }

/** a product as drawn: its box, its parts, from the point the room places it by (anchor) */
export interface Shape { size: Vec; anchor: Vec; parts: Part[]; movers: Mover[]; lights: Light[]; holes: Hole[] }
