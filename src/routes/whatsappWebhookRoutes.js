const express = require("express");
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
    timestamp: stringOrUndefined(message.timestamp),
    type,
    text,
    command: text?.trim().toUpperCase(),
  };
}

function handleApprovalCommand({ command, sender, messageId, timestamp }) {
  // Placeholder only. Before connecting ANY Facebook publishing, implement:
  // - authorization of the permitted WhatsApp sender;
  // - persistent message ID deduplication/idempotency;
  // - association with the exact pending post;
  // - expiry/stale approval protection;
  // - Meta X-Hub-Signature-256 verification using the original raw body.
  // sender, messageId and timestamp are available for those future checks.
  // Log only the allowlisted command, never payloads or sender details.
  console.log("WhatsApp approval command received:", command);
}

router.post("/webhook", (req, res) => {
  // Acknowledge promptly. This placeholder performs no external work.
  res.sendStatus(200);

  if (req.body?.object !== "whatsapp_business_account") return;
  const entries = Array.isArray(req.body.entry) ? req.body.entry : [];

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
          handleApprovalCommand(parsed);
        }
      }
    }
  }
});

module.exports = router;
