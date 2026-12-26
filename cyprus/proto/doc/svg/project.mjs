// doc/project.svg: the folders, their modules (what each exports), the files they read, who imports whom
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { draw, wrap } from './render.mjs';
import { noteOf, readsOf, tagsOf } from './flow.mjs';

/** @param {string} R  the repo's folder */
export async function projectSvg(R) {
/* every word on it from the code: the folders' and the files' notes (its @diagram lines), the modules' exports, imports,
   reads and CDN addresses from the code */
const js = d => readdirSync(join(R, d)).filter(f => f.endsWith('.js')).sort().map(f => (d ? d + '/' : '') + f);
const FOLDERS = ['', 'app', 'core', 'house', 'room', 'library'];
const files = ['index.html', 'types.js', ...FOLDERS.slice(1).flatMap(js)];
const exportsOf = f => [...readFileSync(join(R, f), 'utf8').matchAll(/^export (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]);
const id = f => f.replace(/[^\w]/g, '_');
const TAGS = tagsOf(R);

/* the data: each file the code reads; its note (@diagram, in its reader), how many there are */
const READS = readsOf(R);   // from the code: where each file is read
const data = [...new Set(READS.map(([, f]) => f))].sort();
const dataNote = p => {
  const dir = dirname(p), name = p.slice(dir.length + 1), n = name.includes('*') ? readdirSync(join(R, dir)).filter(f => new RegExp('^' + name.replace(/\./g, '\\.').replace('*', '.+') + '$').test(f)).length : 0;
  return wrap(((n ? n + ' files: ' : '') + noteOf(TAGS, p)).split(' '), 40, ' ');
};

/* the CDN: every https address of a package in the code and the page, its version in it */
const cdnOf = url => { const m = url.match(/npm\/(@?[\w.-]+)@([\d.]+)/) || url.match(/libs\/([\w.-]+)\/([\d.]+)\//); return m ? { name: m[1], version: m[2], host: new URL(url).host } : null; };
const edges = [], seen = new Set(), cdn = new Map();
const add = (from, to, kind) => { const k = from + '>' + to; if (!seen.has(k)) { seen.add(k); edges.push({ from, to, kind }); } };
for (const f of files) {
  const src = readFileSync(join(R, f), 'utf8');
  for (const m of src.matchAll(/^import\s+(?:[^;']*?\s+from\s+)?'([^']+)'/gm)) if (!m[1].startsWith('http')) add(id(f), id(normalize(join(dirname(f), m[1])).replace(/\\/g, '/')), 'import');
  if (f.endsWith('.html')) for (const m of src.matchAll(/(?:src|href)="([^"]+)"/g)) if (!m[1].startsWith('http')) add(id(f), id(m[1]), 'import');   // the page: its local files
  for (const m of src.matchAll(/https:\/\/[^'"\s)]+/g)) { const c = cdnOf(m[0]); if (c) { cdn.set(c.name, c); add(id(f), 'cdn_' + id(c.name), 'cdn'); } }
}
for (const [a, b] of READS) add(id(a), id(b), 'read');

const moduleNode = f => {
  const ex = exportsOf(f);
  let lines = ex.length ? wrap(ex, 46) : [];
  if (!f.endsWith('.js') || f === 'types.js') lines = wrap(noteOf(TAGS, f).split(' '), 46, ' ');
  if (lines.length > 4) { const rest = ex.length - wrap(ex, 46).slice(0, 3).join(' ').split(',').length; lines = [...lines.slice(0, 3), `… ${rest} more`]; }
  return { id: id(f), kind: f.endsWith('.js') ? 'module' : 'page', title: f.split('/').pop(), lines };
};
const styles = [...seen].map(k => k.split('>')[1]).filter(t => t.endsWith('_css'));
const clusters = FOLDERS.map(d => ({
  id: 'dir_' + (d || 'root'), title: d ? d + '/' : 'cyprus/', note: d ? noteOf(TAGS, d + '/') : '',
  children: [
    ...files.filter(f => (f.includes('/') ? f.split('/')[0] : '') === d).map(moduleNode),
    ...styles.filter(t => t.startsWith(id(d + '/')) && d).map(t => ({ id: t, kind: 'page', title: t.slice(d.length + 1).replace(/_css$/, '.css'), lines: [] })),
    ...data.filter(p => p.split('/')[0] === d).map(p => ({ id: id(p), kind: 'data', title: p.slice(d.length + 1), lines: dataNote(p) }))
  ]
}));
const cdnCluster = { id: 'dir_cdn', title: 'CDN', note: 'nothing is loaded locally', fill: '#faf7ff', stroke: '#cdbfe8', children: [...cdn.values()].map(c => ({ id: 'cdn_' + id(c.name), kind: 'cdn', title: c.name + ' ' + c.version, mono: false, lines: [c.host] })) };

return draw({
  title: 'Cyprus: the project',
  subtitle: 'Folders, their modules with what each exports, the JSON each reads; an arrow: who uses whom. Types only (import(…) in comments) are left out: doc/types.svg. Tests: test/<module path>, one each.',
  legend: [{ kind: 'module', text: 'module (.js)' }, { kind: 'data', text: 'data (JSON, read only)' }, { kind: 'page', text: 'page, style' }, { kind: 'cdn', text: 'library from a CDN' },
    { edge: 'import', text: 'imports' }, { edge: 'read', text: 'reads (fetch)' }, { edge: 'cdn', text: 'loads' }],
  children: [...clusters, cdnCluster], edges, direction: 'DOWN', spacing: 22, layer: 40
});
}
