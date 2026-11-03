const express = require("express");
const dns = require("node:dns").promises;
const { performance } = require("node:perf_hooks");
const requireAuth = require("../middleware/auth");

const router = express.Router();
const HOST = "easypay.easypaisa.com.pk";
const TIMEOUT_MS = 10_000;
const SAFE_ERROR_CODES = new Set([
  "ECONNREFUSED", "ECONNRESET", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND",
  "EAI_AGAIN", "ETIMEDOUT", "CERT_HAS_EXPIRED", "CERT_NOT_YET_VALID",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "DEPTH_ZERO_SELF_SIGNED_CERT",
]);

// TEMPORARY: Remove this diagnostic endpoint after the Easypaisa connectivity diagnosis.
router.get("/easypaisa-connectivity", requireAuth, async (req, res) => {
  const started = performance.now();
  const controller = new AbortController();
  let stage = "dns";
  let rejectTimeout;
  const timeoutPromise = new Promise((resolve, reject) => {
    rejectTimeout = reject;
  });
  const timeout = setTimeout(() => {
    controller.abort();
    const error = new Error("Diagnostic timed out");
    error.code = "ETIMEDOUT";
    rejectTimeout(error);
  }, TIMEOUT_MS);
  let dnsResults = [];

  try {
    dnsResults = await Promise.race([
      dns.lookup(HOST, { all: true, verbatim: true }),
      timeoutPromise,
    ]);
    stage = "https";
    const response = await Promise.race([fetch(`https://${HOST}/`, {
      method: "GET",
      signal: controller.signal,
      redirect: "manual",
    }), timeoutPromise]);

    res.json({
      host: HOST,
      dns: { success: true, addresses: dnsResults },
      connection: { success: true, httpStatus: response.status },
      elapsedMs: Math.round(performance.now() - started),
    });
  } catch (error) {
    const rawCode = error?.cause?.code || error?.code;
    const errorCode = controller.signal.aborted
      ? "ETIMEDOUT"
      : SAFE_ERROR_CODES.has(rawCode)
        ? rawCode
        : "CONNECTIVITY_ERROR";
    const dnsFailed = stage === "dns";

    res.json({
      host: HOST,
      dns: {
        success: !dnsFailed && dnsResults.length > 0,
        addresses: dnsResults,
        ...(dnsFailed ? { errorCode } : {}),
      },
      connection: dnsFailed
        ? { success: false, errorCode: "NOT_ATTEMPTED" }
        : { success: false, errorCode },
      elapsedMs: Math.round(performance.now() - started),
    });
  } finally {
    clearTimeout(timeout);
  }
});

module.exports = router;
