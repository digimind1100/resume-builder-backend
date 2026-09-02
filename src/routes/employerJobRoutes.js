const express = require("express");
const JobPosting = require("../models/JobPosting");
const {
  normalizeJobPayload,
  validateJobPayload,
} = require("../utils/jobPostingValidation");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const payload = normalizeJobPayload(req.body || {});
    const validation = validateJobPayload(payload);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const job = await JobPosting.create({
      ...payload,
      status: "pending",
      submittedBy: req.user?._id || null,
      approvedAt: null,
      rejectedAt: null,
    });

    return res.status(201).json({
      success: true,
      message: "Your job has been submitted successfully and is awaiting admin approval.",
      job,
    });
  } catch (err) {
    console.error("Employer job submit error:", err.message);

    return res.status(500).json({
      success: false,
      message: "Failed to submit job posting.",
    });
  }
});

module.exports = router;
