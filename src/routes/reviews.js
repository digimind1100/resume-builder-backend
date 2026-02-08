const express = require("express");
const router = express.Router();
const { createReview, getApprovedReviews } = require("../controllers/reviewController");

router.post("/", createReview);
router.get("/approved", getApprovedReviews);

module.exports = router;
