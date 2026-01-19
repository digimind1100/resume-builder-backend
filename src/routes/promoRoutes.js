const express = require("express");
const PromoCode = require("../models/PromoCode");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const { activatePromoPro } = require("../utils/activatePro");

const router = express.Router();

/**
 * POST /api/promo/redeem
 * Redeem promo code (AUTH REQUIRED)
 */
router.post("/redeem", requireAuth, async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Promo code is required",
      });
    }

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

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // ✅ Activate PRO access
    await activatePromoPro(user);

    // ✅ Mark promo as used
    promo.isUsed = true;
    promo.usedBy = user._id;
    promo.usedAt = new Date();
    await promo.save();

    res.json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isPaid: user.isPaid,
        plan: user.plan,
        accessUntil: user.accessUntil,
      },
    });
  } catch (err) {
    console.error("Promo redeem error:", err);
    res.status(500).json({
      success: false,
      message: "Promo redemption failed",
    });
  }
});

module.exports = router;
