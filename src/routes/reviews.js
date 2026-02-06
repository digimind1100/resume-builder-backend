import express from "express";
const Review = require("../models/Review");
const router = express.Router();

router.post("/reviews", async (req, res) => {
  try {
    const { name, rating, review } = req.body;

    // TEMP LOG (for your understanding)
    console.log("Incoming review:", req.body);

    // TODO: save to DB (next step)
    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
