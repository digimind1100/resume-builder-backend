const mongoose = require("mongoose");

const optionalTrimmedString = {
  type: String,
  trim: true,
  default: "",
};

const jobPostingSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
    },

    companyEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    companyWebsite: optionalTrimmedString,

    companyLogo: optionalTrimmedString,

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
      required: true,
      trim: true,
    },

    workMode: {
      type: String,
      required: true,
      trim: true,
    },

    location: {
      type: String,
      required: true,
      trim: true,
    },

    experience: {
      type: String,
      required: true,
      trim: true,
    },

    salaryMin: {
      type: Number,
      default: null,
    },

    salaryMax: {
      type: Number,
      default: null,
    },

    salaryCurrency: {
      type: String,
      default: "PKR",
      trim: true,
    },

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

    applicationEmail: optionalTrimmedString,

    applicationUrl: optionalTrimmedString,

    expiresAt: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

jobPostingSchema.index({ status: 1, expiresAt: 1, createdAt: -1 });
jobPostingSchema.index({
  jobTitle: "text",
  companyName: "text",
  description: "text",
  skills: "text",
});

module.exports = mongoose.model("JobPosting", jobPostingSchema);
