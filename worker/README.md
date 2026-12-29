# Hayper Order API (Cloudflare Workers + D1)

This is a free-tier-oriented, Iran-market order-intake MVP. It does **not** create payment sessions, collect money, quote prices, or mark orders paid.

## Routes

- `GET /health`: health check.
- `POST /api/orders`: creates an order record.

The order endpoint requires:

- `Origin` exactly equal to `ALLOWED_ORIGIN`.
- Cloudflare geolocation `request.cf.country === "IR"`.
- JSON fields `name`, `contact`, `service`, and `details`.
- A valid `Idempotency-Key` header (16–128 safe characters).
- A D1 binding named `DB`.

The database stores contact details. Restrict dashboard access, retain only what is needed, and publish a privacy notice before accepting real customer data. No admin listing endpoint is exposed in this MVP.

## Free-tier deployment outline

1. In Cloudflare, create a D1 database named `hayper-orders` on the Workers Free plan.
2. Copy `wrangler.toml.example` to `wrangler.toml` and replace `database_id` with the actual D1 ID. Keep the allowed origin exact.
3. Install Wrangler locally (`npm install --save-dev wrangler`) and authenticate (`npx wrangler login`).
4. Apply schema: `npx wrangler d1 migrations apply hayper-orders --remote`.
5. Deploy: `npx wrangler deploy`.
6. Test `/health` and a test order from an Iran-based connection before connecting the public form.
7. Only then add the Worker URL to the website's server-side configuration and implement a browser-generated idempotency key.

Cloudflare Workers Free has request/CPU quotas and D1 has daily row read/write and storage quotas. Monitor usage in the dashboard. This code has not been deployed and must not be used for production collection until privacy, abuse controls, backups/export, and integration tests are completed.

## Payment boundary

The API intentionally contains no payment route. PayPing or another provider must be integrated separately with server-side amount calculation, provider verification, signed callbacks, idempotency, and reconciliation. Visiting a payment instruction page is never proof of payment.
