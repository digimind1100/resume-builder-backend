const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const Post = require("./src/models/PendingSocialPost");
const Approval = require("./src/models/WhatsAppApproval");

// In-memory database stand-in: actual schemas and HTTP middleware are exercised.
// Transactions serialize and restore snapshots on failure; this is not a MongoDB integration test.
test("Phase 3 protected routes and transactional association", async t => {
  const keys = ["SOCIAL_APPROVAL_API_KEY", "SOCIAL_APPROVAL_WINDOW_HOURS", "WHATSAPP_APP_SECRET", "WHATSAPP_APPROVER_WA_ID"];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { SOCIAL_APPROVAL_API_KEY: "internal-test-key", SOCIAL_APPROVAL_WINDOW_HOURS: "24", WHATSAPP_APP_SECRET: "signature-test-key", WHATSAPP_APPROVER_WA_ID: "authorized-test-sender" });
  let posts = [], approvals = [], failAssociation = false, transactionUnavailable = false, expireAtUpdate = false;
  let retryWithReplacement = false;
  let queue = Promise.resolve();
  const logs = [];
  for (const level of ["log", "warn", "error"]) t.mock.method(console, level, (...args) => logs.push(args.join(" ")));
  const duplicate = key => Object.assign(new Error("private database error"), { code: 11000, keyPattern: { [key]: 1 } });
  const matches = (doc, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === "$expr") {
      assert.deepEqual(Object.values(value)[0], ["$expiresAt", "$$NOW"]);
      return value.$gt ? new Date(doc.expiresAt) > new Date() : new Date(doc.expiresAt) <= new Date();
    }
    return String(doc[key]) === String(value);
  });
  const update = (doc, change) => {
    Object.assign(doc, change.$set);
    for (const key of Object.keys(change.$currentDate || {})) doc[key] = new Date();
  };
  t.mock.method(Post, "createIndexes", async () => {});
  t.mock.method(Approval, "createIndexes", async () => {});
  t.mock.method(Post, "create", async data => {
    const doc = new Post(data); await doc.validate();
    if (posts.some(p => p.status === "AWAITING_APPROVAL")) throw duplicate("platform");
    const saved = doc.toObject(); posts.push(saved); return saved;
  });
  t.mock.method(Post, "exists", async filter => posts.find(p => matches(p, filter)) || null);
  t.mock.method(Post, "updateMany", async (filter, change) => {
    for (const doc of posts.filter(p => matches(p, filter))) update(doc, change);
  });
  t.mock.method(Post, "find", filter => {
    let limit = Infinity, fields;
    const result = () => posts.filter(p => matches(p, filter)).slice(0, limit).map(p => fields
      ? Object.fromEntries(fields.split(" ").filter(k => !k.startsWith("-") && p[k] !== undefined).map(k => [k, p[k]])) : p);
    return { limit(n) { limit = n; return this; }, select(f) { fields = f; return this; }, session: async () => result(), lean: async () => result() };
  });
  t.mock.method(Post, "findOneAndUpdate", async (filter, change) => {
    if (expireAtUpdate && filter.status === "AWAITING_APPROVAL") {
      posts.forEach(p => { p.expiresAt = new Date(0); });
      expireAtUpdate = false;
    }
    const doc = posts.find(p => matches(p, filter));
    if (!doc) return null;
    update(doc, change); return doc;
  });
  t.mock.method(Approval, "create", async ([data]) => {
    if (approvals.some(a => a.whatsappMessageId === data.whatsappMessageId)) throw duplicate("whatsappMessageId");
    const doc = new Approval(data); await doc.validate();
    const saved = doc.toObject(); approvals.push(saved); return [saved];
  });
  t.mock.method(Approval, "updateOne", async (filter, change) => {
    if (failAssociation) throw new Error("private association failure");
    update(approvals.find(a => matches(a, filter)), change);
  });
  t.mock.method(mongoose, "startSession", async () => ({
    async withTransaction(callback, options) {
      assert.equal(options.writeConcern.w, "majority");
      if (transactionUnavailable) throw new Error("transactions unsupported");
      const previousWork = queue;
      let release;
      queue = new Promise(resolve => { release = resolve; });
      await previousWork;
      const oldPosts = posts.map(p => ({ ...p })), oldApprovals = approvals.map(a => ({ ...a }));
      try {
        await callback();
        if (retryWithReplacement) {
          retryWithReplacement = false;
          // Simulate an aborted attempt, another writer retiring its target,
          // and the driver's automatic transaction callback retry.
          posts = oldPosts.map(p => ({ ...p, status: "REJECTED" }));
          approvals = oldApprovals;
          posts.push({ ...oldPosts[0], pendingPostId: "replacement-target" });
          await callback();
        }
      }
      catch (error) { posts = oldPosts; approvals = oldApprovals; throw error; }
      finally { release(); }
    },
    async endSession() {},
  }));
  const app = express();
  app.use("/api/whatsapp", require("./src/routes/whatsappWebhookRoutes"));
  app.use("/api/social-approval", require("./src/routes/socialApprovalRoutes"));
  app.use(express.json({ verify(req, res, bytes) { req.rawBody = Buffer.from(bytes); } }));
  app.post("/other", (req, res) => res.json({ parsed: req.body, raw: req.rawBody.toString() }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const data = { platform: "facebook", caption: "  Exact final caption\nwith spacing.  ", imageUrl: "https://images.example.com/final.png?version=2%2F3", topic: "career", postType: "tip" };
  async function api(path, body, key = "internal-test-key") {
    const response = await fetch(base + "/api/social-approval" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(key === null ? {} : { Authorization: "Bearer " + key }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json(), cache: response.headers.get("cache-control") };
  }
  async function command(id, text = "APPROVE", sender = "authorized-test-sender", signatureValid = true) {
    const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messages: [{ id, from: sender, type: "text", text: { body: text } }] } }] }] });
    return fetch(base + "/api/whatsapp/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=" + (signatureValid ? crypto.createHmac("sha256", "signature-test-key").update(body).digest("hex") : "0".repeat(64)) }, body });
  }
  const reset = () => { posts = []; approvals = []; };
  await t.test("authentication protects every route before database work", async () => {
    for (const [path, body] of [["/pending", data], ["/pending/current"], ["/approved/current"], ["/id/mark-published", {}]]) {
      for (const key of [null, "wrong"]) assert.equal((await api(path, body, key)).status, 401);
    }
    assert.equal(posts.length, 0);
    delete process.env.SOCIAL_APPROVAL_API_KEY;
    assert.equal((await api("/pending", data)).status, 503);
    process.env.SOCIAL_APPROVAL_API_KEY = "internal-test-key";
  });
  await t.test("valid creation preserves exact content and generates server fields", async () => {
    const response = await api("/pending", data);
    assert.equal(response.status, 201);
    assert.match(response.body.pendingPostId, /^[0-9a-f-]{36}$/);
    assert.equal(posts[0].caption, data.caption); assert.equal(posts[0].imageUrl, data.imageUrl);
    assert.equal(posts[0].status, "AWAITING_APPROVAL");
    assert.equal(posts[0].expiresAt - posts[0].createdAt, 86400000);
    assert.deepEqual(Object.keys(response.body).sort(), ["success", "pendingPostId", "status", "expiresAt"].sort());
  });
  await t.test("validation rejects unsafe or caller-controlled fields", async () => {
    for (const patch of [{ platform: "instagram" }, { caption: "  " }, { caption: 1 }, { imageUrl: "http://example.com/x" }, { imageUrl: "https://user:password@example.com/x" }, { imageUrl: "invalid" }, { status: "APPROVED" }, { publishedAt: new Date() }, { pendingPostId: "chosen" }, { approvalSenderWaId: "sender" }, { topic: {} }]) {
      assert.equal((await api("/pending", { ...data, ...patch })).status, 400);
    }
  });
  await t.test("existing active post conflicts; expiry releases the slot", async () => {
    assert.equal((await api("/pending", data)).status, 409);
    posts[0].expiresAt = new Date(0);
    assert.equal((await api("/pending", data)).status, 201);
    assert.equal(posts[0].status, "EXPIRED");
    const current = await api("/pending/current");
    assert.equal(current.body.post.pendingPostId, posts[1].pendingPostId);
    assert.equal(current.cache, "no-store");
    assert.equal(current.body.post._id, undefined);
  });
  await t.test("concurrent creates retain exactly one active post", async () => {
    reset(); const replies = await Promise.all([api("/pending", data), api("/pending", data)]);
    assert.deepEqual(replies.map(r => r.status).sort(), [201, 409]); assert.equal(posts.length, 1);
  });
  await t.test("unauthorized sender and invalid signature cannot associate", async () => {
    assert.equal((await command("unauthorized", "APPROVE", "outsider")).status, 200);
    assert.equal((await command("bad-signature", "APPROVE", "authorized-test-sender", false)).status, 403);
    assert.equal(approvals.length, 0); assert.equal(posts[0].status, "AWAITING_APPROVAL");
  });
  await t.test("APPROVE associates the exact post and approved read is restricted", async () => {
    assert.equal((await api("/approved/current")).status, 404);
    assert.equal((await command("approve-1")).status, 200);
    assert.equal(posts[0].status, "APPROVED"); assert.ok(posts[0].approvedAt instanceof Date);
    assert.equal(posts[0].approvalMessageId, "approve-1"); assert.equal(posts[0].approvalSenderWaId, "authorized-test-sender");
    assert.equal(approvals[0].status, "ASSOCIATED"); assert.equal(approvals[0].pendingPostId, posts[0].pendingPostId);
    const approved = await api("/approved/current"); assert.equal(approved.status, 200);
    assert.equal(approved.body.post.caption, data.caption); assert.equal(approved.body.post.approvalSenderWaId, undefined);
    assert.equal((await api("/pending/current")).status, 404);
  });
  await t.test("duplicate cannot consume the next pending post", async () => {
    assert.equal((await api("/pending", data)).status, 201);
    assert.equal((await command("approve-1", "REJECT")).status, 200);
    assert.equal(posts[1].status, "AWAITING_APPROVAL"); assert.equal(approvals.length, 1);
  });
  await t.test("REJECT associates the exact post", async () => {
    assert.equal((await command("reject-1", "REJECT")).status, 200);
    assert.equal(posts[1].status, "REJECTED"); assert.ok(posts[1].rejectedAt instanceof Date);
    assert.equal(approvals[1].pendingPostId, posts[1].pendingPostId); assert.equal(approvals[1].status, "ASSOCIATED");
  });
  await t.test("mark-published is a guarded receipt with no publishing action", async () => {
    assert.equal((await api(`/${posts[1].pendingPostId}/mark-published`, {})).status, 409);
    const path = `/${posts[0].pendingPostId}/mark-published`;
    assert.equal((await api(path, { status: "PUBLISHED" })).status, 400);
    assert.equal((await api(path, { facebookPostId: "123_456" })).status, 200);
    assert.equal(posts[0].status, "PUBLISHED"); assert.equal(posts[0].facebookPostId, "123_456");
    assert.ok(posts[0].publishedAt instanceof Date);
    assert.equal((await api(path, {})).status, 409); assert.equal((await api("/approved/current")).status, 404);
    await api("/pending", data);
    assert.equal((await api(`/${posts[2].pendingPostId}/mark-published`, {})).status, 409);
    posts[2].status = "EXPIRED";
    assert.equal((await api(`/${posts[2].pendingPostId}/mark-published`, {})).status, 409);
  });
  await t.test("no pending target stays non-actionable, including on replay", async () => {
    reset(); await command("orphan"); assert.equal(approvals[0].status, "REQUIRES_ASSOCIATION");
    await api("/pending", data); await command("orphan"); assert.equal(posts[0].status, "AWAITING_APPROVAL");
  });
  await t.test("expired post cannot be approved or rejected", async () => {
    for (const text of ["APPROVE", "REJECT"]) {
      reset(); await api("/pending", data); posts[0].expiresAt = new Date(0);
      await command("expired-" + text, text);
      assert.equal(posts[0].status, "EXPIRED"); assert.equal(approvals[0].status, "REQUIRES_ASSOCIATION");
      assert.equal((await api("/pending/current")).status, 404); assert.equal((await api("/approved/current")).status, 404);
    }
  });
  await t.test("expiry between selection and atomic update prevents approval", async () => {
    reset(); await api("/pending", data); expireAtUpdate = true; await command("expiry-race");
    assert.equal(approvals[0].status, "REQUIRES_ASSOCIATION"); assert.notEqual(posts[0].status, "APPROVED");
    await api("/pending/current"); assert.equal(posts[0].status, "EXPIRED");
  });
  await t.test("ambiguous pending and approved sets fail closed", async () => {
    reset(); await api("/pending", data); posts.push({ ...posts[0], pendingPostId: "legacy-second" });
    await command("ambiguous"); assert.equal(approvals[0].status, "REQUIRES_ASSOCIATION");
    assert.ok(posts.every(p => p.status === "AWAITING_APPROVAL"));
    assert.equal((await api("/pending/current")).status, 409);
    assert.ok(logs.includes("Ambiguous active pending posts"));
    posts.forEach(p => { p.status = "APPROVED"; }); assert.equal((await api("/approved/current")).status, 409);
  });
  await t.test("concurrent commands and duplicate deliveries transition once", async () => {
    reset(); await api("/pending", data);
    const results = await Promise.all([command("race-a"), command("race-b", "REJECT"), command("race-a")]);
    assert.ok(results.every(r => r.status === 200)); assert.equal(approvals.length, 2);
    assert.equal(approvals.filter(a => a.status === "ASSOCIATED").length, 1);
    assert.equal(posts[0].approvalMessageId, approvals.find(a => a.status === "ASSOCIATED").whatsappMessageId);
  });
  await t.test("association failure rolls back both records and permits retry", async () => {
    reset(); await api("/pending", data); failAssociation = true;
    assert.equal((await command("rollback")).status, 503);
    assert.equal(posts[0].status, "AWAITING_APPROVAL"); assert.equal(approvals.length, 0);
    failAssociation = false; assert.equal((await command("rollback")).status, 200);
    assert.equal(approvals[0].status, "ASSOCIATED");
  });
  await t.test("unsupported transactions fail closed", async () => {
    reset(); await api("/pending", data); transactionUnavailable = true;
    assert.equal((await command("unsupported")).status, 503);
    assert.equal(approvals.length, 0); assert.equal(posts[0].status, "AWAITING_APPROVAL");
    transactionUnavailable = false;
  });
  await t.test("transaction retry never retargets a replacement post", async () => {
    reset(); await api("/pending", data); retryWithReplacement = true;
    assert.equal((await command("retry-target")).status, 200);
    assert.equal(posts[1].status, "AWAITING_APPROVAL");
    assert.equal(approvals.length, 1); assert.equal(approvals[0].status, "REQUIRES_ASSOCIATION");
  });
  await t.test("approval window is configurable and invalid configuration writes nothing", async () => {
    reset(); process.env.SOCIAL_APPROVAL_WINDOW_HOURS = "2";
    assert.equal((await api("/pending", data)).status, 201);
    assert.equal(posts[0].expiresAt - posts[0].createdAt, 7200000);
    reset(); process.env.SOCIAL_APPROVAL_WINDOW_HOURS = "invalid";
    assert.equal((await api("/pending", data)).status, 503); assert.equal(posts.length, 0);
    process.env.SOCIAL_APPROVAL_WINDOW_HOURS = "24";
  });
  await t.test("parser isolation and private logs", async () => {
    const response = await fetch(base + "/other", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{ "ok": true }' });
    assert.deepEqual(await response.json(), { parsed: { ok: true }, raw: '{ "ok": true }' });
    assert.doesNotMatch(logs.join("\n"), /internal-test-key|signature-test-key|authorized-test-sender|Exact final caption|private association failure/);
  });
});

test("PendingSocialPost schema and index safeguards", async () => {
  const indexes = Post.schema.indexes();
  assert.ok(indexes.some(([keys, options]) => keys.pendingPostId === 1 && options.unique));
  assert.ok(indexes.some(([keys, options]) => keys.platform === 1 && options.unique && options.partialFilterExpression.status === "AWAITING_APPROVAL"));
  assert.ok(indexes.every(([, options]) => options.expireAfterSeconds === undefined));
  await assert.rejects(new Post({ platform: "facebook", caption: "x", imageUrl: "http://example.com" }).validate());
  for (const field of ["caption", "imageUrl", "pendingPostId", "expiresAt"]) assert.equal(Post.schema.path(field).options.immutable, true);
});
