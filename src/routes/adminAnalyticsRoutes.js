const express = require("express");
const User = require("../models/User");

const router = express.Router();

function safeNumber(value) {
  return Number(value || 0);
}

router.get("/", async (req, res) => {
  try {
    const [summary = {}] = await User.aggregate([
      { $match: { role: { $ne: "admin" } } },
      {
        $group: {
          _id: null,
          signedUpUsers: { $sum: 1 },
          loggedInUsers: {
            $sum: { $cond: [{ $gt: [{ $ifNull: ["$loginCount", 0] }, 0] }, 1, 0] },
          },
          loginEvents: { $sum: { $ifNull: ["$loginCount", 0] } },
          resumeDownloadUsers: {
            $sum: {
              $cond: [{ $gt: [{ $add: [{ $ifNull: ["$pdfDownloadCount", 0] }, { $ifNull: ["$wordDownloadCount", 0] }] }, 0] }, 1, 0],
            },
          },
          resumeDownloads: { $sum: { $add: [{ $ifNull: ["$pdfDownloadCount", 0] }, { $ifNull: ["$wordDownloadCount", 0] }] } },
          resumeWordDownloads: { $sum: { $ifNull: ["$wordDownloadCount", 0] } },
          coverLettersGenerated: {
            $sum: { $ifNull: ["$coverLetterGenerateCount", 0] },
          },
          coverLetterGeneratorUsers: {
            $sum: {
              $cond: [
                { $gt: [{ $ifNull: ["$coverLetterGenerateCount", 0] }, 0] },
                1,
                0,
              ],
            },
          },
          coverLetterPdfDownloads: {
            $sum: { $ifNull: ["$coverLetterPdfDownloadCount", 0] },
          },
          coverLetterWordDownloads: {
            $sum: { $ifNull: ["$coverLetterWordDownloadCount", 0] },
          },
          coverLetterDownloadUsers: {
            $sum: {
              $cond: [
                {
                  $gt: [
                    {
                      $add: [
                        { $ifNull: ["$coverLetterPdfDownloadCount", 0] },
                        { $ifNull: ["$coverLetterWordDownloadCount", 0] },
                      ],
                    },
                    0,
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const countries = await User.aggregate([
      { $match: { role: { $ne: "admin" } } },
      { $group: {
        _id: { $ifNull: ["$countryCode", null] },
        country: { $max: "$country" },
        count: { $sum: 1 },
      } },
      { $sort: { count: -1, _id: 1 } },
    ]);

    const signedUpUsers = safeNumber(summary.signedUpUsers);
    const resumeDownloadUsers = safeNumber(summary.resumeDownloadUsers);
    const pdfDownloads = safeNumber(summary.coverLetterPdfDownloads);
    const wordDownloads = safeNumber(summary.coverLetterWordDownloads);

    return res.json({
      success: true,
      analytics: {
        coverLetters: {
          generated: safeNumber(summary.coverLettersGenerated),
          downloaded: pdfDownloads + wordDownloads,
          downloadsByFormat: {
            pdf: pdfDownloads,
            word: wordDownloads,
          },
          usersWhoGenerated: safeNumber(summary.coverLetterGeneratorUsers),
          usersWhoDownloaded: safeNumber(summary.coverLetterDownloadUsers),
        },
        users: {
          byCountry: countries.map(row => ({
            countryCode: row._id,
            country: row.country || "Unknown",
            count: safeNumber(row.count),
          })),
          signedUp: signedUpUsers,
          loggedIn: safeNumber(summary.loggedInUsers),
          loginEvents: safeNumber(summary.loginEvents),
          downloadedResume: resumeDownloadUsers,
          resumeDownloads: safeNumber(summary.resumeDownloads),
          resumeDownloadsByFormat: {
            pdf: safeNumber(summary.resumeDownloads) - safeNumber(summary.resumeWordDownloads),
            word: safeNumber(summary.resumeWordDownloads),
          },
          resumeDownloaderPercentage:
            signedUpUsers > 0
              ? Number(((resumeDownloadUsers / signedUpUsers) * 100).toFixed(1))
              : 0,
        },
      },
      tracking: {
        historical: [
          "signedUp",
          "downloadedResume",
          "resumeDownloads",
          "coverLetters.generated",
        ],
        startsWithThisRelease: [
          "loggedIn",
          "loginEvents",
          "coverLetters.downloaded",
          "coverLetters.downloadsByFormat",
        ],
      },
    });
  } catch (err) {
    console.error("Admin analytics fetch error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin analytics",
    });
  }
});

module.exports = router;
