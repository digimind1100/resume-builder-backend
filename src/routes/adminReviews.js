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
    console.error("❌ Admin fetch error:", err);
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

/* =========================
   ADMIN — APPROVE / REJECT
========================= */
router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log("🔥 ADMIN UPDATE HIT", id, status);

    const updatedReview = await Review.findOneAndUpdate(
      { _id: id },                 // 🔥 FORCE MATCH
      { $set: { status } },        // 🔥 FORCE UPDATE
      { new: true }
    );

    console.log("🔥 UPDATED REVIEW:", updatedReview);

    if (!updatedReview) {
      return res.status(404).json({ message: "Review not found" });
    }

    res.json({ success: true, review: updatedReview });
  } catch (err) {
    console.error("❌ Admin update error:", err);
    res.status(500).json({ message: "Update failed" });
  }
});

module.exports = router;
