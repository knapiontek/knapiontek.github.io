# app/cabinet: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The screen (the piece cabinet, the part cabinetDesign) runs in the browser only: here its lines.

## cabinetTables.empty

- `app/cabinet.js:45` `export const EMPTY = {`
- `app/cabinet.js:285` `<template x-for="(r, i) in notes" :key="r.id"><tr data-row :class="EMPTY.notes(r) ? 'empty' : ''">`

## cabinetTables.rowsOf

- `app/cabinet.js:54` `export function rowsOf(file) {`
- `app/cabinet.js:346` `Object.assign(this, rowsOf(f));`

## cabinetTables.fileOf

- `app/cabinet.js:85` `export function fileOf(base, rows) {`
- `app/cabinet.js:129` `const t = fileOf(base, rows);`

## cabinetTables.designOf

- `app/cabinet.js:128` `export function designOf(base, rows, catalog) {`
- `app/cabinet.js:340` `redraw() { const catalog = host.catalog(); if (this.base && catalog) this.design = designOf(this.base, { gro`

## cabinetTables.elevationOf

- `app/cabinet.js:189` `export function elevationOf(built, file, catalog) {`
- `app/cabinet.js:135` `svg = elevationOf(built, t.file, catalog);`

## cabinetTables.describe

- `app/cabinet.js:213` `export function describe(d) {`
- `app/cabinet.js:393` `this.tip = { show: true, x: e.clientX - r.left + 15, y: e.clientY - r.top - 35, text: describe({ ...g.data`

## cabinetTables.materialsOf

- `app/cabinet.js:226` `export function materialsOf(file, catalog) {`
- `app/cabinet.js:345` `this.materials = catalog ? materialsOf(f, catalog) : [];`

## The screen

- `app/cabinet.js:248` `part('cabinet', ...)`: the same piece, its tables, its drawing, its picker.
- `app/cabinet.js:303` `component('cabinetDesign', (/** @type {Host} */ host) => ({`

## Not as in the prototype, on purpose

- The heights off a line (Design.lines; doc/cabinets.md, 9): the user's rule, not the
  prototype's; said under the tables, never in Documents, Test.
- A component's row moved up or down by its arrows: the prototype had none.
- The issues: one table right under the tables edited, always there (empty: nothing to say),
  an issue a row (where: its place, or the table of a row it cannot read; what it is; a list
  in it an item a line); the
  prototype's a list of text under the notes.

- A row: its cells typed per table (GroupRow, ColumnRow, ComponentRow, NoteRow); the
  prototype's any record.
- The cabinets under the room's ceiling (room/cabinets: assemble asks it): the host gives the
  room's ceiling's height with the room.
- A group's offset: its carcasses' back from the wall (the file v2's backFromWall).
- A decor's colour in the drawing: the library's look (library/catalog: Look, its colour).
- The tables watched each, deep (Alpine): a cell changed, the empty row kept and the drawing
  redrawn; the prototype watched them all joined, by a function.
- Export: the file to put in data/room/; the prototype's room/.
