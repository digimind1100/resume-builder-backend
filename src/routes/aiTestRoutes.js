const express = require("express");
const OpenAI = require("openai");
const Stats = require("../models/Stats");
const requireAuth = require("../middleware/auth");

const router = express.Router();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

router.get("/test", async (req, res) => {
  try {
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

Use a polished, concise, job-application tone. Do not include markdown.
    `.trim();

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    });

    const coverLetter = completion.choices[0]?.message?.content?.trim();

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
