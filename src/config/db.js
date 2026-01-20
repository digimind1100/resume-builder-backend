// src/config/db.js
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      console.error("❌ MONGODB_URI is missing in environment variables");
      process.exit(1);
    }

    const conn = await mongoose.connect(mongoUri);

    console.log("✅ MongoDB connected");
    console.log("🧠 CONNECTED DB NAME:", conn.connection.name);
  } catch (err) {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
