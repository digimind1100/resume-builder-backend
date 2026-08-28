const express = require("express");
const JobPosting = require("../models/JobPosting");

const router = express.Router();

const {
  searchJoobleJobs,
  searchAdzunaJobs,
} = require("../services/jobSearchService");

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizePage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function normalizeLimit(value) {
  const limit = Number(value);

  if (!Number.isInteger(limit) || limit <= 0) {
    return 20;
  }

  return Math.min(limit, 50);
}

function buildSalary(job) {
  if (job.salaryMin == null && job.salaryMax == null) {
    return null;
  }

  return {
    min: job.salaryMin ?? null,
    max: job.salaryMax ?? null,
    currency: job.salaryCurrency || "PKR",
    predicted: false,
  };
}

function getSourceUrl(job) {
  if (job.applicationUrl) {
    return job.applicationUrl;
  }

  if (job.applicationEmail) {
    return `mailto:${job.applicationEmail}`;
  }

  return "";
}

function normalizeResumeBuilderJob(job) {
  return {
    id: String(job._id),
    provider: "resume-builder",
    source: "ResumeBuilder.pk",
    source_url: getSourceUrl(job),
    title: job.jobTitle,
    company: job.companyName,
    location: job.location,
    job_type: job.jobType,
    category: job.category,
    salary: buildSalary(job),
    description: job.description,
    created_at: job.createdAt,
    updated_at: job.updatedAt,
  };
}

// --------------------------------------------------
// MAIN JOB SEARCH
// GET /api/jobs/search
// --------------------------------------------------
router.get("/search", async (req, res) => {
  try {
    const {
      query = "",
      location = "",
      category = "",
      jobType = "",
      page = 1,
      results_per_page = 20,
    } = req.query;

    const normalizedPage = normalizePage(page);
    const limit = normalizeLimit(results_per_page);
    const skip = (normalizedPage - 1) * limit;
    const now = new Date();

    const filter = {
      status: "approved",
      $or: [
        { expiresAt: null },
        { expiresAt: { $exists: false } },
        { expiresAt: { $gt: now } },
      ],
    };

    const andFilters = [];

    if (query) {
      const regex = new RegExp(escapeRegex(query), "i");
      andFilters.push({
        $or: [
          { jobTitle: regex },
          { companyName: regex },
          { description: regex },
          { skills: regex },
        ],
      });
    }

    if (location) {
      andFilters.push({ location: new RegExp(escapeRegex(location), "i") });
    }

    if (category) {
      andFilters.push({ category: new RegExp(`^${escapeRegex(category)}$`, "i") });
    }

    if (jobType) {
      andFilters.push({ jobType: new RegExp(`^${escapeRegex(jobType)}$`, "i") });
    }

    if (andFilters.length > 0) {
      filter.$and = andFilters;
    }

    const [totalCount, jobs] = await Promise.all([
      JobPosting.countDocuments(filter),
      JobPosting.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    return res.json({
      success: true,
      count: totalCount,
      results: jobs.map(normalizeResumeBuilderJob),
    });
  } catch (error) {
    console.error("Job search error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Job search failed.",
    });
  }
});

// --------------------------------------------------
// JOOBLE TEST
// GET /api/jobs/jooble-test
// --------------------------------------------------
router.get("/jooble-test", async (req, res) => {
  try {
    const {
      query = "React Developer",
      location = "Karachi",
      page = 1,
      results_per_page = 20,
    } = req.query;

    const result = await searchJoobleJobs({
      query,
      location,
      page,
      resultsPerPage: results_per_page,
    });

    return res.json({
      success: true,
      provider: result.provider,
      query,
      location,
      page: Number(page),
      results_per_page: Number(results_per_page),
      totalCount: result.totalCount,
      results: result.jobs,
    });
  } catch (error) {
    console.error("Jooble test error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Jooble test failed.",
    });
  }
});

// --------------------------------------------------
// ADZUNA TEST
// GET /api/jobs/adzuna-test
// --------------------------------------------------
router.get("/adzuna-test", async (req, res) => {
  try {
    const {
      query = "React Developer",
      country = "us",
      page = 1,
      results_per_page = 20,
    } = req.query;

    const result = await searchAdzunaJobs({
      query,
      country,
      page,
      resultsPerPage: results_per_page,
    });

    return res.json({
      success: true,
      provider: result.provider,
      query,
      country,
      page: Number(page),
      results_per_page: Number(results_per_page),
      count: result.totalCount,
      results: result.jobs,
    });
  } catch (error) {
    console.error("Adzuna test error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Adzuna test failed.",
    });
  }
});

module.exports = router;
