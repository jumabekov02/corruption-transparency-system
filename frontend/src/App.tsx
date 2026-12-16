import { Route, Routes } from "react-router-dom";

import { RequireAdmin } from "./auth/RequireAdmin";
import { Layout } from "./components/Layout";
import Admin from "./pages/Admin";
import Collusion from "./pages/Collusion";
import Contracts from "./pages/Contracts";
import ContractDetail from "./pages/ContractDetail";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import Login from "./pages/Login";
import TenderDetail from "./pages/TenderDetail";
import Tenders from "./pages/Tenders";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/contracts" element={<Contracts />} />
        <Route path="/contracts/:id" element={<ContractDetail />} />
        <Route path="/tenders" element={<Tenders />} />
        <Route path="/tenders/:id" element={<TenderDetail />} />
        <Route path="/collusion" element={<Collusion />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
