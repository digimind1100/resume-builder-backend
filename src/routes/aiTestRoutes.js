import express from "express";
import OpenAI from "openai";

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
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
/* ===============================
   ❤️ HEALTH CHECK
   =============================== */
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

/* ===============================
   🤖 AI ROUTES (NOW IN RIGHT PLACE)
   =============================== */
const aiRoutes = require("./server");
app.use("/api", aiRoutes);

  
});

export default router;
