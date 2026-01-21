const express = require("express");
const PromoCode = require("../models/PromoCode");
const User = require("../models/User");
const { activatePromoPro } = require("../utils/activatePro");
const auth = require("../middleware/auth"); // 🔐 JWT auth middleware

const router = express.Router();

/**
 * POST /api/promo/redeem
 * 🔐 Redeem promo code for LOGGED-IN user
 */
router.post("/redeem", auth, async (req, res) => {
  try {
    const { code } = req.body;

    // 1️⃣ Validate input
    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Promo code is required",
      });
    }

    // 2️⃣ Find unused promo
    const promo = await PromoCode.findOne({
      code: code.toUpperCase(),
      isUsed: false,
    });

    if (!promo) {
      return res.status(400).json({
        success: false,
        message: "Invalid or already used promo code",
      });
    }

    // 3️⃣ Logged-in user (from JWT)
    const user = req.user;

    if (user.isPaid) {
      return res.status(400).json({
        success: false,
        message: "User already has premium access",
      });
    }

    // 4️⃣ Activate premium for user
    await activatePromoPro(user);

    // 5️⃣ Mark promo as used
    promo.isUsed = true;
    promo.usedBy = user._id;
    promo.usedAt = new Date();
    await promo.save();

    // 6️⃣ Return UPDATED user (🔥 frontend depends on this)
    return res.json({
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
    console.error("Promo redeem error:", err);
    return res.status(500).json({
      success: false,
      message: "Promo redemption failed",
    });
  }
});

module.exports = router;
