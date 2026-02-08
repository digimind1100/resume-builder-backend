const Review = require("../models/Review");

// POST /api/reviews
exports.createReview = async (req, res) => {
  try {
    const { name, rating, comment, templateId } = req.body;

    if (!name || !rating || !comment || !templateId) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const review = new Review({
      name,
      rating,
      comment,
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
