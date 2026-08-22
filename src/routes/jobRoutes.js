const express = require("express");

const router = express.Router();

const {
  searchJobs,
  searchJoobleJobs,
  searchAdzunaJobs,
} = require("../services/jobSearchService");

// --------------------------------------------------
// MAIN JOB SEARCH
// GET /api/jobs/search
// --------------------------------------------------
router.get("/search", async (req, res) => {
  try {
    const {
      query = "React Developer",
      location = "Karachi",
      country = "pk",
      page = 1,
      results_per_page = 20,
    } = req.query;

    console.log("🔎 Job search:", {
      query,
      location,
      country,
      page,
      results_per_page,
    });

    const result = await searchJobs({
      query,
      location,
      country,
      page,
      resultsPerPage: results_per_page,
    });

    return res.json({
      success: true,
      provider: result.provider,
      query,
      location,
      country,
      page: Number(page),
      results_per_page: Number(results_per_page),
      count: result.totalCount,
      results: result.jobs,
    });
  } catch (error) {
    console.error("🔥 Job search error:", error);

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
    console.error("🔥 Jooble test error:", error);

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
    console.error("🔥 Adzuna test error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Adzuna test failed.",
    });
  }
});

module.exports = router;