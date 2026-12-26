import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";

const router = Router();

const createAppointmentSchema = z.object({
  doctor_id: z.string().min(1, "Doctor is required"),
  appointment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  appointment_time: z.string().trim().min(1, "Time slot is required").max(20),
  reason: z.string().trim().max(500).optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "cancelled", "completed"]),
});

function getTodayLocalIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function selectAppointmentWithDetails(db, appointmentId) {
  return db
    .prepare(
      `SELECT
         a.id,
         a.patient_id,
         a.doctor_id,
         a.appointment_date,
         a.appointment_time,
         a.reason,
         a.status,
         a.created_at,
         a.updated_at,
         pu.full_name AS patient_name,
         pu.email AS patient_email,
         pu.phone AS patient_phone,
         du.full_name AS doctor_name,
         d.specialty AS doctor_specialty
       FROM appointments a
       JOIN users pu ON pu.id = a.patient_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du ON du.id = d.user_id
       WHERE a.id = ?`
    )
    .get(appointmentId);
}

// List appointments scoped by authenticated user's role
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { status, date } = req.query;

    const conditions = [];
    const params = [];

    if (req.user.role === "patient") {
      conditions.push("a.patient_id = ?");
      params.push(req.user.id);
    } else if (req.user.role === "doctor") {
      const doctor = db.prepare("SELECT id FROM doctors WHERE user_id = ?").get(req.user.id);
      if (!doctor) {
        return res.json({ appointments: [] });
      }
      conditions.push("a.doctor_id = ?");
      params.push(doctor.id);
    }
    // admin sees all appointments

    if (status && ["pending", "confirmed", "cancelled", "completed"].includes(String(status))) {
      conditions.push("a.status = ?");
      params.push(String(status));
    }

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      conditions.push("a.appointment_date = ?");
      params.push(String(date));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const appointments = db
      .prepare(
        `SELECT
           a.id,
           a.patient_id,
           a.doctor_id,
           a.appointment_date,
           a.appointment_time,
           a.reason,
           a.status,
           a.created_at,
           a.updated_at,
           pu.full_name AS patient_name,
           pu.email AS patient_email,
           pu.phone AS patient_phone,
           du.full_name AS doctor_name,
           d.specialty AS doctor_specialty
         FROM appointments a
         JOIN users pu ON pu.id = a.patient_id
         JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
         ${whereClause}
         ORDER BY a.appointment_date ASC, a.appointment_time ASC`
      )
      .all(...params);

    res.json({ appointments });
  })
);

// Book a new appointment (patient_id always comes from req.user.id)
router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = createAppointmentSchema.parse(req.body);
    const db = getDb();

    if (data.appointment_date < getTodayLocalIso()) {
      throw new HttpError(400, "Cannot book an appointment in the past");
    }

    const doctor = db
      .prepare("SELECT id, user_id FROM doctors WHERE id = ?")
      .get(data.doctor_id);
    if (!doctor) {
      throw new HttpError(404, "Selected doctor not found");
    }

    if (doctor.user_id === req.user.id) {
      throw new HttpError(400, "Doctors cannot book an appointment with themselves");
    }

    const conflict = db
      .prepare(
        `SELECT id FROM appointments
         WHERE doctor_id = ?
           AND appointment_date = ?
           AND appointment_time = ?
           AND status != 'cancelled'`
      )
      .get(data.doctor_id, data.appointment_date, data.appointment_time);

    if (conflict) {
      throw new HttpError(409, "This time slot is already booked. Please choose another time.");
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, appointment_time, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    ).run(
      id,
      req.user.id,
      data.doctor_id,
      data.appointment_date,
      data.appointment_time,
      data.reason || null
    );

    res.status(201).json({
      appointment: selectAppointmentWithDetails(db, id),
    });
  })
);

// Update appointment status with strict role rules
router.patch(
  "/:id/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { status } = updateStatusSchema.parse(req.body);
    const db = getDb();

    const appointment = db
      .prepare(
        `SELECT a.*, d.user_id AS doctor_user_id
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = ?`
      )
      .get(req.params.id);

    if (!appointment) {
      throw new HttpError(404, "Appointment not found");
    }

    if (req.user.role === "patient") {
      if (appointment.patient_id !== req.user.id) {
        throw new HttpError(403, "You can only manage your own appointments");
      }
      if (status !== "cancelled") {
        throw new HttpError(403, "Patients can only cancel their own appointments");
      }
      if (appointment.status === "completed") {
        throw new HttpError(400, "Cannot cancel a completed appointment");
      }
    } else if (req.user.role === "doctor") {
      if (appointment.doctor_user_id !== req.user.id) {
        throw new HttpError(403, "You can only manage your own appointments");
      }
      if (!["confirmed", "cancelled", "completed"].includes(status)) {
        throw new HttpError(400, "Invalid status transition for doctor");
      }
    }
    // admin can set any valid status

    if (appointment.status === "cancelled" && status !== "cancelled") {
      const slotTaken = db
        .prepare(
          `SELECT id FROM appointments
           WHERE doctor_id = ?
             AND appointment_date = ?
             AND appointment_time = ?
             AND status != 'cancelled'
             AND id != ?`
        )
        .get(
          appointment.doctor_id,
          appointment.appointment_date,
          appointment.appointment_time,
          appointment.id
        );
      if (slotTaken) {
        throw new HttpError(409, "Cannot restore appointment because the slot is already booked");
      }
    }

    db.prepare(
      `UPDATE appointments
       SET status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, appointment.id);

    res.json({
      appointment: selectAppointmentWithDetails(db, appointment.id),
    });
  })
);

// Delete appointment (admin or owning patient if cancelled/pending)
router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const appointment = db
      .prepare("SELECT id, patient_id, status FROM appointments WHERE id = ?")
      .get(req.params.id);

    if (!appointment) {
      throw new HttpError(404, "Appointment not found");
    }

    if (req.user.role !== "admin") {
      if (appointment.patient_id !== req.user.id) {
        throw new HttpError(403, "You do not have permission to delete this appointment");
      }
      if (!["pending", "cancelled"].includes(appointment.status)) {
        throw new HttpError(400, "Only pending or cancelled appointments can be deleted");
      }
    }

    db.prepare("DELETE FROM appointments WHERE id = ?").run(appointment.id);
    res.json({ message: "Appointment deleted successfully", id: appointment.id });
  })
);

export default router;
