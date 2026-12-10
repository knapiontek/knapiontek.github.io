# Products: how they are fitted

Rules for the fitter, in words. No numbers: a product's sizes are in library/products/, its place in the room's `<room>.scene.json`, its cut-outs and holes in the cabinets file's settings. Drawn by library/shapes.js.

## 1. A product and its place

- **A product is bought** (shop, maker's sizes, link); nothing of it is made on site. A product no maker sells in the size and metal needed is **made to measure** (`madeToMeasure`): its sizes the design's, its price a quote to get. The design places it: its front (N, S, E, W), its offset from the room's zero and, where the maker allows, its length, height or depth.
- **On a tiled wall or floor** a product stands on its face: the tiles have no thickness (doc/tiles.md).
- **What the owner builds round a product** (a casing of plasterboard round a riser or a WC's frame) is one solid with its openings (a niche, a hatch) cut out of it, tiled outside.
- **Layers:** the fittings and the ceramics (Sanitary), what a casing hides (Installations: the riser, the WC's frame, its cistern), the lamps and their light (Lights). Pipes in walls are the installer's, not the design's.

## 2. One metal for a room

- Every metal part of a room is in one metal (its finish): handles, taps, a shower's profiles and set, a radiator's rails, the lamps' rings.
- A product sold in a colour of metal (a tap, a radiator, a handle) is bought in the room's metal: a product sold in several metals has them as its options, and the room chooses the room's one (`chosen`). A product without the room's metal is reported: another is to choose.

## 3. The kitchen

- **The sink and the hob** stand in the worktop's cut-outs over their carcasses (doc/cabinets.md), the sink's tap behind the sink.
- **Built-in appliances** (an oven, a microwave) stand in their carcass's place, without a front; **a fridge, a freezer, a dishwasher** carry the cabinet's front on their door; a dishwasher has no carcass.
- **The hood** hangs over the hob, in its group's run.
- An appliance that needs air (an oven, a fridge, a freezer) has a grille in the plinth under it.

## 4. The bathrooms

- **The basin** stands on the vanity's top (doc/cabinets.md): tap and waste through the top's round holes; a space-saving siphon, so the drawer under it passes.
- **The mirror** (with its light) hangs on the tiles over the basin.
- **The WC:** a wall-hung bowl on a concealed frame; the frame stands in the casing, its flush plate in the casing's face; an inspection hatch in the casing reaches the cistern and the riser. The outlet runs from the bowl to the riser inside the casing.
- **The shower:** a linear drain at the shower's floor; a concealed thermostatic set with a rain head on the wall; a glass screen with a door (a walk-in), or a corner cabin; the door opens out of the shower.
- **The bath:** free-standing, its floor-standing tap beside it, its click waste in the floor.
- **The radiator:** a ladder on the tiles, its valves at the bottom.
- **A wall cabinet** hangs on the tiles where the scene puts it.

## 5. The lamps

- **Pendants** hang over a group (the kitchen's island), in a row, at the height the scene gives their bottom.
- **Downlights** sit in the ceiling: over a group, between its axes, or where the scene puts them (a bathroom). The ceiling is the room's lowest flat one; on Upper the roof's underside closes the room above it.
- By night the lamps light the room; with the layer Lights off, they and their light are off.

## 6. Buying

- The Documents list every product with its quantity, its price and its link; a price not found yet is "to check", a product not chosen yet "to choose". An example price names its shop and the date it was found.
