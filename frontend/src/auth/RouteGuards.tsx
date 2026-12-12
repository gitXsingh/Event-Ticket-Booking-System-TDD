import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingState } from '../components/UiStates';
import { useAuth } from './useAuth';

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Restoring session" />;
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <Outlet /> : <Navigate to="/events" replace />;
}
