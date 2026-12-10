# Tiles: how they are laid

Rules for the tiler, in words. A tile 8 mm on 4 mm of glue: 12 mm everywhere (a floor's: its floor's finish, `floorFinish` in the house, the inner doors standing on it; a wall's: the scene's). The tile's size and
joint are the library product's; the layout is the room's scene; the counts are in Documents. One mechanism (room/tiles.js)
for a room's floor, its walls and what is built before them.

## 1. The tile and its layout

- **A tile is a shop's product**: its picture, size and grout one whole, its link to that very product. A page chooses a product, never its parts.
- **A room has two layouts**, its floor's and its walls'. Each: the product, its size, the direction (the tiles' length along x or y; on a wall: along it or up), the pattern (`grid`, or rows overlapped by `half`, `third`, `quarter` of a tile), the grout's colour, the origin.
- **The origin** is a point the joints go through (the floor's [x, y], the walls' [x, y, h], in the room). Nothing moves it.

## 2. On a wall

- The tiles with their glue are a layer on the wall: from the blocks to the tiles' face, closed round its outline and every opening.
- **Corners:** inside, the wall along x runs into the corner, the one along y stops at its face; outside, the tiles run past the corner by the layer's depth.
- **Under the roof** the tiles go no higher than what they lie on: on a wall along y they follow the slope; on a wall along x (a knee wall) they end level with its top, in whole mm, down. Under a flat ceiling they stop at it.
- The first row stands on the floor's tiles, a joint over them.
- What hangs on a tiled wall (a mirror, a radiator, a cabinet) is placed on the tiles' face.

## 3. On a floor

- One layer over the room's floor and its doorways, round what stands on it and what is set into it (a linear drain).
- **At a door** the tiles end on the door's line: where its leaf (a glazed door: its frame) stands, as the house draws it. An expansion joint there; the two rooms' floors meet on it. A door is flush with one face of its wall, so this is not the wall's middle. The house gives each room its doorways (from its wall's face to the door's line).

## 4. A casing and a shower

- **A casing** (plasterboard round a riser, a WC's frame) is tiled on its faces, its top (over its sides' tiles) and a niche's reveals, floor and top. Against a knee wall it stands a tile lower, so its top's tiles end level with the wall's.
- **A shower** takes the room's tiles; its floor falls to its drain, the grate in the tiles' face.

## 5. Counting and buying

- For each layout: the area, the tiles, whole and cut. Bought: the area with the reserve for cuts (priced per m²), listed in Documents with the product's link and price.
- **Drawn** as one layer per surface, the joints a texture from the same origin and pattern as the count.
