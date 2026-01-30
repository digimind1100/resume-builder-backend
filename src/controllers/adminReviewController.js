import Review from "../models/reviewModel.js";

/**
 * GET /api/admin/reviews
 * Admin – pending reviews
 */
export const getPendingReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ status: "pending" })
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * PATCH /api/admin/reviews/:id
 */
export const updateReviewStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    review.status = status;
    await review.save();

    res.json({ message: "Review updated", review });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
