# Phase 3: pending social post approval

This implementation stores exact content and records approval decisions. It contains no publisher, outbound approval message, scheduler, or external API integration.

## Files

Created: `src/models/PendingSocialPost.js`, `src/socialApproval.js`, `src/routes/socialApprovalRoutes.js`, `socialApproval.test.cjs`, and this report.

Modified: `src/models/WhatsAppApproval.js`, `src/routes/whatsappWebhookRoutes.js`, `src/index.cjs`, `.env.example`, `whatsappWebhook.test.cjs`.

## Schema

`PendingSocialPost` stores a unique server-generated UUID `pendingPostId`, `platform` (facebook only), exact `caption` and `imageUrl`, optional `topic`/`postType`, `createdAt`, `expiresAt`, `status`, `approvedAt`, `rejectedAt`, `publishedAt`, `approvalMessageId`, `approvalSenderWaId`, and optional `facebookPostId`. Content, identity, metadata, and deadline are immutable through Mongoose. Statuses are AWAITING_APPROVAL (default), APPROVED, REJECTED, EXPIRED, and PUBLISHED. No TTL deletes audit records. No secrets are stored.

`WhatsAppApproval` now also permits ASSOCIATED and stores the matched pendingPostId and its expiry.

## Internal routes

All paths below are under `/api/social-approval`. All require `Authorization: Bearer <SOCIAL_APPROVAL_API_KEY>` and return `Cache-Control: no-store`. The comparison uses constant-time comparison of SHA-256 digests. Missing/wrong credentials return 401 before database access; missing server configuration returns 503.

| Method / path | Behavior |
| --- | --- |
| POST `/pending` | Accepts only platform, caption, imageUrl, topic, postType. Returns 201 with success, pendingPostId, status, expiresAt. Invalid input: 400. Existing active post or concurrent uniqueness conflict: 409. |
| GET `/pending/current` | Expires old awaiting records, returns `{success:true,post:{pendingPostId,platform,caption,imageUrl,topic,postType,status,createdAt,expiresAt}}`. No target: 404. Ambiguity: 409. |
| GET `/approved/current` | Returns `{success:true,post:{pendingPostId,caption,imageUrl,approvedAt,approvalMessageId,expiresAt}}` for exactly one APPROVED Facebook post. None: 404. Multiple: 409. |
| POST `/:pendingPostId/mark-published` | Records only APPROVED → PUBLISHED with database-generated publishedAt and optional facebookPostId (numeric ID or numeric page_post ID). Returns success, pendingPostId, status, publishedAt. Missing post or invalid/repeated transition: 409. Unexpected fields: 400. Does not publish or verify a Facebook receipt. |

Caption and image URL are preserved exactly. HTTPS URLs with credentials or whitespace are rejected. URL syntax is checked without fetching; the caller remains responsible for verifying that the image is public and final.

## Association, expiry, and concurrency

- A unique partial index on platform where status=AWAITING_APPROVAL enforces one awaiting Facebook post across processes. Index creation is explicitly awaited even if automatic indexing is disabled. Creation expires stale records before checking/inserting; competing inserts are resolved by the unique index.
- The webhook retains raw-body signature verification, exact APPROVE/REJECT parsing, and authorized sender checking. It remains before shared JSON parsing; the new router has its own authenticated JSON parser.
- Each command is inserted and associated inside a MongoDB transaction with snapshot reads and majority writes. APPROVE sets APPROVED/approvedAt; REJECT sets REJECTED/rejectedAt. Both record the sender/message ID on the post and set the approval to ASSOCIATED with the exact pendingPostId and deadline.
- No active target or ambiguous candidates produce REQUIRES_ASSOCIATION, never a guessed association. Transaction retries pin the first target so a replacement post cannot be consumed.
- Conditional updates require AWAITING_APPROVAL and expiresAt greater than MongoDB's `$$NOW`. Expiry updates run before creation, pending retrieval, and association, plus after association to materialize an expiry that occurs during selection. Expired targets cannot transition to APPROVED/REJECTED.
- The unique WhatsApp message ID index is retained permanently. Replays, including commands previously stored without association, never consume a later post. Transaction rollback prevents partial association and allows failed processing to be retried with webhook 503 responses.
- Logs contain fixed messages and command names, without captions, secrets, payloads, or sender numbers.

## Configuration and limitations

- Required new setting: `SOCIAL_APPROVAL_API_KEY` (use a strong random secret).
- Optional: `SOCIAL_APPROVAL_WINDOW_HOURS`, default 24; must be a finite number greater than zero and at most 168.
- MongoDB must support transactions (replica set or sharded cluster), and the database user must be allowed to create the indexes. Unsupported transactions or index failures fail closed with 503. No real database configuration was inspected or changed.
- Pre-existing duplicate awaiting records prevent unique-index creation and require manual reconciliation; no record is automatically overwritten. If ambiguity is encountered after initialization, commands remain unassociated and reads return 409.
- Expiry is lazy, with no background worker. `expiresAt` is the decision deadline: already APPROVED records remain approved after that time. Future publishing must define its own freshness policy. Multiple approved records return 409 instead of silently choosing one.
- The mark-published endpoint is a trusted internal bookkeeping action. It cannot establish whether publication actually happened and must only be called after future publishing succeeds.
- Generic WhatsApp commands associate with the sole current pending post; this phase does not deliver a preview or bind a command to a quoted outgoing message. Existing REQUIRES_ASSOCIATION records are not retroactively applied.

## Validation

Final local result: **33 tests/subtests passed, 0 failed**, across `whatsappWebhook.test.cjs` and `socialApproval.test.cjs`. All four top-level tests completed. Execution used the Node test runner in-process through the Node REPL, without shell commands. A separate source check confirmed both isolated routers precede shared JSON parsing in `src/index.cjs`.

Tests exercise real Express routes, signature calculation/verification, parsers, and Mongoose schema validation. MongoDB operations, indexes, sessions, rollback, and concurrency are mocked in memory. No real MongoDB transaction or index behavior, hosting reachability, or external publishing is verified. The test cases cover authorization, valid creation, restricted fields, HTTPS/platform validation, concurrent creation, expiry, exact APPROVE/REJECT association, orphan and duplicate commands, unauthorized senders, signatures, ambiguity, approved/pending reads, publication-state guards, rollback, unsupported transactions, retry target pinning, configurable deadlines, safe logs, and parser isolation.

No deployment, commit, push, real `.env` change, Cloud Run variable change, dependency installation, or publishing call was performed.
