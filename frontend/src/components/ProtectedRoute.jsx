import { Navigate } from "react-router-dom";
import { getStoredUser } from "../utils/auth";

const ProtectedRoute = ({ children }) => {
  const user = getStoredUser();
  if (!user?._id) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtectedRoute;
