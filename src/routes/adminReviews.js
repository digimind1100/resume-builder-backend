const express = require("express");
const router = express.Router();
const {
  getPendingReviews,
  updateReviewStatus
} = require("../controllers/adminReviewController");

// later we’ll add admin auth middleware here
router.get("/", getPendingReviews);
router.patch("/:id", updateReviewStatus);

module.exports = router;
