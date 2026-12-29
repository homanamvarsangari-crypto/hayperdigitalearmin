import test from 'node:test';
import assert from 'node:assert/strict';
import { validateOrder, isIranRequest, isAllowedOrigin } from '../src/validation.mjs';

test('accepts a complete valid order and trims whitespace', () => {
  const result = validateOrder({ name: '  آرمین  ', contact: '  09120000000  ', service: '  طراحی سایت  ', details: '  یک وب‌سایت فروشگاهی می‌خواهم  ' }, 'a2e3b57d-1f93-4f4a-9b6d-7f6a31c9a5d2');
  assert.equal(result.ok, true);
  assert.equal(result.value.name, 'آرمین');
  assert.equal(result.value.service, 'طراحی سایت');
});

test('rejects missing contact details', () => {
  const result = validateOrder({ name: 'آرمین', service: 'طراحی سایت', details: 'شرح' }, 'a2e3b57d-1f93-4f4a-9b6d-7f6a31c9a5d2');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'invalid_fields');
});

test('rejects overlong fields and non-string values', () => {
  assert.equal(validateOrder({ name: 'x'.repeat(101), contact: '0912', service: 'site', details: 'text' }, 'a2e3b57d-1f93-4f4a-9b6d-7f6a31c9a5d2').ok, false);
  assert.equal(validateOrder({ name: 'x', contact: 123, service: 'site', details: 'text' }, 'a2e3b57d-1f93-4f4a-9b6d-7f6a31c9a5d2').ok, false);
});

test('requires a valid idempotency key', () => {
  const payload = { name: 'A', contact: 'B', service: 'C', details: 'D' };
  assert.equal(validateOrder(payload, '').ok, false);
  assert.equal(validateOrder(payload, 'short').ok, false);
});

test('accepts requests geolocated to Iran only', () => {
  assert.equal(isIranRequest({ cf: { country: 'IR' } }), true);
  assert.equal(isIranRequest({ cf: { country: 'DE' } }), false);
  assert.equal(isIranRequest({}), false);
});

test('allows only the configured website origin', () => {
  assert.equal(isAllowedOrigin('https://hayperdigitalearmin.floot.app', 'https://hayperdigitalearmin.floot.app'), true);
  assert.equal(isAllowedOrigin('https://evil.example', 'https://hayperdigitalearmin.floot.app'), false);
  assert.equal(isAllowedOrigin(null, 'https://hayperdigitalearmin.floot.app'), false);
});
