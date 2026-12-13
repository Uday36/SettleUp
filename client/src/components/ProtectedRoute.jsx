
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute() {
  const { user, loading, loggingOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f4ef] text-sm font-medium text-[#4e564f]">
        Checking authentication...
      </div>
    );
  }

  if (loggingOut) {
    return <Navigate to="/" replace />;
  }

  const hasToken = Boolean(localStorage.getItem("token"));

  return user && hasToken ? (
    <Outlet />
  ) : (
    <Navigate to="/login" state={{ from: location }} replace />
  );
}

export default ProtectedRoute;
