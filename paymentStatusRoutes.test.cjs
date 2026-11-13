const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const ROUTE_PATH = "./src/routes/paymentRoutes.cjs";

function createFixture() {
  const routes = new Map();
  const auth = () => {};
  const payments = [
    { userId: "user-1", method: "easypaisa", providerOrderId: "EP-OLD", status: "pending", async save() {} },
    { userId: "user-1", method: "jazzcash", providerOrderId: "JC-NEW", status: "pending", async save() {} },
  ];
  const user = { _id: "user-1", id: "user-1", isPaid: false, plan: "free" };
  const calls = { jazzcash: [] };
  const express = {
    Router() {
      return {
        get(routePath, ...handlers) { routes.set("GET " + routePath, handlers); },
        post(routePath, ...handlers) { routes.set("POST " + routePath, handlers); },
      };
    },
  };
  const User = {
    findById(id) { const found = String(id) === String.fromCharCode(117,115,101,114,45,49) ? user : null;
      const query = {
        select() { return query; },
        then(resolve, reject) { return Promise.resolve(found).then(resolve, reject); },
      };
      return query;
    },
  };
  const Payment = {
    findOne(filter) {
      const query = {
        sort() { return query; },
        then(resolve, reject) {
          const match = payments.find((payment) => Object.entries(filter).every(([key, value]) => payment[key] === value));
          return Promise.resolve(match || null).then(resolve, reject);
        },
      };
      return query;
    },
  };
  const originalLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === "express") return express;
    if (request === "mongoose") return {};
    if (request === "../middleware/auth") return Object.assign(auth, { requireAdmin: () => {} });
    if (request === "../models/payment.cjs") return Payment;
    if (request === "../models/User") return User;
    if (request === "../models/Review") return {};
    if (request === "../utils/activatePro") return { activateMonthlyPro: async () => {} };
    if (request === "../utils/access") return {
      getCoverLetterState: () => ({}),
      getPdfDownloadState: () => ({}),
      hasActivePaidAccess: (candidate) => candidate?.isPaid === true,
    };
    if (request === "./jazzcashRoutes") return {
      syncPendingJazzCashPayment: async (candidate, reference) => {
        calls.jazzcash.push({ userId: candidate._id, reference });
        const payment = payments.find((item) => item.method === "jazzcash" && item.providerOrderId === reference);
        if (payment) payment.status = "paid";
        user.isPaid = true;
        return true;
      },
    };
    return originalLoad.call(this, request, parent, isMain);
  };
  let router;
  try {
    delete require.cache[require.resolve(ROUTE_PATH)];
    router = require(ROUTE_PATH);
  } finally {
    Module._load = originalLoad;
  }
  return { routes, payments, calls, user, auth };
}

function makeRes() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.data = data; return this; },
  };
}

async function invoke(handler, provider, reference, userId = "user-1") {
  const res = makeRes();
  await handler({ user: { id: userId, _id: userId }, params: { provider, reference } }, res);
  return res;
}

async function withEasypaisaConfig(run) {
  const names = ["EASYPAISA_STORE_ID", "EASYPAISA_USERNAME", "EASYPAISA_PASSWORD", "EASYPAISA_ACCOUNT_NUM"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  Object.assign(process.env, { EASYPAISA_STORE_ID: "test-store", EASYPAISA_USERNAME: "test-user", EASYPAISA_PASSWORD: "test-password", EASYPAISA_ACCOUNT_NUM: "test-account" });
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ transactionStatus: "PENDING" }) });
  try { await run(); } finally {
    global.fetch = originalFetch;
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  }
}

test("provider status endpoint remains authenticated and JazzCash checks only its reference", async () => {
  const fixture = createFixture();
  const handlers = fixture.routes.get("GET /check/:provider/:reference");
  assert.equal(handlers[0], fixture.auth);
  const result = await invoke(handlers.at(-1), "jazzcash", "JC-NEW");
  assert.equal(result.statusCode, 200);
  assert.equal(result.data.paymentStatus, "paid");
  assert.deepEqual(fixture.calls.jazzcash, [{ userId: "user-1", reference: "JC-NEW" }]);
  assert.equal(fixture.payments.find((payment) => payment.method === "easypaisa").status, "pending");
});

test("Easypaisa provider status checks only its reference", async () => {
  await withEasypaisaConfig(async () => {
    const fixture = createFixture();
    const handlers = fixture.routes.get("GET /check/:provider/:reference");
    const result = await invoke(handlers.at(-1), "easypaisa", "EP-OLD");
    assert.equal(result.statusCode, 200);
    assert.equal(result.data.paymentStatus, "pending");
    assert.equal(fixture.payments.find((payment) => payment.method === "jazzcash").status, "pending");
    assert.equal(fixture.payments.find((payment) => payment.method === "easypaisa").providerResponse.transactionStatus, "PENDING");
  });
});

test("provider status rejects unsupported, malformed, missing, and non-owned references", async () => {
  const fixture = createFixture();
  const handler = fixture.routes.get("GET /check/:provider/:reference").at(-1);
  assert.equal((await invoke(handler, "unknown", "EP-OLD")).statusCode, 400);
  assert.equal((await invoke(handler, "easypaisa", "invalid/ref")).statusCode, 400);
  assert.equal((await invoke(handler, "jazzcash", "EP-OLD")).statusCode, 404);
  assert.equal((await invoke(handler, "jazzcash", "JC-NEW", "user-2")).statusCode, 404);
  assert.deepEqual(fixture.calls.jazzcash, []);
});
