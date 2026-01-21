const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const app = express();

import cors from "cors";

const allowedOrigins = [
  "https://www.resumebuilder.pk",
  "https://resumebuilder.pk",
  "http://localhost:5173",
  "http://localhost:3000"
];

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow server-to-server & tools like Postman
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("❌ CORS BLOCKED ORIGIN:", origin);

      // 🔥 IMPORTANT FIX
      return callback(new Error("Not allowed by CORS"), false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// 🔥 REQUIRED FOR PREFLIGHT
app.options("*", cors());


app.use(express.json());
app.use(express.urlencoded({ extended: true }));

connectDB();

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/promo", require("./routes/promoRoutes"));
app.use("/api/admin", require("./routes/adminPromoRoutes"));

app.use((err, req, res, next) => {
  console.error("🔥 GLOBAL ERROR:", err.message);
  res.status(500).json({ success: false, message: "Server error" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("🚀 Server running on", PORT);
});
