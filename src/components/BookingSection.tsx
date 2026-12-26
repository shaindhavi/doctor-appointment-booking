import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { useState, useEffect, useCallback } from "react";
import { format, startOfDay } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, type Appointment, type Doctor } from "@/lib/api";

const timeSlots = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM",
];

interface BookingSectionProps {
  onBooked?: (appointment: Appointment) => void;
}

export const BookingSection = ({ onBooked }: BookingSectionProps) => {
  const { user } = useAuth();
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [reason, setReason] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const formattedDate = date ? format(date, "yyyy-MM-dd") : "";

  const fetchDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    try {
      const data = await apiRequest<{ doctors: Doctor[] }>("/doctors");
      setDoctors(data.doctors);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load doctors");
    } finally {
      setLoadingDoctors(false);
    }
  }, []);

  const fetchAvailability = useCallback(async (doctorId: string, dateStr: string) => {
    if (!doctorId || !dateStr) {
      setBookedSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const data = await apiRequest<{ booked_slots: string[] }>(
        `/doctors/${encodeURIComponent(doctorId)}/availability?date=${encodeURIComponent(dateStr)}`
      );
      setBookedSlots(data.booked_slots);
      setSelectedTime((prev) => (data.booked_slots.includes(prev) ? "" : prev));
    } catch {
      setBookedSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  useEffect(() => {
    fetchAvailability(selectedDoctor, formattedDate);
  }, [selectedDoctor, formattedDate, fetchAvailability]);

  const handleBooking = async () => {
    if (!selectedDoctor || !selectedTime || !date || !user) {
      toast.error("Please fill in all required fields");
      return;
    }

    const doctor = doctors.find((d) => d.id === selectedDoctor);
    if (!doctor) {
      toast.error("Selected doctor not found");
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest<{ appointment: Appointment }>("/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctor_id: selectedDoctor,
          appointment_date: format(date, "yyyy-MM-dd"),
          appointment_time: selectedTime,
          reason: reason.trim() || undefined,
        }),
      });

      toast.success("Appointment booked successfully!", {
        description: `With ${doctor.full_name} on ${date.toDateString()} at ${selectedTime}`,
      });
      setSelectedTime("");
      setReason("");
      await fetchAvailability(selectedDoctor, format(date, "yyyy-MM-dd"));
      onBooked?.(data.appointment);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to book appointment");
      await fetchAvailability(selectedDoctor, format(date, "yyyy-MM-dd"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-12 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-foreground mb-3">Book Your Appointment</h2>
          <p className="text-muted-foreground">Choose your doctor and preferred available time slot</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 lg:gap-8 max-w-6xl mx-auto">
          <Card className="lg:col-span-2 shadow-[var(--shadow-soft)] order-2 lg:order-1">
            <CardHeader>
              <CardTitle>Appointment Details</CardTitle>
              <CardDescription>Select a doctor, time slot, and reason for your visit</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <Label htmlFor="doctor">Select Doctor</Label>
                {loadingDoctors ? (
                  <div className="p-4 text-center text-muted-foreground border rounded-md">
                    Loading doctors...
                  </div>
                ) : doctors.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground border rounded-md">
                    No doctors are currently available.
                  </div>
                ) : (
                  <>
                    <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
                      <SelectTrigger id="doctor" className="h-auto min-h-[44px]">
                        <SelectValue placeholder="Choose a doctor from the list below" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {doctors.map((doctor) => (
                          <SelectItem key={doctor.id} value={doctor.id} className="py-2">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium">{doctor.full_name}</span>
                              <span className="text-xs text-muted-foreground">{doctor.specialty}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {selectedDoctor && (
                      <div className="p-3 bg-primary/5 border border-primary/20 rounded-md">
                        <p className="text-sm">
                          <span className="font-semibold text-primary">Selected Doctor:</span>{" "}
                          {doctors.find((d) => d.id === selectedDoctor)?.full_name} -{" "}
                          <span className="text-muted-foreground">
                            {doctors.find((d) => d.id === selectedDoctor)?.specialty}
                          </span>
                        </p>
                      </div>
                    )}

                    <div className="mt-4 border rounded-lg divide-y">
                      <div className="px-4 py-2 bg-muted/50 font-medium text-sm">
                        Available Doctors ({doctors.length})
                      </div>
                      {doctors.map((doctor) => (
                        <div
                          key={doctor.id}
                          className={`px-4 py-3 cursor-pointer transition-colors ${
                            selectedDoctor === doctor.id
                              ? "bg-primary/10 border-l-4 border-l-primary"
                              : "hover:bg-muted/50"
                          }`}
                          onClick={() => setSelectedDoctor(doctor.id)}
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <p className="font-medium text-foreground">{doctor.full_name}</p>
                              <p className="text-xs text-muted-foreground">{doctor.specialty}</p>
                              {doctor.bio && (
                                <p className="text-xs text-muted-foreground/80 mt-1 line-clamp-2">
                                  {doctor.bio}
                                </p>
                              )}
                            </div>
                            {selectedDoctor === doctor.id && (
                              <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="time-slot">
                  Time Slot {loadingSlots && <span className="text-xs text-muted-foreground">(checking availability...)</span>}
                </Label>
                <Select value={selectedTime} onValueChange={setSelectedTime} disabled={!selectedDoctor || !date}>
                  <SelectTrigger id="time-slot">
                    <SelectValue placeholder={selectedDoctor ? "Choose an available time" : "Select a doctor first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {timeSlots.map((time) => {
                      const isBooked = bookedSlots.includes(time);
                      return (
                        <SelectItem key={time} value={time} disabled={isBooked}>
                          {time} {isBooked ? "(Booked)" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason for Visit</Label>
                <Textarea
                  id="reason"
                  placeholder="Briefly describe your concern"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                />
              </div>

              <Button
                onClick={handleBooking}
                className="w-full"
                size="lg"
                disabled={loading || !selectedDoctor || !selectedTime || !date}
              >
                {loading ? "Booking..." : "Confirm Booking"}
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-soft)] order-1 lg:order-2">
            <CardHeader>
              <CardTitle>Select Date</CardTitle>
              <CardDescription>Choose your preferred appointment date</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center items-center">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  className="rounded-md"
                  disabled={(day) => startOfDay(day) < startOfDay(new Date())}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
};