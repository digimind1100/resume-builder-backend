const ADZUNA_BASE_URL = "https://api.adzuna.com/v1/api/jobs";
const JOOBLE_BASE_URL = "https://pk.jooble.org/api";

// --------------------------------------------------
// CLEAN TEXT
// --------------------------------------------------
function cleanText(value) {
  if (!value) {
    return "";
  }

  return String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r?\n|\r/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// --------------------------------------------------
// NORMALIZE SALARY
// --------------------------------------------------
function normalizeSalary({
  min = null,
  max = null,
  predicted = false,
} = {}) {
  if (min == null && max == null) {
    return null;
  }

  return {
    min,
    max,
    predicted: Boolean(predicted),
  };
}

// --------------------------------------------------
// NORMALIZE JOOBLE JOB
// --------------------------------------------------
function normalizeJoobleJob(job) {
  return {
    id: String(job.id || ""),
    title: cleanText(job.title),
    company: cleanText(job.company),
    location: cleanText(job.location),
    description: cleanText(job.snippet),

    salary: job.salary
      ? cleanText(job.salary)
      : null,

    job_type: cleanText(job.type) || null,

    source: cleanText(job.source) || "Jooble",

    source_url: job.link || "",

    updated_at: job.updated || null,

    created_at: null,

    category: null,

    provider: "jooble",
  };
}

// --------------------------------------------------
// NORMALIZE ADZUNA JOB
// --------------------------------------------------
function normalizeAdzunaJob(job) {
  return {
    id: String(job.id || ""),

    title: cleanText(job.title),

    company: cleanText(
      job.company?.display_name
    ),

    location: cleanText(
      job.location?.display_name
    ),

    description: cleanText(
      job.description
    ),

    salary: normalizeSalary({
      min: job.salary_min ?? null,
      max: job.salary_max ?? null,
      predicted: job.salary_is_predicted === "1",
    }),

    job_type: null,

    source: "Adzuna",

    source_url: job.redirect_url || "",

    updated_at: null,

    created_at: job.created || null,

    category: cleanText(
      job.category?.label
    ) || null,

    provider: "adzuna",
  };
}

// --------------------------------------------------
// CREATE DEDUPLICATION KEY
// --------------------------------------------------
function createJobKey(job) {
  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  return [
    normalize(job.title),
    normalize(job.company),
    normalize(job.location),
  ].join("|");
}

// --------------------------------------------------
// DEDUPLICATE JOBS
// --------------------------------------------------
function deduplicateJobs(jobs) {
  const seen = new Map();

  for (const job of jobs) {
    const key = createJobKey(job);

    if (!key) {
      continue;
    }

    if (!seen.has(key)) {
      seen.set(key, job);
      continue;
    }

    const existing = seen.get(key);

    // Keep the record with the longer description
    if (
      (job.description || "").length >
      (existing.description || "").length
    ) {
      seen.set(key, job);
    }
  }

  return Array.from(seen.values());
}

// --------------------------------------------------
// JOOBLE: Pakistan jobs
// --------------------------------------------------
async function searchJoobleJobs({
  query = "React Developer",
  location = "Karachi",
  page = 1,
  resultsPerPage = 20,
}) {
  const apiKey = process.env.JOOBLE_API_KEY;

  if (!apiKey) {
    throw new Error(
      "Jooble API key is not configured."
    );
  }

  const url = `${JOOBLE_BASE_URL}/${apiKey}`;

  const response = await fetch(url, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      keywords: query,
      location,
      page: Number(page),
      ResultOnPage: Number(resultsPerPage),
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("❌ Jooble error:", data);

    throw new Error(
      "Jooble API request failed."
    );
  }

  const normalizedJobs = (
    data.jobs || []
  ).map(normalizeJoobleJob);

  const uniqueJobs =
    deduplicateJobs(normalizedJobs);

  return {
    provider: "jooble",

    totalCount:
      data.totalCount || 0,

    jobs: uniqueJobs,
  };
}

// --------------------------------------------------
// ADZUNA: Global jobs
// --------------------------------------------------
async function searchAdzunaJobs({
  query = "React Developer",
  country = "us",
  page = 1,
  resultsPerPage = 20,
}) {
  const appId =
    process.env.ADZUNA_APP_ID;

  const appKey =
    process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    throw new Error(
      "Adzuna API credentials are not configured."
    );
  }

  const url = new URL(
    `${ADZUNA_BASE_URL}/${country}/search/${page}`
  );

  url.searchParams.set(
    "app_id",
    appId
  );

  url.searchParams.set(
    "app_key",
    appKey
  );

  url.searchParams.set(
    "results_per_page",
    resultsPerPage
  );

  url.searchParams.set(
    "what",
    query
  );

  url.searchParams.set(
    "content-type",
    "application/json"
  );

  const response = await fetch(url);

  const data = await response.json();

  if (!response.ok) {
    console.error("❌ Adzuna error:", data);

    throw new Error(
      "Adzuna API request failed."
    );
  }

  const normalizedJobs = (
    data.results || []
  ).map(normalizeAdzunaJob);

  const uniqueJobs =
    deduplicateJobs(normalizedJobs);

  return {
    provider: "adzuna",

    totalCount:
      data.count || 0,

    jobs: uniqueJobs,
  };
}

// --------------------------------------------------
// MAIN JOB SEARCH
// --------------------------------------------------
async function searchJobs({
  query = "React Developer",
  location = "Karachi",
  country = "pk",
  page = 1,
  resultsPerPage = 20,
}) {
  const normalizedCountry =
    String(country).toLowerCase();

  // Pakistan → Jooble
  if (normalizedCountry === "pk") {
    return searchJoobleJobs({
      query,
      location,
      page,
      resultsPerPage,
    });
  }

  // Global supported country → Adzuna
  return searchAdzunaJobs({
    query,
    country: normalizedCountry,
    page,
    resultsPerPage,
  });
}

module.exports = {
  searchJobs,
  searchJoobleJobs,
  searchAdzunaJobs,
  normalizeJoobleJob,
  normalizeAdzunaJob,
  cleanText,
  deduplicateJobs,
};