import { Navigate } from 'react-router-dom';
import { getAdminToken } from '../../utils/api.js';

function ProtectedAdminRoute({ children }) {
  if (!getAdminToken()) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

export default ProtectedAdminRoute;
