const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const Model = require("./src/models/WhatsAppApproval");
const Post = require("./src/models/PendingSocialPost");
const mongoose = require("mongoose");

test("WhatsApp storage, authorization, signatures and isolation", async (t) => {
  const previous = { ...process.env };
  process.env.WHATSAPP_APPROVER_WA_ID = "test-authorized";
  process.env.WHATSAPP_APP_SECRET = "test-only-secret";
  process.env.WHATSAPP_VERIFY_TOKEN = "test-verify";
  const records = new Map();
  t.mock.method(Post, "createIndexes", async () => {});
  t.mock.method(Post, "updateMany", async () => ({}));
  t.mock.method(Post, "find", () => ({ limit() { return this; }, session: async () => [] }));
  t.mock.method(mongoose, "startSession", async () => ({
    withTransaction: async callback => callback(), endSession: async () => {},
  }));
  let failWrite = false;
  let failIndex = true;
  let indexCalls = 0;
  t.mock.method(Model, "createIndexes", async () => {
    indexCalls++;
    if (failIndex) throw new Error("private database detail");
  });
  t.mock.method(Model, "create", async ([data]) => {
    if (failWrite) throw new Error("private database detail");
    if (records.has(data.whatsappMessageId)) {
      throw Object.assign(new Error("duplicate"), { code: 11000, keyPattern: { whatsappMessageId: 1 } });
    }
    const doc = new Model(data);
    await doc.validate();
    // Check again after validation to simulate atomic database uniqueness.
    if (records.has(data.whatsappMessageId)) {
      throw Object.assign(new Error("duplicate"), { code: 11000, keyPattern: { whatsappMessageId: 1 } });
    }
    records.set(data.whatsappMessageId, doc);
    return [doc];
  });
  const logs = [];
  t.mock.method(console, "log", (...args) => logs.push(args.join(" ")));
  t.mock.method(console, "error", (...args) => logs.push(args.join(" ")));
  const app = express();
  app.use("/api/whatsapp", require("./src/routes/whatsappWebhookRoutes"));
  app.use(express.json({ verify(req, res, buf) { req.rawBody = Buffer.from(buf); } }));
  app.post("/other", (req, res) => res.json({ body: req.body, raw: req.rawBody.toString() }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    for (const key of ["WHATSAPP_APPROVER_WA_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN"]) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const message = (id, command = "APPROVE", from = "test-authorized") => ({ id, from, type: "text", text: { body: command } });
  const payload = (...messages) => ({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messages } }] }] });
  async function post(body, signature) {
    const raw = typeof body === "string" ? body : JSON.stringify(body);
    const headers = { "Content-Type": "application/json" };
    if (signature !== null) headers["X-Hub-Signature-256"] = signature ?? `sha256=${crypto.createHmac("sha256", "test-only-secret").update(raw).digest("hex")}`;
    return fetch(`${base}/api/whatsapp/webhook`, { method: "POST", headers, body: raw });
  }
  await t.test("index failure prevents writes and retries", async () => {
    assert.equal((await post(payload(message("a")))).status, 503);
    assert.equal(records.size, 0);
    failIndex = false;
  });
  await t.test("authorized APPROVE and REJECT require association", async () => {
    for (const [id, command] of [["a", "APPROVE"], ["r", "REJECT"]]) {
      assert.equal((await post(payload(message(id, command)))).status, 200);
      const doc = records.get(id);
      assert.equal(doc.command, command);
      assert.equal(doc.status, "REQUIRES_ASSOCIATION");
      assert.equal(doc.pendingPostId, null);
      assert.equal(doc.expiresAt, null);
      assert.ok(doc.receivedAt instanceof Date);
    }
    assert.equal(indexCalls, 2);
  });
  await t.test("unauthorized and unconfigured sender acknowledge without storage", async () => {
    assert.equal((await post(payload(message("u", "APPROVE", "test-outsider")))).status, 200);
    delete process.env.WHATSAPP_APPROVER_WA_ID;
    assert.equal((await post(payload(message("unset")))).status, 200);
    process.env.WHATSAPP_APPROVER_WA_ID = "test-authorized";
    assert.equal(records.size, 2);
    assert.ok(logs.includes("unauthorized WhatsApp approval sender"));
  });
  await t.test("duplicates and concurrent delivery store once", async () => {
    assert.equal((await post(payload(message("a", "REJECT")))).status, 200);
    assert.equal(records.get("a").command, "APPROVE");
    const replies = await Promise.all([post(payload(message("race"))), post(payload(message("race")))]);
    assert.ok(replies.every(r => r.status === 200));
    assert.equal(records.size, 3);
  });
  await t.test("unsupported text, missing fields, and non-message events", async () => {
    for (const body of [payload(message("x", "approve"), message("y", " APPROVE "), message("z", "hello")), payload(null, {}, message(undefined), { id: "missing-from", type: "text", text: { body: "APPROVE" } }), {}, null, { object: "whatsapp_business_account", entry: [null, { changes: [null, { field: "messages", value: { statuses: [] } }] }] }]) {
      assert.equal((await post(body)).status, 200);
    }
    assert.equal(records.size, 3);
  });
  await t.test("exact interactive button IDs supported", async () => {
    assert.equal((await post(payload({ id: "button", from: "test-authorized", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "REJECT" } } }))).status, 200);
    assert.equal(records.get("button").command, "REJECT");
  });
  await t.test("invalid signatures fail closed; valid raw whitespace accepted", async () => {
    for (const signature of [null, "bad", `sha256=${"0".repeat(64)}`]) assert.equal((await post({}, signature)).status, 403);
    assert.equal((await post(' { "object": "other" } ')).status, 200);
    assert.equal((await post("{broken")).status, 400);
    delete process.env.WHATSAPP_APP_SECRET;
    assert.equal((await post({})).status, 503);
    process.env.WHATSAPP_APP_SECRET = "test-only-secret";
  });
  await t.test("storage failure allows retry and logs no sensitive details", async () => {
    failWrite = true;
    assert.equal((await post(payload(message("retry")))).status, 503);
    failWrite = false;
    assert.equal((await post(payload(message("retry")))).status, 200);
    assert.doesNotMatch(logs.join("\n"), /test-authorized|test-outsider|test-only-secret|private database detail/);
  });
  await t.test("GET verification and other JSON routes preserved", async () => {
    const response = await fetch(`${base}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=123`);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "123");
    const other = await fetch(`${base}/other`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"ok":true}' });
    assert.deepEqual(await other.json(), { body: { ok: true }, raw: '{"ok":true}' });
  });
});

test("model validation and unique non-TTL index declaration", async () => {
  assert.ok(Model.schema.indexes().some(([keys, options]) => keys.whatsappMessageId === 1 && options.unique));
  assert.ok(Model.schema.indexes().every(([, options]) => options.expireAfterSeconds === undefined));
  await assert.rejects(new Model({}).validate());
  await assert.rejects(new Model({ whatsappMessageId: "x", senderWaId: "s", command: "PUBLISH" }).validate());
  const doc = new Model({ whatsappMessageId: "x", senderWaId: "s", command: "APPROVE", accessToken: "discard", payload: {} });
  await doc.validate();
  assert.equal(doc.toObject().accessToken, undefined);
  assert.equal(doc.toObject().payload, undefined);
});
