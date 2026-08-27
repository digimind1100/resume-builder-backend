const express = require("express");

const Job = require("../models/Job");
const requireAuth = require("../middleware/auth");

const router = express.Router();

/*
================================
POST A NEW JOB
POST /api/employer/jobs
================================
*/

router.post("/", requireAuth, async (req, res) => {
  try {
    const {
  companyName,
  companyEmail,
  companyWebsite,
  companyLogo,
  jobTitle,
  category,
  jobType,
  workMode,
  location,
  experience,
  salaryMin,
  salaryMax,
  salaryCurrency,
  description,
  responsibilities,
  qualifications,
  skills,
  applicationEmail,
  applicationUrl,
  expiresAt,
} = req.body;

    // ===============================
    // BASIC VALIDATION
    // ===============================

    if (!companyName || !companyName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Company name is required.",
      });
    }

    if (!jobTitle || !jobTitle.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job title is required.",
      });
    }

    if (!category || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job category is required.",
      });
    }

    if (!jobType) {
      return res.status(400).json({
        success: false,
        message: "Job type is required.",
      });
    }

    if (!workMode) {
      return res.status(400).json({
        success: false,
        message: "Work mode is required.",
      });
    }

    if (!location || !location.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job location is required.",
      });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job description is required.",
      });
    }

    // ===============================
    // CREATE JOB
    // ===============================

    const job = await Job.create({
      companyName: companyName.trim(),
      companyEmail: companyEmail?.trim().toLowerCase() || "",
      companyWebsite: companyWebsite?.trim() || "",
      companyLogo: companyLogo?.trim() || "",

      jobTitle: jobTitle.trim(),
      category: category.trim(),
      jobType,
      workMode,
      location: location.trim(),

      experience: experience?.trim() || "",

      salaryMin:
        salaryMin !== undefined && salaryMin !== ""
          ? Number(salaryMin)
          : null,

      salaryMax:
        salaryMax !== undefined && salaryMax !== ""
          ? Number(salaryMax)
          : null,

      salaryCurrency: salaryCurrency?.trim() || "PKR",

      description: description.trim(),

      responsibilities: Array.isArray(responsibilities)
        ? responsibilities
        : [],

      qualifications: Array.isArray(qualifications)
        ? qualifications
        : [],

      skills: Array.isArray(skills)
        ? skills
        : [],

      applicationEmail: applicationEmail?.trim() || "",
      applicationUrl: applicationUrl?.trim() || "",

      // 🔐 NEVER accept postedBy from frontend
      postedBy: req.user._id,

      // 🔐 New jobs always require admin approval
      status: "pending",

      expiresAt: expiresAt ? new Date(expiresAt) : null,
    });

    return res.status(201).json({
      success: true,
      message:
        "Job submitted successfully and is awaiting admin approval.",
      job: {
        id: job._id,
        jobTitle: job.jobTitle,
        companyName: job.companyName,
        status: job.status,
        createdAt: job.createdAt,
      },
    });
  } catch (error) {
    console.error("❌ Employer job creation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit job.",
    });
  }
});

module.exports = router;