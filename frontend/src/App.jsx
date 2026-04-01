import { Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import LoginForm from './components/Auth/LoginForm';
import Navigation from './components/Common/Navigation';
import Toast from './components/Common/Toast';
import PromoteButton from './components/PromoteButton';
import WeViewPage from './pages/WeViewPage';
import HistoryPage from './pages/HistoryPage';
import TinderPage from './pages/TinderPage';
import RememberPage from './pages/RememberPage';
import SettingsPage from './pages/SettingsPage';
import RequestsPage from './pages/RequestsPage';
import useSocket from './hooks/useSocket';

function ProtectedRoute({ children }) {
  const token = useSelector((state) => state.auth.token);
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const token = useSelector((state) => state.auth.token);
  const userId = useSelector((state) => state.auth.userId);
  useSocket(token, userId);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <Toast />
      {token && <PromoteButton />}
      <Routes>
        <Route path="/login" element={token ? <Navigate to="/" replace /> : <LoginForm />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <WeViewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <HistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tinder"
          element={
            <ProtectedRoute>
              <TinderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remember"
          element={
            <ProtectedRoute>
              <RememberPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/requests"
          element={
            <ProtectedRoute>
              <RequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {token && <Navigation />}
    </div>
  );
}
