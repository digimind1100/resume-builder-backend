const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviewRoutes");

const app = express(); // ✅ FIX 1: define app

/* ======================
   MIDDLEWARE
====================== */
app.use(cors());
app.use(express.json());

/* ======================
   REVIEW ROUTES
====================== */
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin/reviews", adminReviewRoutes);

/* ======================
   OPENAI CLIENT
====================== */
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/* ======================
   AI SUGGEST ROUTE
====================== */
app.post("/api/suggest", async (req, res) => {
  console.log("REQ BODY:", req.body);

  try {
    const { jobTitle, type } = req.body;

    if (!jobTitle || !type) {
      return res.status(400).json({
        error: "jobTitle and type are required",
      });
    }

    let prompt = "";

    if (type === "work") {
      prompt = `List 10 professional work experience bullet points for a ${jobTitle}.`;
    } else if (type === "skills") {
      prompt = `List 10 professional skills for a ${jobTitle}.`;
    } else {
      return res.status(400).json({ error: "Invalid type" });
    }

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
      .filter(line =>
        line &&
        !line.toLowerCase().includes("certainly") &&
        !line.toLowerCase().includes("here are") &&
        !line.toLowerCase().includes("feel free")
      );

    return res.json({ items });

  } catch (error) {
    console.error("❌ AI Suggest Error:", error);
    return res.status(500).json({
      error: "Failed to fetch suggestions",
      details: error.message,
    });
  }
});

/* ======================
   COVER LETTER ROUTE
====================== */
app.post("/api/cover-letter", async (req, res) => {
  try {
    const { companyName, jobTitle, yourName } = req.body;

    if (!companyName || !jobTitle || !yourName) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const prompt = `
Write a professional cover letter for:

Company: ${companyName}
Job Title: ${jobTitle}
Applicant: ${yourName}
`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1000,
    });

    return res.json({
      coverLetter: completion.choices[0]?.message?.content || "",
    });

  } catch (error) {
    console.error("❌ Cover Letter Error:", error);
    return res.status(500).json({
      error: "Failed to generate cover letter",
    });
  }
});

/* ======================
   HEALTH CHECK
====================== */
app.get("/", (req, res) => {
  res.send("✅ Resume Builder Backend Running");
});

/* ======================
   START SERVER
====================== */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
