const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

/* 🔐 CORS */
const allowedOrigins = [
  "https://www.resumebuilder.pk",
  "https://resumebuilder.pk",
  "http://localhost:5173",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json());

/* ✅ MONGODB CONNECT (MUST LOG) */
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    console.log("🧠 CONNECTED DB NAME:", mongoose.connection.name);

  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });

/* ✅ Health */
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

/* ✅ Auth */
const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

/* ✅ Promo redeem */
const promoRoutes = require("./routes/promoRoutes");
app.use("/api/promo", promoRoutes);

const adminPromoRoutes = require("./routes/adminPromoRoutes");
app.use("/api/admin", adminPromoRoutes);


/* 🚀 Start */
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("Server running on", PORT);
});
