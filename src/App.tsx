import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ErrorBoundary from './components/common/ErrorBoundary';
import ProtectedRoute from './components/common/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';

// Lazy-load secondary ERP modules so initial cloud load is fast and lightweight
const EmployeesPage = lazy(() => import('./pages/employees/EmployeesPage'));
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage'));
const VisaPage = lazy(() => import('./pages/visa/VisaPage'));
const EmiratesIdPage = lazy(() => import('./pages/emirates-id/EmiratesIdPage'));
const LabourCardPage = lazy(() => import('./pages/labour-cards/LabourCardPage'));
const InsurancePage = lazy(() => import('./pages/insurance/InsurancePage'));
const LicensesPage = lazy(() => import('./pages/licenses/LicensesPage'));
const TasksPage = lazy(() => import('./pages/tasks/TasksPage'));
const CalculatorPage = lazy(() => import('./pages/calculator/CalculatorPage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));

function LoginRoute() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <LoginPage />;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.username?.toLowerCase() === 'admin' || user?.role?.toLowerCase().includes('admin');
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary>
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <Suspense fallback={<div style={{ padding: '24px', color: '#64748B', fontSize: '13px' }}>Loading module...</div>}>
                      <Routes>
                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/employees" element={<EmployeesPage />} />
                        <Route path="/calendar" element={<CalendarPage />} />
                        <Route path="/visa" element={<VisaPage />} />
                        <Route path="/emirates-id" element={<EmiratesIdPage />} />
                        <Route path="/labour-cards" element={<LabourCardPage />} />
                        <Route path="/insurance" element={<InsurancePage />} />
                        <Route path="/licenses" element={<LicensesPage />} />
                        <Route path="/tasks" element={<TasksPage />} />
                        <Route path="/calculator" element={<CalculatorPage />} />
                        <Route path="/profile" element={<ProfilePage />} />
                        <Route
                          path="/settings"
                          element={
                            <AdminRoute>
                              <SettingsPage />
                            </AdminRoute>
                          }
                        />
                        <Route path="*" element={<Navigate to="/dashboard" replace />} />
                      </Routes>
                    </Suspense>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
