const express = require("express");
const Review = require("../models/Review");

const router = express.Router();

// POST /api/reviews
router.post("/reviews", async (req, res) => {
  try {
    const { name, rating, review } = req.body;

    if (!name || !rating) {
      return res.status(400).json({ message: "Missing fields" });
    }

    const existing = await Review.findOne({ userId: req.user?.id });
    if (existing) {
      return res.status(400).json({ message: "Review already submitted" });
    }

    await Review.create({
      userId: req.user?.id,
      name,
      rating,
      review,
      status: "pending",
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Review API error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
