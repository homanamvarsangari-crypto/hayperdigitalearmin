import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.mjs';

const ORIGIN = 'https://hayperdigitalearmin.floot.app';
const KEY = 'a2e3b57d-1f93-4f4a-9b6d-7f6a31c9a5d2';

function makeDb() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.startsWith('INSERT')) {
                const [id, key, name, contact, service, details] = args;
                if (rows.has(key)) return { meta: { changes: 0 } };
                rows.set(key, { id, status: 'new', name, contact, service, details });
                return { meta: { changes: 1 } };
              }
              throw new Error('Unexpected SQL');
            },
            async first() {
              if (sql.startsWith('SELECT')) {
                const row = rows.get(args[0]);
                return row ? { id: row.id, status: row.status, created_at: '2026-12-30 00:00:00' } : null;
              }
              throw new Error('Unexpected SQL');
            }
          };
        }
      };
    }
  };
}

function makeRequest({ method = 'POST', origin = ORIGIN, country = 'IR', body, key = KEY, contentType = 'application/json' } = {}) {
  const headers = new Headers({ Origin: origin, 'Content-Type': contentType });
  if (key) headers.set('Idempotency-Key', key);
  const request = new Request('https://worker.example/api/orders', { method, headers, body: method === 'POST' ? body : undefined });
  Object.defineProperty(request, 'cf', { value: country ? { country } : {} });
  return request;
}

const validBody = JSON.stringify({ name: 'آرمین', contact: '09120000000', service: 'طراحی سایت', details: 'سایت فروشگاهی' });

test('creates an order and returns a public reference without personal data', async () => {
  const DB = makeDb();
  const response = await worker.fetch(makeRequest({ body: validBody }), { DB, ALLOWED_ORIGIN: ORIGIN });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.ok, true);
  assert.equal(result.status, 'new');
  assert.equal(typeof result.reference, 'string');
  assert.equal('contact' in result, false);
  assert.equal(DB.rows.size, 1);
});

test('returns the original order for a repeated idempotency key', async () => {
  const DB = makeDb();
  const env = { DB, ALLOWED_ORIGIN: ORIGIN };
  const first = await worker.fetch(makeRequest({ body: validBody }), env);
  const firstResult = await first.json();
  const second = await worker.fetch(makeRequest({ body: validBody }), env);
  const secondResult = await second.json();
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(secondResult.duplicate, true);
  assert.equal(secondResult.reference, firstResult.reference);
  assert.equal(DB.rows.size, 1);
});

test('rejects requests outside Iran before writing to the database', async () => {
  const DB = makeDb();
  const response = await worker.fetch(makeRequest({ body: validBody, country: 'DE' }), { DB, ALLOWED_ORIGIN: ORIGIN });
  assert.equal(response.status, 403);
  assert.equal(DB.rows.size, 0);
});

test('rejects unapproved origins', async () => {
  const DB = makeDb();
  const response = await worker.fetch(makeRequest({ body: validBody, origin: 'https://evil.example' }), { DB, ALLOWED_ORIGIN: ORIGIN });
  assert.equal(response.status, 403);
  assert.equal(DB.rows.size, 0);
});

test('rejects non-JSON content types', async () => {
  const DB = makeDb();
  const response = await worker.fetch(makeRequest({ body: validBody, contentType: 'text/plain' }), { DB, ALLOWED_ORIGIN: ORIGIN });
  assert.equal(response.status, 415);
  assert.equal(DB.rows.size, 0);
});

test('health endpoint reports service status without touching the database', async () => {
  const request = new Request('https://worker.example/health');
  const response = await worker.fetch(request, { ALLOWED_ORIGIN: ORIGIN });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).service, 'hayper-order-api');
});
