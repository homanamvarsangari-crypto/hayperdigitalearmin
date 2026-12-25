# Wallet destination standard

**Configured destination:** https://www.daramadsaza.ing.ng

**Integration state:** documented, not yet enabled as a live payment flow.

## Required customer flow

1. The project calculates the final payable amount on its trusted server.
2. The customer reviews the order, currency, fees and final total.
3. The customer explicitly confirms that total.
4. Only then may a payment/settlement action open the configured destination:
   https://www.daramadsaza.ing.ng
5. Do not append amount, customer details, order data, tokens or secrets as query parameters unless the destination provider documents a secure signed checkout contract.
6. Returning from the destination is not proof of payment. Mark an order paid only after an independently verified provider callback, API verification or reconciled transaction record.

## Safety requirements

- Keep this destination in one shared wallet configuration per project; do not scatter hard-coded URLs across UI components.
- Never trust a client-supplied amount. Recalculate and validate it server-side.
- Prevent duplicate submissions and bind each payment attempt to a unique order/reference.
- Show the amount and currency again before leaving the project.
- Do not store bank credentials, private keys, API tokens or payment secrets in this repository.
- Keep the payment action disabled until the destination page and its HTTPS certificate, accepted payment methods, merchant ownership and amount/order-reference handling have been manually verified.
- Do not display a success state merely because the customer visited or returned from the destination.

## Important limitation

The destination currently resolves in public DNS, but its live checkout behavior and support for signed amount/order references have not been verified. The domain provider describes its pay page as displaying payment details and states that it does not hold or process funds. Treat it as a payment-instructions destination, not as a payment processor, until a real end-to-end test proves otherwise.

## Future integration contract

When a verified payment API or gateway is selected, implement server-side payment creation, a signed callback/webhook, provider-side verification, idempotent order status updates, audit logs and refund/reconciliation handling. Do not activate live collection before those checks pass.
