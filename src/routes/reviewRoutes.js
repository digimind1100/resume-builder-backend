const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

/* USER — Submit Review */
router.post("/", async (req, res) => {
  try {
    const { name, rating, comment } = req.body;

    if (!rating || !comment) {
      return res.status(400).json({ message: "Rating and comment required" });
    }

    const review = new Review({ name, rating, comment });
    await review.save();

    res.status(201).json({ message: "Review submitted for approval" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

/* PUBLIC — Approved Reviews */
router.get("/", async (req, res) => {
  const reviews = await Review.find({ status: "approved" }).sort({ createdAt: -1 });
  res.json(reviews);
});

module.exports = router;
