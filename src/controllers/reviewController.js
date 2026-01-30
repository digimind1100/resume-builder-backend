import Review from "../models/reviewModel.js";

/**
 * POST /api/reviews
 * Submit review (verified user)
 */
export const submitReview = async (req, res) => {
  try {
    const { rating, text } = req.body;

    if (!rating || !text) {
      return res.status(400).json({ message: "Rating and text are required" });
    }

    const existing = await Review.findOne({ userId: req.user._id });
    if (existing) {
      return res
        .status(400)
        .json({ message: "You have already submitted a review" });
    }

    const review = await Review.create({
      userId: req.user._id,
      name: req.user.name,
      jobTitle: req.user.jobTitle || "",
      profileImage: req.user.profileImage || "",
      rating,
      text,
    });

    res.status(201).json({
      message: "Review submitted and pending approval",
      review,
    });
  } catch (err) {
    console.error("Submit review error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET /api/reviews
 * Public – approved reviews
 */
export const getApprovedReviews = async (req, res) => {
  try {
    const { limit } = req.query;

    const query = Review.find({ status: "approved" })
      .sort({ createdAt: -1 });

    if (limit) query.limit(Number(limit));

    const reviews = await query;

    res.json(reviews);
  } catch (err) {
    console.error("Get reviews error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
