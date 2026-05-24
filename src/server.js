/* ======================
   IMPORTS
====================== */
const express = require("express");
const router = express.Router(); // ✅ Keep this as a Router
const OpenAI = require("openai");

const Brevo = require("@getbrevo/brevo");

const nodemailer = require("nodemailer");
const cors = require("cors");
/* ======================
   Add ResumeRoute for RENDER
====================== */
const resumeRoutes = require("./routes/resumeRoutes");
router.use("/resume", resumeRoutes);

// Import existing route files
const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviews");
const authRoutes = require("./routes/authRoutes");

/* ======================
   OPENAI CLIENT
====================== */
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/* ======================
   ROUTES (MOUNTED ON THE ROUTER)
====================== */

// Note: index.cjs uses app.use("/api", server);
// So these routes will become /api/auth, /api/suggest, etc.

router.use("/auth", authRoutes); 
router.use("/reviews", reviewRoutes);
router.use("/admin/reviews", adminReviewRoutes);
router.use("/resume", resumeRoutes);

// AI Suggest Route (/api/suggest)
router.post("/suggest", async (req, res) => {
  try {
    const { jobTitle, type } = req.body;
    if (!jobTitle || !type) return res.status(400).json({ error: "Required fields missing" });

    const prompt = type === "work" 
      ? `List 10 professional work experience bullet points for a ${jobTitle}.` 
      : `List 10 professional skills for a ${jobTitle}.`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });

    const items = completion.choices[0]?.message?.content
      .split("\n")
      .map(line => line.replace(/^[-•\d.\s]+/, "").trim())
      .filter(Boolean);

    res.json({ items });
  } catch (err) {
    console.error("❌ AI error:", err.message);
    res.status(500).json({ error: "AI error" });
  }
});

// Contact Route (/api/contact)
router.post("/contact", async (req, res) => {
    // ... Paste your Brevo code here ...
    res.json({ message: "Success" });
});

module.exports = router; // ✅ Export the router for index.cjs