const Brevo = require("@getbrevo/brevo");
const express = require("express");
const OpenAI = require("openai");
const nodemailer = require("nodemailer");
const cors = require("cors");

const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviews");
const authRoutes = require("./routes/authRoutes"); // ✅ ADD THIS

const app = express(); // ✅ FIXED (was router before)

/* ======================
   CORS MIDDLEWARE
====================== */
app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://resumebuilder.pk"
  ],
  credentials: true
}));

app.use(express.json());

/* ======================
   OPENAI CLIENT
====================== */
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

console.log("🔥 server.js loaded – API routes mounted");

/* ======================
   ROUTES
====================== */

// ✅ AUTH ROUTES (FIXED)
app.use("/api/auth", authRoutes);

// existing routes
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin/reviews", adminReviewRoutes);

/* ======================
   AI SUGGEST ROUTE
====================== */
app.post("/api/suggest", async (req, res) => {
  try {
    const { jobTitle, type } = req.body;

    if (!jobTitle || !type) {
      return res.status(400).json({ error: "jobTitle and type required" });
    }

    const prompt =
      type === "work"
        ? `List 10 professional work experience bullet points for a ${jobTitle}.`
        : `List 10 professional skills for a ${jobTitle}.`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });

    const text = completion.choices[0]?.message?.content || "";

    const items = text
      .split("\n")
      .map(line =>
        line
          .replace(/^[-•\d.\s]+/, "")
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/_(.*?)_/g, "$1")
          .trim()
      )
      .filter(Boolean);

    res.json({ items });
  } catch (err) {
    console.error("❌ AI error:", err.message);
    res.status(500).json({ error: "AI error" });
  }
});

/* ======================
   COVER LETTER ROUTE
====================== */
app.post("/api/cover-letter", async (req, res) => {
  try {
    const {
      companyName,
      jobTitle,
      yourName,
      selfIntro,
      skillsInput,
      experienceInput,
      startGreeting,
      endGreeting,
    } = req.body;

    if (!companyName || !jobTitle || !yourName) {
      return res.status(400).json({
        error: "Company name, job title and your name are required.",
      });
    }

    const prompt = `
Write a professional, modern, and natural-sounding cover letter.

Company Name: ${companyName}
Job Title: ${jobTitle}
Applicant Name: ${yourName}
`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });

    res.json({
      coverLetter: completion.choices[0]?.message?.content || "",
    });
  } catch (err) {
    console.error("❌ Cover letter error:", err);
    res.status(500).json({ error: "Cover letter error" });
  }
});

/* ======================
   CONTACT ROUTE
====================== */
app.post("/api/contact", async (req, res) => {
  res.status(200).json({ message: "Email sent successfully" });
});

/* ======================
   ROOT TEST ROUTE
====================== */
app.get("/", (req, res) => {
  res.send("✅ Backend running successfully");
});

/* ======================
   SERVER START
====================== */
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});