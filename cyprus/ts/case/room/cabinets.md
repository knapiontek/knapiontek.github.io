# room/cabinets: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
assemble stands for cabinetsOf; its views for what the callers read of its result: the layout
(app/cabinet.js:190), the tree (room/assembly.js:230), the pieces, fronts and counts
(room/docs.js:119), the problems (room/assembly.js:229, app/cabinet.js:133).

## cabinets.vocabulary

- `app/cabinet.js:21` `const { types: TYPES, tags: TAGS, fronts: FRONTS, sides: SIDES, hingeSides: HINGE_SIDES } = VOCABULARY;`

## cabinets.read

- `room/assembly.js:169` `return scene.cabinets ? { scene, cabinets: draft.cabinets ?? await readCabinets(id) } : { scene };`
- `app/cabinet.js:321` `try { file = await readCabinets(id); } catch (e) { this.loading = ''; this.say(String(e), true); return; }`

## cabinets.stringify

- `room/finish.js:118` `if (files.cabinets && finished.cabinets && cabinetsText(finished.cabinets) !== cabinetsText(files.cabinets)) o`
- `app/cabinet.js:405` `download(cabinetsText(this.design.file), 'application/json', name);`

## cabinets.assemble

- `room/assembly.js:227` `const built = cabinetsOf(files.cabinets, catalog);`
- `app/cabinet.js:132` `const built = cabinetsOf(t.file, catalog);`

## cabinets.check

- `app/docs.js:57` `{ name: 'Cabinets: what is wrong in their files', about: 'A fault in a component of a cabinets file: built without it (skipped) or as it could be.', items: problems.map(p => `${p.room}: ${p.text}${p.skipped ? ' (skipped)' : ''}`) }])] });`

## cabinets.placeLabel

- `app/cabinet.js:214` `const parts = [placeLabel(Number(d.g), Number(d.c), Number(d.s)), d.k, [d.type || '', ...(d.tags ? d.tags.spli`

## Not as in the prototype, on purpose

- The check of the cabinets' files: here, beside what finds the problems (assemble); the
  prototype writes it in the view (app/docs.js:57).
- A piece of board is one board of the tree, once (its name the cut list's): a shaker front
  one board, a worktop one board with its cut-outs; its board draws it (library/shapes: board,
  by Board.solids), the prototype's cabinets as five boards (room/cabinets.js:657) and as boxes
  round the cut-outs (room/cabinets.js:733).
- An inset front (tag inset, a drawer's): in its carcass's opening, 2 short all round, its
  box against it; the prototype's fronts lie over their modules only.
- A tag answers one question (its front, what is behind it, its appliance, its top, the
  worktop), at most one tag each, and says what it needs; the prototype lists pairs of tags
  that exclude each other (room/cabinets.js:62).
- One box of board: a board drawer's and those behind a door, each filling its place (a lift
  under and over it); the prototype makes two, each with its sides' height set
  (room/cabinets.js:578, :610).
