
import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { registerAdminApp } from "../services/phoneNotificationService";

import AdminLogin from "../pages/AdminLogin";
import Dashboard from "../pages/Dashboard";
import Enquiries from "../pages/Enquiries";
import FollowUps from "../pages/FollowUps";
import Clients from "../pages/Clients";
import Bookings from "../pages/Bookings";
import Calendar from "../pages/Calendar";
import Projects from "../pages/Projects";
import Contracts from "../pages/Contracts";
import Payments from "../pages/Payments";
import Revenue from "../pages/Revenue";
import Invoices from "../pages/Invoices";
import Expenses from "../pages/Expenses";
import Tasks from "../pages/Tasks";
import Notifications from "../pages/Notifications";
import Albums from "../pages/Albums";
import Photography from "../pages/Photography";
import Films from "../pages/Films";
import Reports from "../pages/Reports";
import Team from "../pages/Team";
import Packages from "../pages/Packages";
import Testimonials from "../pages/Testimonials";
import WebsiteContent from "../pages/WebsiteContent";
import Automations from "../pages/Automations";
import Settings from "../pages/Settings";

import AdminLayout from "../components/AdminLayout";
import ProtectedRoute from "./ProtectedRoute";

export default function AdminRoutes() {
  useEffect(() => {
    registerAdminApp().catch((error) => {
      console.warn("Admin app registration failed:", error);
    });
  }, []);

  return (
    <Routes>
      <Route path="login" element={<AdminLogin />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="enquiries" element={<Enquiries />} />
          <Route path="follow-ups" element={<FollowUps />} />
          <Route path="clients" element={<Clients />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="payments" element={<Payments />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="projects" element={<Projects />} />
          <Route path="contracts" element={<Contracts />} />
          <Route path="revenue" element={<Revenue />} />
          <Route path="invoices" element={<Invoices />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="reports" element={<Reports />} />
          <Route path="team" element={<Team />} />
          <Route path="albums" element={<Albums />} />
          <Route path="photography" element={<Photography />} />
          <Route path="films" element={<Films />} />
          <Route path="packages" element={<Packages />} />
          <Route path="testimonials" element={<Testimonials />} />
          <Route path="content" element={<WebsiteContent />} />
          <Route path="automations" element={<Automations />} />
          <Route path="settings" element={<Settings />} />

          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
