const express = require("express");
const Stats = require("../models/Stats");
const Review = require("../models/Review");
const requireAuth = require("../middleware/auth");
const {
  getCoverLetterState,
  getPdfDownloadState,
} = require("../utils/access");
const {
  getExcludedDownloadSuccessState,
  isDownloadCounterExcluded,
} = require("../utils/downloadCounterExclusions");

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
        wordDownloads: stats.wordDownloads || 0,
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
    const isExcludedDownloadCounterUser = isDownloadCounterExcluded(req.user);
    const review = await Review.findOne({ userId: req.user._id }).select("status");
    const hasReviewAccess = ["pending", "approved"].includes(review?.status);
    const downloadState = isExcludedDownloadCounterUser
      ? getExcludedDownloadSuccessState(req.user)
      : getPdfDownloadState(req.user, new Date(), hasReviewAccess);

    res.json({
      success: true,
      emailVerified: req.user?.emailVerified === true,
      canDownloadPdf:
        req.user?.emailVerified === true && downloadState.canDownloadPdf,
      paymentRequired:
        req.user?.emailVerified === true &&
        !isExcludedDownloadCounterUser &&
        downloadState.paymentRequired,
      pdfDownloadCount: downloadState.pdfDownloadCount,
      wordDownloadCount: downloadState.wordDownloadCount,
      remainingFreePdfDownloads: downloadState.remainingFreePdfDownloads,
      freeDownloadAllowance: downloadState.freeDownloadAllowance,
      hasReviewAccess,
      hasPaidAccess: downloadState.hasPaidAccess,
      accessUntil: req.user?.accessUntil,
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
    const { type, format = "pdf" } = req.body;
    if (!["pdf", "word", "docx"].includes(format)) {
      return res.status(400).json({ success: false, message: "Download format must be pdf, word or docx" });
    }
    const isWord = format === "word" || format === "docx";

    if (req.user?.emailVerified !== true) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before downloading a resume",
      });
    }

    if (!["ai", "nonAi"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Download type must be ai or nonAi",
      });
    }

    const now = new Date();
    const isExcludedDownloadCounterUser = isDownloadCounterExcluded(req.user);
    const review = await Review.findOne({ userId: req.user._id }).select("status");
    const hasReviewAccess = ["pending", "approved"].includes(review?.status);
    const downloadState = isExcludedDownloadCounterUser
      ? getExcludedDownloadSuccessState(req.user, now)
      : getPdfDownloadState(req.user, now, hasReviewAccess);

    if (!isExcludedDownloadCounterUser && downloadState.paymentRequired) {
      return res.status(402).json({
        success: false,
        paymentRequired: true,
        canDownloadPdf: false,
        userId: req.user?._id,
        email: req.user?.email,
        message: hasReviewAccess
          ? "You have used all 3 free downloads available after submitting a review."
          : "Please submit a review before downloading a resume.",
        pdfDownloadCount: downloadState.pdfDownloadCount,
      wordDownloadCount: downloadState.wordDownloadCount,
        remainingFreePdfDownloads: 0,
        accessUntil: req.user?.accessUntil,
      });
    }

    let updatedDownloadState;
    let stats;

    if (isExcludedDownloadCounterUser) {
      // These internal/test accounts must complete the PDF flow normally, but
      // their downloads are excluded from both user and global statistics.
      updatedDownloadState = getExcludedDownloadSuccessState(req.user, now);
      stats = await getStatsDocument();
    } else {
      const countField = isWord ? "wordDownloadCount" : "pdfDownloadCount";
      const firstField = isWord ? "firstWordDownloadedAt" : "firstPdfDownloadedAt";
      const lastField = isWord ? "lastWordDownloadedAt" : "lastPdfDownloadedAt";
      req.user[countField] = downloadState[countField] + 1;
      if (hasReviewAccess && !downloadState.hasPaidAccess) {
        req.user.reviewFreeDownloadCount =
          Math.max(0, Number(req.user.reviewFreeDownloadCount) || 0) + 1;
      }
      req.user[lastField] = now;
      if (!req.user[firstField]) req.user[firstField] = now;
      await req.user.save();

      updatedDownloadState = getPdfDownloadState(req.user, now, hasReviewAccess);
      const increment =
        type === "ai" ? { aiDownloads: 1 } : { nonAiDownloads: 1 };

      if (isWord) increment.wordDownloads = 1;

      stats = await Stats.findOneAndUpdate(
        { key: GLOBAL_STATS_KEY },
        { $setOnInsert: { key: GLOBAL_STATS_KEY }, $inc: increment },
        { new: true, upsert: true }
      );
    }

    res.json({
      success: true,
      paymentRequired: false,
      canDownloadPdf: updatedDownloadState.canDownloadPdf,
      userId: req.user?._id,
      email: req.user?.email,
      pdfDownloadCount: updatedDownloadState.pdfDownloadCount,
      wordDownloadCount: updatedDownloadState.wordDownloadCount,
      remainingFreePdfDownloads:
        updatedDownloadState.remainingFreePdfDownloads,
      freeDownloadAllowance: updatedDownloadState.freeDownloadAllowance,
      hasReviewAccess,
      accessUntil: req.user?.accessUntil,
      stats: {
        aiDownloads: stats.aiDownloads,
        nonAiDownloads: stats.nonAiDownloads,
        wordDownloads: stats.wordDownloads || 0,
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

router.get("/cover-letter/access", requireAuth, async (req, res) => {
  try {
    const coverLetterState = getCoverLetterState(req.user);

    res.json({
      success: true,
      emailVerified: req.user.emailVerified === true,
      canGenerateCoverLetter:
        req.user.emailVerified === true &&
        coverLetterState.canGenerateCoverLetter,
      paymentRequired:
        req.user.emailVerified === true && coverLetterState.paymentRequired,
      coverLetterGenerateCount: coverLetterState.coverLetterGenerateCount,
      remainingFreeCoverLetters: coverLetterState.remainingFreeCoverLetters,
      hasPaidAccess: coverLetterState.hasPaidAccess,
      accessUntil: req.user.accessUntil,
    });
  } catch (err) {
    console.error("Cover letter access error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to check cover letter access",
    });
  }
});

router.post("/cover-letter/generate", requireAuth, async (req, res) => {
  try {
    if (req.user.emailVerified !== true) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before generating a cover letter",
      });
    }

    const now = new Date();
    const coverLetterState = getCoverLetterState(req.user, now);

    if (coverLetterState.paymentRequired) {
      return res.status(402).json({
        success: false,
        paymentRequired: true,
        canGenerateCoverLetter: false,
        userId: req.user._id,
        email: req.user.email,
        message:
          "Free cover letter generation already used. Please upgrade to continue.",
        coverLetterGenerateCount:
          coverLetterState.coverLetterGenerateCount,
        remainingFreeCoverLetters: 0,
        accessUntil: req.user.accessUntil,
      });
    }

    req.user.coverLetterGenerateCount =
      coverLetterState.coverLetterGenerateCount + 1;
    req.user.lastCoverLetterGeneratedAt = now;
    if (!req.user.firstCoverLetterGeneratedAt) {
      req.user.firstCoverLetterGeneratedAt = now;
    }
    await req.user.save();

    const updatedCoverLetterState = getCoverLetterState(req.user, now);

    res.json({
      success: true,
      paymentRequired: false,
      canGenerateCoverLetter:
        updatedCoverLetterState.canGenerateCoverLetter,
      userId: req.user._id,
      email: req.user.email,
      coverLetterGenerateCount:
        updatedCoverLetterState.coverLetterGenerateCount,
      remainingFreeCoverLetters:
        updatedCoverLetterState.remainingFreeCoverLetters,
      accessUntil: req.user.accessUntil,
    });
  } catch (err) {
    console.error("Cover letter generate usage error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to mark cover letter generation",
    });
  }
});

router.post("/cover-letter/download", requireAuth, async (req, res) => {
  try {
    const format = String(req.body?.format || "").trim().toLowerCase();

    if (!req.user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before downloading a cover letter",
      });
    }

    if (!['pdf', 'word', 'doc', 'docx'].includes(format)) {
      return res.status(400).json({
        success: false,
        message: "Cover letter format must be pdf or word",
      });
    }

    const normalizedFormat = format === "pdf" ? "pdf" : "word";
    const countField =
      normalizedFormat === "pdf"
        ? "coverLetterPdfDownloadCount"
        : "coverLetterWordDownloadCount";
    const now = new Date();
    const update = {
      $inc: { [countField]: 1 },
      $set: { lastCoverLetterDownloadedAt: now },
    };

    if (!req.user.firstCoverLetterDownloadedAt) {
      update.$set.firstCoverLetterDownloadedAt = now;
    }

    await req.user.updateOne(update);

    const pdfDownloads =
      Number(req.user.coverLetterPdfDownloadCount || 0) +
      (normalizedFormat === "pdf" ? 1 : 0);
    const wordDownloads =
      Number(req.user.coverLetterWordDownloadCount || 0) +
      (normalizedFormat === "word" ? 1 : 0);

    return res.json({
      success: true,
      format: normalizedFormat,
      coverLetterDownloads: {
        total: pdfDownloads + wordDownloads,
        pdf: pdfDownloads,
        word: wordDownloads,
      },
    });
  } catch (err) {
    console.error("Cover letter download tracking error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to track cover letter download",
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
