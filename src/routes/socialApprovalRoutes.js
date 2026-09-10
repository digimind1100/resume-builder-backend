const express = require("express");
const crypto = require("node:crypto");
const Post = require("../models/PendingSocialPost");
const { ensureIndexes, activeFilter, expirePending } = require("../socialApproval");
const router = express.Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  const secret = process.env.SOCIAL_APPROVAL_API_KEY;
  if (!secret || !secret.trim()) return res.status(503).json({ success: false, message: "Social approval unavailable" });
  const header = req.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  const digest = value => crypto.createHash("sha256").update(value).digest();
  if (!supplied || !crypto.timingSafeEqual(digest(secret), digest(supplied))) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  next();
});
router.use(express.json({ limit: "2mb" }));

const pendingFields = "pendingPostId platform caption imageUrl topic postType status createdAt expiresAt -_id";
const approvedFields = "pendingPostId caption imageUrl approvedAt approvalMessageId expiresAt -_id";
const fail = (res, status, message) => res.status(status).json({ success: false, message });

router.post("/pending", async (req, res) => {
  const body = req.body;
  const allowed = ["platform", "caption", "imageUrl", "topic", "postType"];
  if (!body || Array.isArray(body) || typeof body !== "object" ||
      Object.keys(body).some(key => !allowed.includes(key)) ||
      body.platform !== "facebook" || typeof body.caption !== "string" || !body.caption.trim() ||
      !Post.isHttpsUrl(body.imageUrl) ||
      ["topic", "postType"].some(key => body[key] !== undefined && typeof body[key] !== "string")) {
    return fail(res, 400, "Invalid pending post fields");
  }
  try {
    const windowMs = Post.approvalWindowMs();
    await ensureIndexes();
    await expirePending();
    if (await Post.exists(activeFilter())) return fail(res, 409, "A Facebook post is already awaiting approval");
    const createdAt = new Date();
    const post = await Post.create({
      platform: body.platform, caption: body.caption, imageUrl: body.imageUrl,
      topic: body.topic, postType: body.postType, createdAt,
      expiresAt: new Date(createdAt.getTime() + windowMs), status: "AWAITING_APPROVAL",
    });
    console.log("Pending social post created");
    return res.status(201).json({ success: true, pendingPostId: post.pendingPostId, status: post.status, expiresAt: post.expiresAt });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, "Pending post conflict");
    console.error("Pending social post creation unavailable");
    return fail(res, 503, "Social approval unavailable");
  }
});

router.get("/pending/current", async (req, res) => {
  try {
    await ensureIndexes();
    await expirePending();
    const posts = await Post.find(activeFilter()).select(pendingFields).limit(2).lean();
    if (posts.length > 1) return fail(res, 409, "Ambiguous active pending posts");
    if (!posts.length) return fail(res, 404, "No active pending post");
    return res.json({ success: true, post: posts[0] });
  } catch {
    console.error("Pending social post retrieval unavailable");
    return fail(res, 503, "Social approval unavailable");
  }
});

router.get("/approved/current", async (req, res) => {
  try {
    await ensureIndexes();
    // Multiple approved records are possible; never silently choose a publication target.
    const posts = await Post.find({ platform: "facebook", status: "APPROVED" }).select(approvedFields).limit(2).lean();
    if (posts.length > 1) return fail(res, 409, "Multiple approved posts require explicit selection");
    if (!posts.length) return fail(res, 404, "No approved post");
    return res.json({ success: true, post: posts[0] });
  } catch {
    console.error("Approved social post retrieval unavailable");
    return fail(res, 503, "Social approval unavailable");
  }
});

router.post("/:pendingPostId/mark-published", async (req, res) => {
  const body = req.body || {};
  if (Array.isArray(body) || typeof body !== "object" ||
      Object.keys(body).some(key => key !== "facebookPostId") ||
      (body.facebookPostId !== undefined && (typeof body.facebookPostId !== "string" || !/^[0-9]+(?:_[0-9]+)?$/.test(body.facebookPostId)))) {
    return fail(res, 400, "Invalid publication receipt");
  }
  try {
    await ensureIndexes();
    const update = { $set: { status: "PUBLISHED" }, $currentDate: { publishedAt: true } };
    if (body.facebookPostId !== undefined) update.$set.facebookPostId = body.facebookPostId;
    const post = await Post.findOneAndUpdate({ pendingPostId: req.params.pendingPostId, platform: "facebook", status: "APPROVED" }, update, { new: true, runValidators: true });
    if (!post) return fail(res, 409, "Post is not approved or does not exist");
    return res.json({ success: true, pendingPostId: post.pendingPostId, status: post.status, publishedAt: post.publishedAt });
  } catch {
    console.error("Social post publication receipt unavailable");
    return fail(res, 503, "Social approval unavailable");
  }
});

router.use((error, req, res, next) => fail(res, error.type === "entity.too.large" ? 413 : 400, "Invalid request body"));
module.exports = router;
