const express = require("express");
const mongoose = require("mongoose");
const JobPosting = require("../models/JobPosting");
const {
  normalizeJobPayload,
  validateJobPayload,
} = require("../utils/jobPostingValidation");

const router = express.Router();

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function updateJobStatus(req, res, status) {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job posting id.",
      });
    }

    const update = {
      status,
    };

    if (status === "approved") {
      update.approvedAt = new Date();
      update.rejectedAt = null;
    }

    if (status === "rejected") {
      update.rejectedAt = new Date();
      update.approvedAt = null;
    }

    const job = await JobPosting.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    );

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job posting not found.",
      });
    }

    return res.json({
      success: true,
      message: `Job ${status} successfully.`,
      job,
    });
  } catch (err) {
    console.error(`Admin job ${status} error:`, err.message);

    return res.status(500).json({
      success: false,
      message: `Failed to ${status} job posting.`,
    });
  }
}

router.get("/", async (req, res) => {
  try {
    const status = req.query.status || "pending";
    const validStatuses = ["pending", "approved", "rejected"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "status must be pending, approved, or rejected.",
      });
    }

    const jobs = await JobPosting.find({ status }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: jobs.length,
      jobs,
    });
  } catch (err) {
    console.error("Admin jobs fetch error:", err.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch job postings.",
    });
  }
});

router.patch("/:id/approve", async (req, res) => {
  return updateJobStatus(req, res, "approved");
});

router.patch("/:id/reject", async (req, res) => {
  return updateJobStatus(req, res, "rejected");
});

router.patch("/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job posting id.",
      });
    }

    const allowedFields = [
      "companyName",
      "companyEmail",
      "companyWebsite",
      "companyLogo",
      "jobTitle",
      "category",
      "jobType",
      "workMode",
      "location",
      "experience",
      "salaryMin",
      "salaryMax",
      "salaryCurrency",
      "description",
      "responsibilities",
      "qualifications",
      "skills",
      "applicationEmail",
      "applicationUrl",
      "expiresAt",
    ];

    const currentJob = await JobPosting.findById(req.params.id);

    if (!currentJob) {
      return res.status(404).json({
        success: false,
        message: "Job posting not found.",
      });
    }

    const merged = {};

    for (const field of allowedFields) {
      merged[field] = Object.prototype.hasOwnProperty.call(req.body, field)
        ? req.body[field]
        : currentJob[field];
    }

    const payload = normalizeJobPayload(merged);
    const validation = validateJobPayload(payload);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const job = await JobPosting.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );

    return res.json({
      success: true,
      message: "Job posting updated.",
      job,
    });
  } catch (err) {
    console.error("Admin job update error:", err.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update job posting.",
    });
  }
});

module.exports = router;
