const requiredJobFields = [
  "companyName",
  "companyEmail",
  "jobTitle",
  "category",
  "jobType",
  "workMode",
  "location",
  "experience",
  "description",
];

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

function normalizeNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

function normalizeStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizeJobPayload(body) {
  const salaryMin = normalizeNumber(body.salaryMin);
  const salaryMax = normalizeNumber(body.salaryMax);

  return {
    companyName: body.companyName,
    companyEmail: body.companyEmail,
    companyWebsite: body.companyWebsite || "",
    companyLogo: body.companyLogo || "",
    jobTitle: body.jobTitle,
    category: body.category,
    jobType: body.jobType,
    workMode: body.workMode,
    location: body.location,
    experience: body.experience,
    salaryMin,
    salaryMax,
    salaryCurrency: body.salaryCurrency || "PKR",
    description: body.description,
    responsibilities: normalizeStringArray(body.responsibilities),
    qualifications: normalizeStringArray(body.qualifications),
    skills: normalizeStringArray(body.skills),
    applicationEmail: body.applicationEmail || "",
    applicationUrl: body.applicationUrl || "",
    expiresAt: body.expiresAt || null,
  };
}

function validateJobPayload(payload) {
  const missingFields = requiredJobFields.filter((field) => !hasValue(payload[field]));

  if (missingFields.length > 0) {
    return {
      valid: false,
      message: `Missing required field(s): ${missingFields.join(", ")}`,
    };
  }

  if (!hasValue(payload.applicationEmail) && !hasValue(payload.applicationUrl)) {
    return {
      valid: false,
      message: "Either applicationEmail or applicationUrl is required.",
    };
  }

  if (Number.isNaN(payload.salaryMin) || Number.isNaN(payload.salaryMax)) {
    return {
      valid: false,
      message: "salaryMin and salaryMax must be valid numbers when provided.",
    };
  }

  if (
    payload.salaryMin !== null &&
    payload.salaryMax !== null &&
    payload.salaryMin > payload.salaryMax
  ) {
    return {
      valid: false,
      message: "salaryMin cannot be greater than salaryMax.",
    };
  }

  if (payload.expiresAt && Number.isNaN(new Date(payload.expiresAt).getTime())) {
    return {
      valid: false,
      message: "expiresAt must be a valid date when provided.",
    };
  }

  return { valid: true };
}

module.exports = {
  normalizeJobPayload,
  validateJobPayload,
};
