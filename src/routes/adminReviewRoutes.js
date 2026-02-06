const express = require("express");
const router = express.Router();
const Review = require("../models/Review");

/* ADMIN — All Reviews */
router.get("/", async (req, res) => {
  const reviews = await Review.find().sort({ createdAt: -1 });
  res.json(reviews);
});

/* ADMIN — Approve */
router.patch("/:id/approve", async (req, res) => {
  await Review.findByIdAndUpdate(req.params.id, { status: "approved" });
  res.json({ message: "Review approved" });
});

/* ADMIN — Reject */
router.patch("/:id/reject", async (req, res) => {
  await Review.findByIdAndUpdate(req.params.id, { status: "rejected" });
  res.json({ message: "Review rejected" });
});

module.exports = router;
