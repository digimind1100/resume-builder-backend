const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

/* =========================
   ADMIN — GET REVIEWS
========================= */
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};

    const reviews = await Review.find(filter).sort({ createdAt: -1 });
    res.json(reviews);
  } catch (err) {
    console.error("❌ Admin fetch error:", err.message);
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

/* =========================
   ADMIN — APPROVE (FORCED)
========================= */
router.post("/:id/approve", async (req, res) => {
  try {
    const result = await Review.updateOne(
      { _id: req.params.id },
      { $set: { status: "approved" } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Review not found" });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("❌ Admin approve error:", err.message);
    res.status(500).json({ message: "Approve failed" });
  }
});



module.exports = router;
