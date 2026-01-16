export default function handler(req, res) {
  res.status(200).json({
    success: true,
    message: "Backend testing endpoint is LIVE 🚀",
    time: new Date().toISOString(),
  });
}
