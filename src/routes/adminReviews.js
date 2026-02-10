const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

const {
  getPendingReviews,
  updateReviewStatus
} = require("../controllers/adminReviewController");

// later we’ll add admin auth middleware here

router.patch("/:id", async (req, res) => {
  const { status } = req.body;

  await Review.findByIdAndUpdate(req.params.id, { status });
  res.json({ success: true });
});

router.get("/", async (req, res) => {
  const { status } = req.query;

  const filter = status ? { status } : {};
  const reviews = await Review.find(filter).sort({ createdAt: -1 });

  res.json(reviews)
});


module.exports = router;
