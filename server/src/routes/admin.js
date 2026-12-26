import { Router } from "express";
import { getDb } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const db = getDb();

    const totalDoctors = db.prepare("SELECT COUNT(*) AS count FROM doctors").get().count;
    const totalPatients = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'patient'")
      .get().count;
    const totalAppointments = db
      .prepare("SELECT COUNT(*) AS count FROM appointments")
      .get().count;

    const statusRows = db
      .prepare("SELECT status, COUNT(*) AS count FROM appointments GROUP BY status")
      .all();

    const byStatus = {
      pending: 0,
      confirmed: 0,
      cancelled: 0,
      completed: 0,
    };
    for (const row of statusRows) {
      byStatus[row.status] = row.count;
    }

    res.json({
      stats: {
        total_doctors: totalDoctors,
        total_patients: totalPatients,
        total_appointments: totalAppointments,
        appointments_by_status: byStatus,
      },
    });
  })
);

router.get(
  "/users",
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const users = db
      .prepare(
        `SELECT
           u.id,
           u.full_name,
           u.email,
           u.phone,
           u.role,
           u.created_at,
           d.id AS doctor_id,
           d.specialty
         FROM users u
         LEFT JOIN doctors d ON d.user_id = u.id
         ORDER BY u.created_at DESC`
      )
      .all();

    res.json({ users });
  })
);

export default router;
