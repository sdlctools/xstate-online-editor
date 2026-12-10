import { Navigate, useLocation } from "react-router";

/** An old address of the home page: there, its query and hash kept (Runtime v2's `/machines/runtime-v2`). */
export default function RedirectHome() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/", search, hash }} replace />;
}
