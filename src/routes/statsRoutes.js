const express = require("express");
const Stats = require("../models/Stats");
const Review = require("../models/Review");
const requireAuth = require("../middleware/auth");
const { getPdfDownloadState } = require("../utils/access");

const router = express.Router();

const GLOBAL_STATS_KEY = "global";

async function getStatsDocument() {
  return Stats.findOneAndUpdate(
    { key: GLOBAL_STATS_KEY },
    { $setOnInsert: { key: GLOBAL_STATS_KEY } },
    { new: true, upsert: true }
  );
}

async function getReviewSummary() {
  const [summary] = await Review.aggregate([
    { $match: { status: "approved" } },
    {
      $group: {
        _id: null,
        reviewCount: { $sum: 1 },
        averageRating: { $avg: "$rating" },
      },
    },
  ]);

  return {
    reviewCount: summary?.reviewCount || 0,
    averageRating: Number((summary?.averageRating || 0).toFixed(1)),
  };
}

router.get("/", async (req, res) => {
  try {
    const [stats, reviews] = await Promise.all([
      getStatsDocument(),
      getReviewSummary(),
    ]);

    res.json({
      success: true,
      stats: {
        aiDownloads: stats.aiDownloads,
        nonAiDownloads: stats.nonAiDownloads,
        resumesCreated: stats.aiDownloads + stats.nonAiDownloads,
        aiSuggestionsGenerated: stats.aiSuggestionsGenerated,
        ...reviews,
      },
    });
  } catch (err) {
    console.error("Stats fetch error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch stats",
    });
  }
});

router.get("/download/access", requireAuth, async (req, res) => {
  try {
    const downloadState = getPdfDownloadState(req.user);

    res.json({
      success: true,
      emailVerified: req.user.emailVerified === true,
      canDownloadPdf:
        req.user.emailVerified === true && downloadState.canDownloadPdf,
      paymentRequired:
        req.user.emailVerified === true && downloadState.paymentRequired,
      pdfDownloadCount: downloadState.pdfDownloadCount,
      remainingFreePdfDownloads: downloadState.remainingFreePdfDownloads,
      hasPaidAccess: downloadState.hasPaidAccess,
      accessUntil: req.user.accessUntil,
    });
  } catch (err) {
    console.error("Download access error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to check download access",
    });
  }
});

router.post("/download", requireAuth, async (req, res) => {
  try {
    const { type } = req.body;

    if (req.user.emailVerified !== true) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before downloading PDF",
      });
    }

    if (!["ai", "nonAi"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Download type must be ai or nonAi",
      });
    }

    const now = new Date();
    const downloadState = getPdfDownloadState(req.user, now);

    if (downloadState.paymentRequired) {
      return res.status(402).json({
        success: false,
        paymentRequired: true,
        canDownloadPdf: false,
        userId: req.user._id,
        email: req.user.email,
        message: "Free PDF download already used. Please upgrade to continue downloading.",
        pdfDownloadCount: downloadState.pdfDownloadCount,
        remainingFreePdfDownloads: 0,
        accessUntil: req.user.accessUntil,
      });
    }

    req.user.pdfDownloadCount = downloadState.pdfDownloadCount + 1;
    req.user.lastPdfDownloadedAt = now;
    if (!req.user.firstPdfDownloadedAt) {
      req.user.firstPdfDownloadedAt = now;
    }
    await req.user.save();

    const updatedDownloadState = getPdfDownloadState(req.user, now);
    const increment =
      type === "ai" ? { aiDownloads: 1 } : { nonAiDownloads: 1 };

    const stats = await Stats.findOneAndUpdate(
      { key: GLOBAL_STATS_KEY },
      { $setOnInsert: { key: GLOBAL_STATS_KEY }, $inc: increment },
      { new: true, upsert: true }
    );

    res.json({
      success: true,
      paymentRequired: false,
      canDownloadPdf: updatedDownloadState.canDownloadPdf,
      userId: req.user._id,
      email: req.user.email,
      pdfDownloadCount: updatedDownloadState.pdfDownloadCount,
      remainingFreePdfDownloads:
        updatedDownloadState.remainingFreePdfDownloads,
      accessUntil: req.user.accessUntil,
      stats: {
        aiDownloads: stats.aiDownloads,
        nonAiDownloads: stats.nonAiDownloads,
        resumesCreated: stats.aiDownloads + stats.nonAiDownloads,
        aiSuggestionsGenerated: stats.aiSuggestionsGenerated,
      },
    });
  } catch (err) {
    console.error("Stats download error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to track download",
    });
  }
});

router.post("/ai-suggestion", async (req, res) => {
  try {
    const count = Math.max(1, Number(req.body?.count) || 1);

    const stats = await Stats.findOneAndUpdate(
      { key: GLOBAL_STATS_KEY },
      {
        $setOnInsert: { key: GLOBAL_STATS_KEY },
        $inc: { aiSuggestionsGenerated: count },
      },
      { new: true, upsert: true }
    );

    res.json({
      success: true,
      aiSuggestionsGenerated: stats.aiSuggestionsGenerated,
    });
  } catch (err) {
    console.error("Stats AI suggestion error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to track AI suggestions",
    });
  }
});

module.exports = router;
