// Simple API helpers for the app.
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
 * Fetch store data by storeId.
 * GET /super-api/stores/{storeId}
 * @param {string|number} storeId
 * @param {AbortSignal} [signal]
 * @returns {Promise<any>} The store payload (e.g., { floor, planItems })
 */
export async function getStore(storeId, signal) {
  if (storeId === undefined || storeId === null || `${storeId}`.trim() === '') {
    throw new Error('storeId is required');
  }
  const safeId = encodeURIComponent(String(storeId));
  return getJSON(`/super-api/stores/${safeId}`, signal);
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

const api = { getStore, getFloorItemTypes };
export default api;
