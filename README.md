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

## Easypaisa payments

Set the Easypaisa IPN / callback URL in the merchant dashboard to:

```text
https://<backend-host>/api/payments/easypaisa/webhook
```

The alias below is also available if the dashboard labels the field as a callback URL:

```text
https://<backend-host>/api/payments/easypaisa/callback
```

Configure a shared callback token:

```env
EASYPAISA_WEBHOOK_TOKEN=
EASYPAISA_PREMIUM_AMOUNT=
```

Send the token as `X-Easypaisa-Token`, `X-Webhook-Token`, or a `?token=` query parameter. A successful callback with a paid/success/completed status, or response code `000`, `00`, or `0`, activates monthly Pro access immediately. The callback must include a transaction reference and either a `userId` field/custom metadata value or a transaction reference that matches an existing pending Easypaisa payment.

## Admin analytics

Admins can load the owner metrics with:

```http
GET /api/admin/analytics
Authorization: Bearer <admin-jwt>
```

After a cover-letter PDF or Word file is successfully created in the browser,
the frontend should record that download with:

```http
POST /api/stats/cover-letter/download
Authorization: Bearer <jwt>
Content-Type: application/json

{ "format": "pdf" }
```

Use `word` for Word downloads. `doc` and `docx` are also accepted and stored as
`word`.
