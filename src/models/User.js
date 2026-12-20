const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    pricingVoteFreeUntil: { type: Date, default: null },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    country: {
      type: String,
      default: null,
      trim: true,
    },

    countryCode: {
      type: String,
      default: null,
      uppercase: true,
      match: /^[A-Z]{2}$/,
      index: true,
    },

    passwordHash: {
      type: String,
      required: true,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    authProvider: {
      type: String,
      enum: ["email", "google"],
      default: "email",
    },

    googleId: {
      type: String,
      default: null,
      index: true,
    },

    picture: {
      type: String,
      default: null,
    },

    emailVerificationCodeHash: {
      type: String,
      default: null,
    },

    emailVerificationExpiresAt: {
      type: Date,
      default: null,
    },

    role: {
      type: String,
      default: "user",
    },

    // 🔐 PAYMENT STATUS (legacy + compatible)
    isPaid: {
      type: Boolean,
      default: false,
    },

    paidTemplate: {
      type: String,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    // ⏱️ NEW: TIME-BASED PRO ACCESS
    accessUntil: {
      type: Date,
      default: null,
    },

    plan: {
      type: String,
      default: null, // "monthly" | "promo"
    },

    lastExpiryEmailSent: {
      type: Boolean,
      default: false,
    },

    wordDownloadCount: { type: Number, default: 0, min: 0 },
    reviewFreeDownloadCount: { type: Number, default: 0, min: 0 },
    firstWordDownloadedAt: { type: Date, default: null },
    lastWordDownloadedAt: { type: Date, default: null },

    pdfDownloadCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    firstPdfDownloadedAt: {
      type: Date,
      default: null,
    },

    lastPdfDownloadedAt: {
      type: Date,
      default: null,
    },

    coverLetterGenerateCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    firstCoverLetterGeneratedAt: {
      type: Date,
      default: null,
    },

    lastCoverLetterGeneratedAt: {
      type: Date,
      default: null,
    },

    coverLetterPdfDownloadCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    coverLetterWordDownloadCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    firstCoverLetterDownloadedAt: {
      type: Date,
      default: null,
    },

    lastCoverLetterDownloadedAt: {
      type: Date,
      default: null,
    },

    loginCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    firstLoginAt: {
      type: Date,
      default: null,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
