export default function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "https://www.resumebuilder.pk");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // Handle preflight
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  return res.status(200).json({
    status: "OK",
    service: "resume-builder-backend",
    env: process.env.NODE_ENV,
    time: new Date().toISOString()
  });
}
