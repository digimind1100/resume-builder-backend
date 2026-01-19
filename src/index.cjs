const express = require("express");
const cors = require("cors");

const app = express();

/* 🔐 FIXED CORS CONFIG (PRODUCTION SAFE) */
const allowedOrigins = [
  "https://www.resumebuilder.pk",
  "https://resumebuilder.pk",
  "http://localhost:5173", // local dev
];

app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin (Postman, Thunder Client, curl)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        return callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

app.use(express.json());

/* ✅ Health check */
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

/* ✅ Auth routes */
const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

/* ❌ PROMO ROUTES TEMPORARILY DISABLED (CAUSE OF CRASH) */
// const promoRoutes = require("./routes/promoRoutes");
// app.use("/api/promo", promoRoutes);

// const adminPromoRoutes = require("./routes/adminPromoRoutes");
// app.use("/api/admin", adminPromoRoutes);

/* 🚀 Start server (Railway compatible) */
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("Server running on", PORT);
});
