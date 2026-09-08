const mongoose = require("mongoose");

const statsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "global",
      unique: true,
      index: true,
    },
    wordDownloads: { type: Number, default: 0, min: 0 },
    aiDownloads: {
      type: Number,
      default: 0,
      min: 0,
    },
    nonAiDownloads: {
      type: Number,
      default: 0,
      min: 0,
    },
    aiSuggestionsGenerated: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Stats", statsSchema);
