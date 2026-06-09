const express = require("express");
const auth = require("../middleware/auth");
const PromoCode = require("../models/PromoCode");
const User = require("../models/User");
const { hasActivePaidAccess } = require("../utils/access");

const router = express.Router();

/**
 * POST /api/promo/redeem
 * 🔐 Redeem promo code for LOGGED-IN user
 */
router.post("/redeem", auth, async (req, res) => {
  try {
    const { code } = req.body;

    // 1️⃣ Validate input
    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Promo code is required",
      });
    }

    // 2️⃣ Find active promo (case-insensitive)
    const promo = await PromoCode.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
    });

    if (!promo) {
      return res.status(404).json({
        success: false,
        message: "Invalid or expired promo code",
      });
    }

    // 3️⃣ Prevent reuse
    if (
      Array.isArray(promo.usedBy) &&
      promo.usedBy.some(id => id.toString() === req.user.id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Promo code already used",
      });
    }

    // 4️⃣ Fetch user
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 5️⃣ Already premium check
    if (hasActivePaidAccess(user)) {
      return res.status(400).json({
        success: false,
        message: "You already have premium access",
      });
    }

    // 6️⃣ Activate premium (30 days)
    user.isPaid = true;
    user.plan = "promo";
    user.paidAt = new Date();
    user.accessUntil = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    );

    await user.save();

    // 7️⃣ Mark promo used
    promo.usedBy = promo.usedBy || [];
    promo.usedBy.push(user._id);

    if (promo.singleUse === true) {
      promo.isActive = false;
    }

    promo.usedAt = new Date();
    await promo.save();

    // 8️⃣ SUCCESS
    return res.json({
      success: true,
      message: "🎉 Premium unlocked via promo code!",
    });

  } catch (err) {
    console.error("PROMO REDEEM ERROR:", err);
    return res.status(500).json({
      success: false,
      message: "Server error while redeeming promo",
    });
  }
});

module.exports = router;
