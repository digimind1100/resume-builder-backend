const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  whatsappMessageId: { type: String, required: true, unique: true },
  senderWaId: { type: String, required: true },
  command: { type: String, enum: ["APPROVE", "REJECT"], required: true },
  receivedAt: { type: Date, default: Date.now, required: true },
  status: {
    type: String,
    enum: ["REQUIRES_ASSOCIATION", "ASSOCIATED"],
    default: "REQUIRES_ASSOCIATION",
    required: true,
  },
  // Set only together with the exact pending post transition in a transaction.
  pendingPostId: { type: String, default: null },
  // Null means expiry is not established, never an unlimited publishing grant.
  expiresAt: { type: Date, default: null },
  expiredAt: { type: Date, default: null },
}, { bufferCommands: false });

// No TTL: retaining message IDs prevents replay after expiry.
module.exports = mongoose.model("WhatsAppApproval", schema);
