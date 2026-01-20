import jwt from "jsonwebtoken";

/**
 * CREATE JWT TOKEN
 * Used after signup / login
 */
export function createToken(user) {
  if (!process.env.JWT_SECRET) {
    console.error("❌ JWT_SECRET is missing in environment variables");
    throw new Error("JWT configuration error");
  }

  if (!user || !user._id) {
    throw new Error("Invalid user object for token creation");
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role || "user",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
      issuer: "resume-builder",
    }
  );
}

/**
 * VERIFY JWT TOKEN
 * Used in auth middleware
 */
export function verifyToken(token) {
  if (!process.env.JWT_SECRET) {
    console.error("❌ JWT_SECRET is missing in environment variables");
    throw new Error("JWT configuration error");
  }

  if (!token) {
    throw new Error("Token is required for verification");
  }

  return jwt.verify(token, process.env.JWT_SECRET);
}
