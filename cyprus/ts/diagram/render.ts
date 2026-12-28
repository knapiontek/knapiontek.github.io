// ts/diagram/render.ts: a diagram laid out by ELK (elkjs, layered, orthogonal) and drawn as an
// SVG: its boxes (a title and lines), its clusters (a folder, a group), its edges (each its kind:
// a colour, a dash; a dot where edges fork or join). As the prototype's doc/svg/render.mjs.

/// <reference types="node" />
import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api.js';

/** a box's kind: its look */
export type BoxKind = 'module' | 'data' | 'library' | 'operation' | 'output' | 'type' | 'node'
  | 'core';
/** an edge's kind: its look */
export type EdgeKind = 'import' | 'read' | 'flow' | 'child' | 'ref' | 'order';

interface Look {
  readonly fill: string;
  readonly stroke: string;
  readonly head: string;
}
const BOXES: { readonly [kind in BoxKind]: Look } = {
  module: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' },
  data: { fill: '#fff6d6', stroke: '#b08a1e', head: '#6b520c' },
  library: { fill: '#efe7fb', stroke: '#7a5bb5', head: '#4c2f86' },
  operation: { fill: '#e3f0ff', stroke: '#3a74c4', head: '#1d4f94' },
  output: { fill: '#e2f5e6', stroke: '#3c9a55', head: '#1f6b34' },
  type: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' },
  node: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' },
  core: { fill: '#f3f4f6', stroke: '#6b7280', head: '#374151' }
};
const EDGES: { readonly [kind in EdgeKind]: { readonly stroke: string; readonly dash: string } } = {
  import: { stroke: '#4b5563', dash: '' },
  read: { stroke: '#b08a1e', dash: '6 4' },
  flow: { stroke: '#3a74c4', dash: '' },
  child: { stroke: '#4b5563', dash: '' },
  ref: { stroke: '#9ca3af', dash: '3 3' },
  order: { stroke: '#ffffff', dash: '' }
};

/** a box: its title, its lines */
export interface Box {
  readonly id: string;
  readonly kind: BoxKind;
  readonly title: string;
  readonly lines: readonly string[];
}
/** a cluster: its title, its note, what it holds */
export interface Cluster {
  readonly id: string;
  readonly title: string;
  readonly note?: string;
  readonly children: readonly (Box | Cluster)[];
}
/** an edge: from, to, its kind, its label */
export interface Edge {
  readonly from: string;
  readonly to: string;
  readonly kind: EdgeKind;
  readonly label?: string;
}
/** a legend's entry: a box's kind or an edge's, its text */
export type Legend = { readonly box: BoxKind; readonly text: string }
  | { readonly edge: EdgeKind; readonly text: string };

export interface Diagram {
  readonly title: string;
  readonly subtitle: string;
  readonly legend: readonly Legend[];
  readonly children: readonly (Box | Cluster)[];
  readonly edges: readonly Edge[];
  readonly footer: string;
  readonly spacing?: number;
  readonly layer?: number;
}

export const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** a text's width, about: its characters × its size × a font's share */
const widthOf = (text: string, size: number, mono = false): number =>
  text.length * size * (mono ? 0.61 : 0.56);

/** words into lines of at most width characters */
export function wrap(words: readonly string[], width: number, between = ', '): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const longer = line ? line + between + word : word;
    if (longer.length > width && line) {
      lines.push(line + between.trim());
      line = word;
    } else line = longer;
  }
  if (line) lines.push(line);
  return lines;
}

const isCluster = (item: Box | Cluster): item is Cluster => 'children' in item;

/** the diagram as an SVG's text */
export async function draw(diagram: Diagram): Promise<string> {
  const T = 13;
  const L = 11;
  const leaves = new Set<string>();
  const walk = (list: readonly (Box | Cluster)[]): void => {
    for (const item of list) {
      if (isCluster(item)) walk(item.children);
      else leaves.add(item.id);
    }
  };
  walk(diagram.children);
  /* a box's way in, one a kind of edge: edges alike join on their way, a dot where they do */
  const kindsIn = new Map<string, Set<EdgeKind>>();
  for (const edge of diagram.edges) {
    const kinds = kindsIn.get(edge.to) ?? new Set<EdgeKind>();
    kinds.add(edge.kind);
    kindsIn.set(edge.to, kinds);
  }
  const toElk = (item: Box | Cluster): ElkNode => {
    if (isCluster(item)) {
      return { id: item.id, children: item.children.map(toElk), labels: [{ text: item.title }],
        layoutOptions: {
          'elk.padding': `[top=${item.note ? 46 : 32},left=14,bottom=14,right=14]`
        } };
    }
    const width = Math.max(widthOf(item.title, T, true) + 24,
      ...item.lines.map(line => widthOf(line, L) + 20), 90);
    const height = 26 + item.lines.length * 14 + (item.lines.length ? 6 : 0);
    return { id: item.id, width: Math.ceil(width), height,
      layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
      ports: [...kindsIn.get(item.id) ?? []].map(kind => ({ id: `${item.id}.in.${kind}`,
        layoutOptions: { 'elk.port.side': 'NORTH' } })) };
  };
  const edges: ElkExtendedEdge[] = diagram.edges.map((edge, i) => ({
    id: `e${i}`, sources: [edge.from],
    targets: [leaves.has(edge.to) ? `${edge.to}.in.${edge.kind}` : edge.to],
    labels: edge.label ? [{ text: edge.label, width: Math.ceil(widthOf(edge.label, 10) + 6),
      height: 13 }] : []
  }));
  const graph: ElkNode = {
    id: 'root', children: diagram.children.map(toElk), edges,
    layoutOptions: {
      'elk.algorithm': 'layered', 'elk.direction': 'DOWN',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.edgeRouting': 'ORTHOGONAL',
      'elk.spacing.nodeNode': String(diagram.spacing ?? 22),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(diagram.layer ?? 44),
      'elk.layered.spacing.edgeNodeBetweenLayers': '18', 'elk.spacing.edgeNode': '14',
      'elk.spacing.edgeEdge': '8', 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.spacing.edgeLabel': '4',
      'elk.edgeLabels.inline': 'false', 'elk.layered.mergeHierarchyEdges': 'false'
    }
  };
  const laid = await new ELK().layout(graph);

  /* where each box and cluster is, in the whole */
  const at = new Map<string, { x: number; y: number; w: number; h: number }>();
  const place = (node: ElkNode, x: number, y: number): void => {
    const ax = x + (node.x ?? 0);
    const ay = y + (node.y ?? 0);
    at.set(node.id, { x: ax, y: ay, w: node.width ?? 0, h: node.height ?? 0 });
    for (const child of node.children ?? []) place(child, ax, ay);
  };
  place(laid, 0, 0);
  const TOP = 64 + (diagram.legend.length ? 26 : 0);
  const PAD = 24;
  const W = Math.ceil((laid.width ?? 0) + 2 * PAD);
  const H = Math.ceil((laid.height ?? 0) + TOP + PAD + 18);
  const svg: string[] = [];
  svg.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}"`
    + ` height="${H}" font-family="Segoe UI, Helvetica, Arial, sans-serif">`);
  svg.push(`<defs>${Object.entries(EDGES).map(([kind, look]) => `<marker id="a-${kind}"`
    + ' viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"'
    + ` orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${look.stroke}"/>`
    + '</marker>').join('')}</defs>`);
  svg.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  svg.push(`<text x="${PAD}" y="34" font-size="20" font-weight="700" fill="#111827">`
    + `${esc(diagram.title)}</text>`);
  svg.push(`<text x="${PAD}" y="54" font-size="12" fill="#4b5563">${esc(diagram.subtitle)}</text>`);
  let x = PAD;
  for (const entry of diagram.legend) {
    const y = 74;
    if ('box' in entry) {
      const look = BOXES[entry.box];
      svg.push(`<rect x="${x}" y="${y - 10}" width="18" height="13" rx="3" fill="${look.fill}"`
        + ` stroke="${look.stroke}"/>`);
      x += 24;
    } else {
      const look = EDGES[entry.edge];
      svg.push(`<line x1="${x}" y1="${y - 3}" x2="${x + 26}" y2="${y - 3}" stroke="${look.stroke}"`
        + ` stroke-width="1.4" stroke-dasharray="${look.dash}"`
        + ` marker-end="url(#a-${entry.edge})"/>`);
      x += 32;
    }
    svg.push(`<text x="${x}" y="${y}" font-size="11" fill="#374151">${esc(entry.text)}</text>`);
    x += widthOf(entry.text, 11) + 22;
  }
  svg.push(`<g transform="translate(${PAD},${TOP})">`);
  const clusters: Cluster[] = [];
  const boxes: Box[] = [];
  const sort = (list: readonly (Box | Cluster)[]): void => {
    for (const item of list) {
      if (isCluster(item)) {
        clusters.push(item);
        sort(item.children);
      } else boxes.push(item);
    }
  };
  sort(diagram.children);
  for (const cluster of clusters) {
    const p = at.get(cluster.id);
    if (p === undefined) continue;
    svg.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="8" fill="#f7f8fa"`
      + ' stroke="#c7ccd4"/>');
    svg.push(`<text x="${p.x + 12}" y="${p.y + 20}" font-size="13" font-weight="700"`
      + ` fill="#1f2937" font-family="Consolas, Menlo, monospace">${esc(cluster.title)}</text>`);
    if (cluster.note) {
      svg.push(`<text x="${p.x + 12}" y="${p.y + 36}" font-size="10.5" fill="#6b7280">`
        + `${esc(cluster.note)}</text>`);
    }
  }
  const dots = new Map<string, string>();
  const laidEdges: ElkExtendedEdge[] = [];
  const collect = (node: ElkNode): void => {
    laidEdges.push(...node.edges ?? []);
    for (const child of node.children ?? []) collect(child);
  };
  collect(laid);
  for (const edge of laidEdges) {
    const given = diagram.edges[Number(edge.id.slice(1))];
    if (given === undefined || given.kind === 'order') continue;
    const look = EDGES[given.kind];
    const base = edge.container && edge.container !== 'root' ? at.get(edge.container) : undefined;
    const [bx, by] = [base?.x ?? 0, base?.y ?? 0];
    for (const junction of edge.junctionPoints ?? []) {
      dots.set(`${(junction.x + bx).toFixed(1)},${(junction.y + by).toFixed(1)}`, look.stroke);
    }
    for (const section of edge.sections ?? []) {
      const points = [section.startPoint, ...section.bendPoints ?? [], section.endPoint]
        .map(point => `${(point.x + bx).toFixed(1)},${(point.y + by).toFixed(1)}`);
      svg.push(`<polyline points="${points.join(' ')}" fill="none" stroke="${look.stroke}"`
        + ` stroke-width="1.3" stroke-dasharray="${look.dash}"`
        + ` marker-end="url(#a-${given.kind})"/>`);
    }
    for (const label of edge.labels ?? []) {
      const lx = (label.x ?? 0) + bx;
      const ly = (label.y ?? 0) + by;
      svg.push(`<rect x="${lx - 1}" y="${ly}" width="${(label.width ?? 0) + 2}"`
        + ` height="${label.height ?? 0}" fill="#ffffff" opacity="0.9"/>`);
      svg.push(`<text x="${lx + 2}" y="${ly + 10}" font-size="10" fill="${look.stroke}">`
        + `${esc(label.text ?? '')}</text>`);
    }
  }
  for (const [xy, colour] of dots) {
    const [dx, dy] = xy.split(',');
    svg.push(`<circle cx="${dx}" cy="${dy}" r="3" fill="${colour}"/>`);
  }
  for (const box of boxes) {
    const p = at.get(box.id);
    if (p === undefined) continue;
    const look = BOXES[box.kind];
    const rx = box.kind === 'data' ? 10 : box.kind === 'output' ? 14 : 4;
    svg.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${rx}"`
      + ` fill="${look.fill}" stroke="${look.stroke}" stroke-width="1.3"/>`);
    svg.push(`<text x="${p.x + 10}" y="${p.y + 18}" font-size="${T}" font-weight="700"`
      + ` fill="${look.head}" font-family="Consolas, Menlo, monospace">${esc(box.title)}</text>`);
    box.lines.forEach((line, i) => svg.push(`<text x="${p.x + 10}" y="${p.y + 36 + i * 14}"`
      + ` font-size="${L}" fill="#4b5563">${esc(line)}</text>`));
  }
  svg.push('</g>');
  svg.push(`<text x="${PAD}" y="${H - 10}" font-size="10" fill="#9ca3af">${esc(diagram.footer)}`
    + '</text>');
  svg.push('</svg>');
  return `${svg.join('\n')}\n`;
}
