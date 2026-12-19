// API helpers shared by the admin and end user apps.
// These hit the backend (/super-api), proxied by Vite during development.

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
  return getJSON('/super-api/chains', signal);
}

/**
 * Retail sectors: the main kind of store a chain runs (supermarket, pharmacy...).
 * GET /super-api/metadata/retailSectors
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string }[]>}
 */
export async function getRetailSectors(signal) {
  return getJSON('/super-api/metadata/retailSectors', signal);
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
  return getJSON('/super-api/stores', signal);
}

/**
 * Fetch a store with all its floors and one floor's plan.
 * GET /super-api/stores/{storeId}[?floorId=]
 * @param {string|number} storeId
 * @param {string|number|null} [floorId] the floor to load; omitted/null = the store's first floor
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ store: any, floors: { id: string, storeId: string, name: string, width: number,
 *   height: number }[], floor: any, planItems: any[] }>} floors in display order
 */
export async function getStore(storeId, floorId, signal) {
  if (storeId === undefined || storeId === null || `${storeId}`.trim() === '') {
    throw new Error('storeId is required');
  }
  const safeId = encodeURIComponent(String(storeId));
  const query = floorId === undefined || floorId === null ? '' : `?floorId=${encodeURIComponent(String(floorId))}`;
  return getJSON(`/super-api/stores/${safeId}${query}`, signal);
}

/**
 * Fetch floor item types metadata.
 * GET /super-api/metadata/floorItemTypes
 * @param {AbortSignal} [signal]
 * @returns {Promise<any[]>}
 */
export async function getFloorItemTypes(signal) {
  return getJSON('/super-api/metadata/floorItemTypes', signal);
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
  return sendJSON('PUT', `/super-api/admin/floors/${safeId}/plan`, { name, width, height, planItems }, signal);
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
  return sendJSON('POST', '/super-api/admin/chains', { name, sectorId }, signal);
}

/**
 * Change a chain's name and/or sector.
 * PATCH /super-api/admin/chains/{chainId}
 */
export async function updateChain(chainId, { name, sectorId }, signal) {
  const safeId = encodeURIComponent(String(chainId));
  return sendJSON('PATCH', `/super-api/admin/chains/${safeId}`, { name, sectorId }, signal);
}

/**
 * Delete a chain; its stores are kept, without a chain.
 * DELETE /super-api/admin/chains/{chainId}
 */
export async function deleteChain(chainId, signal) {
  const safeId = encodeURIComponent(String(chainId));
  return deleteJSON(`/super-api/admin/chains/${safeId}`, signal);
}

/**
 * Create a store; the server gives it an id. sectorId null = inherit the chain's.
 * POST /super-api/admin/stores
 * @param {{ name: string, chainId: string|null, sectorId: string|null,
 *   address1: string|null, address2: string|null, city: string|null }} store
 */
export async function createStore(store, signal) {
  return sendJSON('POST', '/super-api/admin/stores', store, signal);
}

/**
 * Change any of a store's fields (same fields as createStore).
 * PATCH /super-api/admin/stores/{storeId}
 */
export async function updateStore(storeId, patch, signal) {
  const safeId = encodeURIComponent(String(storeId));
  return sendJSON('PATCH', `/super-api/admin/stores/${safeId}`, patch, signal);
}

/**
 * Delete a store with its floors and their plan items (items placed there become unplaced).
 * DELETE /super-api/admin/stores/{storeId}
 */
export async function deleteStore(storeId, signal) {
  const safeId = encodeURIComponent(String(storeId));
  return deleteJSON(`/super-api/admin/stores/${safeId}`, signal);
}

/**
 * Item categories of one retail sector (each sector has its own tree), flat:
 * sub-categories point at their parent with parentId (null = top level).
 * GET /super-api/categories?sectorId=
 * @param {string} sectorId
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ id: string, name: string, sectorId: string, parentId: string|null, childCount: number }[]>}
 */
export async function getCategories(sectorId, signal) {
  return getJSON(`/super-api/categories?sectorId=${encodeURIComponent(sectorId)}`, signal);
}

/**
 * Create a category in a sector, top level or under a parent (of the same sector, else 409).
 * POST /super-api/admin/categories
 * @param {{ name: string, sectorId: string, parentId: string|null }} category
 */
export async function createCategory({ name, sectorId, parentId }, signal) {
  return sendJSON('POST', '/super-api/admin/categories', {
    name, sectorId, parentId: parentId === null ? null : Number(parentId),
  }, signal);
}

/**
 * Rename a category and/or move it under another parent (null = top level). Its sector can't change.
 * PATCH /super-api/admin/categories/{categoryId}
 */
export async function updateCategory(categoryId, { name, parentId }, signal) {
  const safeId = encodeURIComponent(String(categoryId));
  return sendJSON('PATCH', `/super-api/admin/categories/${safeId}`, {
    name, parentId: parentId === null ? null : Number(parentId),
  }, signal);
}

/**
 * Delete a category: its sub-categories become top level, its items stay, without a category.
 * DELETE /super-api/admin/categories/{categoryId}
 */
export async function deleteCategory(categoryId, signal) {
  const safeId = encodeURIComponent(String(categoryId));
  return deleteJSON(`/super-api/admin/categories/${safeId}`, signal);
}

const api = {
  getChains, createChain, updateChain, deleteChain, getRetailSectors,
  getStores, getStore, createStore, updateStore, deleteStore, getFloorItemTypes, saveFloorPlan,
  getCategories, createCategory, updateCategory, deleteCategory,
};
export default api;
