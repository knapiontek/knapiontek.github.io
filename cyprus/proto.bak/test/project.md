# test

One test per module, at the module's own path (`test/room/cabinets.js` tests `room/cabinets.js`), by use cases: the API as the
project uses it, on data of its own and on the project's. `uses.js` counts each export called; one none calls fails.

- **In the browser** (the truth): `http://localhost:8080/test/`, every test in a worker of its own, OK or what failed.
- **In Node** (quicker, while working): a test's default export takes `check(what, ok)`. The page's `fetch` of `file:` URLs and three.js from its CDN need stand-ins: three.js from npm (`npm i --prefix /tmp/three three@0.187.0`), a resolve hook mapping `https://cdn.jsdelivr.net/npm/three@0.187.0/+esm` and its `examples/jsm/…` to it, and `fetch` reading `file:` URLs from the disk.
- **The whole output** (rule 20): `node test/snapshot.mjs before.json` before a change, `node test/snapshot.mjs after.json` after it, `node test/snapshot.mjs before.json after.json`: the paths that differ, or "the same".
- **The kitchen's pieces** (`room/cabinets.js`, `room/assembly.js`): every board, front and worktop to the millimetre, every hole; a change to one is deliberate and stated with the test.
- **Accepted, shown** (a room's Documents, Test; the test expects exactly them): two plinths crossing in a corner (cut on site); the kitchen's K13 loose shelf at its hinge post.
