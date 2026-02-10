const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  userId: {
  type: String,
  required: true,
  unique: true
},

  comment: {
    type: String,
    required: true,
    trim: true
  },

  templateId: {
    type: String,
    default: "general"
  },

  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending"
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Review", reviewSchema);
