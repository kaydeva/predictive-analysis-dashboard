import { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import AnimatedPage from "./components/AnimatedPage";
import GreetingPage from "./pages/Greeting";
import AuthPage from "./pages/Auth";
import DataEntry from "./pages/DataEntry";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const MachineDetails = lazy(() => import("./pages/MachineDetails"));
const AlertsCenter = lazy(() => import("./pages/AlertsCenter"));
const Analytics = lazy(() => import("./pages/Analytics"));

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="relative">
        <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
        <div className="w-16 h-16 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin absolute inset-0 opacity-50" style={{ animationDirection: "reverse" }} />
      </div>
    </div>
  );
}

function AppChrome({ children }) {
  return (
    <div className="min-h-screen bg-gray-950">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/10 via-gray-950 to-gray-950 pointer-events-none" />
      <Navbar />
      <main className="relative z-10 pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <Suspense fallback={<LoadingFallback />}>{children}</Suspense>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Landing / auth / data entry pages (no dashboard chrome) */}
      <Route path="/" element={<GreetingPage />} />
      <Route path="/signup" element={<AuthPage />} />
      <Route path="/data-entry" element={<DataEntry />} />

      {/* Dashboard pages with navbar chrome */}
      <Route
        path="/dashboard"
        element={
          <AppChrome>
            <AnimatedPage><Dashboard /></AnimatedPage>
          </AppChrome>
        }
      />
      <Route
        path="/machine/:id"
        element={
          <AppChrome>
            <AnimatedPage><MachineDetails /></AnimatedPage>
          </AppChrome>
        }
      />
      <Route
        path="/alerts"
        element={
          <AppChrome>
            <AnimatedPage><AlertsCenter /></AnimatedPage>
          </AppChrome>
        }
      />
      <Route
        path="/analytics"
        element={
          <AppChrome>
            <AnimatedPage><Analytics /></AnimatedPage>
          </AppChrome>
        }
      />
    </Routes>
  );
}