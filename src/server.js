const Brevo = require("@getbrevo/brevo");
const express = require("express");
const OpenAI = require("openai");
const nodemailer = require("nodemailer");
const cors = require("cors");

const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviews");

const router = express.Router();

app.use(cors());
const app = express();
app.use(express.json());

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


const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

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


app.get("/", (req, res) => {
  res.send("Server running");
});

app.listen(process.env.PORT || 3001, () => {
  console.log("Server running");
});

/* ======================
   COVER LETTER ROUTE
====================== */
router.post("/cover-letter", async (req, res) => {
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

Use the following details:

Company Name: ${companyName}
Job Title: ${jobTitle}
Applicant Name: ${yourName}

Greeting: ${startGreeting || "Dear Hiring Manager,"}

Self Introduction:
${selfIntro || "Introduce the candidate professionally."}

Skills:
${skillsInput || "Use relevant professional skills."}

Experience:
${experienceInput || "Use relevant professional experience."}

Closing:
${endGreeting || "Sincerely,"}

Requirements:
- Make it formal but human.
- Avoid generic AI tone.
- Keep it concise but impactful.
- 3–4 strong paragraphs.
- Do NOT include placeholders.
- Do NOT use markdown formatting.
`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a professional HR expert who writes high-quality cover letters.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 900,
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
router.post("/contact", async (req, res) => {
  const { name, email, subject, message } = req.body;

  try {
    const apiInstance = new Brevo.TransactionalEmailsApi();

    apiInstance.setApiKey(
      Brevo.TransactionalEmailsApiApiKeys.apiKey,
      process.env.BREVO_API_KEY
    );

    await apiInstance.sendTransacEmail({
      sender: {
        name: "Resume Builder",
        email: "suhz1100@gmail.com",
      },
      to: [
        {
          email: "suhz1100@gmail.com",
        },
      ],
      subject: `New Contact: ${subject}`,
      htmlContent: `
        <h3>New Contact Message</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p>${message}</p>
      `,
    });

    res.status(200).json({ message: "Email sent successfully" });
  } catch (error) {
    console.error("Brevo API Error:", error.response?.body || error.message);
    res.status(500).json({ error: "Failed to send email" });
  }
});



module.exports = router;
