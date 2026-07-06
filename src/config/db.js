// src/config/db.js
const mongoose = require("mongoose");
require("dotenv").config();
const {
  cleanupExcludedDownloadCounters,
} = require("../utils/downloadCounterExclusions");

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
    try {
      const cleanupResult = await cleanupExcludedDownloadCounters();
      if (cleanupResult.removedDownloadCount > 0) {
        console.log(
          "Excluded PDF download counter cleanup removed:",
          cleanupResult.removedDownloadCount
        );
      }
    } catch (cleanupErr) {
      // One-time historical cleanup is intentionally non-fatal: download
      // tracking should continue serving traffic even if cleanup needs a
      // manual retry.
      console.error(
        "Excluded PDF download counter cleanup failed:",
        cleanupErr.message
      );
    }
  } catch (err) {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
