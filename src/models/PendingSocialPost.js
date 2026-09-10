const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");

function isHttpsUrl(value) {
  if (typeof value !== "string" || value !== value.trim() || /[\s\u0000-\u001f]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

function approvalWindowMs() {
  const hours = Number(process.env.SOCIAL_APPROVAL_WINDOW_HOURS || 24);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 168) {
    throw new Error("Invalid social approval window configuration");
  }
  return hours * 60 * 60 * 1000;
}

const schema = new mongoose.Schema({
  pendingPostId: { type: String, required: true, unique: true, default: randomUUID, immutable: true },
  platform: { type: String, required: true, enum: ["facebook"], immutable: true },
  caption: { type: String, required: true, immutable: true, validate: value => !!value.trim() },
  imageUrl: { type: String, required: true, immutable: true, validate: isHttpsUrl },
  topic: { type: String, immutable: true },
  postType: { type: String, immutable: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
  expiresAt: { type: Date, required: true, default: () => new Date(Date.now() + approvalWindowMs()), immutable: true },
  status: {
    type: String, required: true, default: "AWAITING_APPROVAL",
    enum: ["AWAITING_APPROVAL", "APPROVED", "REJECTED", "EXPIRED", "PUBLISHED"],
  },
  approvedAt: Date,
  rejectedAt: Date,
  publishedAt: Date,
  approvalMessageId: String,
  approvalSenderWaId: String,
  facebookPostId: String,
}, { bufferCommands: false });

// Expired records are retained. Cleanup releases this slot without deleting audit data.
schema.index({ platform: 1 }, {
  name: "one_awaiting_post_per_platform", unique: true,
  partialFilterExpression: { status: "AWAITING_APPROVAL" },
});

module.exports = mongoose.model("PendingSocialPost", schema);
module.exports.isHttpsUrl = isHttpsUrl;
module.exports.approvalWindowMs = approvalWindowMs;
