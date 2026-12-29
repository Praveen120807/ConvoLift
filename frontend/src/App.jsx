import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SessionProvider } from './context/SessionContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { RecordPage } from './pages/RecordPage';
import { ReportPage } from './pages/ReportPage';
import { ProgressPage } from './pages/ProgressPage';
import { ResumePage } from './pages/ResumePage';
import { QuestionsPage } from './pages/QuestionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { VoiceStudioPage } from './pages/VoiceStudioPage';
import { TestPage } from './pages/TestPage';

export default function App() {
  return (
    <AuthProvider>
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/record" element={<RecordPage />} />
              <Route path="/test" element={<TestPage />} />
              <Route path="/test/:assessmentId" element={<TestPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/report/:sessionId" element={<ReportPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/resume" element={<ResumePage />} />
              <Route path="/questions" element={<QuestionsPage />} />
              <Route path="/voice-studio" element={<VoiceStudioPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </AuthProvider>
  );
}
