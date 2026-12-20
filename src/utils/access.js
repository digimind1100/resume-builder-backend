function hasActivePaidAccess(user, now = new Date()) {
  if (user?.isPaid !== true || !user.accessUntil) {
    return false;
  }

  return new Date(user.accessUntil).getTime() > now.getTime();
}

function getPdfDownloadState(user, now = new Date(), hasReviewAccess = false) {
  const pdfDownloadCount = Math.max(0, Number(user?.pdfDownloadCount) || 0);
  const wordDownloadCount = Math.max(0, Number(user?.wordDownloadCount) || 0);
  const hasPaidAccess = hasActivePaidAccess(user, now);
  // A submitted review grants three shared PDF/Word downloads.
  // Keep Pakistan's existing one-download allowance. International users
  // receive three downloads once their review has been submitted.
  const freeDownloadAllowance = hasReviewAccess
    ? (String(user?.countryCode || "").toUpperCase() === "PK" ? 1 : 3)
    : 0;
  const freeDownloadCount = hasReviewAccess
    ? Math.max(0, Number(user?.reviewFreeDownloadCount) || 0)
    : 0;
  const freePdfDownloadUsed = freeDownloadCount >= freeDownloadAllowance;
  // Voters receive free resume downloads only until the shared campaign end date.
  const campaignAccess = user?.pricingVoteFreeUntil && new Date(user.pricingVoteFreeUntil).getTime() > now.getTime();
  const canDownloadPdf = Boolean(campaignAccess) || hasPaidAccess || !freePdfDownloadUsed;

  return {
    pdfDownloadCount,
    wordDownloadCount,
    freePdfDownloadUsed,
    remainingFreePdfDownloads: Math.max(0, freeDownloadAllowance - freeDownloadCount),
    freeDownloadAllowance,
    hasPaidAccess,
    canDownloadPdf,
    paymentRequired: !canDownloadPdf,
  };
}

function getCoverLetterState(user, now = new Date()) {
  const coverLetterGenerateCount = Math.max(
    0,
    Number(user?.coverLetterGenerateCount) || 0
  );
  const hasPaidAccess = hasActivePaidAccess(user, now);
  const freeCoverLetterUsed = coverLetterGenerateCount >= 1;
  const canGenerateCoverLetter = hasPaidAccess || !freeCoverLetterUsed;

  return {
    coverLetterGenerateCount,
    freeCoverLetterUsed,
    remainingFreeCoverLetters: freeCoverLetterUsed ? 0 : 1,
    hasPaidAccess,
    canGenerateCoverLetter,
    paymentRequired: !canGenerateCoverLetter,
  };
}

module.exports = {
  hasActivePaidAccess,
  getPdfDownloadState,
  getCoverLetterState,
};
