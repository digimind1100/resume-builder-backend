const mongoose = require("mongoose");

const promoCodeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    // 🔥 Whether promo is active
    isActive: {
      type: Boolean,
      default: true,
    },

    // 🔥 Single use or reusable promo
    singleUse: {
      type: Boolean,
      default: true,
    },

    // 🔥 Track all users who used this promo
    usedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    usedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PromoCode", promoCodeSchema);
