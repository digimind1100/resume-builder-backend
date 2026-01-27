const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const OpenAI = require("openai");

const app = express();

/* ===============================
   🔐 CORS CONFIG (FIXED & SAFE)
   =============================== */
const allowedOrigins = [
  "https://www.resumebuilder.pk",
  "https://resumebuilder.pk",
  "http://localhost:5173",
  "http://localhost:3000",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("❌ CORS BLOCKED ORIGIN:", origin);
      return callback(new Error("Not allowed by CORS"), false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// required for preflight requests
app.options("*", cors());

/* ===============================
   🧠 BODY PARSERS
   =============================== */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/* ===============================
   🗄️ DATABASE
   =============================== */
connectDB();

/* ===============================
   ❤️ HEALTH CHECK
   =============================== */
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

/* ===============================
   🤖 OPENAI CLIENT
   =============================== */
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/* ===============================
   🤖 AI SUGGEST ROUTE
   =============================== */
app.post("/api/suggest", async (req, res) => {
  try {
    const { jobTitle, type } = req.body;

    if (!jobTitle || !type) {
      return res.status(400).json({
        error: "jobTitle and type are required",
        received: req.body,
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

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });

    const text = completion.choices[0]?.message?.content || "";

    const items = text
      .split("\n")
      .map(line => line.replace(/^[-•\d.\s]+/, "").trim())
      .filter(Boolean);

    res.json({ items });

  } catch (err) {
    console.error("❌ AI SUGGEST ERROR:", err.message);
    res.status(500).json({ error: "Failed to fetch AI suggestions" });
  }
});

/* ===============================
   ✉️ COVER LETTER ROUTE
   =============================== */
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

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1000,
    });

    res.json({
      coverLetter: completion.choices[0]?.message?.content || "",
    });

  } catch (err) {
    console.error("❌ COVER LETTER ERROR:", err.message);
    res.status(500).json({ error: "Failed to generate cover letter" });
  }
});

/* ===============================
   🚏 ROUTES (EXISTING)
   =============================== */
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/promo", require("./routes/promoRoutes"));
app.use("/api/admin", require("./routes/adminPromoRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes.cjs"));

/* ===============================
   ❌ GLOBAL ERROR HANDLER
   =============================== */
app.use((err, req, res, next) => {
  console.error("🔥 GLOBAL ERROR:", err.message);
  res.status(500).json({
    success: false,
    message: err.message || "Server error",
  });
});

/* ===============================
   🚀 START SERVER (RAILWAY SAFE)
   =============================== */
const PORT = process.env.PORT || 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log("🚀 Server running on", PORT);
});
