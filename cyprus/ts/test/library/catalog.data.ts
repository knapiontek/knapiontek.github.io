// ts/test/library/catalog.data.ts: the check of the library's data (data/library), whole.
// The catalog opened on the files as they are: every product made with each of its options,
// every material, every image read, each into its type, a fault said where it is; and every
// image shown by a product or a material.
// Run: npx tsx ts/test/library/catalog.data.ts > ts/test/library/catalog.data.out

/// <reference types="node" />
import { readdir, readFile } from 'node:fs/promises';
import { catalogs } from '../../src/library/catalog';
import { show, story } from '../../show';

console.log('data/library, read by library/catalog');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  try {
    return new Response(await readFile(url));
  } catch {
    return new Response(undefined, { status: 404 });
  }
}
globalThis.fetch = fromDisk;

const LIBRARY = new URL('../../../data/library/', import.meta.url);
const groupFiles = await readdir(new URL('products/', LIBRARY));
const imageFiles = await readdir(new URL('textures/', LIBRARY));
const groups = groupFiles.map(file => file.replace(/\.json$/, '')).sort();
const images = imageFiles.map(file => file.replace(/\.json$/, '')).sort();

/* the files into their types: a fault throws here, saying where */
const catalog = await catalogs.open(LIBRARY);
const products = groups.flatMap(group => catalog.productKeys(group));
const materials = catalog.materialKeys();
const shown = new Set<string>();
for (const key of ['boards', 'tiles'].flatMap(group => catalog.productKeys(group))) {
  const look = catalog.product(key).look;
  if (look?.finish === 'decor' || look?.finish === 'tile') shown.add(look.texture);
}
for (const key of materials) {
  const material = catalog.material(key);
  if (material.wood !== undefined) shown.add(material.wood.decor);
  if (material.image !== undefined) shown.add(material.image.key);
}
const read = await Promise.all(images.map(key => catalog.texture(key)));

story('The files, each into its type', () => {
  show('groups of products', groups.length, 8);
  show('products, each with each of its options', products.length, 108);
  show('materials', materials.length, 61);
  show('images', read.length, 8);
});

story('Every image, shown by something', () => {
  show('every image, shown by a product or a material',
    images.filter(key => !shown.has(key)), []);
});
