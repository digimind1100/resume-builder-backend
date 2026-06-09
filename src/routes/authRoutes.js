const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Review = require("../models/Review");
const requireAuth = require("../middleware/auth");
const sendVerificationEmail = require("../utils/sendVerificationEmail");
const {
  getCoverLetterState,
  getPdfDownloadState,
  hasActivePaidAccess,
} = require("../utils/access");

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
  const hasPaidAccess = hasActivePaidAccess(user);
  const downloadState = getPdfDownloadState(user);
  const coverLetterState = getCoverLetterState(user);

  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    emailVerified: user.emailVerified === true,
    role: user.role,
    isPaid: hasPaidAccess,
    canAccessPremium: hasPaidAccess,
    hasPaidAccess,
    canDownloadPdf: downloadState.canDownloadPdf,
    paymentRequired: downloadState.paymentRequired,
    pdfDownloadCount: downloadState.pdfDownloadCount,
    remainingFreePdfDownloads: downloadState.remainingFreePdfDownloads,
    canGenerateCoverLetter: coverLetterState.canGenerateCoverLetter,
    coverLetterPaymentRequired: coverLetterState.paymentRequired,
    coverLetterGenerateCount: coverLetterState.coverLetterGenerateCount,
    remainingFreeCoverLetters: coverLetterState.remainingFreeCoverLetters,
    hasSubmittedReview: reviewGate.hasSubmittedReview,
    reviewStatus: reviewGate.reviewStatus,
    hasReviewAccess: reviewGate.hasReviewAccess,
    plan: user.plan,
    accessUntil: user.accessUntil,
  };
}

function generateVerificationCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

async function saveAndSendVerificationCode(user) {
  const code = generateVerificationCode();

  user.emailVerificationCodeHash = await bcrypt.hash(code, 10);
  user.emailVerificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  await sendVerificationEmail(user, code);
}

function isEmailConfigError(err) {
  return err?.code === "EMAIL_CONFIG_MISSING";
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
      emailVerified: false,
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
 * POST /api/auth/send-verification-code
 */
router.post("/send-verification-code", requireAuth, async (req, res) => {
  try {
    if (req.user.emailVerified === true) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
      });
    }

    await saveAndSendVerificationCode(req.user);

    return res.json({
      success: true,
      message: "Verification code sent",
    });
  } catch (err) {
    console.error("Send verification code error:", err.message);
    if (isEmailConfigError(err)) {
      return res.status(500).json({
        success: false,
        message: "Email service is not configured",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to send verification code",
    });
  }
});

/*
 * POST /api/auth/verify-email
 */
router.post("/verify-email", requireAuth, async (req, res) => {
  try {
    const code = String(req.body?.code || "").replace(/\D/g, "");

    if (req.user.emailVerified === true) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
      });
    }

    if (!/^\d{6}$/.test(code) || !req.user.emailVerificationCodeHash) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification code",
      });
    }

    if (
      !req.user.emailVerificationExpiresAt ||
      req.user.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      req.user.emailVerificationCodeHash = null;
      req.user.emailVerificationExpiresAt = null;
      await req.user.save();

      return res.status(400).json({
        success: false,
        message: "Verification code expired",
      });
    }

    const codeMatches = await bcrypt.compare(
      code,
      req.user.emailVerificationCodeHash
    );

    if (!codeMatches) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification code",
      });
    }

    req.user.emailVerified = true;
    req.user.emailVerificationCodeHash = null;
    req.user.emailVerificationExpiresAt = null;
    await req.user.save();

    const reviewGate = await getReviewGate(req.user._id);

    return res.json({
      success: true,
      message: "Email verified",
      user: buildAuthUser(req.user, reviewGate),
    });
  } catch (err) {
    console.error("Verify email error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to verify email",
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
