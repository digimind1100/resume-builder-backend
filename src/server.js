const express = require("express");
const OpenAI = require("openai");
const nodemailer = require("nodemailer");
const cors = require("cors");

const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviews");

const router = express.Router();

/* ======================
   CORS MIDDLEWARE
====================== */
router.use(cors());
router.use(express.json());

/* ======================
   OPENAI CLIENT
====================== */
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

console.log("🔥 server.js loaded – API routes mounted");

/* ======================
   REVIEW ROUTES
====================== */
router.use("/reviews", reviewRoutes);
router.use("/admin/reviews", adminReviewRoutes);

/* ======================
   AI SUGGEST ROUTE
====================== */
router.post("/suggest", async (req, res) => {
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
router.post("/cover-letter", async (req, res) => {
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
    console.error("❌ Cover letter error:", err.message);
    res.status(500).json({ error: "Cover letter error" });
  }
});

/* ======================
   CONTACT ROUTE
====================== */
router.post("/api/contact", async (req, res) => {
  const { name, email, subject, message } = req.body;

  // ✅ DEBUG LOGS (Put Here)
  console.log("SMTP_HOST:", process.env.SMTP_HOST);
  console.log("SMTP_USER:", process.env.SMTP_USER);

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Resume Builder" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      replyTo: email,
      subject: `New Contact: ${subject}`,
      html: `
        <h3>New Contact Message</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p>${message}</p>
      `,
    });

    res.status(200).json({ message: "Email sent successfully" });
  } catch (error) {
    console.error("EMAIL ERROR:", error.message);
    res.status(500).json({ error: "Failed to send email" });
  }
});


module.exports = router;
