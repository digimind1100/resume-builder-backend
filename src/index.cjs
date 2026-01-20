const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const app = express();

/* CORS */
const allowedOrigins = [
  "https://www.resumebuilder.pk",
  "https://resumebuilder.pk",
  "http://localhost:5173",
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json());

/* CONNECT DB ONCE */
connectDB();

/* ROUTES */
app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/promo", require("./routes/promoRoutes"));
app.use("/api/admin", require("./routes/adminPromoRoutes"));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("🚀 Server running on", PORT);
});
