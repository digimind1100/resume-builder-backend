/* src/index.cjs */

const express = require("express");
const cors = require("cors");

// 🔹 Create app
const app = express();

// 🔹 Middlewares
app.use(express.json());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
    credentials: true,
  })
);

// 🔹 Health check (IMPORTANT for Railway)
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// 🔹 Import routes (MUST be CommonJS exports)
const authRoutes = require("./routes/authRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const promoRoutes = require("./routes/promoRoutes");
const shareRoutes = require("./routes/shareRoutes");

// 🔹 Use routes (THIS is where your crash was)
app.use("/api/auth", authRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/promo", promoRoutes);
app.use("/api/share", shareRoutes);

// 🔹 Start server (Railway compatible)
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
