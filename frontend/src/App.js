import "@/App.css";
import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AppShell } from "@/components/AppShell";
import { FullLoader } from "@/components/Bits";
import Home from "@/pages/Home";
import Alerts from "@/pages/Alerts";
import Tasks from "@/pages/Tasks";
import PostDetail from "@/pages/PostDetail";
import CreatePost from "@/pages/CreatePost";
import Login from "@/pages/Login";
import AuthCallback from "@/pages/AuthCallback";
import Onboarding from "@/pages/Onboarding";
import Profile from "@/pages/Profile";
import PublicProfile from "@/pages/PublicProfile";
import Messages from "@/pages/Messages";
import Thread from "@/pages/Thread";
import Directory from "@/pages/Directory";
import Admin from "@/pages/Admin";
import { api } from "@/lib/api";
import { applyMaster } from "@/lib/constants";

function MasterGate({ children }) {
  const { data, dataUpdatedAt, isLoading } = useQuery({
    queryKey: ["master"],
    queryFn: () => api.get("/master").then((r) => { applyMaster(r.data); return r.data; }),
    staleTime: Infinity,
  });
  if (isLoading && !data) return <FullLoader />;
  return <Fragment key={dataUpdatedAt}>{children}</Fragment>;
}

function RequireAuth({ children, staff = false }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null) return <FullLoader />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!user.profile_complete && location.pathname !== "/onboarding") return <Navigate to="/onboarding" replace />;
  if (staff && !user.is_staff) return <Navigate to="/" replace />;
  return children;
}

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
      <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/p/:id" element={<PostDetail />} />
        <Route path="/u/:id" element={<PublicProfile />} />
        <Route path="/directory" element={<Directory />} />
        <Route path="/post" element={<RequireAuth><CreatePost /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="/messages/:id" element={<RequireAuth><Thread /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth staff><Admin /></RequireAuth>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MasterGate>
          <AppRouter />
        </MasterGate>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}
