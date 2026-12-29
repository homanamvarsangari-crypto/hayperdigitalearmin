const limits = Object.freeze({ name: 100, contact: 80, service: 100, details: 2000 });

export function isIranRequest(request) {
  return request?.cf?.country === 'IR';
}

export function isAllowedOrigin(origin, configuredOrigin) {
  return typeof origin === 'string' && typeof configuredOrigin === 'string' && origin === configuredOrigin;
}

export function validateOrder(payload, idempotencyKey) {
  if (!idempotencyKey || !/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) {
    return { ok: false, error: 'invalid_idempotency_key' };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'invalid_fields' };
  }

  const value = {};
  for (const [field, max] of Object.entries(limits)) {
    if (typeof payload[field] !== 'string') return { ok: false, error: 'invalid_fields' };
    const normalized = payload[field].trim();
    if (!normalized || normalized.length > max) return { ok: false, error: 'invalid_fields' };
    value[field] = normalized;
  }
  return { ok: true, value };
}
