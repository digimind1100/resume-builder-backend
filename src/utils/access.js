function hasActivePaidAccess(user, now = new Date()) {
  if (user?.isPaid !== true || !user.accessUntil) {
    return false;
  }

  return new Date(user.accessUntil).getTime() > now.getTime();
}

function getPdfDownloadState(user, now = new Date()) {
  const pdfDownloadCount = Math.max(0, Number(user?.pdfDownloadCount) || 0);
  const wordDownloadCount = Math.max(0, Number(user?.wordDownloadCount) || 0);
  const hasPaidAccess = hasActivePaidAccess(user, now);
  // Keep the existing shared free allowance across PDF and Word.
  const freePdfDownloadUsed = pdfDownloadCount + wordDownloadCount >= 1;
  // Voters receive free resume downloads only until the shared campaign end date.
  const campaignAccess = user?.pricingVoteFreeUntil && new Date(user.pricingVoteFreeUntil).getTime() > now.getTime();
  const canDownloadPdf = Boolean(campaignAccess) || hasPaidAccess || !freePdfDownloadUsed;

  return {
    pdfDownloadCount,
    wordDownloadCount,
    freePdfDownloadUsed,
    remainingFreePdfDownloads: freePdfDownloadUsed ? 0 : 1,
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
