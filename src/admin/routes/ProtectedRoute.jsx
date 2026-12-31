import { Navigate, Outlet } from 'react-router-dom'
import { useAdminAuth } from '../context/useAdminAuth'

export default function ProtectedRoute() {
  const { user, loading } = useAdminAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#171A18]">
        <div className="text-center">
          <img
            src="/kiranark-luxury-logo.png"
            alt="Kiranark Luxury Photography"
            className="mx-auto w-48"
          />
          <p className="mt-4 text-xs tracking-[0.2em] text-[#A58B69]">
            VERIFYING ACCESS
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />
  }

  return <Outlet />
}