export default function handler(req, res) {
  // ✅ Always allow frontend
  res.setHeader("Access-Control-Allow-Origin", "https://www.resumebuilder.pk");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  // Preflight
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // ✅ Public endpoint (NO auth)
  return res.status(200).json({
    connected: true,
    message: "Frontend successfully reached backend",
    time: new Date().toISOString()
  });
}
