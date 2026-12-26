import { useState } from "react";
import { Header } from "@/components/Header";
import { BookingSection } from "@/components/BookingSection";
import { PatientAppointments } from "@/components/PatientAppointments";

const PatientPage = () => {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <BookingSection onBooked={() => setRefreshKey((k) => k + 1)} />
        <PatientAppointments refreshKey={refreshKey} />
      </main>
      <footer className="bg-card border-t border-border py-8 mt-16">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; 2026 HealthCare Clinic. Your health, our priority.</p>
        </div>
      </footer>
    </div>
  );
};

export default PatientPage;
