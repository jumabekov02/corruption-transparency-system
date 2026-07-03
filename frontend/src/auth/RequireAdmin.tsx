import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";

import { useAuth } from "./AuthContext";

/** Redirect to login if the current user is not an admin. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  if (role !== "admin") {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}
