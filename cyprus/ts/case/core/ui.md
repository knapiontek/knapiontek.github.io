# core/ui: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
core/ui is the browser's (Alpine, the DOM, localStorage): its use cases are the page's, seen in
the browser with the app (its port); its pieces of HTML checked against the prototype's (the
same text, a layer row's key named key).

## ui.page, ui.component, ui.part

- `core/ui.js:52` `export function page(name, spec) {`
- `app/app.js:67` `page('sketch', {`
- `core/ui.js:49` `export const component = (name, make) => { COMPONENTS[name] = make; };`
- `app/docs.js:154` `component('sheetView', sheetView);`
- `core/ui.js:315` `export const part = (name, html) => { PARTS[name] = html; };`
- `app/docs.js:143` `part('docs', `<div id="documents" aria-label="Documents" x-show="mode === 'documents'" x-cloak><template x-if="doc`

## ui.sunStore

- `core/ui.js:164` `export const sunStore = start => store('cyprus-sun', () => ({ ...start }), s => [s.az, s.el, s.k`
- `app/app.js:215` `const sun = sunStore(view.sun);   // app.json's, or the one stored over it`

## ui.setColumns, ui.download

- `core/ui.js:213` `export function setColumns(table, cols, room) {`
- `app/docs.js:172` `if (sheet?.rows && room > 0) setColumns(table, sheet.cols.map(c => (c.fix || c.share ? c : { share: c.widt`
- `core/ui.js:309` `export function download(text, type, file) {`
- `app/cabinet.js:405` `download(cabinetsText(this.design.file), 'application/json', name);`

## ui.words, ui.fmt

- `core/ui.js:9` `export const words = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();`
- `app/cabinet.js:375` `if (mode === 'type') return TYPES.map(t => ({ key: t, name: words(t), on: r.type === t, pick: () => { self.`
- `core/tools.js:8` `export const fmt = (v, d) => v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });`

## Not as in the prototype, on purpose

- A stored state checked by a type guard (valid: value is State), the prototype's a test of
  any; none: undefined, the prototype's null (navOpen, float, the theme).
- fmt here, the prototype's in core/tools (gone: its other pieces are core/json's).
- A layer row's key named key, the prototype's k.
