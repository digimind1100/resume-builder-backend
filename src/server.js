import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();

/* ======================
   MIDDLEWARE
====================== */
app.use(cors({
  origin: [
    "https://www.resumebuilder.pk",
    "https://your-frontend.vercel.app"
  ],
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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
  console.log("REQ BODY RECEIVED:", req.body);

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
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: prompt }],
    });

    const text = completion.choices[0]?.message?.content || "";

    const items = text
      .split("\n")
      .map(line => line.replace(/^[-•\d.\s]+/, "").trim())
      .filter(Boolean);

    res.json({ items });

  } catch (error) {
    console.error("❌ AI Suggest Error:", error.message);
    res.status(500).json({ error: "Failed to fetch suggestions" });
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

    res.json({
      coverLetter: completion.choices[0]?.message?.content || "",
    });

  } catch (error) {
    console.error("❌ Cover Letter Error:", error.message);
    res.status(500).json({ error: "Failed to generate cover letter" });
  }
});

/* ======================
   START SERVER (RAILWAY SAFE)
====================== */
const PORT = process.env.PORT;
app.listen(PORT, "0.0.0.0", () => {
  console.log("🚀 Server running on Railway on port", PORT);
});

app.get("/health", (req, res) => {
  res.send("OK");
});
