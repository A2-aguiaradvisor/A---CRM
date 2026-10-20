import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { LoadingScreen } from '@/components/LoadingScreen'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingScreen />
  if (!user)
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    )
  return <Outlet />
}

export function RoleRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { user } = useAuth()
  const allowed = adminOnly
    ? user?.role === 'admin'
    : user?.role === 'admin' || user?.role === 'gerente'
  return allowed ? <Outlet /> : <Navigate to="/" replace />
}
