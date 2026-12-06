# library

The outside world, once for the whole house: products as sold and as their makers size them, how materials look, shops.
It imports nothing from the project.

| File / folder | What |
|---|---|
| `catalog.js` | the catalog from the JSON files: products (with an option chosen), materials, textures, shops |
| `shapes.js` | a product as parts to draw (a node's: `shapeOfNode`, the one rule the views draw by), and its maker's rules a room asks for (hinge heights, runners, drawer systems, cut-outs, traps) |
| `catalog.json` | the product groups, in order |
| `products/` | one file per group (appliances, boards, building, fasteners, hardware, sanitary, services, tiles) |
| `materials.json` | how a material looks in 3D and in 2D |
| `textures/` | a decor's or a tile's images, read when asked |
| `shops.json` | the shops and workshops |

A product holds what is technical: name, maker, spec, sizes, the maker's rules, the source of each, links; and its price as
last checked (`price`, `priced` YYYY-MM, `shop`). No notes. Made to measure: `madeToMeasure`, its price a quote to get. Not
checked yet against its maker: `unconfirmed` (what), checked before it is bought.
