function hasActivePaidAccess(user, now = new Date()) {
  if (user?.isPaid !== true || !user.accessUntil) {
    return false;
  }

  return new Date(user.accessUntil).getTime() > now.getTime();
}

function getPdfDownloadState(user, now = new Date()) {
  const pdfDownloadCount = Math.max(0, Number(user?.pdfDownloadCount) || 0);
  const hasPaidAccess = hasActivePaidAccess(user, now);
  const freePdfDownloadUsed = pdfDownloadCount >= 1;
  const canDownloadPdf = hasPaidAccess || !freePdfDownloadUsed;

  return {
    pdfDownloadCount,
    freePdfDownloadUsed,
    remainingFreePdfDownloads: freePdfDownloadUsed ? 0 : 1,
    hasPaidAccess,
    canDownloadPdf,
    paymentRequired: !canDownloadPdf,
  };
}

module.exports = {
  hasActivePaidAccess,
  getPdfDownloadState,
};
