# room

What stands in the rooms. A room's things know nothing of the house; its scene says where they stand. The rules in words:
`doc/cabinets.md`, `doc/products.md`, `doc/tiles.md`.

| File | What |
|---|---|
| `<room>.scene.json` | where things stand: cabinet groups, fixtures, built-ins, lamps, the room's metal, its tiles. No scene: an empty room |
| `<room>.cabinets.json` | the designer's cabinets for the maker: materials, settings, groups (columns), components, notes |
| `<room>.docs.json` | what a room's Documents say beyond the model: estimate items, cut-list blocks, notes |
| `assembly.js` | a room, given its node only (`assembleRoom`): its cabinets, fixtures, built-ins, lamps and tiles under its node; the room as assembled (its files, its cabinets built once). A room's files (`readFiles`: its scene; its cabinets file when the scene places cabinets), the scene's one reader; its check, no solid in another (`roomChecks`) |
| `cabinets.js` | the cabinets engine: the layout, the tree, the pieces to cut, the fronts, the counts, the faults; the one reader of a cabinets file (`readCabinets`), and its writer |
| `tiles.js` | the surfaces to tile (from what the house tells), the tiles laid on them, counted (`doc/tiles.md`) |
| `docs.js` | a room's Documents: Estimate, Cut list, Notes; from the room as assembled and its docs file (its one reader) |
| `finish.js` | a room's finish over its files: metal, boards, floor and wall tiles; its check; the floor's patterns; the files a finish changes (Export). Finish's one way into `room/` |

- **What the house tells a room** (`house/assembly.js`): its ceiling height, the roof's slopes over it, its walls (the sides of its floor) with their openings and their types, its doorways (to each door's line: where its floor's tiles end). The room guesses none of it.
- **Axes:** right-handed (`core/project.md`). A cabinets file gives x and h as the designer draws them and depths from the wall; per group: zero at the wall (an island: the back of its worktop), at its left end as one faces the fronts, on the floor, the cabinets before it at negative y. The scene's `offset` is that zero in the room, always the wall line; `front` its quarter turn (S 0, E 1, N 2, W 3). Heights from the floor: the tiles have no thickness (`doc/tiles.md`).
- **What a product's maker says** (a drawer's box, a hinge's drilling, a runner's lengths, a sink's cut-out) is the product's, in the library. A room's file picks the product and its option, the same way everywhere (`{product, chosen}`, types.js `ChosenProduct`): each of `settings.hardware` and `settings.appliances`, a scene's fixture; a group of carcasses of another depth its own runner (`groups[].carcass.runner`). The engine builds it as chosen and says when it does not fit; it chooses nothing.
- **The tree:** a group → what runs along it (worktop, panels, plasterboard, strips, plinth) → the carcasses → their modules and fronts. A group knows no other; where it meets one, its spaces stand in for it.
- **Beside the tree, never on it** (the tree is what is drawn): the pieces, the counts, the faults, the tiles laid, each room as assembled. The documents read those.
- **A piece** is a board to cut: its name as the maker reads it, its two sizes, its finished edges (where the room sees it), its holes (from the edges its maker names). Two holes in one place is a fault.
- **A fault** in the materials, settings or products throws: what the file's cabinets need is checked before the build (its settings past it: `CabinetComplete`); one in a component is reported, the component skipped.

## docs.json placeholders

Texts take values from the model, so a document never repeats a number: `{m:use}` a board's name and thickness, `{t:use}` its
thickness, `{d:use}` depth; `{s:path}` a cabinets setting; `{a:role.path}` an appliance, `{h:role.path}` a piece of hardware;
`{n:path}` a count, `{nodes:kind}` fittings placed; `{g:group.path}` a group, `{w:group.path}` its worktop; `{k:carcass.field}`;
`{i:place/what.field}` an item (`K25/cabinet#2`: the second from the bottom); `{v:path}` the file's values, `{p:item}` a price,
`{q:item}` a quantity, `{f:name}` a formula, `{note:id}` a note's number, `{block.total}` a cut-list block's sum;
`{=expression}` with `<placeholder>`s; `|%` a percentage. A quantity `=…` goes to the XLSX as a live formula.
