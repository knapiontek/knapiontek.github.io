// ts/src/app/finish.ts: app/finish, implemented. Its contract: api/app/finish.d.ts.
//
// In sections: the panel's rows; the screen.

import type { AlpineComponent } from 'alpinejs';
import type {
  BoardRow, FinishHost, FinishPanel, FinishRows, TilesRow
} from '../../api/app/finish.js';
import type { Vec2 } from '../../api/core/geometry.js';
import type { Catalog } from '../../api/library/catalog.js';
import type { RoomFiles, TileLaying, Tiling } from '../../api/room/assembly.js';
import type { Choice, TilesChoice } from '../../api/room/finish.js';
import { ui } from '../core/ui.js';
import { rooms } from '../room/assembly.js';
import { cabinets } from '../room/cabinets.js';
import { finishes } from '../room/finish.js';
import { tiles as roomTiles } from '../room/tiles.js';

/* ================= THE PANEL'S ROWS ================= */

const LAYOUTS: readonly { readonly where: 'floor' | 'walls'; readonly name: string }[] =
  [{ where: 'floor', name: 'Floor tiles' }, { where: 'walls', name: 'Wall tiles' }];
const DIRECTIONS: readonly ('x' | 'y')[] = ['x', 'y'];

function panelOf(files: RoomFiles, choice: Choice, catalog: Catalog,
  laid: readonly TileLaying[]): FinishRows {
  const done = finishes.finish(files, choice, catalog);
  const uses = new Map<string, string[]>();
  for (const use of cabinets.vocabulary.uses) {
    const board = files.cabinets?.materials[use];
    if (board !== undefined) uses.set(board, [...uses.get(board) ?? [], ui.words(use)]);
  }
  const name = (key: string): string => {
    const product = catalog.product(key);
    return product.code ? `${product.code} ${product.decor ?? ''}` : product.name;
  };
  const boards: BoardRow[] = [...uses].map(([from, used]) => {
    const joined = used.join(', ');
    return { from, value: choice.boards?.[from] ?? from,
      uses: joined.charAt(0).toUpperCase() + joined.slice(1),
      options: finishes.standIns(catalog, from).map(key => ({ key, name: name(key) })) };
  }).filter(board => board.options.length > 1);
  const products = catalog.productKeys('tiles').map(key =>
    ({ key, name: catalog.product(key).name }));
  /* each layout of tiles: its fields (the joint: the scene's, or the tile's), its surfaces as
     laid */
  const tiles: TilesRow[] = LAYOUTS.flatMap(({ where, name: layoutName }) => {
    const tiling: Tiling | undefined = done.scene.tiles?.[where];
    if (!tiling) return [];
    const surfaces = laid.find(each => each.where === where)?.surfaces ?? [];
    return [{ where, name: layoutName, product: tiling.product, pattern: tiling.pattern,
      lengthAlong: tiling.lengthAlong, grout: tiling.grout,
      joint: tiling.joint ?? catalog.product(tiling.product).kind('tile').joint,
      surfaces: surfaces.map(surface => ({ id: surface.id, name: surface.name,
        from: surface.from, cuts: surface.cuts })),
      products, patterns: roomTiles.patterns(), directions: DIRECTIONS }];
  });
  return { ...(done.scene.metal === undefined ? {} : { metal: done.scene.metal }),
    metals: finishes.metals(catalog), boards, tiles,
    checks: [finishes.check(done, catalog)].filter(check => check.items.length) };
}

/* ================= THE SCREEN ================= */

ui.part('finish', '<div x-data="finishPanel(finishHost)" x-effect="tab === \'finish\' && room'
  + ' && open(room.id)">\n'
  + '  <section x-show="tab === \'finish\' && !rows" x-cloak><p class="note"'
  + ' x-text="note || \'Nothing to finish in this room.\'"></p></section>\n'
  + '  <template x-if="rows && rows.metal !== undefined"><section x-show="tab === \'finish\'"'
  + ' x-cloak><h2>Furniture and fittings</h2><div class="lay">\n'
  + '    <label>Metal<select @change="set(\'metal\', \'\', $event.target.value)"><template'
  + ' x-for="m in rows.metals" :key="m.key"><option :value="m.key"'
  + ' :selected="m.key === rows.metal" x-text="m.name"></option></template></select></label>\n'
  + '    <template x-for="b in rows.boards" :key="b.from"><label><span x-text="b.uses"></span>'
  + '<select @change="set(\'board\', b.from, $event.target.value)"><template'
  + ' x-for="o in b.options" :key="o.key"><option :value="o.key" :selected="o.key === b.value"'
  + ' x-text="o.name"></option></template></select></label></template>\n'
  + '  </div></section></template>\n'
  + '  <template x-for="t in rows?.tiles || []" :key="t.where"><section'
  + ' x-show="tab === \'finish\'" x-cloak><h2 x-text="t.name"></h2><div class="lay">\n'
  + '    <label>Tile<select @change="set(\'product\', t.where, $event.target.value)"><template'
  + ' x-for="p in t.products" :key="p.key"><option :value="p.key"'
  + ' :selected="p.key === t.product" x-text="p.name"></option></template></select></label>\n'
  + '    <div class="row"><label>Pattern<select @change="set(\'pattern\', t.where,'
  + ' $event.target.value)"><template x-for="p in t.patterns" :key="p"><option :value="p"'
  + ' :selected="p === t.pattern" x-text="p"></option></template></select></label>\n'
  + '      <label>Direction<select @change="set(\'lengthAlong\', t.where, $event.target.value)">'
  + '<template x-for="d in t.directions" :key="d"><option :value="d"'
  + ' :selected="d === t.lengthAlong" x-text="d"></option></template></select></label></div>\n'
  + '    <div class="row"><label>Joint (mm)<input type="number" step="0.5" min="0.5"'
  + ' :value="t.joint" @change="set(\'joint\', t.where, $event.target.value)"></label>\n'
  + '      <label>Grout<input type="color" :value="t.grout" @change="set(\'grout\', t.where,'
  + ' $event.target.value)"></label></div>\n'
  + '    <template x-for="s in t.surfaces" :key="s.id"><div class="surface"><div class="note"'
  + ' x-text="s.name + \' · cuts x \' + s.cuts.low[0] + \' / \' + s.cuts.high[0] + \', y \''
  + ' + s.cuts.low[1] + \' / \' + s.cuts.high[1]"></div>\n'
  + '      <div class="row"><label>x (mm)<input type="number" step="1" :value="s.from[0]"'
  + ' @change="set(\'x\', t.where + \':\' + s.id, $event.target.value)"></label>\n'
  + '        <label>y (mm)<input type="number" step="1" :value="s.from[1]"'
  + ' @change="set(\'y\', t.where + \':\' + s.id, $event.target.value)"></label></div></div>'
  + '</template>\n'
  + '  </div></section></template>\n'
  + '  <section x-show="tab === \'finish\' && rows" x-cloak>\n'
  + '    <p class="note" x-show="note" x-text="note"></p>\n'
  + '    <ul class="note" x-show="rows?.checks.length"><template x-for="c in rows?.checks || []"'
  + ' :key="c.name"><template x-for="t in c.items" :key="t"><li x-text="t"></li></template>'
  + '</template></ul>\n'
  + '    <div class="btns" x-show="changed"><button class="btn" @click="exportFiles()">Export'
  + '</button><button class="btn ghost" @click="reset()">Back to the files</button></div>\n'
  + '  </section>\n'
  + '</div>');

/** a room's finish while the page is open (none kept in the browser) */
const CHOICES = new Map<string, Choice>();

/** a room's files from the repo: its scene, its cabinets when it places them */
async function readFiles(id: string): Promise<RoomFiles> {
  const folder = new URL('../../data/room/', import.meta.url);
  const scene = await rooms.read(new URL(`${id}.scene.json`, folder));
  if (!scene.cabinets) return { scene };
  return { scene, cabinets: await cabinets.read(new URL(`${id}.cabinets.json`, folder)) };
}

/** a layout's choice changed: a field, or a surface's start; the file's value: not chosen */
function tilesChosen(chosen: TilesChoice, tiling: Tiling, field: string, surface: string,
  value: string): TilesChoice {
  if (surface) {
    const own = tiling.starts.find(start => start.surface === surface)?.from ?? [0, 0];
    const was = chosen.starts?.[surface] ?? own;
    const at: Vec2 = field === 'x' ? [Math.round(Number(value)), was[1]]
      : [was[0], Math.round(Number(value))];
    const starts = { ...chosen.starts, [surface]: at };
    const kept = Object.fromEntries(Object.entries(starts).filter(([id, start]) => {
      const file = tiling.starts.find(each => each.surface === id)?.from;
      return !file || file[0] !== start[0] || file[1] !== start[1];
    }));
    const { starts: _, ...rest } = chosen;
    return Object.keys(kept).length ? { ...rest, starts: kept } : rest;
  }
  const without = (key: keyof TilesChoice): TilesChoice =>
    Object.fromEntries(Object.entries(chosen).filter(([each]) => each !== key));
  if (field === 'product') {
    return value === tiling.product ? without('product') : { ...chosen, product: value };
  }
  if (field === 'pattern') {
    const pattern = roomTiles.patterns().find(each => each === value);
    return !pattern || pattern === tiling.pattern ? without('pattern') : { ...chosen, pattern };
  }
  if (field === 'lengthAlong') {
    const along = DIRECTIONS.find(each => each === value);
    return !along || along === tiling.lengthAlong ? without('lengthAlong')
      : { ...chosen, lengthAlong: along };
  }
  if (field === 'joint') {
    const joint = Number(value);
    return joint === tiling.joint ? without('joint') : { ...chosen, joint };
  }
  if (field === 'grout') {
    return value === tiling.grout ? without('grout') : { ...chosen, grout: value };
  }
  return chosen;
}

/** the panel's part: the room open, its files, its rows, what it says, changed */
function finishPanel(host: FinishHost): AlpineComponent<{
  id: string;
  files: RoomFiles | undefined;
  rows: FinishRows | undefined;
  note: string;
  changed: boolean;
  open(id: string): Promise<void>;
  draw(): void;
  set(field: string, from: string, value: string): Promise<void>;
  apply(choice: Choice): Promise<void>;
  reset(): Promise<void>;
  exportFiles(): void;
}> {
  return {
    id: '',
    files: undefined,
    rows: undefined,
    note: '',
    changed: false,
    /** the room's files from the repo, its finish as left */
    async open(id) {
      if (this.id === id) return;
      this.id = id;
      this.rows = undefined;
      this.files = undefined;
      this.note = '';
      this.changed = CHOICES.has(id);
      let files: RoomFiles | undefined;
      try {
        files = await readFiles(id);
      } catch {
        files = undefined;
      }
      if (this.id !== id) return;
      this.files = files;
      this.draw();
    },
    draw() {
      const catalog = host.catalog();
      const rows = this.files && catalog ? panelOf(this.files, CHOICES.get(this.id) ?? {},
        catalog, host.laid(this.id)) : undefined;
      this.rows = rows && (rows.metal !== undefined || rows.tiles.length) ? rows : undefined;
    },
    /** a change: the metal; a board (from: the file's board); a layout's tiles (from: floor or
        walls): product, pattern, lengthAlong, joint, grout; a surface's start (from: floor:id or
        walls:id): x, y */
    async set(field, from, value) {
      const files = this.files;
      if (!files) return;
      let choice: Choice = { ...CHOICES.get(this.id) };
      if (field === 'metal') {
        const { metal: _, ...rest } = choice;
        choice = value === files.scene.metal ? rest : { ...choice, metal: value };
      } else if (field === 'board' && from) {
        const boards = Object.fromEntries(Object.entries({ ...choice.boards, [from]: value })
          .filter(([board, by]) => board !== by));
        const { boards: _, ...rest } = choice;
        choice = Object.keys(boards).length ? { ...rest, boards } : rest;
      } else if (from) {
        const [where, surface = ''] = from.split(':');
        if (where !== 'floor' && where !== 'walls') return;
        const tiling = files.scene.tiles?.[where];
        if (!tiling) return;
        const tiles = tilesChosen(choice[where] ?? {}, tiling, field, surface, value);
        const { [where]: _, ...rest } = choice;
        choice = Object.keys(tiles).length ? { ...rest, [where]: tiles } : rest;
      }
      await this.apply(choice);
    },
    /** the choice shown (none: the repo's files) */
    async apply(choice) {
      const catalog = host.catalog();
      if (!this.files || !catalog) return;
      const empty = !Object.keys(choice).length;
      const said = await host.show(this.id, empty ? undefined
        : finishes.finish(this.files, choice, catalog));
      if (said) {
        this.note = said;
        return;
      }
      if (empty) CHOICES.delete(this.id);
      else CHOICES.set(this.id, choice);
      this.changed = !empty;
      this.note = '';
      this.draw();
    },
    async reset() {
      await this.apply({});
    },
    exportFiles() {
      const catalog = host.catalog();
      if (!this.files || !catalog) return;
      const out = finishes.exports(this.id, this.files,
        finishes.finish(this.files, CHOICES.get(this.id) ?? {}, catalog));
      for (const each of out) ui.download(each.text, 'application/json', each.file);
      this.note = out.length ? `Downloaded: ${out.map(each => each.file).join(', ')}`
        + ' (put in data/room/ with git).' : 'Nothing changed.';
    }
  };
}
ui.component('finishPanel', finishPanel);

export const finishPanels: FinishPanel = { panelOf };
