// src/config/db.js
const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      console.error("❌ MONGODB_URI is missing in environment variables");
      process.exit(1);
    }

    const conn = await mongoose.connect(process.env.MONGODB_URI)

    console.log("✅ MongoDB connected");
    console.log("🧠 CONNECTED DB NAME:", conn.connection.name);
  } catch (err) {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
