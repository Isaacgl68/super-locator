import fs from 'fs';
import path from 'path';

// Vite mock for: GET super-api/stores/{storeId}
// Usage during dev: fetch(`/super-api/stores/1000`)
// Returns the JSON content from mock/data/stores/1000.json
export default [
  {
    url: /\/super-api\/stores\/.+$/, // matches /super-api/stores/{storeId}
    method: 'get',
    response: (req) => {
      try {
        const url = typeof req?.url === 'string' ? req.url : '';
        const match = url.match(/\/super-api\/stores\/([^/?#]+)/);
        const storeId = match?.[1];
        if (!storeId) {
          return { code: 400, message: 'storeId is required in URL' };
        }

        const filePath = path.resolve(process.cwd(), 'mock', 'data', 'stores', `${storeId}.json`);
        if (!fs.existsSync(filePath)) {
          return { code: 404, message: `Store data not found for id: ${storeId}` };
        }

        const raw = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(raw);
        return { code: 0, data };
      } catch (err) {
        return { code: 500, message: `Failed to load store data: ${err?.message || err}` };
      }
    },
  },
  // Vite mock for: GET /super-api/matadata/floorItemTypes
  // Usage during dev: fetch(`/super-api/matadata/floorItemTypes`)
  // Returns the JSON content from mock/data/metadata/floorItemTypes.json
  {
    url: '/super-api/matadata/floorItemTypes',
    method: 'get',
    response: () => {
      try {
        const filePath = path.resolve(process.cwd(), 'mock', 'data', 'metadata', 'floorItemTypes.json');
        if (!fs.existsSync(filePath)) {
          return { code: 404, message: 'Floor item types metadata not found' };
        }
        const raw = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(raw);
        return { code: 0, data };
      } catch (err) {
        return { code: 500, message: `Failed to load floor item types: ${err?.message || err}` };
      }
    },
  },
];
