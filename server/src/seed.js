import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "node:url";
import { initDb, closeDb } from "./db.js";

const SAMPLE_DOCTORS = [
  {
    full_name: "Dr. Sarah Johnson",
    email: "sarah.johnson@healthcare.com",
    phone: "+1-555-0101",
    specialty: "Cardiologist",
    bio: "Expert in heart health and cardiovascular diseases with over 15 years of experience.",
  },
  {
    full_name: "Dr. Michael Chen",
    email: "michael.chen@healthcare.com",
    phone: "+1-555-0102",
    specialty: "Pediatrician",
    bio: "Specializing in children's health and development, with a gentle and caring approach.",
  },
  {
    full_name: "Dr. Emily Rodriguez",
    email: "emily.rodriguez@healthcare.com",
    phone: "+1-555-0103",
    specialty: "Dermatologist",
    bio: "Board-certified dermatologist specializing in skin health and cosmetic procedures.",
  },
  {
    full_name: "Dr. James Wilson",
    email: "james.wilson@healthcare.com",
    phone: "+1-555-0104",
    specialty: "Orthopedic Surgeon",
    bio: "Expert in bone, joint, and muscle health with advanced surgical techniques.",
  },
  {
    full_name: "Dr. Priya Sharma",
    email: "priya.sharma@healthcare.com",
    phone: "+1-555-0105",
    specialty: "Neurologist",
    bio: "Specializing in nervous system disorders and brain health, with a focus on patient care.",
  },
];

export function seedDatabase({ silent = false } = {}) {
  const db = initDb();

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@healthcare.com").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123!";
  const adminName = process.env.ADMIN_NAME || "Clinic Admin";

  const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
  if (!existingAdmin) {
    const hash = bcrypt.hashSync(adminPassword, 10);
    db.prepare(
      `INSERT INTO users (id, full_name, email, password_hash, role)
       VALUES (?, ?, ?, ?, 'admin')`
    ).run(crypto.randomUUID(), adminName, adminEmail, hash);
    if (!silent) console.log(`[Seed] Created admin user: ${adminEmail}`);
  }

  const doctorCount = db.prepare("SELECT COUNT(*) AS count FROM doctors").get().count;
  if (doctorCount > 0) {
    if (!silent) console.log(`[Seed] Skipping sample doctors (${doctorCount} already exist).`);
    return;
  }

  const doctorPasswordHash = bcrypt.hashSync("Doctor123!", 10);
  const insertUser = db.prepare(
    `INSERT INTO users (id, full_name, email, password_hash, phone, role)
     VALUES (?, ?, ?, ?, ?, 'doctor')`
  );
  const insertDoctor = db.prepare(
    `INSERT INTO doctors (id, user_id, specialty, bio)
     VALUES (?, ?, ?, ?)`
  );

  for (const doc of SAMPLE_DOCTORS) {
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(doc.email);
    let userId = existing?.id;

    if (!userId) {
      userId = crypto.randomUUID();
      insertUser.run(userId, doc.full_name, doc.email, doctorPasswordHash, doc.phone);
    }

    const existingDoc = db.prepare("SELECT id FROM doctors WHERE user_id = ?").get(userId);
    if (!existingDoc) {
      insertDoctor.run(crypto.randomUUID(), userId, doc.specialty, doc.bio);
    }
    if (!silent) console.log(`[Seed] Added doctor: ${doc.full_name} (${doc.specialty})`);
  }
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  seedDatabase();
  closeDb();
  console.log("[Seed] Done.");
}
