/* src/routes/authRoutes.js */

const express = require("express");
const router = express.Router();

/**
 * POST /api/auth/signup
 */
router.post("/signup", async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // TEMP response (later DB logic add karenge)
    return res.json({
      success: true,
      user: {
        id: "test-user-id",
        fullName: fullName || "Test User",
        email,
      },
      message: "Signup route working ✅",
    });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

/**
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

    return res.json({
      success: true,
      user: {
        id: "test-user-id",
        email,
      },
      message: "Login route working ✅",
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

/**
 * GET /api/auth/me
 */
router.get("/me", (req, res) => {
  res.json({
    success: true,
    user: {
      id: "test-user-id",
      email: "test@example.com",
    },
  });
});

/**
 * POST /api/auth/logout
 */
router.post("/logout", (req, res) => {
  res.json({
    success: true,
    message: "Logout working ✅",
  });
});

module.exports = router; // 🔥 THIS LINE IS CRITICAL
