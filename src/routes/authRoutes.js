const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

/**
 * POST /api/auth/signup
 */
router.post("/signup", async (req, res) => {
  try {
    console.log("SIGNUP HIT");
    console.log("BODY:", req.body);

    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
      console.log("❌ Missing fields");
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    console.log("CHECKING USER...");
    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      console.log("❌ USER EXISTS");
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    console.log("HASHING PASSWORD...");
    const passwordHash = await bcrypt.hash(password, 10);

    console.log("CREATING USER...");
    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
    });

    console.log("USER CREATED:", user._id);

    console.log("SIGNING JWT...");
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    console.log("SIGNUP SUCCESS");

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("🔥 SIGNUP ERROR FULL 🔥");
    console.error(err.message);
    console.error(err.stack);

    return res.status(500).json({
      success: false,
      message: "Signup failed",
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

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcryptjs.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        isPaid: user.isPaid,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});

/**
 * GET /api/auth/me
 */
router.get("/me", async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) {
      return res.status(401).json({ success: false });
    }

    const token = auth.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(404).json({ success: false });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        isPaid: user.isPaid,
        plan: user.plan,
        accessUntil: user.accessUntil,
      },
    });
  } catch (err) {
    res.status(401).json({ success: false });
  }
});

module.exports = router;
