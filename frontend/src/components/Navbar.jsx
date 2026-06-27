import { Link, useNavigate, useLocation } from "react-router-dom";
import { Code2, LayoutList, LogOut, LogIn, UserPlus, History } from "lucide-react";
import toast from "react-hot-toast";

export default function Navbar() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const user       = JSON.parse(localStorage.getItem("user") || "null");
  const isActive   = (path) => location.pathname === path;

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    toast.success("Logged out.");
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        {/* Brand */}
        <Link to="/" className="navbar-brand" style={{ textDecoration: "none" }}>
          <Code2 size={20} color="var(--accent)" />
          Code<span className="dot">Judge</span>
        </Link>

        {/* Links */}
        <div className="navbar-links">
          <Link
            to="/"
            className={`btn btn-ghost btn-sm ${isActive("/") ? "active" : ""}`}
          >
            <LayoutList size={15} /> Problems
          </Link>

          {user && (
            <Link to="/submissions" className="btn btn-ghost btn-sm">
              <History size={15} /> History
            </Link>
          )}

          {user ? (
            <>
              <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                {user.email}
              </span>
              <button onClick={logout} className="btn btn-ghost btn-sm">
                <LogOut size={15} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login"    className="btn btn-ghost btn-sm"><LogIn size={15} /> Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm"><UserPlus size={15} /> Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
