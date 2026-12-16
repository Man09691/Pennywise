import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Moon,
  Sun,
  Monitor,
  ShieldCheck,
  Tags,
  LogOut,
  CheckCircle2,
  Pencil,
  SlidersHorizontal,
  Download,
} from "lucide-react";

import { apiRequest } from "../services/api.js";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  isBudgetAlertEnabled,
  setBudgetAlertEnabled,
} from "../utils/budgetAlert.js";

function PasswordInput({
  label,
  value,
  onChange,
  placeholder,
  visible,
  setVisible,
  disabled = false,
}) {
  const inputId = `pw-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div className="profile-form-group">
      <label htmlFor={inputId}>{label}</label>

      <div className="profile-password-input">
        <input
          id={inputId}
          name={inputId}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required
          disabled={disabled}
          autoComplete="off"
        />

        <button
          type="button"
          className="profile-password-toggle"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          title={
            visible ? "Hide password" : "Show password"
          }
          aria-label={
            visible ? `Hide ${label}` : `Show ${label}`
          }
          tabIndex={-1}
        >
          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}
        </button>
      </div>
    </div>
  );
}

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "PW";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatMemberSince(iso) {
  if (!iso) return "Pennywise Member";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Pennywise Member";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function csvCell(val) {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function Profile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [nameMessage, setNameMessage] = useState("");
  const [nameError, setNameError] = useState("");

  const [budgetAlert, setBudgetAlert] = useState(() => isBudgetAlertEnabled());

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [exportError, setExportError] = useState("");

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confPw, setConfPw] = useState("");
  const [showCurPw, setShowCurPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfPw, setShowConfPw] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await apiRequest("/auth/me");
      const u = res?.user || {
        name: res?.name || "",
        email: res?.email || "",
        createdAt: res?.createdAt || "",
      };
      localStorage.setItem("user", JSON.stringify(u));
      return u;
    },
    staleTime: 5 * 60 * 1000,
  });

  const storedUser = readStoredUser();
  const userInfo = {
    name: profileQuery.data?.name ?? storedUser?.name ?? "",
    email: profileQuery.data?.email ?? storedUser?.email ?? "",
    createdAt: profileQuery.data?.createdAt ?? storedUser?.createdAt ?? "",
  };

  const updateNameMutation = useMutation({
    mutationFn: (trimmedName) =>
      apiRequest("/auth/me", {
        method: "PUT",
        body: JSON.stringify({ name: trimmedName }),
      }),
    onSuccess: (res, trimmedName) => {
      const updated = res?.user || {
        ...userInfo,
        name: res?.name || trimmedName,
      };
      localStorage.setItem("user", JSON.stringify(updated));
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setEditingName(false);
      setNameMessage("Name updated successfully.");
      setNameError("");
    },
    onError: (err) => {
      setNameError(err.message || "Unable to update name.");
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest("/auth/change-password", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setMessage(data.message || "Password changed successfully.");
      setError("");
      setCurPw("");
      setNewPw("");
      setConfPw("");
      setShowCurPw(false);
      setShowNewPw(false);
      setShowConfPw(false);
    },
    onError: (err) => {
      setError(err.message || "Unable to change password.");
    },
  });

  const nameSaving = updateNameMutation.isPending;
  const loading = changePasswordMutation.isPending;

  function startEditName() {
    setNameMessage("");
    setNameError("");
    setNameInput(userInfo.name || "");
    setEditingName(true);
  }

  function handleSaveName(event) {
    event.preventDefault();
    setNameMessage("");
    setNameError("");
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError("Name cannot be empty.");
      return;
    }
    if (trimmed.length > 30) {
      setNameError("Name must be 30 chars or less.");
      return;
    }

    updateNameMutation.mutate(trimmed);
  }

  function handleToggleBudgetAlert() {
    setBudgetAlert((prev) => {
      const next = !prev;
      setBudgetAlertEnabled(next);
      return next;
    });
  }

  async function handleExportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportMessage("");
    setExportError("");

    try {
      const allRows = [];
      let page = 1;
      let totalPages = 1;

      while (page <= totalPages) {
        const res = await apiRequest(
          `/transactions?limit=100&page=${page}`,
          { cache: "no-store" }
        );
        const rows = res?.transactions || [];
        allRows.push(...rows);
        totalPages = Number(res?.totalPages) || 1;
        if (!rows.length) break;
        page += 1;
      }

      if (!allRows.length) {
        setExportMessage("No transactions to export.");
        return;
      }

      const headers = [
        "Date",
        "Title",
        "Type",
        "Category",
        "Amount",
        "Payment Method",
        "Note",
      ];
      const csvLines = [headers.map(csvCell).join(",")];
      for (const tx of allRows) {
        const dt = tx.date
          ? String(tx.date).slice(0, 10)
          : "";
        const cat = tx.category?.name || "Other";
        const row = [
          dt,
          tx.title || "",
          tx.type || "",
          cat,
          tx.amount ?? 0,
          tx.paymentMethod || "",
          tx.note || "",
        ];
        csvLines.push(row.map(csvCell).join(","));
      }

      const blob = new Blob([csvLines.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "pennywise-transactions.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const cnt = allRows.length;
      setExportMessage(`Exported ${cnt} transactions.`);
    } catch (err) {
      setExportError(
        err.message || "Unable to export transactions."
      );
    } finally {
      setExporting(false);
    }
  }

  function handleChangePassword(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!curPw) {
      setError("Current password is required.");
      return;
    }
    if (!newPw) {
      setError("New password is required.");
      return;
    }
    if (!confPw) {
      setError("Please confirm your new password.");
      return;
    }
    if (newPw !== confPw) {
      setError("New and confirm passwords do not match.");
      return;
    }
    if (newPw.length < 6) {
      setError("New password must be at least 6 chars.");
      return;
    }
    if (curPw === newPw) {
      setError("New password must differ from current.");
      return;
    }

    changePasswordMutation.mutate({
      currentPassword: curPw,
      newPassword: newPw,
      confirmPassword: confPw,
    });
  }

  function handleLogout() {
    queryClient.clear();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  }

  const sinceText = formatMemberSince(userInfo.createdAt);

  return (
    <div className="profile-page">
      <header className="profile-header">
        <span className="profile-label">SETTINGS</span>
        <h1>Settings</h1>
        <p>
          Manage your account, security, prefs and data.
        </p>
      </header>

      <section className="profile-account-card">
        <div className="profile-account-main">
          <div className="profile-avatar">
            {getInitials(userInfo.name)}
          </div>

          <div className="profile-account-info">
            <div className="profile-name-row">
              <h2>{userInfo.name || "Pennywise User"}</h2>
              {!editingName && (
                <button
                  type="button"
                  className="profile-edit-btn"
                  onClick={startEditName}
                >
                  <Pencil size={14} />
                  Edit Name
                </button>
              )}
            </div>
            <p className="profile-email-text">
              {userInfo.email || "Loading account..."}
            </p>
            <p className="profile-member-since">
              Member Since: {sinceText}
            </p>
          </div>
        </div>

        {editingName && (
          <form
            className="profile-name-form"
            onSubmit={handleSaveName}
          >
            <input
              type="text"
              value={nameInput}
              maxLength={30}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name"
              disabled={nameSaving}
              aria-label="Edit display name"
            />
            <div className="profile-name-actions">
              <button
                type="submit"
                className="profile-primary-button"
                disabled={nameSaving}
              >
                {nameSaving ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                className="profile-secondary-button"
                disabled={nameSaving}
                onClick={() => {
                  setEditingName(false);
                  setNameError("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {nameMessage && (
          <div className="profile-message profile-success">
            <CheckCircle2 size={17} />
            <span>{nameMessage}</span>
          </div>
        )}
        {nameError && (
          <div className="profile-message profile-error">
            <ShieldCheck size={17} />
            <span>{nameError}</span>
          </div>
        )}
      </section>

      <section className="profile-section profile-security">
        <div className="profile-section-header">
          <div className="profile-section-icon">
            <LockKeyhole size={20} />
          </div>
          <div>
            <span className="profile-section-label">
              SECURITY
            </span>
            <h2>Change Password</h2>
            <p>
              Update password to keep your account secure.
            </p>
          </div>
        </div>

        {message && (
          <div className="profile-message profile-success">
            <CheckCircle2 size={17} />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="profile-message profile-error">
            <ShieldCheck size={17} />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={handleChangePassword}
          className="profile-password-form"
        >
          <PasswordInput
            label="Current Password"
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
            placeholder="Enter current password"
            visible={showCurPw}
            setVisible={setShowCurPw}
            disabled={loading}
          />

          <PasswordInput
            label="New Password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="Enter new password"
            visible={showNewPw}
            setVisible={setShowNewPw}
            disabled={loading}
          />

          <PasswordInput
            label="Confirm New Password"
            value={confPw}
            onChange={(e) => setConfPw(e.target.value)}
            placeholder="Confirm new password"
            visible={showConfPw}
            setVisible={setShowConfPw}
            disabled={loading}
          />

          <button
            type="submit"
            className="profile-pw-submit"
            disabled={loading}
          >
            <LockKeyhole size={17} />
            {loading ? "Saving..." : "Change Password"}
          </button>
        </form>
      </section>

      <section className="profile-section">
        <div className="profile-section-header">
          <div className="profile-section-icon">
            <Moon size={20} />
          </div>
          <div>
            <span className="profile-section-label">
              APPEARANCE
            </span>
            <h2>Theme</h2>
            <p>Choose how Pennywise should look.</p>
          </div>
        </div>

        <div className="theme-options">
          <button
            type="button"
            className={`theme-option ${
              theme === "light" ? "active" : ""
            }`}
            onClick={() => setTheme("light")}
          >
            <div className="theme-option-icon">
              <Sun size={20} />
            </div>
            <div>
              <strong>Light</strong>
              <span>Use the light theme.</span>
            </div>
            {theme === "light" && (
              <CheckCircle2
                className="theme-check"
                size={18}
              />
            )}
          </button>

          <button
            type="button"
            className={`theme-option ${
              theme === "dark" ? "active" : ""
            }`}
            onClick={() => setTheme("dark")}
          >
            <div className="theme-option-icon">
              <Moon size={20} />
            </div>
            <div>
              <strong>Dark</strong>
              <span>Easier on the eyes at night.</span>
            </div>
            {theme === "dark" && (
              <CheckCircle2
                className="theme-check"
                size={18}
              />
            )}
          </button>

          <button
            type="button"
            className={`theme-option ${
              theme === "system" ? "active" : ""
            }`}
            onClick={() => setTheme("system")}
          >
            <div className="theme-option-icon">
              <Monitor size={20} />
            </div>
            <div>
              <strong>System</strong>
              <span>Follow your device theme.</span>
            </div>
            {theme === "system" && (
              <CheckCircle2
                className="theme-check"
                size={18}
              />
            )}
          </button>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-header">
          <div className="profile-section-icon">
            <SlidersHorizontal size={20} />
          </div>
          <div>
            <span className="profile-section-label">
              PREFERENCES
            </span>
            <h2>Preferences</h2>
            <p>Customize alerts and manage categories.</p>
          </div>
        </div>

        <div className="pref-list">
          <div className="pref-item">
            <div className="pref-info">
              <strong>Currency</strong>
              <span>
                Default currency for your account.
              </span>
            </div>
            <span className="pref-readonly">
              INR - Indian Rupee
            </span>
          </div>

          <div className="pref-item">
            <div className="pref-info">
              <strong>Budget Alert</strong>
              <span>
                Show warnings when close to budget limit.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={budgetAlert}
              className={`alert-toggle-btn ${
                budgetAlert ? "on" : "off"
              }`}
              onClick={handleToggleBudgetAlert}
            >
              <span className="alert-toggle-knob" />
              <span>{budgetAlert ? "On" : "Off"}</span>
            </button>
          </div>
        </div>

        <div className="pref-actions">
          <button
            type="button"
            className="profile-secondary-button"
            onClick={() => navigate("/categories")}
          >
            <Tags size={17} />
            Manage Categories
          </button>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-header">
          <div className="profile-section-icon">
            <Download size={20} />
          </div>
          <div>
            <span className="profile-section-label">
              DATA
            </span>
            <h2>Data</h2>
            <p>
              Download your personal transactions as CSV.
            </p>
          </div>
        </div>

        {exportMessage && (
          <div className="profile-message profile-success">
            <CheckCircle2 size={17} />
            <span>{exportMessage}</span>
          </div>
        )}
        {exportError && (
          <div className="profile-message profile-error">
            <ShieldCheck size={17} />
            <span>{exportError}</span>
          </div>
        )}

        <button
          type="button"
          className="profile-secondary-button"
          onClick={handleExportCsv}
          disabled={exporting}
        >
          <Download size={17} />
          {exporting
            ? "Exporting..."
            : "Export Transactions"}
        </button>
      </section>

      <section className="profile-logout-section">
        <div>
          <span className="profile-section-label">
            ACCOUNT
          </span>
          <h2>Sign out of Pennywise</h2>
          <p>Log back in anytime with your credentials.</p>
        </div>

        <button
          type="button"
          className="profile-logout-button"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          Sign Out
        </button>
      </section>

      <footer className="settings-footer">
        Version 1.0.0
      </footer>
    </div>
  );
}

export default Profile;
