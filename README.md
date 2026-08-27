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
https://<backend-host>/api/easypaisa/ipn
```

The frontend starts an Easypaisa mobile-account transaction with:

```http
POST /api/easypaisa/create-payment
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "mobileAccountNo": "03XXXXXXXXX",
  "amount": 299,
  "currency": "PKR"
}
```

Configure these Cloud Run environment variables:

```env
EASYPAISA_ENV=production
EASYPAISA_STORE_ID=
EASYPAISA_USERNAME=
EASYPAISA_PASSWORD=
EASYPAISA_ACCOUNT_NUM=
EASYPAISA_HASH_KEY=
EASYPAISA_WEBHOOK_TOKEN=
EASYPAISA_PREMIUM_AMOUNT=299
```

`EASYPAISA_BASE_URL` is optional and should only be set if Easypaisa gives you a merchant-specific endpoint override. Send the webhook token as `X-Easypaisa-Token`, `X-Webhook-Token`, or a `?token=` query parameter. A successful IPN with a paid/success/completed status, or response code `0000`, `000`, `00`, or `0`, activates monthly Pro access immediately. If the IPN does not include a final paid status, the backend attempts an Easypaisa transaction inquiry by `orderId` when `EASYPAISA_ACCOUNT_NUM` is configured.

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
