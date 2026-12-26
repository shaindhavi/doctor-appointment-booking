import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, User, CheckCircle, XCircle, CheckCheck, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { apiRequest, type Appointment, type AppointmentStatus } from "@/lib/api";

function statusVariant(status: AppointmentStatus): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "confirmed":
      return "default";
    case "cancelled":
      return "destructive";
    case "completed":
      return "outline";
    default:
      return "secondary";
  }
}

export const DoctorDashboard = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ appointments: Appointment[] }>("/appointments");
      setAppointments(data.appointments);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load appointments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const updateAppointmentStatus = async (appointmentId: string, status: AppointmentStatus) => {
    setUpdatingId(appointmentId);
    try {
      const data = await apiRequest<{ appointment: Appointment }>(
        `/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? data.appointment : a)));
      toast.success(`Appointment ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update appointment status");
    } finally {
      setUpdatingId(null);
    }
  };

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = format(tomorrow, "yyyy-MM-dd");

  const formatDateLabel = (dateStr: string) => {
    if (dateStr === todayStr) return "Today";
    if (dateStr === tomorrowStr) return "Tomorrow";
    return dateStr;
  };

  const todayAppointments = appointments.filter((apt) => apt.appointment_date === todayStr);
  const pendingCount = appointments.filter((apt) => apt.status === "pending").length;
  const confirmedCount = appointments.filter((apt) => apt.status === "confirmed").length;

  return (
    <section className="py-12 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-foreground mb-2">Doctor Dashboard</h2>
          <p className="text-muted-foreground">
            {user?.role === "doctor"
              ? `Welcome, ${user.full_name}${user.doctor_profile?.specialty ? ` · ${user.doctor_profile.specialty}` : ""}`
              : "Manage scheduled appointments across the clinic"}
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 mb-8 max-w-6xl mx-auto">
          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today&apos;s Appointments</CardTitle>
              <Calendar className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{todayAppointments.length}</div>
              <p className="text-xs text-muted-foreground">Scheduled for {todayStr}</p>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <Clock className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{pendingCount}</div>
              <p className="text-xs text-muted-foreground">Awaiting confirmation</p>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Confirmed</CardTitle>
              <User className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{confirmedCount}</div>
              <p className="text-xs text-muted-foreground">Active confirmed bookings</p>
            </CardContent>
          </Card>
        </div>

        <Card className="max-w-6xl mx-auto shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Appointments</CardTitle>
              <CardDescription>Confirm, complete, or cancel scheduled appointments</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={loadAppointments} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-muted-foreground py-8">Loading appointments...</p>
            ) : appointments.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No appointments scheduled</p>
            ) : (
              <div className="space-y-4">
                {appointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 border border-border rounded-lg hover:bg-accent/50 transition-[var(--transition-smooth)]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-primary/10 rounded-full mt-0.5">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{appointment.patient_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {appointment.patient_email}
                          {appointment.patient_phone ? ` · ${appointment.patient_phone}` : ""}
                        </p>
                        {user?.role === "admin" && (
                          <p className="text-xs text-primary mt-0.5">
                            Doctor: {appointment.doctor_name} ({appointment.doctor_specialty})
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground mt-1">
                          {appointment.reason || "No reason provided"}
                        </p>
                        <div className="flex items-center gap-4 mt-1.5">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDateLabel(appointment.appointment_date)}
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {appointment.appointment_time}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
                      <Badge variant={statusVariant(appointment.status)} className="capitalize">
                        {appointment.status}
                      </Badge>
                      {appointment.status === "pending" && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingId === appointment.id}
                            onClick={() => updateAppointmentStatus(appointment.id, "confirmed")}
                          >
                            <CheckCircle className="h-4 w-4 mr-1.5" />
                            Confirm
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingId === appointment.id}
                            onClick={() => updateAppointmentStatus(appointment.id, "cancelled")}
                          >
                            <XCircle className="h-4 w-4 mr-1.5" />
                            Cancel
                          </Button>
                        </>
                      )}
                      {appointment.status === "confirmed" && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingId === appointment.id}
                            onClick={() => updateAppointmentStatus(appointment.id, "completed")}
                          >
                            <CheckCheck className="h-4 w-4 mr-1.5" />
                            Complete
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingId === appointment.id}
                            onClick={() => updateAppointmentStatus(appointment.id, "cancelled")}
                          >
                            <XCircle className="h-4 w-4 mr-1.5" />
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
};
