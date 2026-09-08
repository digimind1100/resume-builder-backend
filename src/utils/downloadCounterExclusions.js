const User = require("../models/User");
const Stats = require("../models/Stats");

const EXCLUDED_DOWNLOAD_COUNTER_EMAILS = [
  "suhz1100@gmail.com",
  "digimind1100@gmail.com",
];

const GLOBAL_STATS_KEY = "global";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isDownloadCounterExcluded(user) {
  const email = normalizeEmail(user?.email);
  return EXCLUDED_DOWNLOAD_COUNTER_EMAILS.includes(email);
}

function getExcludedDownloadSuccessState(user, now = new Date()) {
  const hasPaidAccess = Boolean(user?.accessUntil && user.accessUntil > now);

  return {
    hasPaidAccess,
    canDownloadPdf: true,
    paymentRequired: false,
    pdfDownloadCount: 0,
    wordDownloadCount: 0,
    remainingFreePdfDownloads: 1,
  };
}

async function cleanupExcludedDownloadCounters() {
  const excludedUsers = await User.find({
    email: { $in: EXCLUDED_DOWNLOAD_COUNTER_EMAILS },
  }).select("email pdfDownloadCount");

  const removedDownloadCount = excludedUsers.reduce(
    (total, user) => total + Math.max(0, Number(user.pdfDownloadCount) || 0),
    0
  );

  if (excludedUsers.length > 0) {
    await User.updateMany(
      { email: { $in: EXCLUDED_DOWNLOAD_COUNTER_EMAILS } },
      {
        $set: {
          pdfDownloadCount: 0,
          firstPdfDownloadedAt: null,
          lastPdfDownloadedAt: null,
        },
      }
    );
  }

  if (removedDownloadCount <= 0) {
    return { removedDownloadCount, excludedUserCount: excludedUsers.length };
  }

  const stats = await Stats.findOne({ key: GLOBAL_STATS_KEY });
  if (!stats) {
    return { removedDownloadCount, excludedUserCount: excludedUsers.length };
  }

  const currentAiDownloads = Math.max(0, Number(stats.aiDownloads) || 0);
  const currentNonAiDownloads = Math.max(0, Number(stats.nonAiDownloads) || 0);
  const currentTotalDownloads = currentAiDownloads + currentNonAiDownloads;
  const nextTotalDownloads = Math.max(
    0,
    currentTotalDownloads - removedDownloadCount
  );

  let nextAiDownloads = 0;
  let nextNonAiDownloads = 0;

  if (currentTotalDownloads > 0 && nextTotalDownloads > 0) {
    // One-time historical cleanup: old global stats have no per-user ai/nonAi
    // audit trail, so preserve the current bucket ratio while removing the
    // excluded users' aggregate download count from the public totals.
    nextAiDownloads = Math.floor(
      (currentAiDownloads / currentTotalDownloads) * nextTotalDownloads
    );
    nextNonAiDownloads = nextTotalDownloads - nextAiDownloads;
  }

  await Stats.updateOne(
    { key: GLOBAL_STATS_KEY },
    {
      $set: {
        aiDownloads: nextAiDownloads,
        nonAiDownloads: nextNonAiDownloads,
      },
    }
  );

  return { removedDownloadCount, excludedUserCount: excludedUsers.length };
}

module.exports = {
  EXCLUDED_DOWNLOAD_COUNTER_EMAILS,
  cleanupExcludedDownloadCounters,
  getExcludedDownloadSuccessState,
  isDownloadCounterExcluded,
};
