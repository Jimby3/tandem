import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import LoginForm from './components/Auth/LoginForm';
import Navigation from './components/Common/Navigation';
import Toast from './components/Common/Toast';
import WeViewPage from './pages/WeViewPage';
import HistoryPage from './pages/HistoryPage';
import TinderPage from './pages/TinderPage';
import RememberPage from './pages/RememberPage';
import SettingsPage from './pages/SettingsPage';
import RequestsPage from './pages/RequestsPage';
import MorePage from './pages/MorePage';
import SchedulePage from './pages/SchedulePage';
import useSocket from './hooks/useSocket';
import { verifyToken } from './store/slices/authSlice';

function ProtectedRoute({ children }) {
  const token = useSelector((state) => state.auth.token);
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.token);
  const userId = useSelector((state) => state.auth.userId);

  useEffect(() => {
    if (token) {
      dispatch(verifyToken());
    }
  }, [dispatch, token]);

  useSocket(token, userId);
  const showNav = !!token;

  return (
    <div className="app-shell">
      <Toast />
      <main className={showNav ? 'app-main' : 'w-full'}>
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
            path="/schedule"
            element={
              <ProtectedRoute>
                <SchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/more"
            element={
              <ProtectedRoute>
                <MorePage />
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
      </main>
      {showNav && <Navigation />}
    </div>
  );
}
