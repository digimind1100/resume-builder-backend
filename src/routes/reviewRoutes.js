const express = require("express");
const router = express.Router();
const Review = require("../models/Review");
const requireAuth = require("../middleware/auth");
const { getPdfDownloadState, hasActivePaidAccess } = require("../utils/access");

function reviewAllowsAccess(review) {
  return ["pending", "approved"].includes(review?.status);
}

/*
 * USER: submit review.
 * Review submission requires verified email. PDF download access is enforced
 * separately by the download gate.
 */
router.post("/", requireAuth, async (req, res) => {
  try {
    const { name, rating, comment, templateId } = req.body;
    const downloadState = getPdfDownloadState(req.user);
    const canAccessPremium =
      hasActivePaidAccess(req.user) || downloadState.canDownloadPdf;

    if (req.user.emailVerified !== true) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before submitting a review",
      });
    }

    if (!rating) {
      return res.status(400).json({
        success: false,
        message: "Rating required",
      });
    }

    const existingReview = await Review.findOne({ userId: req.user._id });

    if (existingReview && reviewAllowsAccess(existingReview)) {
      return res.json({
        success: true,
        message: "Review already submitted",
        canAccessPremium,
        canDownloadPdf: downloadState.canDownloadPdf,
        paymentRequired: downloadState.paymentRequired,
        reviewStatus: existingReview.status,
      });
    }

    const review = existingReview || new Review({ userId: req.user._id });

    review.name = name || req.user.fullName || "Anonymous";
    review.rating = rating;
    review.comment = comment || "No comment";
    review.templateId = templateId || "general";
    review.status = "pending";

    await review.save();

    res.status(201).json({
      success: true,
      message: "Review submitted for approval",
      canAccessPremium,
      canDownloadPdf: downloadState.canDownloadPdf,
      paymentRequired: downloadState.paymentRequired,
      reviewStatus: review.status,
    });
  } catch (err) {
    console.error("Review save error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to submit review",
    });
  }
});

/*
 * USER: check review gate status.
 */
router.get("/status", requireAuth, async (req, res) => {
  try {
    const review = await Review.findOne({ userId: req.user._id }).select(
      "status createdAt updatedAt"
    );
    const downloadState = getPdfDownloadState(req.user);
    const canAccessPremium =
      hasActivePaidAccess(req.user) || downloadState.canDownloadPdf;

    res.json({
      success: true,
      hasSubmittedReview: Boolean(review),
      canAccessPremium,
      canDownloadPdf: downloadState.canDownloadPdf,
      paymentRequired: downloadState.paymentRequired,
      reviewStatus: review?.status || null,
      hasReviewAccess: reviewAllowsAccess(review),
    });
  } catch (err) {
    console.error("Review status error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to check review status",
    });
  }
});

/*
 * PUBLIC: approved reviews for website review page.
 */
router.get("/", async (req, res) => {
  try {
    const reviews = await Review.find({ status: "approved" }).sort({
      createdAt: -1,
    });

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

module.exports = router;
