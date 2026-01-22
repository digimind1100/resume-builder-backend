const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Optional: used for resume templates etc
    templateId: {
      type: String,
      default: null,
    },

    amount: {
      type: Number,
      required: true,
    },

    // PAYMENT TYPE
    method: {
      type: String,
      enum: ["easypaisa", "jazzcash", "sadapay", "promo", "fake"],
      required: true,
    },

    // Manual payment proof
    transactionId: {
      type: String,
      default: null,
      unique: true,
      sparse: true, // 🔥 allows null + unique
    },

    // Promo support
    promoCode: {
      type: String,
      default: null,
    },

    // Payment lifecycle
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "paid"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

<<<<<<< HEAD:src/models/Payment.cjs
module.exports = mongoose.model("Payment", paymentSchema);
=======
module.exports = mongoose.model("Payment", PaymentSchema);

>>>>>>> 8cfc2ef02cc3339f70804ae5d98723718787d51d:src/models/Payment.js
