import { isAllowedOrigin, isIranRequest, validateOrder } from './validation.mjs';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'vary': 'Origin'
};

function json(body, status, origin, env) {
  const headers = new Headers(JSON_HEADERS);
  if (isAllowedOrigin(origin, env.ALLOWED_ORIGIN)) {
    headers.set('access-control-allow-origin', origin);
    headers.set('access-control-allow-methods', 'POST, OPTIONS');
    headers.set('access-control-allow-headers', 'content-type, idempotency-key');
    headers.set('access-control-max-age', '86400');
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');

    if (url.pathname === '/health' && request.method === 'GET') {
      return json({ ok: true, service: 'hayper-order-api' }, 200, origin, env);
    }

    if (url.pathname !== '/api/orders') return json({ ok: false, error: 'not_found' }, 404, origin, env);
    if (!isAllowedOrigin(origin, env.ALLOWED_ORIGIN)) return json({ ok: false, error: 'origin_not_allowed' }, 403, null, env);
    if (request.method === 'OPTIONS') return json({}, 204, origin, env);
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, origin, env);
    if (!isIranRequest(request)) return json({ ok: false, error: 'region_not_allowed' }, 403, origin, env);
    if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      return json({ ok: false, error: 'content_type_must_be_json' }, 415, origin, env);
    }
    if (!env.DB) return json({ ok: false, error: 'service_not_configured' }, 503, origin, env);

    let payload;
    try {
      const raw = await request.text();
      if (raw.length > 8192) return json({ ok: false, error: 'payload_too_large' }, 413, origin, env);
      payload = JSON.parse(raw);
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400, origin, env);
    }

    const idempotencyKey = request.headers.get('Idempotency-Key');
    const validation = validateOrder(payload, idempotencyKey);
    if (!validation.ok) return json({ ok: false, error: validation.error }, 400, origin, env);

    try {
      const id = crypto.randomUUID();
      const order = validation.value;
      const insert = await env.DB.prepare(
        `INSERT OR IGNORE INTO orders (id, idempotency_key, name, contact, service, details)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(id, idempotencyKey, order.name, order.contact, order.service, order.details).run();
      const saved = await env.DB.prepare(
        'SELECT id, status, created_at FROM orders WHERE idempotency_key = ?'
      ).bind(idempotencyKey).first();
      if (!saved) return json({ ok: false, error: 'order_not_saved' }, 503, origin, env);
      return json({ ok: true, reference: saved.id, status: saved.status, duplicate: !insert.meta?.changes }, insert.meta?.changes ? 201 : 200, origin, env);
    } catch {
      return json({ ok: false, error: 'temporary_storage_error' }, 503, origin, env);
    }
  }
};
