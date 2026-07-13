# resume-builder-backend

## Lemon Squeezy payments

The backend creates Lemon Squeezy checkouts from server-side configuration only. The frontend should call:

```http
POST /api/lemonsqueezy/create-checkout
Authorization: Bearer <jwt>
Content-Type: application/json
```

The request body amount/currency is ignored for billing. The backend uses the fixed premium plan amount of `2.55 USD`, the configured Lemon Squeezy store/product/variant, and returns `checkoutUrl`.

Configure these environment variables:

```env
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_STORE_ID=
LEMONSQUEEZY_PRODUCT_ID=
LEMONSQUEEZY_VARIANT_ID=
LEMONSQUEEZY_WEBHOOK_SECRET=
FRONTEND_SUCCESS_URL=
FRONTEND_CANCEL_URL=
```

Set the Lemon Squeezy webhook URL to:

```text
https://<backend-host>/api/lemonsqueezy/webhook
```

Subscribe to the `order_created` event. Premium access is unlocked only by a verified webhook with a paid order matching the expected amount, currency, product, variant, and checkout custom user data.
