const express = require("express");
const PromoCode = require("../models/PromoCode");
const User = require("../models/User");
const { activatePromoPro } = require("../utils/activatePro");

const router = express.Router();

/**
 * POST /api/promo/redeem
 * TEMP: Auth removed (testing only)
 */
router.post("/redeem", async (req, res) => {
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

    // TEMP: attach promo to first user (testing)
    const user = await User.findOne();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No user found",
      });
    }

    await activatePromoPro(user);

    promo.isUsed = true;
    promo.usedBy = user._id;
    promo.usedAt = new Date();
    await promo.save();

    return res.json({
      success: true,
      user: {
        id: user._id,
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
