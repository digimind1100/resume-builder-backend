const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Review = require("../models/Review");

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function reviewAllowsAccess(review) {
  return ["pending", "approved"].includes(review?.status);
}

async function getReviewGate(userId) {
  const review = await Review.findOne({ userId }).select("status");

  return {
    hasSubmittedReview: Boolean(review),
    reviewStatus: review?.status || null,
    hasReviewAccess: reviewAllowsAccess(review),
  };
}

function buildAuthUser(user, reviewGate) {
  const canAccessPremium = user.isPaid === true || reviewGate.hasReviewAccess;

  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isPaid: canAccessPremium,
    canAccessPremium,
    hasSubmittedReview: reviewGate.hasSubmittedReview,
    reviewStatus: reviewGate.reviewStatus,
    plan: user.plan,
    accessUntil: user.accessUntil,
  };
}

/*
 * POST /api/auth/signup
 */
router.post("/signup", async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
    });

    return res.status(201).json({
      success: true,
      token: signToken(user),
      user: buildAuthUser(user, {
        hasSubmittedReview: false,
        reviewStatus: null,
        hasReviewAccess: false,
      }),
    });
  } catch (err) {
    console.error("SIGNUP ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Signup failed",
    });
  }
});

/*
 * POST /api/auth/login
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const reviewGate = await getReviewGate(user._id);

    res.json({
      success: true,
      token: signToken(user),
      user: buildAuthUser(user, reviewGate),
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});

/*
 * GET /api/auth/me
 */
router.get("/me", async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer ")) {
      return res.status(401).json({ success: false });
    }

    const token = auth.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(404).json({ success: false });
    }

    const reviewGate = await getReviewGate(user._id);

    res.json({
      success: true,
      user: buildAuthUser(user, reviewGate),
    });
  } catch (err) {
    res.status(401).json({ success: false });
  }
});

module.exports = router;
