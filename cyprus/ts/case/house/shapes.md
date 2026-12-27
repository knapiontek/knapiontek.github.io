# house/shapes: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
doorLine stands for the door line the prototype's drawing leaves on an opening's node.

## houseShapes.doorLine

- `house/shapes.js:161` `o.node.doorLine = plane.at((D.depth[0] + D.depth[1]) / 2);   // its door line: where its leaf stands (its midd`
- `house/shapes.js:190` `n.doorLine = plane.at(F.depth / 2);   // its door line: where its frame stands (its middle), across the wall`
- `house/shapes.js:226` `o.node.doorLine = middle;   // its door line: where its leaf stands (its middle), across the wall; the rooms o`

## Not as in the prototype, on purpose

- One rule, asked: not a field the drawing leaves on the node for the room to read. A gate is no
  passage (the prototype's type has no passage), nor a window.
- A glazed door's plane: on its own wall (the element it is an opening of), not the host found
  by meeting (house/shapes.js:139).
