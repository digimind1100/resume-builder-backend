const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

/* =========================
   USER — Submit Review
========================= */
router.post("/", async (req, res) => {
  try {
    const {userId, name, rating, comment, templateId } = req.body;
if (!userId) {
      return res.status(400).json({ message: "userId required" });
    }
    // rating is required, comment can be optional
    if (!rating) {
      return res.status(400).json({ message: "Rating required" });
    }

    const review = new Review({
  userId,
  name: name || "Anonymous",
  rating,
  comment: comment || "",
  templateId: templateId || "general",
  status: "pending",
});


    await review.save();

    res.status(201).json({
      message: "Review submitted for approval"
    });

  } catch (err) {
    console.error("❌ Review save error:", err.message);
    res.status(500).json({ message: "Failed to submit review" });
  }
});

/* =========================
   PUBLIC — Approved Reviews
========================= */
router.get("/", async (req, res) => {
  try {
    const reviews = await Review.find({ status: "approved" })
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

module.exports = router;
