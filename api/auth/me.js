import jwt from "jsonwebtoken";
import cookie from "cookie";

export default function handler(req, res) {
  const cookies = cookie.parse(req.headers.cookie || "");

  if (!cookies.token) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    const user = jwt.verify(cookies.token, process.env.JWT_SECRET);
    return res.json({ user });
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}
