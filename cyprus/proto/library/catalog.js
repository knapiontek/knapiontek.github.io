// @ts-check
// library/catalog.js: the catalog (types.js: Catalog) from the library's JSON files, next to this one: the products by group, the
// materials, the shops, the textures read by key when asked. The only code that knows the library's files (read by core/tools.js readFormat).
// @diagram library/: the outside world: products as sold, materials, shops
// @diagram library/catalog.json: the product groups, in order
// @diagram library/materials.json: how a material looks in 3D and in 2D
// @diagram library/shops.json: the shops and workshops
// @diagram library/products/*.json: one file per product group, its products by key
// @diagram library/textures/*.json: one image per file, named by its product's decor

import { frozen, readFormat } from '../core/tools.js';

/** @typedef {import('../types.js').OpenCatalog} OpenCatalog */
/** @typedef {import('../types.js').Product} Product */
/** @typedef {import('../types.js').Texture} Texture */
/** @typedef {import('../types.js').Material} Material */
/** @typedef {import('../types.js').Shop} Shop */

const VERSION = 1;   // of every library format: catalog, products, materials, shops, texture

/**
 * A file of the library, its format and version checked.
 * @param {string} path  from this folder
 * @param {string} format
 * @returns {Promise<any>}
 */
async function read(path, format) {
  return readFormat(new URL(path, import.meta.url), format, VERSION, `library: ${path}`);
}

/** @param {string} what @param {Record<string, any>} map @param {string} key */
function get(what, map, key) {
  if (!Object.hasOwn(map, key)) throw new Error(`library: no ${what} ${key}`);
  return map[key];
}

/** @type {OpenCatalog} */
export async function openCatalog() {
  /* the files, each as it is written: catalog.json lists the groups, a group's file its products by key */
  /** @type {{ groups: string[] }} */
  const index = await read('catalog.json', 'catalog');
  /** @type {[{ materials: Record<string, Material> }, { shops: Record<string, Shop> }, ...{ products: Record<string, object> }[]]} */
  const [materials, shops, ...lists] = await Promise.all([read('materials.json', 'materials'), read('shops.json', 'shops'),
    ...index.groups.map(g => read(`products/${g}.json`, 'products'))]);

  /* every product with its group in it, by key; a key in two groups is an error; an option has its own value (its key) */
  /** @type {Record<string, Product>} */
  const products = {};
  /** @type {Record<string, string[]>} */
  const keys = {};
  index.groups.forEach((group, i) => {
    keys[group] = Object.keys(lists[i].products);
    for (const key of keys[group]) {
      if (products[key]) throw new Error(`library: product ${key} in ${products[key].group} and in ${group}`);
      products[key] = frozen(/** @type {Product} */ ({ ...lists[i].products[key], group }));
      for (const [field, options] of Object.entries(products[key].options || {})) for (const [value, o] of Object.entries(options))
        if (String(o[field]) !== value) throw new Error(`library: product ${key}: option ${field} ${value} has ${field} ${o[field]}`);
    }
  });
  frozen(materials); frozen(shops); frozen(keys);

  /** @type {Map<string, Promise<Texture>>} */
  const textures = new Map();

  return Object.freeze({
    groups: frozen([...index.groups]),
    products: (/** @type {string} */ group) => get('group', keys, group),
    product: (/** @type {string} */ key, /** @type {Record<string, string> | undefined} */ chosen) => {
      const p = get('product', products, key);
      if (!chosen) return p;
      /* the product with each option chosen: its fields over the product's */
      const own = Object.entries(chosen).map(([field, value]) => get(`option ${field} of ${key}:`, p.options?.[field] || {}, value));
      return frozen(Object.assign({}, p, ...own));
    },
    materials: () => Object.keys(materials.materials),
    material: (/** @type {string} */ key) => get('material', materials.materials, key),
    texture: (/** @type {string} */ key) => {
      if (!textures.has(key)) textures.set(key, read(`textures/${key}.json`, 'texture').then(frozen));
      return /** @type {Promise<Texture>} */ (textures.get(key));
    },
    shop: (/** @type {string} */ key) => get('shop', shops.shops, key)
  });
}
