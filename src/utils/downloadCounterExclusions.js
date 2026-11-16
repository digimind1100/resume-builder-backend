// Keep these compatibility helpers while all accounts use the same download
// allowance. The old startup cleanup reset selected users' counters and would
// otherwise make their first-free-download allowance repeat after each restart.
const EXCLUDED_DOWNLOAD_COUNTER_EMAILS = [];

function isDownloadCounterExcluded() {
  return false;
}

function getExcludedDownloadSuccessState(user, now = new Date()) {
  const { getPdfDownloadState } = require("./access");
  return getPdfDownloadState(user, now);
}

async function cleanupExcludedDownloadCounters() {
  return { removedDownloadCount: 0, excludedUserCount: 0 };
}

module.exports = {
  EXCLUDED_DOWNLOAD_COUNTER_EMAILS,
  cleanupExcludedDownloadCounters,
  getExcludedDownloadSuccessState,
  isDownloadCounterExcluded,
};
