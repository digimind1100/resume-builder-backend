const express = require("express");
const OpenAI = require("openai");
const { GoogleGenAI } = require("@google/genai");
const Stats = require("../models/Stats");
const requireAuth = require("../middleware/auth");

const router = express.Router();

let openaiClient;

function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured on the server");
  }

  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  return openaiClient;
}

let geminiClient;

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured on the server");
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  return geminiClient;
}

function normalizeCoverLetter(text, yourName, greeting) {
  const expectedGreeting = greeting || "Dear Hiring Manager,";
  const lines = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd());

  const greetingIndex = lines.findIndex((line) => /^dear\b/i.test(line.trim()));
  const letterLines = greetingIndex >= 0 ? lines.slice(greetingIndex) : lines;

  let cleaned = letterLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!/^dear\b/i.test(cleaned)) {
    cleaned = `${expectedGreeting}\n\n${cleaned}`;
  }

  const closingMatch = cleaned.match(/\n\s*sincerely,?\s*\n?/i);
  if (closingMatch) {
    cleaned = cleaned.slice(0, closingMatch.index).trim();
  }

  return `${cleaned}\n\nSincerely,\n${yourName}`.trim();
}

router.get("/test", async (req, res) => {
  try {
    const openai = getOpenAIClient();

    const result = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Say hello in one word" }],
    });

    res.json({
      success: true,
      reply: result.choices[0].message.content,
    });
  } catch (err) {
    console.error("AI test error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/suggest", async (req, res) => {
  try {
    const { jobTitle, type } = req.body;

    if (!jobTitle || !type) {
      return res.status(400).json({ error: "Required fields missing" });
    }

    const prompt =
      type === "work"
        ? `List 10 professional work experience bullet points for a ${jobTitle}.`
        : `List 10 professional skills for a ${jobTitle}.`;

    const openai = getOpenAIClient();

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });

    const items = completion.choices[0]?.message?.content
      ?.split("\n")
      .map((line) => line.replace(/^[-•\d.\s]+/, "").trim())
      .filter(Boolean);

    const generatedItems = items || [];

    if (generatedItems.length > 0) {
      await Stats.findOneAndUpdate(
        { key: "global" },
        {
          $setOnInsert: { key: "global" },
          $inc: { aiSuggestionsGenerated: generatedItems.length },
        },
        { new: true, upsert: true }
      );
    }

    res.json({ items: generatedItems });
  } catch (err) {
    console.error("AI suggest error:", err.message);
    res.status(500).json({ error: "AI error" });
  }
});

router.post("/cover-letter", requireAuth, async (req, res) => {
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
        success: false,
        message: "Company name, job title, and your name are required",
      });
    }

    const prompt = `
Write a professional one-page cover letter.

Applicant name: ${yourName}
Company name: ${companyName}
Job title: ${jobTitle}
Greeting: ${startGreeting || "Dear Hiring Manager,"}
Closing: ${endGreeting || "Sincerely,"}
Self introduction: ${selfIntro || "Not provided"}
Skills: ${skillsInput || "Not provided"}
Experience: ${experienceInput || "Not provided"}

Formatting rules:
- Start the letter with exactly this greeting on the first line: ${startGreeting || "Dear Hiring Manager,"}
- Do not include sender address, recipient address, company address, city/state/zip, phone, email, date, or placeholder contact blocks.
- Do not include a hiring manager name or company mailing block before the greeting.
- End with exactly:
Sincerely,
${yourName}
- The applicant name must be directly below "Sincerely," with no blank line between them.
- Use a polished, concise, job-application tone.
- Do not include markdown.
    `.trim();

const gemini = getGeminiClient();

const response = await gemini.models.generateContent({
  model: "gemini-2.5-flash-lite",
  contents: prompt,
  config: {
    temperature: 0.7,
  },
});

const generatedText = response.text;

    const coverLetter = normalizeCoverLetter(
  generatedText,
  yourName,
  startGreeting || "Dear Hiring Manager,"
);

    if (!coverLetter) {
      return res.status(500).json({
        success: false,
        message: "Cover letter generation failed",
      });
    }

    return res.json({
      success: true,
      coverLetter,
    });
  } catch (err) {
    console.error("Cover letter generation error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to generate cover letter",
    });
  }
});

module.exports = router;
