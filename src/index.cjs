const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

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
      // allow server-to-server, Postman, Railway health checks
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
   🤖 AI ROUTES (NOW IN RIGHT PLACE)
   =============================== */
const aiRoutes = require("./server");
app.use("/api", aiRoutes);

/* ===============================
   🚏 OTHER ROUTES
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
