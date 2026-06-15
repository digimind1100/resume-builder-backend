const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

async function updateReviewStatus(req, res, status) {
  try {
    const update = { status };

    if (status === "approved") {
      update.showOnHome = req.body.showOnHome === true;
    }

    if (status === "rejected") {
      update.showOnHome = false;
    }

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    return res.json({
      success: true,
      message: `Review ${status}`,
      review,
    });
  } catch (err) {
    console.error(`Admin review ${status} error:`, err.message);
    return res.status(500).json({
      success: false,
      message: `Review ${status} failed`,
    });
  }
}

/* =========================
   ADMIN - GET REVIEWS
========================= */
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};

    const reviews = await Review.find(filter).sort({ createdAt: -1 });
    res.json(reviews);
  } catch (err) {
    console.error("Admin reviews fetch error:", err.message);
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

/* =========================
   ADMIN - APPROVE
========================= */
router.post("/:id/approve", async (req, res) => {
  return updateReviewStatus(req, res, "approved");
});

/* =========================
   ADMIN - REJECT
========================= */
router.post("/:id/reject", async (req, res) => {
  return updateReviewStatus(req, res, "rejected");
});

/* =========================
   ADMIN - UPDATE STATUS
========================= */
router.patch("/:id", async (req, res) => {
  const { status } = req.body;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Status must be approved or rejected",
    });
  }

  return updateReviewStatus(req, res, status);
});

module.exports = router;
