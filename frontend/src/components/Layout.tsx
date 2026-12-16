import { Link, Outlet } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function Layout() {
  const { role, logout } = useAuth();
  return (
    <div>
      <header className="nav">
        <Link to="/" className="brand">
          ⚖️ Procurement Risk Monitor
        </Link>
        <nav className="nav-links">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/contracts">Contracts</Link>
          <Link to="/tenders">Tenders</Link>
          {(role === "analyst" || role === "admin") && <Link to="/collusion">Collusion</Link>}
          {role === "admin" && <Link to="/admin">Admin</Link>}
          {role ? (
            <>
              <span className="role-chip">{role}</span>
              <button className="link-btn" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/login">Login</Link>
          )}
        </nav>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
