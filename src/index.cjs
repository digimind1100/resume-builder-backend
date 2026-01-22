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
<<<<<<< HEAD
  "http://localhost:3000",
=======
  "http://localhost:3000"
>>>>>>> 8cfc2ef02cc3339f70804ae5d98723718787d51d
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

<<<<<<< HEAD
// required for preflight requests
app.options("*", cors());

/* ===============================
   🧠 BODY PARSERS
   =============================== */
=======
app.options("*", cors());


// 🔥 REQUIRED FOR PREFLIGHT
app.options("*", cors());


>>>>>>> 8cfc2ef02cc3339f70804ae5d98723718787d51d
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
   🚏 ROUTES
   =============================== */
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/promo", require("./routes/promoRoutes"));
app.use("/api/admin", require("./routes/adminPromoRoutes"));
<<<<<<< HEAD
app.use("/api/payments", require("./routes/paymentRoutes.cjs")); // ✅ IMPORTANT
=======
app.use("/api/payments", require("./routes/paymentRoutes.cjs"));
>>>>>>> 8cfc2ef02cc3339f70804ae5d98723718787d51d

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
   🚀 START SERVER
   =============================== */
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("🚀 Server running on", PORT);
});
