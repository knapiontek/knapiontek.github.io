# core/sheet: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## sheets.letter

- `core/sheet.js:31` `export const letter = i => (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26)`

## sheets.shown

- `core/sheet.js:80` `export const shown = (v, digits, pct, locale = 'en-GB') => (!Number.isFinite(v) ? '–' : pct ? Math.round(v * 1`

## Not as in the prototype, on purpose

- A cell counted carries its value and its formula, both from the module that makes the sheet:
  no evaluator (core/sheet.js:55), no parser of formulas; the XLSX writes the formula with its
  value (core/sheet.js:93 worksheet: the app's, app/docs).
- No number to change on the page: the workbook's (the screen read only).
- The sheet's types here (Column, Cell, Row, Sheet, Book), the layers' lowest: room/docs and
  house/docs make sheets, app/docs shows and writes them.
