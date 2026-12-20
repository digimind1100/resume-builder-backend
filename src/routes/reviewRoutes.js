const express = require("express");
const router = express.Router();
const Review = require("../models/Review");
const requireAuth = require("../middleware/auth");
const { getPdfDownloadState } = require("../utils/access");

function reviewAllowsAccess(review) {
  return ["pending", "approved"].includes(review?.status);
}

const MIN_REVIEW_LENGTH = 50;
const ALLOWED_REVIEW_GENDERS = new Set(["male", "female"]);
const MAX_REVIEW_PHOTO_LENGTH = 750000;

function cleanReviewPhotoUrl(photoUrl) {
  if (typeof photoUrl !== "string") return "";

  const trimmedPhotoUrl = photoUrl.trim();
  const isSupportedImage =
    /^data:image\/(?:png|jpe?g|webp);base64,/i.test(trimmedPhotoUrl) ||
    /^https?:\/\//i.test(trimmedPhotoUrl);

  if (!isSupportedImage || trimmedPhotoUrl.length > MAX_REVIEW_PHOTO_LENGTH) {
    return "";
  }

  return trimmedPhotoUrl;
}

/*
 * USER: submit review.
 * Review submission requires verified email. PDF download access is enforced
 * separately by the download gate.
 */
router.post("/", requireAuth, async (req, res) => {
  try {
    const { name, rating, comment, templateId, gender, showPhoto, photoUrl } = req.body;
    const cleanComment = typeof comment === "string" ? comment.trim() : "";
    const cleanGender =
      typeof gender === "string" && ALLOWED_REVIEW_GENDERS.has(gender.toLowerCase())
        ? gender.toLowerCase()
        : "";
    const cleanPhotoUrl = cleanReviewPhotoUrl(photoUrl);
    const selectedPhotoUrl = cleanPhotoUrl || req.user.picture || "";
    const shouldShowPhoto = showPhoto === true && Boolean(selectedPhotoUrl);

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

    if (cleanComment.length < MIN_REVIEW_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Please write at least ${MIN_REVIEW_LENGTH} characters about your experience`,
      });
    }

    const existingReview = await Review.findOne({ userId: req.user._id });
    const downloadState = getPdfDownloadState(
      req.user,
      new Date(),
      reviewAllowsAccess(existingReview) || !existingReview
    );

    if (existingReview && reviewAllowsAccess(existingReview)) {
      return res.json({
        success: true,
        message: "Review already submitted",
        canAccessPremium: downloadState.hasPaidAccess,
        canDownloadPdf: downloadState.canDownloadPdf,
        paymentRequired: downloadState.paymentRequired,
        reviewStatus: existingReview.status,
      });
    }

    const review = existingReview || new Review({ userId: req.user._id });

    review.name = name || req.user.fullName || "Anonymous";
    review.rating = rating;
    review.comment = cleanComment;
    review.gender = cleanGender;
    review.showPhoto = shouldShowPhoto;
    review.photoUrl = shouldShowPhoto ? selectedPhotoUrl : null;
    review.templateId = templateId || "general";
    review.status = "pending";
    review.showOnHome = false;

    await review.save();

    res.status(201).json({
      success: true,
      message: "Review submitted for approval",
      canAccessPremium: downloadState.hasPaidAccess,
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
    const downloadState = getPdfDownloadState(
      req.user,
      new Date(),
      reviewAllowsAccess(review)
    );

    res.json({
      success: true,
      hasSubmittedReview: Boolean(review),
      canAccessPremium: downloadState.hasPaidAccess,
      canDownloadPdf: downloadState.canDownloadPdf,
      paymentRequired: downloadState.paymentRequired,
      reviewStatus: review?.status || null,
      hasReviewAccess: reviewAllowsAccess(review),
      freeDownloadAllowance: downloadState.freeDownloadAllowance,
      remainingFreePdfDownloads: downloadState.remainingFreePdfDownloads,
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
    const { status = "approved", showOnHome, limit } = req.query;
    const filter = { status };

    if (showOnHome === "true") {
      filter.showOnHome = true;
    }

    const query = Review.find(filter).sort({ createdAt: -1 });
    const parsedLimit = Number.parseInt(limit, 10);

    if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
      query.limit(Math.min(parsedLimit, 100));
    }

    const reviews = await query;

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

module.exports = router;
