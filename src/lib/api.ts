const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const TOKEN_KEY = "clinic_auth_token";

export type UserRole = "patient" | "doctor" | "admin";

export interface DoctorProfile {
  id: string;
  user_id: string;
  specialty: string;
  bio: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ApiUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
  doctor_profile?: DoctorProfile | null;
}

export interface Doctor {
  id: string;
  user_id: string;
  full_name: string;
  email?: string;
  phone: string | null;
  specialty: string;
  bio: string | null;
  created_at: string;
}

export type AppointmentStatus = "pending" | "confirmed" | "cancelled" | "completed";

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  reason: string | null;
  status: AppointmentStatus;
  created_at: string;
  updated_at: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string | null;
  doctor_name: string;
  doctor_specialty: string;
}

export interface AdminStats {
  total_doctors: number;
  total_patients: number;
  total_appointments: number;
  appointments_by_status: Record<AppointmentStatus, number>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the backend server. Make sure the server is running (npm run server).",
      0
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(data?.error || `Request failed (${response.status})`, response.status);
  }

  return data as T;
}
