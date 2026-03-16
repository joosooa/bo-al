import { useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { UserRoleProvider, useUserRole } from "@/contexts/UserRoleContext";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { SplashScreen } from "@/components/splash/SplashScreen";
import NotFound from "./pages/NotFound";
import { OwnerDashboard } from "./pages/owner/OwnerDashboard";
import { OwnerPayrollPage } from "./pages/owner/OwnerPayrollPage";
import { OwnerEmployeePayrollPage } from "./pages/owner/OwnerEmployeePayrollPage";
import { OwnerPayrollReportPage } from "./pages/owner/OwnerPayrollReportPage";
import { OwnerMorePage } from "./pages/owner/OwnerMorePage";
import { OwnerAttendancePage } from "./pages/owner/OwnerAttendancePage";
import { OwnerHiringPage } from "./pages/owner/OwnerHiringPage";
import { OwnerChatPage } from "./pages/owner/OwnerChatPage";
import { OwnerChatRoomPage } from "./pages/owner/OwnerChatRoomPage";
import { OwnerNoticesPage } from "./pages/owner/OwnerNoticesPage";
import { OwnerBusinessesPage } from "./pages/owner/OwnerBusinessesPage";
import { OwnerBusinessSettingsPage } from "./pages/owner/OwnerBusinessSettingsPage";
import { OwnerStaffPage } from "./pages/owner/OwnerStaffPage";
import { OwnerContractsPage } from "./pages/owner/OwnerContractsPage";
import { OwnerPlanPage } from "./pages/owner/OwnerPlanPage";
import { OwnerBillingPage } from "./pages/owner/OwnerBillingPage";
import { OwnerSupportFaqPage } from "./pages/owner/OwnerSupportFaqPage";
import { OwnerSupportInquiryPage } from "./pages/owner/OwnerSupportInquiryPage";
import { OwnerTermsPage } from "./pages/owner/OwnerTermsPage";
import { WorkerDashboard } from "./pages/worker/WorkerDashboard";
import { WorkerExplorePage } from "./pages/worker/WorkerExplorePage";
import { WorkerWorkPage } from "./pages/worker/WorkerWorkPage";
import { WorkerPayrollPage } from "./pages/worker/WorkerPayrollPage";
import { WorkerProfilePage } from "./pages/worker/WorkerProfilePage";
import { WorkerChatPage } from "./pages/worker/WorkerChatPage";
import { WorkerChatRoomPage } from "./pages/worker/WorkerChatRoomPage";
import { WorkerContractsPage } from "./pages/worker/WorkerContractsPage";
import { WorkerContractWritePage } from "./pages/worker/WorkerContractWritePage";
import { AuthPage } from "./pages/auth/AuthPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { PhoneLoginPage } from "./pages/auth/PhoneLoginPage";

const queryClient = new QueryClient();

// Protected route wrapper for authenticated users
function ProtectedRoute({ children, requiredRole }: { children: React.ReactNode; requiredRole?: 'OWNER' | 'WORKER' }) {
  const { user, loading } = useAuth();
  const { userRole } = useUserRole();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-background-light flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  
  if (requiredRole && userRole !== requiredRole) {
    return <Navigate to={userRole === 'OWNER' ? '/owner' : '/worker'} replace />;
  }
  
  return <>{children}</>;
}

// Placeholder pages for navigation items
function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-background-light flex items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">{title}</h1>
        <p className="text-muted-foreground">준비 중인 페이지입니다.</p>
      </div>
    </div>
  );
}

// Root redirect based on auth status
function RootRedirect() {
  const { user, loading } = useAuth();
  const { userRole } = useUserRole();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-background-light flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  
  if (userRole === 'OWNER') {
    return <Navigate to="/owner" replace />;
  } else if (userRole === 'WORKER') {
    return <Navigate to="/worker" replace />;
  }
  
  return <Navigate to="/auth" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Main Entry - redirects based on auth status */}
      <Route path="/" element={<RootRedirect />} />
      
      {/* Auth */}
      <Route path="/auth" element={<LoginPage />} />
      <Route path="/auth/signup" element={<AuthPage />} />
      <Route path="/auth/phone" element={<PhoneLoginPage />} />
      
      {/* Owner Routes */}
      <Route path="/owner" element={<ProtectedRoute requiredRole="OWNER"><OwnerDashboard /></ProtectedRoute>} />
      <Route path="/owner/attendance" element={<ProtectedRoute requiredRole="OWNER"><OwnerAttendancePage /></ProtectedRoute>} />
      <Route path="/owner/staff" element={<ProtectedRoute requiredRole="OWNER"><OwnerStaffPage /></ProtectedRoute>} />
      <Route path="/owner/contracts" element={<ProtectedRoute requiredRole="OWNER"><OwnerContractsPage /></ProtectedRoute>} />
      <Route path="/owner/requests" element={<ProtectedRoute requiredRole="OWNER"><PlaceholderPage title="직원 요청" /></ProtectedRoute>} />
      <Route path="/owner/payroll" element={<ProtectedRoute requiredRole="OWNER"><OwnerPayrollPage /></ProtectedRoute>} />
      <Route path="/owner/payroll/:employeeId" element={<ProtectedRoute requiredRole="OWNER"><OwnerEmployeePayrollPage /></ProtectedRoute>} />
      <Route path="/owner/payroll/report" element={<ProtectedRoute requiredRole="OWNER"><OwnerPayrollReportPage /></ProtectedRoute>} />
      <Route path="/owner/notices" element={<ProtectedRoute requiredRole="OWNER"><OwnerNoticesPage /></ProtectedRoute>} />
      <Route path="/owner/hiring" element={<ProtectedRoute requiredRole="OWNER"><OwnerHiringPage /></ProtectedRoute>} />
      <Route path="/owner/chat" element={<ProtectedRoute requiredRole="OWNER"><OwnerChatPage /></ProtectedRoute>} />
      <Route path="/owner/chat/:chatId" element={<ProtectedRoute requiredRole="OWNER"><OwnerChatRoomPage /></ProtectedRoute>} />
      <Route path="/owner/more" element={<ProtectedRoute requiredRole="OWNER"><OwnerMorePage /></ProtectedRoute>} />
      <Route path="/owner/businesses" element={<ProtectedRoute requiredRole="OWNER"><OwnerBusinessesPage /></ProtectedRoute>} />
      <Route path="/owner/business-settings" element={<ProtectedRoute requiredRole="OWNER"><OwnerBusinessSettingsPage /></ProtectedRoute>} />
      <Route path="/owner/plan" element={<ProtectedRoute requiredRole="OWNER"><OwnerPlanPage /></ProtectedRoute>} />
      <Route path="/owner/billing" element={<ProtectedRoute requiredRole="OWNER"><OwnerBillingPage /></ProtectedRoute>} />
      <Route path="/owner/support/faq" element={<ProtectedRoute requiredRole="OWNER"><OwnerSupportFaqPage /></ProtectedRoute>} />
      <Route path="/owner/support/inquiry" element={<ProtectedRoute requiredRole="OWNER"><OwnerSupportInquiryPage /></ProtectedRoute>} />
      <Route path="/owner/terms" element={<ProtectedRoute requiredRole="OWNER"><OwnerTermsPage /></ProtectedRoute>} />
      
      {/* Worker Routes */}
      <Route path="/worker" element={<ProtectedRoute requiredRole="WORKER"><WorkerDashboard /></ProtectedRoute>} />
      <Route path="/worker/work" element={<ProtectedRoute requiredRole="WORKER"><WorkerWorkPage /></ProtectedRoute>} />
       <Route path="/worker/payroll" element={<ProtectedRoute requiredRole="WORKER"><WorkerPayrollPage /></ProtectedRoute>} />
      <Route path="/worker/explore" element={<ProtectedRoute requiredRole="WORKER"><WorkerExplorePage /></ProtectedRoute>} />
      <Route path="/worker/chat" element={<ProtectedRoute requiredRole="WORKER"><WorkerChatPage /></ProtectedRoute>} />
      <Route path="/worker/chat/:chatId" element={<ProtectedRoute requiredRole="WORKER"><WorkerChatRoomPage /></ProtectedRoute>} />
      <Route path="/worker/contracts" element={<ProtectedRoute requiredRole="WORKER"><WorkerContractsPage /></ProtectedRoute>} />
      <Route path="/worker/contracts/:contractId" element={<ProtectedRoute requiredRole="WORKER"><WorkerContractWritePage /></ProtectedRoute>} />
      <Route path="/worker/profile" element={<ProtectedRoute requiredRole="WORKER"><WorkerProfilePage /></ProtectedRoute>} />
      
      {/* Catch-all */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function AppWithSplash() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <>
      <Toaster />
      <Sonner />
      <AppRoutes />
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <UserRoleProvider>
          <AuthProvider>
            <AppWithSplash />
          </AuthProvider>
        </UserRoleProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
