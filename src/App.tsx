import { Routes, Route, Navigate } from 'react-router-dom';
import GamePage from './pages/Game';
import AuthPage from './pages/AuthPage';
import GalleryPage from './pages/Gallery';
import { useAuthStore } from './stores/useAuthStore.js';

// ─── 受保护路由 ──────────────────────────────────────

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

// ─── 根路由 ──────────────────────────────────────────

function RootRedirect() {
  const token = useAuthStore((s) => s.token);
  return <Navigate to={token ? '/game' : '/login'} replace />;
}

// ─── App ──────────────────────────────────────────────

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage />} />
      <Route
        path="/game"
        element={
          <ProtectedRoute>
            <GamePage />
          </ProtectedRoute>
        }
      />
      <Route path="/gallery" element={<GalleryPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
