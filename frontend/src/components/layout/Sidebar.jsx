import { NavLink, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ArrowLeftRight,
  WalletCards,
  Tags,
  User,
  LogOut,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

function Sidebar({ isOpen = false, onClose = () => {} }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { resolvedTheme, toggleTheme } = useTheme();

  function handleLogout() {
    onClose();
    queryClient.clear();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  }

  const isDark = resolvedTheme === "dark";

  return (
    <aside className={`sidebar${isOpen ? " open" : ""}`}>
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-left">
          <div className="brand-logo" aria-hidden="true">
            <img src="/favicon.svg" alt="" width="22" height="22" />
          </div>
          <div className="brand-text">
            <span className="brand-name">Pennywise</span>
            <span className="brand-tag">Personal Ledger</span>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-close-btn"
          aria-label="Close menu"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav" aria-label="Main navigation">
        <NavLink
          to="/dashboard"
          title="Dashboard"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <LayoutDashboard size={18} />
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
          <ArrowLeftRight size={18} />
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
          <WalletCards size={18} />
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
          <Tags size={18} />
          <span>Categories</span>
        </NavLink>

        <NavLink
          to="/profile"
          title="Settings"
          onClick={onClose}
          className={({ isActive }) =>
            isActive ? "nav-item active" : "nav-item"
          }
        >
          <User size={18} />
          <span>Settings</span>
        </NavLink>
      </nav>

      {/* Footer Actions */}
      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-theme-btn"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
          <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
        </button>

        <button
          type="button"
          title="Sign out"
          className="logout-button"
          onClick={handleLogout}
        >
          <LogOut size={18} />
          <span className="logout-label">Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
