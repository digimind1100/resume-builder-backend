import express from "express";
import {
  getPendingReviews,
  updateReviewStatus,
} from "../controllers/adminReviewController.js";
import { protect, admin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, admin, getPendingReviews);
router.patch("/:id", protect, admin, updateReviewStatus);

export default router;
