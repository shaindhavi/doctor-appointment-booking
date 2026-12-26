import jwt from "jsonwebtoken";
import { getDb } from "../db.js";
import { HttpError } from "./errorHandler.js";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set");
  }
  return secret;
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

export function formatUser(row, doctorProfile = null) {
  const user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    role: row.role,
    created_at: row.created_at,
  };
  if (doctorProfile) {
    user.doctor_profile = doctorProfile;
  }
  return user;
}

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return next(new HttpError(401, "Authentication required"));
  }

  const token = header.slice(7).trim();
  if (!token) {
    return next(new HttpError(401, "Authentication required"));
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const db = getDb();
    const user = db
      .prepare("SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?")
      .get(payload.sub);

    if (!user) {
      return next(new HttpError(401, "User account no longer exists"));
    }

    req.user = user;
    return next();
  } catch {
    return next(new HttpError(401, "Invalid or expired token"));
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new HttpError(401, "Authentication required"));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new HttpError(403, "You do not have permission to perform this action"));
    }
    return next();
  };
}
