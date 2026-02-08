const Review = require("../models/Review");

// GET /api/admin/reviews?status=pending
exports.getPendingReviews = async (req, res) => {
  try {
    const status = req.query.status || "pending";

    const reviews = await Review.find({ status })
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/admin/reviews/:id
exports.updateReviewStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    res.json({ message: "Review updated", review });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
