const mongoose = require("mongoose");
const PendingSocialPost = require("./models/PendingSocialPost");
const WhatsAppApproval = require("./models/WhatsAppApproval");

let indexReady;
function ensureIndexes() {
  if (!indexReady) {
    indexReady = Promise.all([
      PendingSocialPost.createIndexes(), WhatsAppApproval.createIndexes(),
    ]).catch(error => { indexReady = undefined; throw error; });
  }
  return indexReady;
}

function activeFilter() {
  return {
    platform: "facebook", status: "AWAITING_APPROVAL",
    $expr: { $gt: ["$expiresAt", "$$NOW"] },
  };
}

async function expirePending(session) {
  await PendingSocialPost.updateMany({
    platform: "facebook", status: "AWAITING_APPROVAL",
    $expr: { $lte: ["$expiresAt", "$$NOW"] },
  }, { $set: { status: "EXPIRED" } }, { session });
}

async function recordCommand({ command, sender, messageId }) {
  await ensureIndexes();
  // Expiry cleanup is independently durable even if association is rolled back.
  await expirePending();
  const session = await mongoose.startSession();
  let target; // Pin the first selection across transaction retries; never retarget.
  let outcome;
  try {
    await session.withTransaction(async () => {
      outcome = "REQUIRES_ASSOCIATION";
      const [approval] = await WhatsAppApproval.create([{
        whatsappMessageId: messageId, senderWaId: sender, command,
      }], { session });
      const candidates = await PendingSocialPost.find(activeFilter()).limit(2).session(session);
      if (target === undefined) target = candidates.length === 1 ? candidates[0].pendingPostId : null;
      if (candidates.length > 1) { outcome = "AMBIGUOUS"; return; }
      if (!target || candidates.length !== 1 || candidates[0].pendingPostId !== target) return;
      const post = await PendingSocialPost.findOneAndUpdate({
        ...activeFilter(), pendingPostId: target,
      }, {
        $set: {
          status: command === "APPROVE" ? "APPROVED" : "REJECTED",
          approvalMessageId: messageId, approvalSenderWaId: sender,
        },
        $currentDate: { [command === "APPROVE" ? "approvedAt" : "rejectedAt"]: true },
      }, { session, new: true, runValidators: true });
      if (!post) return;
      await WhatsAppApproval.updateOne({ _id: approval._id }, { $set: {
        status: "ASSOCIATED", pendingPostId: post.pendingPostId, expiresAt: post.expiresAt,
      } }, { session, runValidators: true });
      outcome = "ASSOCIATED";
    }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
    // Also materialize expiry if the deadline passed between selection and update.
    await expirePending();
    if (outcome === "AMBIGUOUS") console.warn("Ambiguous active pending posts");
    else if (outcome === "ASSOCIATED") console.log("WhatsApp approval associated:", command);
    else console.log("Approval received with no active pending post");
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.whatsappMessageId === 1) {
      console.log("Duplicate WhatsApp approval ignored");
      return;
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

module.exports = { ensureIndexes, activeFilter, expirePending, recordCommand };
