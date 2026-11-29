import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ErrorBoundary from './components/common/ErrorBoundary';
import ProtectedRoute from './components/common/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import EmployeesPage from './pages/employees/EmployeesPage';
import CalendarPage from './pages/calendar/CalendarPage';
import VisaPage from './pages/visa/VisaPage';
import EmiratesIdPage from './pages/emirates-id/EmiratesIdPage';
import LabourCardPage from './pages/labour-cards/LabourCardPage';
import InsurancePage from './pages/insurance/InsurancePage';
import LicensesPage from './pages/licenses/LicensesPage';
import TasksPage from './pages/tasks/TasksPage';
import CalculatorPage from './pages/calculator/CalculatorPage';
import SettingsPage from './pages/settings/SettingsPage';
import ProfilePage from './pages/profile/ProfilePage';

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
