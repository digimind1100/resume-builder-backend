const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviews");

const app = express();

/* ======================
   MIDDLEWARE
====================== */
app.use(
  cors({
    origin: [
      "https://www.resumebuilder.pk",
      "http://localhost:5173",
      "http://localhost:3000",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json());

console.log("🔥 server.js loaded – API routes mounted");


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
app.post("/suggest", async (req, res) => {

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
    res.status(500).json({ error: "AI error" });
  }
});

/* ======================
   COVER LETTER
====================== */
app.post("/cover-letter", async (req, res) => {
  try {
    const { companyName, jobTitle, yourName } = req.body;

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

    res.json({
      coverLetter: completion.choices[0]?.message?.content || "",
    });

  } catch (err) {
    res.status(500).json({ error: "Cover letter error" });
  }


  app.get("/api/__health", (req, res) => {
  res.json({ ok: true });
});

});

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

