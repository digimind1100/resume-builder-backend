import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { serialize } from "cookie";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email & password required" });
  }

  // TODO: check if user already exists in DB

  const hashedPassword = await bcrypt.hash(password, 10);

  // TODO: save user in DB (email + hashedPassword)

  const token = jwt.sign(
    { email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.setHeader(
    "Set-Cookie",
    serialize("token", token, {
      httpOnly: true,
      secure: true,        // REQUIRED on Vercel
      sameSite: "None",    // REQUIRED for cross-domain
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    })
  );

  return res.status(201).json({ success: true });
}
