// ELK layout and an SVG of it: nodes (boxes of lines), clusters (folders), edges (orthogonal, arrows, labels).
// elkjs from npm, outside the repo: ELK names its elk.bundled.js (project.md: Diagrams).
const ELK = (await import(process.env.ELK || 'elkjs/lib/elk.bundled.js')).default;
const elk = new ELK();
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const CW = { sans: 0.56, mono: 0.61 };
export const textW = (s, size, font = 'sans') => s.length * size * CW[font];

/** a kind's look */
export const KINDS = {
  module: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' },
  data: { fill: '#fff6d6', stroke: '#b08a1e', head: '#6b520c' },
  cdn: { fill: '#efe7fb', stroke: '#7a5bb5', head: '#4c2f86' },
  page: { fill: '#e3f0ff', stroke: '#3a74c4', head: '#1d4f94' },
  screen: { fill: '#e2f5e6', stroke: '#3c9a55', head: '#1f6b34' },
  download: { fill: '#ffe9dc', stroke: '#d0743c', head: '#8c4116' },
  memory: { fill: '#f3f4f6', stroke: '#6b7280', head: '#374151' },
  type: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' },
  node: { fill: '#ffffff', stroke: '#2f3a4a', head: '#2f3a4a' }
};
const EDGES = {
  import: { stroke: '#4b5563', dash: '' },
  read: { stroke: '#b08a1e', dash: '6 4' },
  cdn: { stroke: '#7a5bb5', dash: '2 3' },
  flow: { stroke: '#374151', dash: '' },
  user: { stroke: '#3c9a55', dash: '6 4' },
  ref: { stroke: '#4b5563', dash: '' },
  use: { stroke: '#9ca3af', dash: '3 3' },
  child: { stroke: '#4b5563', dash: '' }
};

/**
 * a node: { id, kind, title, lines?: string[], mono? }; a cluster: { id, title, note?, children: [...] }; edges: { from, to, kind, label? }
 */
export async function draw({ title, subtitle, legend = [], children, edges, direction = 'DOWN', spacing = 28, layer = 56, extra = {}, footer = 'Made by doc/svg/make.mjs from the repository (not drawn by hand), laid out by ELK (elkjs, layered, orthogonal).' }) {
  const T = 13, L = 11, IN = { DOWN: 'NORTH', UP: 'SOUTH', RIGHT: 'WEST', LEFT: 'EAST' };
  /** @type {Set<string>} the nodes (not the clusters): theirs the ports */
  const leaf = new Set();
  (function leaves(list) { for (const n of list) { if (n.children) leaves(n.children); else leaf.add(n.id); } })(children);
  /** @type {Map<string, Set<string>>} a node's ways in: one a kind of edge (only edges alike join: one colour, one line) */
  const kindsIn = new Map();
  for (const e of edges) (kindsIn.get(e.to) || kindsIn.set(e.to, new Set()).get(e.to)).add(e.kind);
  const toElk = n => {
    if (n.children) return {
      id: n.id, children: n.children.map(toElk),
      layoutOptions: { 'elk.padding': `[top=${n.note ? 46 : 32},left=14,bottom=14,right=14]` },
      labels: [{ text: n.title }]
    };
    const lines = n.lines || [];
    const w = Math.max(textW(n.title, T, n.mono === false ? 'sans' : 'mono') + 24, ...lines.map(l => textW(l, L) + 20), 90);
    const h = 26 + lines.length * 14 + (lines.length ? 6 : 0);
    /* one way in (the top) a kind of edge: the edges alike into a node join on their way, a dot where they do. Out, each its
       own way: a way out shared too would chain unrelated edges onto one line (into a node, out of the next) */
    return { id: n.id, width: Math.ceil(w), height: h, layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
      ports: [...(kindsIn.get(n.id) || [])].map(k => ({ id: `${n.id}.in.${k}`, layoutOptions: { 'elk.port.side': IN[direction] } })) };
  };
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered', 'elk.direction': direction, 'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': 'ORTHOGONAL', 'elk.spacing.nodeNode': String(spacing), 'elk.layered.spacing.nodeNodeBetweenLayers': String(layer),
      'elk.layered.spacing.edgeNodeBetweenLayers': '18', 'elk.spacing.edgeNode': '14', 'elk.spacing.edgeEdge': '8',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX', 'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.spacing.edgeLabel': '4', 'elk.edgeLabels.inline': 'false',
      'elk.layered.mergeHierarchyEdges': 'false',   // an edge out of a folder its own way: never on another's
      ...extra
    },
    children: children.map(toElk),
    edges: edges.map((e, i) => ({
      id: 'e' + i, sources: [e.from], targets: [leaf.has(e.to) ? `${e.to}.in.${e.kind}` : e.to],
      labels: e.label ? [{ text: e.label, width: Math.ceil(textW(e.label, 10) + 6), height: 13 }] : []
    }))
  };
  const out = await elk.layout(graph);

  /* absolute places */
  const abs = new Map(), info = new Map();
  const index = (list, par) => { for (const n of list) { info.set(n.id, n); if (n.children) index(n.children, n); } };
  index(children, null);
  const place = (n, x, y) => { const ax = x + (n.x || 0), ay = y + (n.y || 0); abs.set(n.id, { x: ax, y: ay, w: n.width, h: n.height }); for (const c of n.children || []) place(c, ax, ay); };
  place(out, 0, 0);

  const TOP = 64 + (legend.length ? 26 : 0), PAD = 24;
  const W = Math.ceil(out.width + 2 * PAD), H = Math.ceil(out.height + TOP + PAD + 18);
  const s = [];
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI, Helvetica, Arial, sans-serif">`);
  s.push(`<defs>${Object.entries(EDGES).map(([k, e]) => `<marker id="a-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${e.stroke}"/></marker>`).join('')}</defs>`);
  s.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  s.push(`<text x="${PAD}" y="34" font-size="20" font-weight="700" fill="#111827">${esc(title)}</text>`);
  if (subtitle) s.push(`<text x="${PAD}" y="54" font-size="12" fill="#4b5563">${esc(subtitle)}</text>`);
  if (legend.length) {
    let x = PAD; const y = 74;
    for (const g of legend) {
      if (g.kind && KINDS[g.kind]) { const k = KINDS[g.kind]; s.push(`<rect x="${x}" y="${y - 10}" width="18" height="13" rx="3" fill="${k.fill}" stroke="${k.stroke}"/>`); x += 24; }
      if (g.edge) { const e = EDGES[g.edge]; s.push(`<line x1="${x}" y1="${y - 3}" x2="${x + 26}" y2="${y - 3}" stroke="${e.stroke}" stroke-width="1.4" stroke-dasharray="${e.dash}" marker-end="url(#a-${g.edge})"/>`); x += 32; }
      s.push(`<text x="${x}" y="${y}" font-size="11" fill="#374151">${esc(g.text)}</text>`); x += textW(g.text, 11) + 22;
    }
    const fork = 'a fork or a join (a crossing without a dot: no relation)';
    s.push(`<line x1="${x}" y1="${y - 3}" x2="${x + 26}" y2="${y - 3}" stroke="#4b5563" stroke-width="1.4"/><line x1="${x + 13}" y1="${y - 3}" x2="${x + 13}" y2="${y + 6}" stroke="#4b5563" stroke-width="1.4"/><circle cx="${x + 13}" cy="${y - 3}" r="3" fill="#4b5563"/>`);
    s.push(`<text x="${x + 32}" y="${y}" font-size="11" fill="#374151">${fork}</text>`);
  }
  s.push(`<g transform="translate(${PAD},${TOP})">`);

  /* clusters, then edges, then nodes */
  const clusters = [], nodes = [];
  const sort = list => { for (const n of list) { if (n.children) { clusters.push(n); sort(n.children); } else nodes.push(n); } };
  sort(children);
  for (const c of clusters) {
    const p = abs.get(c.id);
    s.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="8" fill="${c.fill || '#f7f8fa'}" stroke="${c.stroke || '#c7ccd4'}"/>`);
    s.push(`<text x="${p.x + 12}" y="${p.y + 20}" font-size="13" font-weight="700" fill="#1f2937" font-family="Consolas, Menlo, monospace">${esc(c.title)}</text>`);
    if (c.note) s.push(`<text x="${p.x + 12}" y="${p.y + 36}" font-size="10.5" fill="#6b7280">${esc(c.note)}</text>`);
  }
  /** @type {Map<string, string>} where edges fork or join (a relation): a dot; a crossing without one: none */
  const dots = new Map();
  const edgesOut = [];
  const collect = n => { for (const e of n.edges || []) edgesOut.push(e); for (const c of n.children || []) collect(c); };
  collect(out);
  for (const e of edgesOut) {
    const src = edges[+e.id.slice(1)];
    if (src.kind === 'order') continue;   // only an order for the layout (this above that): not drawn
    const look = EDGES[src.kind || 'import'];
    const base = e.container && e.container !== 'root' ? abs.get(e.container) : { x: 0, y: 0 };
    for (const j of e.junctionPoints || []) dots.set(`${(j.x + base.x).toFixed(1)},${(j.y + base.y).toFixed(1)}`, look.stroke);
    for (const sec of e.sections || []) {
      const pts = [sec.startPoint, ...(sec.bendPoints || []), sec.endPoint].map(p => `${(p.x + base.x).toFixed(1)},${(p.y + base.y).toFixed(1)}`);
      s.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${look.stroke}" stroke-width="1.3" stroke-dasharray="${look.dash}" marker-end="url(#a-${src.kind || 'import'})"/>`);
    }
    for (const l of e.labels || []) {
      const x = l.x + base.x, y = l.y + base.y;
      s.push(`<rect x="${x - 1}" y="${y}" width="${l.width + 2}" height="${l.height}" fill="#ffffff" opacity="0.9"/>`);
      s.push(`<text x="${x + 2}" y="${y + 10}" font-size="10" fill="${look.stroke}">${esc(l.text)}</text>`);
    }
  }
  for (const [xy, color] of dots) { const [x, y] = xy.split(','); s.push(`<circle cx="${x}" cy="${y}" r="3" fill="${color}"/>`); }
  for (const n of nodes) {
    const p = abs.get(n.id), k = KINDS[n.kind || 'module'];
    const rx = n.kind === 'data' ? 10 : n.kind === 'screen' || n.kind === 'download' ? 14 : 4;
    s.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${rx}" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1.3"/>`);
    const mono = n.mono === false ? '' : ' font-family="Consolas, Menlo, monospace"';
    s.push(`<text x="${p.x + 10}" y="${p.y + 18}" font-size="${T}" font-weight="700" fill="${k.head}"${mono}>${esc(n.title)}</text>`);
    (n.lines || []).forEach((l, i) => s.push(`<text x="${p.x + 10}" y="${p.y + 36 + i * 14}" font-size="${L}" fill="#4b5563">${esc(l)}</text>`));
  }
  s.push('</g>');
  s.push(`<text x="${PAD}" y="${H - 10}" font-size="10" fill="#9ca3af">${esc(footer)}</text>`);
  s.push('</svg>');
  return s.join('\n') + '\n';
}

/** words into lines of at most n characters */
export function wrap(words, n, sep = ', ') {
  const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + sep + w : w; if (t.length > n && cur) { lines.push(cur + sep.trim()); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
