const express = require("express");
const PromoCode = require("../models/PromoCode");

const router = express.Router();

/**
 * POST /api/admin/generate-promo
 * Admin-only promo generator (secret-based)
 */
router.post("/generate-promo", async (req, res) => {
  try {
    const { secret } = req.body;

    if (!secret || secret !== process.env.PROMO_SECRET) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const code =
      "VIP-" + Math.random().toString(36).substring(2, 7).toUpperCase();

    await PromoCode.create({ code });

    res.json({
      success: true,
      code,
    });
  } catch (err) {
    console.error("Generate promo error:", err);
    res.status(500).json({ message: "Failed to generate promo" });
  }
});

module.exports = router;
