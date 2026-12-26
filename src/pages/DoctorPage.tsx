import { Header } from "@/components/Header";
import { DoctorDashboard } from "@/components/DoctorDashboard";

const DoctorPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <DoctorDashboard />
      </main>
      <footer className="bg-card border-t border-border py-8 mt-16">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; 2026 HealthCare Clinic. Your health, our priority.</p>
        </div>
      </footer>
    </div>
  );
};

export default DoctorPage;