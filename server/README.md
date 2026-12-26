# Clinic Booking Backend (Node.js + Express + SQLite)

A REST API backend powering the Doctor Appointment Booking Web App using Express, JWT authentication, `bcryptjs`, Zod validation, and Node 22's built-in `node:sqlite` database (zero external DB server required).

## Quick Start

1. Install backend dependencies:
   ```bash
   cd server
   npm install
   ```
2. Configure environment variables:
   - `server/.env` is already created with a generated `JWT_SECRET`.
   - You can customize `PORT`, `CLIENT_URL`, `DB_PATH`, or the seeded admin credentials (see `.env.example`).
3. Start the API server (from project root):
   ```bash
   npm run server
   ```
   Or with auto-reload during development:
   ```bash
   npm run server:dev
   ```
   The database (`server/data/clinic.db`) is automatically initialized and seeded on startup.

4. Start the frontend in a separate terminal:
   ```bash
   npm run dev
   ```
   Vite proxies `/api/*` requests to `http://localhost:5000`.

## Seeded Accounts

- **Admin:** `admin@healthcare.com` / `Admin123!`
- **Doctors (password: `Doctor123!`):**
  - `sarah.johnson@healthcare.com` (Cardiologist)
  - `michael.chen@healthcare.com` (Pediatrician)
  - `emily.rodriguez@healthcare.com` (Dermatologist)
  - `james.wilson@healthcare.com` (Orthopedic Surgeon)
  - `priya.sharma@healthcare.com` (Neurologist)

## API Endpoints

### Health
- `GET /api/health`

### Authentication
- `POST /api/auth/register` — register as `patient` or `doctor` (requires `specialty` when `role: "doctor"`)
- `POST /api/auth/login` — returns `{ token, user }`
- `GET /api/auth/me` — authenticated user profile (+ `doctor_profile` for doctors)

### Doctors
- `GET /api/doctors` — public list (supports `?specialty=` and `?search=`)
- `GET /api/doctors/:id` — public doctor profile
- `GET /api/doctors/:id/availability?date=YYYY-MM-DD` — booked time slots for that date
- `POST /api/doctors` — admin only: create doctor account + profile
- `PATCH /api/doctors/:id` — admin or owning doctor: update profile
- `DELETE /api/doctors/:id` — admin only: delete doctor account & profile

### Appointments
- `GET /api/appointments` — scoped by role (`patient` = own, `doctor` = theirs, `admin` = all)
- `POST /api/appointments` — authenticated: create booking (prevents past dates & double-booking)
- `PATCH /api/appointments/:id/status` — role-restricted status updates (`pending`, `confirmed`, `cancelled`, `completed`)
- `DELETE /api/appointments/:id` — admin, or owning patient for pending/cancelled bookings

### Admin
- `GET /api/admin/stats` — admin only: clinic counts & appointments by status
- `GET /api/admin/users` — admin only: list all users
