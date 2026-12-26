import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";

const router = Router();

const createDoctorSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Invalid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  phone: z.string().trim().max(30).optional().nullable(),
  specialty: z.string().trim().min(2, "Specialty is required").max(100),
  bio: z.string().trim().max(500).optional().nullable(),
});

const updateDoctorSchema = z.object({
  full_name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  specialty: z.string().trim().min(2).max(100).optional(),
  bio: z.string().trim().max(500).optional().nullable(),
});

const dateQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
});

function getDoctorById(db, id) {
  return db
    .prepare(
      `SELECT
         d.id,
         d.user_id,
         u.full_name,
         u.email,
         u.phone,
         d.specialty,
         d.bio,
         d.created_at,
         d.updated_at
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       WHERE d.id = ?`
    )
    .get(id);
}

// Public: list all doctors (supports optional ?specialty= or ?search= filters)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { specialty, search } = req.query;

    const conditions = [];
    const params = [];

    if (specialty && String(specialty).trim()) {
      conditions.push("LOWER(d.specialty) = LOWER(?)");
      params.push(String(specialty).trim());
    }

    if (search && String(search).trim()) {
      conditions.push("(LOWER(u.full_name) LIKE LOWER(?) OR LOWER(d.specialty) LIKE LOWER(?))");
      const pattern = `%${String(search).trim()}%`;
      params.push(pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const doctors = db
      .prepare(
        `SELECT
           d.id,
           d.user_id,
           u.full_name,
           u.phone,
           d.specialty,
           d.bio,
           d.created_at
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         ${whereClause}
         ORDER BY u.full_name ASC`
      )
      .all(...params);

    res.json({ doctors });
  })
);

// Public: get doctor availability (booked slots for a given date)
router.get(
  "/:id/availability",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { date } = dateQuerySchema.parse(req.query);

    const doctor = db.prepare("SELECT id FROM doctors WHERE id = ?").get(req.params.id);
    if (!doctor) {
      throw new HttpError(404, "Doctor not found");
    }

    const rows = db
      .prepare(
        `SELECT appointment_time
         FROM appointments
         WHERE doctor_id = ?
           AND appointment_date = ?
           AND status != 'cancelled'
         ORDER BY appointment_time ASC`
      )
      .all(req.params.id, date);

    res.json({
      doctor_id: req.params.id,
      date,
      booked_slots: rows.map((r) => r.appointment_time),
    });
  })
);

// Public: get a single doctor profile
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const doctor = db
      .prepare(
        `SELECT
           d.id,
           d.user_id,
           u.full_name,
           u.phone,
           d.specialty,
           d.bio,
           d.created_at
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         WHERE d.id = ?`
      )
      .get(req.params.id);

    if (!doctor) {
      throw new HttpError(404, "Doctor not found");
    }

    res.json({ doctor });
  })
);

// Admin only: create a new doctor (creates user account + doctor profile)
router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = createDoctorSchema.parse(req.body);
    const db = getDb();

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(data.email);
    if (existing) {
      throw new HttpError(409, "A user with this email already exists");
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const userId = crypto.randomUUID();
    const doctorId = crypto.randomUUID();

    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO users (id, full_name, email, password_hash, phone, role)
         VALUES (?, ?, ?, ?, ?, 'doctor')`
      ).run(userId, data.full_name, data.email, passwordHash, data.phone || null);

      db.prepare(
        `INSERT INTO doctors (id, user_id, specialty, bio)
         VALUES (?, ?, ?, ?)`
      ).run(doctorId, userId, data.specialty, data.bio || null);

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    res.status(201).json({ doctor: getDoctorById(db, doctorId) });
  })
);

// Admin or owning doctor: update doctor profile
router.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = updateDoctorSchema.parse(req.body);
    const db = getDb();

    const existing = getDoctorById(db, req.params.id);
    if (!existing) {
      throw new HttpError(404, "Doctor not found");
    }

    const isOwner = req.user.role === "doctor" && existing.user_id === req.user.id;
    if (req.user.role !== "admin" && !isOwner) {
      throw new HttpError(403, "You do not have permission to update this doctor");
    }

    db.exec("BEGIN");
    try {
      if (data.full_name !== undefined || data.phone !== undefined) {
        db.prepare(
          `UPDATE users
           SET full_name = COALESCE(?, full_name),
               phone = CASE WHEN ? THEN ? ELSE phone END,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          data.full_name ?? null,
          data.phone !== undefined ? 1 : 0,
          data.phone ?? null,
          existing.user_id
        );
      }

      if (data.specialty !== undefined || data.bio !== undefined) {
        db.prepare(
          `UPDATE doctors
           SET specialty = COALESCE(?, specialty),
               bio = CASE WHEN ? THEN ? ELSE bio END,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          data.specialty ?? null,
          data.bio !== undefined ? 1 : 0,
          data.bio ?? null,
          existing.id
        );
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    res.json({ doctor: getDoctorById(db, req.params.id) });
  })
);

// Admin only: delete a doctor (deletes associated user & cascades appointments)
router.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const existing = db.prepare("SELECT id, user_id FROM doctors WHERE id = ?").get(req.params.id);
    if (!existing) {
      throw new HttpError(404, "Doctor not found");
    }

    db.prepare("DELETE FROM users WHERE id = ?").run(existing.user_id);
    res.json({ message: "Doctor deleted successfully", id: existing.id });
  })
);

export default router;
