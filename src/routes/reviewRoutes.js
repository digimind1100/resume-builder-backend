import express from "express";
import {
  submitReview,
  getApprovedReviews,
} from "../controllers/reviewController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, submitReview);
router.get("/", getApprovedReviews);

export default router;
