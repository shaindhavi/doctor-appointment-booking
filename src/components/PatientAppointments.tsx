import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, Stethoscope, XCircle } from "lucide-react";
import { toast } from "sonner";
import { apiRequest, type Appointment, type AppointmentStatus } from "@/lib/api";

interface PatientAppointmentsProps {
  refreshKey?: number;
}

function statusBadgeVariant(status: AppointmentStatus): "default" | "secondary" | "destructive" | "outline" {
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

export const PatientAppointments = ({ refreshKey = 0 }: PatientAppointmentsProps) => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ appointments: Appointment[] }>("/appointments");
      setAppointments(data.appointments);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load your appointments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments, refreshKey]);

  const handleCancel = async (id: string) => {
    setUpdatingId(id);
    try {
      const data = await apiRequest<{ appointment: Appointment }>(`/appointments/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? data.appointment : a)));
      toast.success("Appointment cancelled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel appointment");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="py-10 bg-background">
      <div className="container mx-auto px-4 max-w-6xl">
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>My Appointments</CardTitle>
              <CardDescription>Track status or cancel upcoming bookings</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={fetchAppointments} disabled={loading}>
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-muted-foreground py-8">Loading appointments...</p>
            ) : appointments.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                You haven&apos;t booked any appointments yet.
              </p>
            ) : (
              <div className="space-y-3">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-primary/10 rounded-full mt-0.5">
                        <Stethoscope className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{apt.doctor_name}</p>
                        <p className="text-xs text-muted-foreground">{apt.doctor_specialty}</p>
                        {apt.reason && (
                          <p className="text-sm text-muted-foreground mt-1">{apt.reason}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {apt.appointment_date}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {apt.appointment_time}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <Badge variant={statusBadgeVariant(apt.status)} className="capitalize">
                        {apt.status}
                      </Badge>
                      {(apt.status === "pending" || apt.status === "confirmed") && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={updatingId === apt.id}
                          onClick={() => handleCancel(apt.id)}
                        >
                          <XCircle className="h-4 w-4 mr-1.5" />
                          Cancel
                        </Button>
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
