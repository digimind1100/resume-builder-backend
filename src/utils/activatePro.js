// backend/src/utils/activatePro.js
// ✅ CommonJS version (Railway + index.cjs compatible)

/**
 * Activate Monthly Pro plan for a user
 * Duration: 30 days
 */
const activateMonthlyPro = async (user) => {
  if (!user) {
    throw new Error("User not provided to activateMonthlyPro");
  }

  const now = new Date();

  const accessUntil = new Date(now);
  accessUntil.setDate(accessUntil.getDate() + 30);

  user.isPaid = true;
  user.plan = "monthly";
  user.paidAt = now;
  user.accessUntil = accessUntil;

  // reset expiry email flag if you use cron
  user.lastExpiryEmailSent = false;

  await user.save();
  return user;
};

/**
 * Activate Promo Pro plan for a user
 * Duration: 24 hours
 */
const activatePromoPro = async (user) => {
  if (!user) {
    throw new Error("User not provided to activatePromoPro");
  }

  const now = new Date();

  const accessUntil = new Date(now);
  accessUntil.setHours(accessUntil.getHours() + 24);

  user.isPaid = true;
  user.plan = "promo";
  user.paidAt = now;
  user.accessUntil = accessUntil;

  // reset expiry email flag
  user.lastExpiryEmailSent = false;

  await user.save();
  return user;
};

module.exports = {
  activateMonthlyPro,
  activatePromoPro,
};
