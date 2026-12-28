"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { announceChange, resetTab, tabId } from "@/components/dataControls";
import { useRouter } from "next/navigation";

export interface User {
  id: string;
  email: string;
  name?: string | null;
  theme?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (
    email: string,
    password: string,
  ) => Promise<{ success: boolean; error?: string }>;
  register: (
    email: string,
    password: string,
    name?: string,
  ) => Promise<{ success: boolean; error?: string }>;
  loginDemo: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("routineos-session");
    channel.onmessage = (event) => {
      if (event.data === tabId()) return;
      resetTab();
      window.location.replace("/login");
    };
    return () => channel.close();
  }, []);
  useEffect(() => {
    const initial = window.setTimeout(refreshUser, 0);
    return () => window.clearTimeout(initial);
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Failed to log in" };
      }
      announceChange();
      setUser(data.user);
      router.push("/dashboard");
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: (err instanceof Error ? err.message : "") || "Network error",
      };
    }
  };

  const register = async (email: string, password: string, name?: string) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Failed to register" };
      }
      announceChange();
      setUser(data.user);
      router.push("/dashboard");
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: (err instanceof Error ? err.message : "") || "Network error",
      };
    }
  };

  const loginDemo = async () => {
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: data.error || "Failed to log in as demo",
        };
      }
      announceChange();
      setUser(data.user);
      router.push("/dashboard");
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: (err instanceof Error ? err.message : "") || "Network error",
      };
    }
  };

  const logout = async () => {
    try {
      if (!(await fetch("/api/auth/logout", { method: "POST" })).ok)
        throw Error("Sign out failed");
      announceChange();
      setUser(null);
      router.push("/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginDemo,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
