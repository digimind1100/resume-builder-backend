const Review = require("../models/Review");
const MIN_REVIEW_LENGTH = 50;

// POST /api/reviews
exports.createReview = async (req, res) => {
  try {
    const { name, rating, comment, templateId } = req.body;
    const cleanComment = typeof comment === "string" ? comment.trim() : "";

    if (!name || !rating || !templateId) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (cleanComment.length < MIN_REVIEW_LENGTH) {
      return res.status(400).json({
        message: `Please write at least ${MIN_REVIEW_LENGTH} characters about your experience`,
      });
    }

    const review = new Review({
      name,
      rating,
      comment: cleanComment,
      templateId
      // status auto = pending
    });

    await review.save();

    res.status(201).json({ message: "Review submitted for approval" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/reviews/approved
exports.getApprovedReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ status: "approved" })
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
