const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const requireAuth = require("../middleware/auth");
const User = require("../models/User");
const Payment = require("../models/payment.cjs");
const LemonSqueezyWebhookEvent = require("../models/LemonSqueezyWebhookEvent");

const router = express.Router();

const PREMIUM_AMOUNT_CENTS = 255;
const PREMIUM_CURRENCY = "USD";
const PREMIUM_DAYS = 30;

const CHECKOUT_ENV_KEYS = [
  "LEMONSQUEEZY_API_KEY",
  "LEMONSQUEEZY_STORE_ID",
  "LEMONSQUEEZY_VARIANT_ID",
  "FRONTEND_SUCCESS_URL",
];

const WEBHOOK_ENV_KEYS = [
  "LEMONSQUEEZY_WEBHOOK_SECRET",
  "LEMONSQUEEZY_PRODUCT_ID",
  "LEMONSQUEEZY_VARIANT_ID",
];

function requireEnv(keys) {
  const missing = keys.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    const error = new Error(`Missing env vars: ${missing.join(", ")}`);
    error.missingEnv = missing;
    throw error;
  }
}

function getDocumentedOptionalEnv() {
  return [
    "LEMONSQUEEZY_API_KEY",
    "LEMONSQUEEZY_STORE_ID",
    "LEMONSQUEEZY_PRODUCT_ID",
    "LEMONSQUEEZY_VARIANT_ID",
    "LEMONSQUEEZY_WEBHOOK_SECRET",
    "FRONTEND_SUCCESS_URL",
    "FRONTEND_CANCEL_URL",
  ].filter((key) => !process.env[key]);
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function sameId(actual, expected) {
  return String(actual || "") === String(expected || "");
}

function verifyWebhookSignature(req) {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  const signature = req.get("X-Signature") || "";
  const rawBody = req.rawBody;

  if (!secret || !signature || !rawBody) {
    return false;
  }

  const digest = Buffer.from(
    crypto.createHmac("sha256", secret).update(rawBody).digest("hex"),
    "utf8"
  );
  const received = Buffer.from(signature, "utf8");

  return digest.length === received.length && crypto.timingSafeEqual(digest, received);
}

function getOrderValidation(payload) {
  const eventName = payload?.meta?.event_name;
  const customData = payload?.meta?.custom_data || {};
  const data = payload?.data || {};
  const attributes = data.attributes || {};
  const firstOrderItem = attributes.first_order_item || {};
  const orderId = data.id ? String(data.id) : null;
  const orderIdentifier = attributes.identifier
    ? String(attributes.identifier)
    : null;
  const transactionId = orderIdentifier || orderId;

  return {
    eventName,
    eventId: `${eventName || "unknown"}:${orderId || orderIdentifier || "unknown"}`,
    orderId,
    transactionId,
    userId: customData.userId || customData.user_id || customData.user,
    email: customData.email || attributes.user_email,
    status: attributes.status,
    currency: attributes.currency,
    amount: Number(attributes.total),
    itemPrice: Number(firstOrderItem.price),
    productId: firstOrderItem.product_id,
    variantId: firstOrderItem.variant_id,
    createdAt: attributes.created_at ? new Date(attributes.created_at) : new Date(),
  };
}

function isExpectedPaidOrder(order) {
  return (
    order.eventName === "order_created" &&
    order.status === "paid" &&
    order.currency === PREMIUM_CURRENCY &&
    order.itemPrice === PREMIUM_AMOUNT_CENTS &&
    sameId(order.productId, process.env.LEMONSQUEEZY_PRODUCT_ID) &&
    sameId(order.variantId, process.env.LEMONSQUEEZY_VARIANT_ID) &&
    Boolean(order.userId) &&
    Boolean(order.transactionId)
  );
}

async function createCheckout(user) {
  const response = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
    method: "POST",
    headers: {
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
      Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
    },
    body: JSON.stringify({
      data: {
        type: "checkouts",
        attributes: {
          custom_price: PREMIUM_AMOUNT_CENTS,
          product_options: {
            redirect_url: process.env.FRONTEND_SUCCESS_URL,
            enabled_variants: [Number(process.env.LEMONSQUEEZY_VARIANT_ID)],
          },
          checkout_data: {
            email: user.email,
            name: user.fullName,
            custom: {
              userId: String(user._id),
              user_id: String(user._id),
              email: user.email,
              plan: "monthly",
            },
          },
        },
        relationships: {
          store: {
            data: {
              type: "stores",
              id: String(process.env.LEMONSQUEEZY_STORE_ID),
            },
          },
          variant: {
            data: {
              type: "variants",
              id: String(process.env.LEMONSQUEEZY_VARIANT_ID),
            },
          },
        },
      },
    }),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = body?.errors?.[0]?.detail || body?.message || response.statusText;
    throw new Error(`Lemon Squeezy checkout failed: ${message}`);
  }

  return body;
}

router.post("/create-checkout", requireAuth, async (req, res) => {
  try {
    requireEnv(CHECKOUT_ENV_KEYS);

    const checkout = await createCheckout(req.user);
    const checkoutUrl = checkout?.data?.attributes?.url;

    if (!checkoutUrl) {
      console.error("Lemon Squeezy checkout missing URL", {
        userId: req.user.id,
        checkoutId: checkout?.data?.id,
      });
      return res.status(502).json({
        success: false,
        message: "Checkout URL was not returned",
      });
    }

    console.log("Lemon Squeezy checkout created", {
      userId: req.user.id,
      email: req.user.email,
      checkoutId: checkout?.data?.id,
      amount: PREMIUM_AMOUNT_CENTS,
      currency: PREMIUM_CURRENCY,
      variantId: process.env.LEMONSQUEEZY_VARIANT_ID,
    });

    return res.json({
      success: true,
      checkoutUrl,
      url: checkoutUrl,
      data: checkout.data,
    });
  } catch (err) {
    if (err.missingEnv) {
      console.error("Lemon Squeezy checkout configuration missing:", {
        missingEnv: err.missingEnv,
        alsoUnset: getDocumentedOptionalEnv(),
      });
      return res.status(503).json({
        success: false,
        message: "Payment checkout is not configured",
        missingEnv: err.missingEnv,
      });
    }

    console.error("Lemon Squeezy checkout creation failed:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create checkout",
    });
  }
});

router.post("/webhook", async (req, res) => {
  try {
    if (!verifyWebhookSignature(req)) {
      console.error("Lemon Squeezy webhook signature verification failed");
      return res.status(400).send("Invalid signature");
    }

    requireEnv(WEBHOOK_ENV_KEYS);

    const order = getOrderValidation(req.body);

    let event = await LemonSqueezyWebhookEvent.findOne({
      eventId: order.eventId,
    });

    if (event?.processedAt) {
      return res.status(200).send("Already processed");
    }

    if (!event) {
      try {
        event = await LemonSqueezyWebhookEvent.create({
          eventId: order.eventId,
          eventName: order.eventName || "unknown",
          orderId: order.orderId,
        });
      } catch (err) {
        if (err?.code === 11000) {
          return res.status(200).send("Already received");
        }
        throw err;
      }
    }

    if (!isExpectedPaidOrder(order)) {
      console.error("Lemon Squeezy webhook rejected", {
        eventName: order.eventName,
        status: order.status,
        amount: order.amount,
        itemPrice: order.itemPrice,
        currency: order.currency,
        productId: order.productId,
        variantId: order.variantId,
        hasUserId: Boolean(order.userId),
      });
      return res.status(200).send("Ignored");
    }

    if (!mongoose.Types.ObjectId.isValid(order.userId)) {
      console.error("Lemon Squeezy webhook invalid userId", {
        userId: order.userId,
        orderId: order.orderId,
      });
      return res.status(200).send("Invalid user");
    }

    const user = await User.findById(order.userId);
    if (!user) {
      console.error("Lemon Squeezy webhook user not found", {
        userId: order.userId,
        orderId: order.orderId,
      });
      return res.status(200).send("User not found");
    }

    let payment = await Payment.findOne({
      method: "lemonsqueezy",
      transactionId: order.transactionId,
    });

    if (!payment) {
      try {
        payment = await Payment.create({
          userId: user._id,
          amount: PREMIUM_AMOUNT_CENTS / 100,
          method: "lemonsqueezy",
          transactionId: order.transactionId,
          status: "pending",
        });
      } catch (err) {
        if (err?.code === 11000) {
          payment = await Payment.findOne({
            method: "lemonsqueezy",
            transactionId: order.transactionId,
          });
        } else {
          throw err;
        }
      }
    }

    if (payment.status !== "paid") {
      const activatedAt = order.createdAt instanceof Date && !Number.isNaN(order.createdAt.getTime())
        ? order.createdAt
        : payment.createdAt || new Date();
      const accessUntil = addDays(activatedAt, PREMIUM_DAYS);

      user.isPaid = true;
      user.plan = "monthly";
      user.paidAt = activatedAt;
      user.accessUntil = accessUntil;
      user.lastExpiryEmailSent = false;
      await user.save();

      payment.status = "paid";
      await payment.save();
    }

    event.paymentId = payment._id;
    event.processedAt = new Date();
    await event.save();

    console.log("Lemon Squeezy payment processed", {
      userId: String(user._id),
      paymentId: String(payment._id),
      orderId: order.orderId,
      accessUntil: user.accessUntil,
    });

    return res.status(200).send("Payment processed");
  } catch (err) {
    console.error("Lemon Squeezy webhook processing failed:", err.message);
    return res.status(500).send("Webhook processing failed");
  }
});

module.exports = router;
