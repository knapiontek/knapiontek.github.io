// @ts-check
// library/catalog.js: the catalog (types.js: Catalog) from the library's JSON files, next to this one: the products by group, the
// materials, the shops, the textures read by key when asked. The only code that knows the library's files (read by core/tools.js readFormat).

import { readFormat } from '../core/tools.js';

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

/** @param {any} data @returns {any} the data, frozen through: nothing changes it */
function frozen(data) {
  if (data && typeof data === 'object' && !Object.isFrozen(data)) { Object.values(data).forEach(frozen); Object.freeze(data); }
  return data;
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
  /** @type {[{ materials: Record<string, Material> }, { shops: Record<string, Shop> }, ...{ products: Record<string, { family?: string }>, families?: Record<string, object> }[]]} */
  const [materials, shops, ...lists] = await Promise.all([read('materials.json', 'materials'), read('shops.json', 'shops'),
    ...index.groups.map(g => read(`products/${g}.json`, 'products'))]);

  /* every product with its group in it, by key; a key in two groups is an error. A product of a family has what its family's
     members share (its file's families: a shape, a size, a shop), its own fields over them (a colour, a price) */
  /** @type {Record<string, Product>} */
  const products = {};
  /** @type {Record<string, string[]>} */
  const keys = {};
  index.groups.forEach((group, i) => {
    const { products: own, families = {} } = lists[i];
    keys[group] = Object.keys(own);
    for (const key of keys[group]) {
      if (products[key]) throw new Error(`library: product ${key} in ${products[key].group} and in ${group}`);
      const family = own[key].family, shared = family && Object.hasOwn(families, family) ? families[family] : {};
      products[key] = frozen(/** @type {Product} */ ({ ...shared, ...own[key], group }));
    }
    for (const f of Object.keys(families)) if (!keys[group].some(k => own[k].family === f)) throw new Error(`library: products/${group}.json: family ${f} has no product`);
  });
  frozen(materials); frozen(shops); frozen(keys);

  /** @type {Map<string, Promise<Texture>>} */
  const textures = new Map();

  return Object.freeze({
    groups: frozen([...index.groups]),
    products: (/** @type {string} */ group) => get('group', keys, group),
    product: (/** @type {string} */ key) => get('product', products, key),
    variants: (/** @type {string} */ key) => {
      const family = get('product', products, key).family;
      return family ? Object.keys(products).filter(k => products[k].family === family) : [key];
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
