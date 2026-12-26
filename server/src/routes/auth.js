import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "../db.js";
import { formatUser, requireAuth, signToken } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";

const router = Router();

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Invalid email address").transform((v) => v.toLowerCase()),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
    phone: z.string().trim().max(30).optional().nullable(),
    role: z.enum(["patient", "doctor"]).default("patient"),
    specialty: z.string().trim().max(100).optional().nullable(),
    bio: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "doctor" && (!data.specialty || data.specialty.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["specialty"],
        message: "Specialty is required when registering as a doctor",
      });
    }
  });

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

function getDoctorProfileForUser(db, userId) {
  return (
    db
      .prepare(
        `SELECT id, user_id, specialty, bio, created_at, updated_at
         FROM doctors
         WHERE user_id = ?`
      )
      .get(userId) || null
  );
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const db = getDb();

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(data.email);
    if (existing) {
      throw new HttpError(409, "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const userId = crypto.randomUUID();
    let doctorProfile = null;

    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO users (id, full_name, email, password_hash, phone, role)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        data.full_name,
        data.email,
        passwordHash,
        data.phone || null,
        data.role
      );

      if (data.role === "doctor") {
        const doctorId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO doctors (id, user_id, specialty, bio)
           VALUES (?, ?, ?, ?)`
        ).run(doctorId, userId, data.specialty.trim(), data.bio || null);
        doctorProfile = getDoctorProfileForUser(db, userId);
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const createdUser = db
      .prepare("SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?")
      .get(userId);

    const token = signToken(createdUser);
    res.status(201).json({
      token,
      user: formatUser(createdUser, doctorProfile),
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const db = getDb();

    const user = db
      .prepare(
        `SELECT id, full_name, email, password_hash, phone, role, created_at
         FROM users
         WHERE email = ?`
      )
      .get(data.email);

    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }

    const matches = await bcrypt.compare(data.password, user.password_hash);
    if (!matches) {
      throw new HttpError(401, "Invalid email or password");
    }

    const doctorProfile =
      user.role === "doctor" ? getDoctorProfileForUser(db, user.id) : null;
    const token = signToken(user);

    res.json({
      token,
      user: formatUser(user, doctorProfile),
    });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const doctorProfile =
      req.user.role === "doctor" ? getDoctorProfileForUser(db, req.user.id) : null;
    res.json({
      user: formatUser(req.user, doctorProfile),
    });
  })
);

export default router;
