const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    // ===============================
    // 🏢 COMPANY INFORMATION
    // ===============================

    companyName: {
      type: String,
      required: true,
      trim: true,
    },

    companyWebsite: {
      type: String,
      default: "",
      trim: true,
    },

    companyEmail: {
  type: String,
  default: "",
  trim: true,
  lowercase: true,
},

    companyLogo: {
      type: String,
      default: "",
      trim: true,
    },

    // ===============================
    // 💼 JOB INFORMATION
    // ===============================

    jobTitle: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    jobType: {
      type: String,
      enum: [
        "Full Time",
        "Part Time",
        "Contract",
        "Internship",
        "Temporary",
      ],
      required: true,
    },

    workMode: {
      type: String,
      enum: ["On-site", "Remote", "Hybrid"],
      required: true,
    },

    location: {
      type: String,
      required: true,
      trim: true,
    },

    experience: {
      type: String,
      default: "",
      trim: true,
    },

    // ===============================
    // 💰 SALARY
    // ===============================

    salaryMin: {
      type: Number,
      default: null,
      min: 0,
    },

    salaryMax: {
      type: Number,
      default: null,
      min: 0,
    },

    salaryCurrency: {
      type: String,
      default: "PKR",
      trim: true,
    },

    // ===============================
    // 📝 JOB CONTENT
    // ===============================

    description: {
      type: String,
      required: true,
      trim: true,
    },

    responsibilities: {
      type: [String],
      default: [],
    },

    qualifications: {
      type: [String],
      default: [],
    },

    skills: {
      type: [String],
      default: [],
    },

    // ===============================
    // 📩 APPLICATION
    // ===============================

    applicationEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },

    applicationUrl: {
      type: String,
      default: "",
      trim: true,
    },

    // ===============================
    // 👤 POSTED BY
    // ===============================

    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // ===============================
    // 🔐 MODERATION
    // ===============================

    status: {
      type: String,
      enum: ["pending", "published", "rejected", "expired"],
      default: "pending",
      index: true,
    },

    rejectionReason: {
      type: String,
      default: "",
      trim: true,
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    // ===============================
    // 📅 JOB LISTING DATES
    // ===============================

    expiresAt: {
      type: Date,
      default: null,
    },

    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Job", jobSchema);