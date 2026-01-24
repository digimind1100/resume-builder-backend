import express from "express";
import auth from "../middleware/auth.js";
import Promo from "../models/Promo.js";   // ✅ FIX
import User from "../models/User.js";     // ✅ REQUIRED

const router = express.Router();


const express = require("express");
const PromoCode = require("../models/PromoCode");
const User = require("../models/User");
const { activatePromoPro } = require("../utils/activatePro");
const auth = require("../middleware/auth"); // 🔐 JWT auth middleware


/**
 * POST /api/promo/redeem
 * 🔐 Redeem promo code for LOGGED-IN user
 */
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

    // 2️⃣ Find promo (CASE INSENSITIVE)
    const promo = await Promo.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
    });

    if (!promo) {
      return res.status(404).json({
        success: false,
        message: "Invalid or expired promo code",
      });
    }

    // 3️⃣ Prevent reuse (if single-use)
    if (promo.usedBy?.includes(req.user.id)) {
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
    if (user.isPaid) {
      return res.status(400).json({
        success: false,
        message: "You already have premium access",
      });
    }

    // 6️⃣ Activate premium (30 days example)
    user.isPaid = true;
    user.plan = "promo";
    user.paidAt = new Date();
    user.accessUntil = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    );

    await user.save();

    // 7️⃣ Mark promo used
    promo.usedBy = promo.usedBy || [];
    promo.usedBy.push(req.user.id);

    // Optional: deactivate promo after first use
    if (promo.singleUse === true) {
      promo.isActive = false;
    }

    await promo.save();

    // 8️⃣ SUCCESS RESPONSE (IMPORTANT)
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
