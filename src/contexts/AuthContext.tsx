import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  apiRequest,
  getAuthToken,
  setAuthToken,
  type ApiUser,
} from "@/lib/api";

export interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: "patient" | "doctor";
  specialty?: string;
  bio?: string;
}

interface AuthContextType {
  user: ApiUser | null;
  loading: boolean;
  signUp: (payload: SignUpPayload) => Promise<{ error: { message: string } | null }>;
  signIn: (email: string, password: string) => Promise<{ error: { message: string } | null }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getDefaultRoute(role: ApiUser["role"]) {
  if (role === "admin") return "/admin";
  if (role === "doctor") return "/doctor";
  return "/patient";
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const refreshUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const data = await apiRequest<{ user: ApiUser }>("/auth/me");
      setUser(data.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  };

  useEffect(() => {
    (async () => {
      await refreshUser();
      setLoading(false);
    })();
  }, []);

  const signUp = async (payload: SignUpPayload) => {
    try {
      const data = await apiRequest<{ token: string; user: ApiUser }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: payload.fullName,
          email: payload.email,
          password: payload.password,
          phone: payload.phone || undefined,
          role: payload.role,
          specialty: payload.role === "doctor" ? payload.specialty : undefined,
          bio: payload.role === "doctor" ? payload.bio : undefined,
        }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      navigate(getDefaultRoute(data.user.role));
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create account";
      return { error: { message } };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const data = await apiRequest<{ token: string; user: ApiUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      navigate(getDefaultRoute(data.user.role));
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to sign in";
      return { error: { message } };
    }
  };

  const signOut = async () => {
    setAuthToken(null);
    setUser(null);
    navigate("/auth");
  };

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
