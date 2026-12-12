import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  WalletCards,
  Tags,
  User,
  LogOut,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

function Sidebar({ isOpen = false, onClose = () => {} }) {
  const navigate = useNavigate();
  function handleLogout() {
    onClose();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  }
  return (
    <aside className={`sidebar${isOpen ? " open" : ""}`}>
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-left">
          <div className="brand-logo">
            <img
              src="/favicon.svg"
              alt="Rs"
              width="28"
              height="28"
            />
          </div>

          <span>Pennywise</span>
        </div>

        <button
          type="button"
          className="sidebar-close-btn"
          aria-label="Close menu"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <NavLink
          to="/dashboard"
          title="Dashboard"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <LayoutDashboard size={20} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink
          to="/transactions"
          title="Transactions"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <ArrowLeftRight size={20} />
          <span>Transactions</span>
        </NavLink>

        <NavLink
          to="/budgets"
          title="Budgets"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <WalletCards size={20} />
          <span>Budgets</span>
        </NavLink>

        <NavLink
          to="/categories"
          title="Categories"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <Tags size={20} />
          <span>Categories</span>
        </NavLink>

        <NavLink
          to="/profile"
          title="Profile"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <User size={20} />
          <span>Profile</span>
        </NavLink>
      </nav>

      {/* Logout */}
      <button
        type="button"
        title="Logout"
        className="logout-button"
        onClick={handleLogout}
      >
        <LogOut size={20} />
        <span className="logout-label">Logout</span>
      </button>
    </aside>
  );
}

export default Sidebar;
