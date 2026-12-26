# HealthCare Clinic — Doctor Appointment Booking Web App

A full-stack doctor appointment booking application featuring role-based access control (**Patient**, **Doctor**, and **Admin**), real-time slot availability checking, double-booking prevention, and a REST API built with **Node.js, Express, and SQLite**.

## Features

- **Role-Based Authentication (JWT + bcrypt)**
  - Register as a **Patient** or **Doctor** (doctors provide specialty & optional bio on signup).
  - Public signup blocks `admin` self-registration; admin access is seeded securely via environment variables.
  - Protected routes on both frontend (`ProtectedRoute`) and backend (`requireAuth` / `requireRole`).
- **Patient Portal (`/patient`)**
  - Browse available doctors with specialties and bios.
  - Pick a date and see live slot availability (already-booked slots are disabled automatically).
  - Book appointments with reason for visit; view status updates and cancel bookings under **My Appointments**.
- **Doctor Portal (`/doctor`)**
  - Dashboard cards for today's appointments, pending review count, and confirmed bookings.
  - View patient details and **Confirm**, **Complete**, or **Cancel** appointments.
- **Admin Panel (`/admin`)**
  - Clinic-wide overview stats (doctors, registered patients, appointments by status).
  - Full doctor management: add new doctor accounts, edit profiles, or remove doctors.
  - View all scheduled appointments across the clinic.
- **Double-Booking Prevention**
  - Enforced at both the API layer (`409 Conflict`) and the database layer via a partial unique index on `(doctor_id, appointment_date, appointment_time) WHERE status != 'cancelled'`.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Zod, date-fns
- **Backend:** Node.js (v22+), Express.js, JWT (`jsonwebtoken`), `bcryptjs`, Zod, CORS
- **Database:** SQLite via Node 22's built-in `node:sqlite` (`DatabaseSync`) — zero external DB setup required

## Architecture

```mermaid
flowchart LR
    U["Browser (Chrome)"] --> F["React + Vite Frontend (:8080)"]
    F -->|"/api/* (JSON + Bearer JWT)"| P["Vite Dev Proxy"]
    P --> B["Node.js + Express API (:5000)"]
    B -->|"SQL (WAL mode + FK + Partial Unique Index)"| D[("SQLite (server/data/clinic.db)")]
```

## Project Structure

```text
├── src/
│   ├── components/
│   │   ├── BookingSection.tsx       # Doctor selection, calendar, live slot booking
│   │   ├── DoctorDashboard.tsx      # Doctor schedule & status management
│   │   ├── PatientAppointments.tsx  # Patient "My Appointments" list & cancel action
│   │   ├── Header.tsx               # Role-aware navigation bar
│   │   ├── Hero.tsx                 # Landing hero section
│   │   └── Features.tsx             # Landing feature cards
│   ├── contexts/
│   │   └── AuthContext.tsx          # JWT auth state & login/register/logout helpers
│   ├── lib/
│   │   └── api.ts                   # Typed REST client helper
│   └── pages/
│       ├── Index.tsx                # Landing page
│       ├── Auth.tsx                 # Sign In / Sign Up (Patient & Doctor roles)
│       ├── PatientPage.tsx          # Patient booking & appointments page
│       ├── DoctorPage.tsx           # Doctor portal page
│       └── AdminPage.tsx            # Admin dashboard & doctor CRUD
└── server/
    ├── .env.example                 # Backend environment variable template
    └── src/
        ├── index.js                 # Server startup (init DB, seed, listen)
        ├── app.js                   # Express app, CORS, routes, error handler
        ├── db.js                    # SQLite connection & schema setup
        ├── seed.js                  # Idempotent admin & 5 sample doctors seed
        ├── middleware/
        │   ├── auth.js              # JWT verification & role guards
        │   └── errorHandler.js      # Zod & HTTP error formatting
        └── routes/
            ├── auth.js              # /api/auth/*
            ├── doctors.js           # /api/doctors/*
            ├── appointments.js      # /api/appointments/*
            └── admin.js             # /api/admin/*
```

## Getting Started

### Prerequisites
- **Node.js v22+** (uses built-in `node:sqlite`)
- **npm**

### 1. Install dependencies
```bash
# Frontend dependencies (project root)
npm install

# Backend dependencies
cd server
npm install
cd ..
```

### 2. Configure backend environment
Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET`:
```env
PORT=5000
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:8080
DB_PATH=./data/clinic.db
ADMIN_EMAIL=admin@healthcare.com
ADMIN_PASSWORD=Admin123!
ADMIN_NAME=Clinic Admin
```

### 3. Run the application
Open **two terminals** in the project root:

```bash
# Terminal 1: Start Express API (auto-initializes & seeds SQLite DB on port 5000)
npm run server:dev

# Terminal 2: Start Vite frontend (port 8080)
npm run dev
```

Open **`http://localhost:8080`** in your browser.

## Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@healthcare.com` | `Admin123!` |
| **Doctor** | `sarah.johnson@healthcare.com` | `Doctor123!` |
| **Doctor** | `michael.chen@healthcare.com` | `Doctor123!` |
| **Doctor** | `emily.rodriguez@healthcare.com` | `Doctor123!` |
| **Doctor** | `james.wilson@healthcare.com` | `Doctor123!` |
| **Doctor** | `priya.sharma@healthcare.com` | `Doctor123!` |

*(You can register new Patient or Doctor accounts directly on `/auth`.)*

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register as `patient` or `doctor` |
| `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Fetch current user profile |
| `GET` | `/api/doctors` | Public | List doctors (optional `?specialty=` / `?search=`) |
| `GET` | `/api/doctors/:id` | Public | Get single doctor profile |
| `GET` | `/api/doctors/:id/availability?date=YYYY-MM-DD` | Public | Booked slots for a doctor & date |
| `POST` | `/api/doctors` | Admin | Add a new doctor account & profile |
| `PATCH` | `/api/doctors/:id` | Admin / Owner | Update doctor details |
| `DELETE` | `/api/doctors/:id` | Admin | Delete doctor account & profile |
| `GET` | `/api/appointments` | Authenticated | Role-scoped appointments list |
| `POST` | `/api/appointments` | Authenticated | Book a new appointment |
| `PATCH` | `/api/appointments/:id/status` | Role-restricted | Update status (`pending`, `confirmed`, `cancelled`, `completed`) |
| `DELETE` | `/api/appointments/:id` | Admin / Owner | Delete pending or cancelled appointment |
| `GET` | `/api/admin/stats` | Admin | Clinic summary counts |
| `GET` | `/api/admin/users` | Admin | List all users |

## Viewing the Local Database

Data is stored locally in `server/data/clinic.db` (gitignored). You can inspect it with the **SQLite Viewer** VS Code extension or **DB Browser for SQLite**, or via Node:
```bash
node -e "import('node:sqlite').then(({DatabaseSync}) => { const db = new DatabaseSync('./server/data/clinic.db'); console.table(db.prepare('SELECT id, full_name, email, role FROM users').all()); console.table(db.prepare('SELECT * FROM appointments').all()); db.close(); })"
```

## License

MIT
