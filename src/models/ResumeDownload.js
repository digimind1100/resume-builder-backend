const mongoose = require("mongoose");

const ResumeDownloadSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    templateId: {
      type: String,
      default: "resume-builder",
      index: true,
    },

    downloadType: {
      type: String,
      default: "resume",
    },

    fileName: {
      type: String,
      required: true,
    },

    fileSize: {
      type: Number,
      default: 0,
    },

    mimeType: {
      type: String,
      default: "application/pdf",
    },

    gridFsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    fileUrl: {
      type: String,
      required: true,
    },

    consent: {
      type: Boolean,
      default: false,
    },

    consentPurpose: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ResumeDownload", ResumeDownloadSchema);
