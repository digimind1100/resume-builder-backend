const express = require("express");
const crypto = require("node:crypto");
const WhatsAppApproval = require("../models/WhatsAppApproval");
const router = express.Router();

router.get("/webhook", (req, res) => {
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!expectedToken) {
    console.error("WhatsApp webhook configuration error: WHATSAPP_VERIFY_TOKEN is missing");
    return res.sendStatus(403);
  }

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    token === expectedToken &&
    typeof challenge === "string"
  ) {
    console.log("WhatsApp webhook verified");
    return res.status(200).type("text/plain").send(challenge);
  }

  return res.sendStatus(403);
});

function stringOrUndefined(value) {
  return typeof value === "string" ? value : undefined;
}

function parseMessage(message) {
  if (!message || typeof message !== "object") return null;

  const type = stringOrUndefined(message.type);
  let text;
  if (type === "text") {
    text = stringOrUndefined(message.text?.body);
  } else if (
    type === "interactive" &&
    message.interactive?.type === "button_reply"
  ) {
    text = stringOrUndefined(message.interactive.button_reply?.id);
  } else {
    return null;
  }

  return {
    sender: stringOrUndefined(message.from),
    messageId: stringOrUndefined(message.id),
    command: text,
  };
}

let indexReady;
async function handleApprovalCommand({ command, sender, messageId }) {
  const approver = process.env.WHATSAPP_APPROVER_WA_ID;
  if (!approver || sender !== approver) {
    console.log("unauthorized WhatsApp approval sender");
    return;
  }
  if (!messageId || !messageId.trim()) return;
  // Explicitly ensure uniqueness even when automatic index creation is disabled.
  if (!indexReady) {
    indexReady = WhatsAppApproval.createIndexes().catch((error) => {
      indexReady = undefined;
      throw error;
    });
  }
  await indexReady;
  try {
    await WhatsAppApproval.create({ whatsappMessageId: messageId, senderWaId: sender, command });
    console.log("WhatsApp approval stored:", command, "REQUIRES_ASSOCIATION");
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.whatsappMessageId === 1) {
      console.log("Duplicate WhatsApp approval ignored");
      return;
    }
    throw error;
  }
}

router.post("/webhook", express.raw({ type: "application/json", limit: "2mb", inflate: false }), async (req, res) => {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) {
    console.error("WhatsApp webhook signature configuration missing");
    return res.sendStatus(503);
  }
  const signature = req.get("X-Hub-Signature-256");
  if (!Buffer.isBuffer(req.body) || !/^sha256=[a-fA-F0-9]{64}$/.test(signature || "")) {
    return res.sendStatus(403);
  }
  const expected = crypto.createHmac("sha256", secret).update(req.body).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"))) {
    return res.sendStatus(403);
  }
  let body;
  try { body = JSON.parse(req.body.toString("utf8")); }
  catch { return res.sendStatus(400); }
  if (body?.object !== "whatsapp_business_account") return res.sendStatus(200);
  const entries = Array.isArray(body.entry) ? body.entry : [];

  try {
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field !== "messages") continue;
        const messages = Array.isArray(change.value?.messages)
          ? change.value.messages
          : [];

        for (const message of messages) {
          const parsed = parseMessage(message);
          if (parsed?.command === "APPROVE" || parsed?.command === "REJECT") {
            await handleApprovalCommand(parsed);
          }
        }
      }
    }
    return res.sendStatus(200);
  } catch {
    console.error("WhatsApp approval storage unavailable");
    return res.sendStatus(503);
  }
});

// Prevent parser errors or raw payload details reaching the global error logger.
router.use((error, req, res, next) => {
  res.sendStatus(error.type === "entity.too.large" ? 413 : 400);
});

module.exports = router;
