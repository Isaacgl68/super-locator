// API helpers shared by the admin and end user apps.
// These hit the backend (/super-api), proxied by Vite during development.
// Paths below are written for English data; other data languages have the same API under /super-api/<lang>.
import { DEFAULT_DATA_LANG, dataLang } from './dataLang.js';

const API = dataLang === DEFAULT_DATA_LANG ? '/super-api' : `/super-api/${dataLang}`;

/**
 * Internal helper to GET a JSON endpoint and unwrap { code, data } shape used by mocks.
 * Throws on HTTP errors and when code !== 0.
 * @param {string} url
 * @param {AbortSignal} [signal]
 */
async function getJSON(url, signal) {
  const res = await fetch(url, { method: 'GET', signal });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Request failed ${res.status} ${res.statusText}: ${text}`);
  }
  const body = await res.json();
  // Mocks return { code, data, message? }
  if (body && typeof body.code !== 'undefined') {
    if (body.code !== 0) {
      throw new Error(body.message || `API error (code ${body.code})`);
    }
    return body.data;
  }
  // In case the backend returns raw JSON without wrapper
  return body;
}

/**
 * List all retail chains (Target, Costco...) with their number of stores.
 * GET /super-api/chains
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string, sectorId: string|null, storeCount: number }[]>}
 */
export async function getChains(signal) {
  return getJSON(`${API}/chains`, signal);
}

/**
 * Retail sectors: the main kind of store a chain runs (supermarket, pharmacy...).
 * GET /super-api/metadata/retailSectors
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string }[]>}
 */
export async function getRetailSectors(signal) {
  return getJSON(`${API}/metadata/retailSectors`, signal);
}

/**
 * List all stores. sectorId = the store's own retail sector (null = inherits its chain's);
 * effectiveSectorId = its own, else its chain's.
 * GET /super-api/stores
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string, chainId: string|null, sectorId: string|null,
 *   effectiveSectorId: string|null, address1: string|null, address2: string|null, city: string|null }[]>}
 */
export async function getStores(signal) {
  return getJSON(`${API}/stores`, signal);
}

/** "?a=1&b=2" of the params that have a value ('' if none). */
const queryOf = (params) => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return search && `?${search}`;
};

/**
 * Retail sectors (store types) that have stores and whose name contains q (any case).
 * GET /super-api/metadata/retailSectors?withStores=true&q=
 * @returns same shape as getRetailSectors
 */
export async function searchRetailSectors({ q }, signal) {
  return getJSON(`${API}/metadata/retailSectors${queryOf({ withStores: true, q })}`, signal);
}

/**
 * Chains that have stores (of a sector, if given) and whose name contains q.
 * GET /super-api/chains?withStores=true&q=&sectorId=
 * @returns same shape as getChains
 */
export async function searchChains({ q, sectorId }, signal) {
  return getJSON(`${API}/chains${queryOf({ withStores: true, q, sectorId })}`, signal);
}

/**
 * Names of the cities with stores (of a sector and/or chain) that contain q.
 * GET /super-api/cities?q=&sectorId=&chainId=
 * @returns {Promise<string[]>}
 */
export async function searchCities({ q, sectorId, chainId }, signal) {
  return getJSON(`${API}/cities${queryOf({ q, sectorId, chainId })}`, signal);
}

/**
 * The stores of a (effective) sector, chain and/or city (its whole name); q = words of the store's name or address.
 * GET /super-api/stores?q=&sectorId=&chainId=&city=
 * @returns same shape as getStores
 */
export async function findStores({ q, sectorId, chainId, city }, signal) {
  return getJSON(`${API}/stores${queryOf({ q, sectorId, chainId, city })}`, signal);
}

/**
 * Fetch a store with all its floors and one floor's plan.
 * GET /super-api/stores/{storeId}[?floorId=]
 * @param {string|number} storeId
 * @param {string|number|null} [floorId] the floor to load; omitted/null = the store's first floor
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ store: any, floors: { id: string, storeId: string, name: string, width: number,
 *   height: number }[], floor: any, planItems: any[], catalog: { categories: any[], products: any[] } }>} floors in
 *   display order; catalog = the categories and products in the plan items' partitions, with the categories above them
 */
export async function getStore(storeId, floorId, signal) {
  if (storeId === undefined || storeId === null || `${storeId}`.trim() === '') {
    throw new Error('storeId is required');
  }
  const safeId = encodeURIComponent(String(storeId));
  const query = floorId === undefined || floorId === null ? '' : `?floorId=${encodeURIComponent(String(floorId))}`;
  return getJSON(`${API}/stores/${safeId}${query}`, signal);
}

/**
 * Fetch floor item types metadata.
 * GET /super-api/metadata/floorItemTypes
 * @param {AbortSignal} [signal]
 * @returns {Promise<any[]>}
 */
export async function getFloorItemTypes(signal) {
  return getJSON(`${API}/metadata/floorItemTypes`, signal);
}

/**
 * Send a JSON body (PUT/POST/PATCH) and return the parsed response.
 * Throws with the server's message on HTTP errors.
 */
async function sendJSON(method, url, payload, signal) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.message || `Request failed ${res.status} ${res.statusText}`);
  }
  return body;
}

/**
 * Save a whole floor plan: the floor's name/size plus its complete plan item
 * list (items with an id are updated, without are created, missing ones deleted).
 * PUT /super-api/admin/floors/{floorId}/plan
 * @returns {Promise<{ floor: any, planItems: any[] }>} planItems in the order sent
 */
export async function saveFloorPlan(floorId, { name, width, height, planItems }, signal) {
  const safeId = encodeURIComponent(String(floorId));
  return sendJSON('PUT', `${API}/admin/floors/${safeId}/plan`, { name, width, height, planItems }, signal);
}

/**
 * DELETE a resource (the server answers 204 No Content).
 * Throws with the server's message on HTTP errors.
 */
async function deleteJSON(url, signal) {
  const res = await fetch(url, { method: 'DELETE', signal });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `Request failed ${res.status} ${res.statusText}`);
  }
}

/**
 * Create a chain; the server gives it a UUID.
 * POST /super-api/admin/chains
 * @param {{ name: string, sectorId: string|null }} chain
 * @returns {Promise<{ id: string, name: string, sectorId: string|null, storeCount: number }>}
 */
export async function createChain({ name, sectorId }, signal) {
  return sendJSON('POST', `${API}/admin/chains`, { name, sectorId }, signal);
}

/**
 * Change a chain's name and/or sector.
 * PATCH /super-api/admin/chains/{chainId}
 */
export async function updateChain(chainId, { name, sectorId }, signal) {
  const safeId = encodeURIComponent(String(chainId));
  return sendJSON('PATCH', `${API}/admin/chains/${safeId}`, { name, sectorId }, signal);
}

/**
 * Delete a chain; its stores are kept, without a chain.
 * DELETE /super-api/admin/chains/{chainId}
 */
export async function deleteChain(chainId, signal) {
  const safeId = encodeURIComponent(String(chainId));
  return deleteJSON(`${API}/admin/chains/${safeId}`, signal);
}

/**
 * Create a store; the server gives it an id. sectorId null = inherit the chain's.
 * POST /super-api/admin/stores
 * @param {{ name: string, chainId: string|null, sectorId: string|null,
 *   address1: string|null, address2: string|null, city: string|null }} store
 */
export async function createStore(store, signal) {
  return sendJSON('POST', `${API}/admin/stores`, store, signal);
}

/**
 * Change any of a store's fields (same fields as createStore).
 * PATCH /super-api/admin/stores/{storeId}
 */
export async function updateStore(storeId, patch, signal) {
  const safeId = encodeURIComponent(String(storeId));
  return sendJSON('PATCH', `${API}/admin/stores/${safeId}`, patch, signal);
}

/**
 * Delete a store with its floors and their plan items (items placed there become unplaced).
 * DELETE /super-api/admin/stores/{storeId}
 */
export async function deleteStore(storeId, signal) {
  const safeId = encodeURIComponent(String(storeId));
  return deleteJSON(`${API}/admin/stores/${safeId}`, signal);
}

/**
 * Item categories of one retail sector (each sector has its own tree), flat:
 * sub-categories point at their parent with parentId (null = top level).
 * GET /super-api/categories?sectorId=
 * @param {string} sectorId
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string, sectorId: string, parentId: string|null, childCount: number,
 *   productCount: number }[]>} productCount = products directly in the category
 */
export async function getCategories(sectorId, signal) {
  return getJSON(`${API}/categories?sectorId=${encodeURIComponent(sectorId)}`, signal);
}

/**
 * The products directly in a category (the level under the sub-categories: Nutella, Bamba...), by name.
 * GET /super-api/categories/{categoryId}/products
 * @param {string} categoryId
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string, categoryId: string }[]>}
 */
export async function getCategoryProducts(categoryId, signal) {
  return getJSON(`${API}/categories/${encodeURIComponent(String(categoryId))}/products`, signal);
}

/**
 * The top-level categories of a sector.
 * GET /super-api/categories/roots?sectorId=
 * @returns same shape as getCategories
 */
export async function getRootCategories(sectorId, signal) {
  return getJSON(`${API}/categories/roots?sectorId=${encodeURIComponent(sectorId)}`, signal);
}

/**
 * The direct sub-categories of a category.
 * GET /super-api/categories/{categoryId}/children
 * @returns same shape as getCategories
 */
export async function getSubCategories(categoryId, signal) {
  return getJSON(`${API}/categories/${encodeURIComponent(String(categoryId))}/children`, signal);
}

/**
 * Categories of a sector whose name contains q (at most 50), each with its `parent` ({ id, name } or null).
 * GET /super-api/categories/search?sectorId=&q=
 */
export async function searchCategories(sectorId, q, signal) {
  return getJSON(`${API}/categories/search?${new URLSearchParams({ sectorId, q })}`, signal);
}

/**
 * Categories and products of a sector whose name contains q, with all the categories above them (flat).
 * GET /super-api/categories/searchTree?sectorId=&q=
 * @returns {Promise<{ categories: (object & { match: boolean })[], products: { id: string, name: string,
 *   categoryId: string }[], truncated: boolean }>} truncated = there are more matches than the server returns
 */
export async function searchCategoryTree(sectorId, q, signal) {
  return getJSON(`${API}/categories/searchTree?${new URLSearchParams({ sectorId, q })}`, signal);
}

/**
 * Create a product in a sub-category (a top-level category → 409).
 * POST /super-api/admin/products
 * @param {{ name: string, categoryId: string }} product
 */
export async function createProduct({ name, categoryId }, signal) {
  return sendJSON('POST', `${API}/admin/products`, { name, categoryId: Number(categoryId) }, signal);
}

/**
 * Rename a product and/or move it to another sub-category.
 * PATCH /super-api/admin/products/{productId}
 */
export async function updateProduct(productId, { name, categoryId }, signal) {
  const safeId = encodeURIComponent(String(productId));
  return sendJSON('PATCH', `${API}/admin/products/${safeId}`, { name, categoryId: Number(categoryId) }, signal);
}

/** DELETE /super-api/admin/products/{productId} */
export async function deleteProduct(productId, signal) {
  return deleteJSON(`${API}/admin/products/${encodeURIComponent(String(productId))}`, signal);
}

/**
 * Create a category in a sector, top level or under a parent (of the same sector, else 409).
 * POST /super-api/admin/categories
 * @param {{ name: string, sectorId: string, parentId: string|null }} category
 */
export async function createCategory({ name, sectorId, parentId }, signal) {
  return sendJSON('POST', `${API}/admin/categories`, {
    name, sectorId, parentId: parentId === null ? null : Number(parentId),
  }, signal);
}

/**
 * Rename a category and/or move it under another parent (null = top level). Its sector can't change.
 * PATCH /super-api/admin/categories/{categoryId}
 */
export async function updateCategory(categoryId, { name, parentId }, signal) {
  const safeId = encodeURIComponent(String(categoryId));
  return sendJSON('PATCH', `${API}/admin/categories/${safeId}`, {
    name, parentId: parentId === null ? null : Number(parentId),
  }, signal);
}

/**
 * Delete a category: its sub-categories become top level, its items stay, without a category.
 * DELETE /super-api/admin/categories/{categoryId}
 */
export async function deleteCategory(categoryId, signal) {
  const safeId = encodeURIComponent(String(categoryId));
  return deleteJSON(`${API}/admin/categories/${safeId}`, signal);
}

/**
 * Ask the AI chat for the next reply.
 * POST /super-api/chat
 * @param {{ role: 'user'|'assistant', content: string }[]} messages the conversation, ending with the user's message
 * @param {AbortSignal} [signal] stops the reply (then this throws)
 * @returns {Promise<{ message: string, filter: { sector: { id: string, name: string }|null,
 *   chain: { id: string, name: string }|null, city: string|null, q: string|null, count: number }|null }>} filter = the store search the
 *   message is about, for `storeFinder.apply`; count = the stores it finds (at least 1)
 */
export const askChat = (messages, signal) => postChat('/chat', messages, signal);

/**
 * Ask the AI chat about one published store for the next reply: where things are in it.
 * POST /super-api/stores/{storeId}/chat
 * @param {string} storeId
 * @param {{ role: 'user'|'assistant', content: string }[]} messages as in askChat
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ message: string, findings: { type: 'category'|'product'|'item', id: string, name: string,
 *   above: { id: string, name: string }[], via: { id: string, name: string }|null, planItemId?: string,
 *   places: { name: string, floor: { id: string, name: string } }[] }[] }>} findings = what the message found (0..5), for
 *   `floorPlan.show`; places = where it is (at least one); via = the category above it that is marked there instead of it
 */
export const askItemChat = (storeId, messages, signal) =>
  postChat(`/stores/${encodeURIComponent(String(storeId))}/chat`, messages, signal);

/**
 * What sound the AI chats have: none, a button that reads a reply, or also reading each reply by itself.
 * GET /super-api/speech
 * @returns {Promise<'off'|'on'|'full'>}
 */
export const getSpeechMode = async (signal) => (await getJSON(`${API}/speech`, signal)).mode;

/**
 * Read a text aloud; its language (English / Hebrew) is found by the server's speech service.
 * POST /super-api/speech
 * @param {string} text
 * @param {'female'|'male'} gender the voice
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ rate: number, reader: ReadableStreamDefaultReader<Uint8Array> }>} the sound as it is made, for PcmPlayer; rate = its
 *   samples a second. Throws like askChat.
 */
export async function speak(text, gender, signal) {
  const res = await postAi('/speech', { text, gender }, signal);
  return { rate: Number(/rate=(\d+)/.exec(res.headers.get('Content-Type'))[1]), reader: res.body.getReader() };
}

async function postChat(path, messages, signal) {
  const res = await postAi(path, { messages }, signal);
  return res.json();
}

/** Throws an Error that also has `status` and `retryAfter` (seconds, when over a limit). */
async function postAi(path, payload, signal) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const error = new Error(body?.message || `Request failed ${res.status} ${res.statusText}`);
    throw Object.assign(error, { status: res.status, retryAfter: Number(res.headers.get('Retry-After')) || null });
  }
  return res;
}

const api = {
  getChains, createChain, updateChain, deleteChain, getRetailSectors,
  getStores, getStore, createStore, updateStore, deleteStore, getFloorItemTypes, saveFloorPlan,
  getCategories, getCategoryProducts, createCategory, updateCategory, deleteCategory,
  getRootCategories, getSubCategories, searchCategories, searchCategoryTree, createProduct, updateProduct, deleteProduct,
  searchRetailSectors, searchChains, searchCities, findStores, askChat, askItemChat, getSpeechMode, speak,
};
export default api;
