const express = require("express");

const router = express.Router();

/*
====================================================
EASYPAISA IPN
POST /api/easypaisa/ipn
====================================================
*/

router.post("/ipn", async (req, res) => {
  try {
    console.log("========================================");
    console.log("📥 Easypaisa IPN received");
    console.log("========================================");

    console.log("Query:", req.query);
    console.log("Body:", req.body);

    /*
      For now we are only testing that Easypaisa
      can reach our Google Cloud Run backend.

      Payment verification/database updates will
      be added after the endpoint is confirmed working.
    */

    return res.status(200).json({
      success: true,
      message: "Easypaisa IPN received",
    });

  } catch (error) {
    console.error("❌ Easypaisa IPN error:", error);

    return res.status(500).json({
      success: false,
      message: "IPN processing failed",
    });
  }
});

module.exports = router;