import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar, Pencil, Plus, Stethoscope, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  apiRequest,
  type AdminStats,
  type Appointment,
  type Doctor,
} from "@/lib/api";

interface DoctorFormState {
  full_name: string;
  email: string;
  password: string;
  phone: string;
  specialty: string;
  bio: string;
}

const emptyForm: DoctorFormState = {
  full_name: "",
  email: "",
  password: "",
  phone: "",
  specialty: "",
  bio: "",
};

const AdminPage = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [form, setForm] = useState<DoctorFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, docsRes, apptsRes] = await Promise.all([
        apiRequest<{ stats: AdminStats }>("/admin/stats"),
        apiRequest<{ doctors: Doctor[] }>("/doctors"),
        apiRequest<{ appointments: Appointment[] }>("/appointments"),
      ]);
      setStats(statsRes.stats);
      setDoctors(docsRes.doctors);
      setAppointments(apptsRes.appointments);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateDialog = () => {
    setEditingDoctor(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setForm({
      full_name: doctor.full_name,
      email: doctor.email || "",
      password: "",
      phone: doctor.phone || "",
      specialty: doctor.specialty,
      bio: doctor.bio || "",
    });
    setDialogOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingDoctor) {
        await apiRequest(`/doctors/${editingDoctor.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            full_name: form.full_name.trim(),
            phone: form.phone.trim() || null,
            specialty: form.specialty.trim(),
            bio: form.bio.trim() || null,
          }),
        });
        toast.success("Doctor updated");
      } else {
        await apiRequest("/doctors", {
          method: "POST",
          body: JSON.stringify({
            full_name: form.full_name.trim(),
            email: form.email.trim(),
            password: form.password,
            phone: form.phone.trim() || null,
            specialty: form.specialty.trim(),
            bio: form.bio.trim() || null,
          }),
        });
        toast.success("Doctor added");
      }
      setDialogOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save doctor");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoctor = async (doctor: Doctor) => {
    const confirmed = window.confirm(
      `Remove ${doctor.full_name}? This will also delete their account and scheduled appointments.`
    );
    if (!confirmed) return;

    try {
      await apiRequest(`/doctors/${doctor.id}`, { method: "DELETE" });
      toast.success(`Removed ${doctor.full_name}`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete doctor");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-6xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Admin Panel</h1>
            <p className="text-muted-foreground">Manage doctors and oversee clinic appointments</p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Add Doctor
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-3 gap-6">
          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Doctors</CardTitle>
              <Stethoscope className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total_doctors ?? "—"}</div>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Registered Patients</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total_patients ?? "—"}</div>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Appointments</CardTitle>
              <Calendar className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total_appointments ?? "—"}</div>
              {stats && (
                <p className="text-xs text-muted-foreground mt-1">
                  {stats.appointments_by_status.pending} pending ·{" "}
                  {stats.appointments_by_status.confirmed} confirmed
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Doctors Management */}
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle>Doctors ({doctors.length})</CardTitle>
            <CardDescription>Add, edit, or remove clinic doctors</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-muted-foreground py-8">Loading doctors...</p>
            ) : doctors.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No doctors yet. Add one above.</p>
            ) : (
              <div className="divide-y border rounded-lg">
                {doctors.map((doctor) => (
                  <div
                    key={doctor.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{doctor.full_name}</p>
                      <p className="text-sm text-primary">{doctor.specialty}</p>
                      {doctor.phone && (
                        <p className="text-xs text-muted-foreground mt-0.5">{doctor.phone}</p>
                      )}
                      {doctor.bio && (
                        <p className="text-xs text-muted-foreground mt-1 max-w-2xl">{doctor.bio}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Button variant="outline" size="sm" onClick={() => openEditDialog(doctor)}>
                        <Pencil className="h-4 w-4 mr-1.5" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDeleteDoctor(doctor)}
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Appointments Overview */}
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle>All Appointments ({appointments.length})</CardTitle>
            <CardDescription>Clinic-wide schedule overview</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-muted-foreground py-8">Loading appointments...</p>
            ) : appointments.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No appointments booked yet.</p>
            ) : (
              <div className="divide-y border rounded-lg">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {apt.patient_name}{" "}
                        <span className="text-muted-foreground font-normal">with</span>{" "}
                        {apt.doctor_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {apt.appointment_date} at {apt.appointment_time} · {apt.doctor_specialty}
                      </p>
                    </div>
                    <Badge className="capitalize self-start sm:self-center" variant="secondary">
                      {apt.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingDoctor ? "Edit Doctor" : "Add New Doctor"}</DialogTitle>
            <DialogDescription>
              {editingDoctor
                ? "Update doctor details and profile information."
                : "Create a login account and doctor profile."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDoctor} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="doc-name">Full Name</Label>
              <Input
                id="doc-name"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Dr. Jordan Lee"
                required
              />
            </div>

            {!editingDoctor && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="doc-email">Email</Label>
                  <Input
                    id="doc-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="jordan.lee@healthcare.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="doc-password">Initial Password</Label>
                  <Input
                    id="doc-password"
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    required
                    minLength={6}
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="doc-specialty">Specialty</Label>
              <Input
                id="doc-specialty"
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                placeholder="Cardiologist"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="doc-phone">Phone (optional)</Label>
              <Input
                id="doc-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1-555-0199"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="doc-bio">Bio (optional)</Label>
              <Textarea
                id="doc-bio"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Short summary of experience and specialties"
                rows={3}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingDoctor ? "Save Changes" : "Create Doctor"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPage;
