import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Pencil,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Plus,
  ChevronDown,
  Receipt,
  AlertCircle,
  Bell,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { getDashboardSummary } from "../services/dashboardService";
import { apiRequest } from "../services/api";
import {
  clearLegacyDismissedBanners,
  filterActiveBudgetAlerts,
  getAllBudgetAlerts,
  isBudgetAlertEnabled,
} from "../utils/budgetAlert";

function DashboardTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{label}</p>
      {payload.map((entry) => {
        const originalValue =
          entry.dataKey === "incomeDisplay"
            ? entry.payload.income
            : entry.payload.expense;
        return (
          <div key={entry.dataKey} className="chart-tooltip-row">
            <span
              className="chart-tooltip-dot"
              style={{ backgroundColor: entry.color }}
            />
            <span className="chart-tooltip-name">{entry.name}</span>
            <span className="chart-tooltip-value mono-amount">
              ₹{Number(originalValue || 0).toLocaleString("en-IN")}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const now = new Date();

  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  );

  const [transactionType, setTransactionType] = useState("expense");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const cachedUserName = useMemo(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved)?.name || "" : "";
    } catch {
      return "";
    }
  }, []);

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await apiRequest("/auth/me");
      if (res?.user) {
        localStorage.setItem("user", JSON.stringify(res.user));
      }
      return res;
    },
    staleTime: 5 * 60 * 1000,
  });

  const userName =
    profileQuery.data?.name ||
    profileQuery.data?.user?.name ||
    cachedUserName;

  const availableYears = [];
  for (let year = now.getFullYear(); year >= now.getFullYear() - 5; year--) {
    availableYears.push(year);
  }

  const selectedYear = Number(selectedMonth.split("-")[0]);
  const selectedMonthNumber = Number(selectedMonth.split("-")[1]);

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", selectedMonthNumber, selectedYear],
    queryFn: async () => {
      const token = localStorage.getItem("token");

      const [summaryData, transactionData] = await Promise.all([
        getDashboardSummary(token),
        apiRequest("/transactions", {
          cache: "no-store",
        }),
      ]);

      return {
        summary: summaryData.summary,
        transactions: transactionData.transactions || [],
      };
    },
    staleTime: 30 * 1000,
  });

  const alertEnabled = isBudgetAlertEnabled();

  const budgetsQuery = useQuery({
    queryKey: ["budgets", selectedMonthNumber, selectedYear],
    queryFn: () =>
      apiRequest(
        `/budgets/summary?month=${selectedMonthNumber}&year=${selectedYear}`,
      ),
    staleTime: 60 * 1000,
    enabled: alertEnabled,
  });

  const [alertCenterOpen, setAlertCenterOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState([]);
  const alertCenterRef = useRef(null);

  useEffect(() => {
    clearLegacyDismissedBanners();
  }, []);

  useEffect(() => {
    if (!alertCenterOpen) return;

    function handleClickOutside(event) {
      if (
        alertCenterRef.current &&
        !alertCenterRef.current.contains(event.target)
      ) {
        setAlertCenterOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setAlertCenterOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [alertCenterOpen]);

  const activeAlerts = useMemo(() => {
    if (!alertEnabled) return [];
    const allAlerts = getAllBudgetAlerts(budgetsQuery.data?.summary || []);
    return filterActiveBudgetAlerts(allAlerts, dismissedIds);
  }, [alertEnabled, budgetsQuery.data, dismissedIds]);

  const alertCenterTone = activeAlerts.some((item) => item.color === "red")
    ? "red"
    : "amber";

  function handleDismissOne(alertItem) {
    setDismissedIds((prev) =>
      prev.includes(alertItem.id) ? prev : [...prev, alertItem.id],
    );
  }

  function handleDismissAll() {
    if (activeAlerts.length === 0) return;
    setDismissedIds((prev) => {
      const next = new Set(prev);
      activeAlerts.forEach((item) => next.add(item.id));
      return Array.from(next);
    });
    setAlertCenterOpen(false);
  }

  function handleViewBudgets() {
    setAlertCenterOpen(false);
    navigate("/budgets");
  }

  const summary = dashboardQuery.data?.summary ?? null;
  const transactions = useMemo(
    () => dashboardQuery.data?.transactions || [],
    [dashboardQuery.data],
  );
  const loading = dashboardQuery.isLoading;
  const refreshing = dashboardQuery.isFetching && !dashboardQuery.isLoading;
  const isError = dashboardQuery.isError;
  const queryError = dashboardQuery.error?.message || "";

  const deleteTransactionMutation = useMutation({
    mutationFn: (transactionId) =>
      apiRequest(`/transactions/${transactionId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setShowDeleteModal(false);
      setTransactionToDelete(null);
      setDeleteError("");
    },
    onError: (err) => {
      setDeleteError(err.message);
    },
  });

  const deleting = deleteTransactionMutation.isPending;

  const monthName = new Date(
    selectedYear,
    selectedMonthNumber - 1,
    1,
  ).toLocaleString("en-IN", {
    month: "long",
  });

  const monthlyTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      if (!transaction.date) {
        return false;
      }

      const transactionDate = new Date(transaction.date);

      if (Number.isNaN(transactionDate.getTime())) {
        return false;
      }

      return (
        transactionDate.getFullYear() === selectedYear &&
        transactionDate.getMonth() + 1 === selectedMonthNumber
      );
    });
  }, [transactions, selectedYear, selectedMonthNumber]);

  const weeklyChartData = useMemo(() => {
    const daysInMonth = new Date(
      selectedYear,
      selectedMonthNumber,
      0,
    ).getDate();

    const numberOfWeeks = Math.ceil(daysInMonth / 7);
    const weeks = [];

    for (let i = 0; i < numberOfWeeks; i++) {
      weeks.push({
        week: `Week ${i + 1}`,
        income: 0,
        expense: 0,
      });
    }

    monthlyTransactions.forEach((transaction) => {
      if (!transaction.date) {
        return;
      }

      const transactionDate = new Date(transaction.date);
      const day = transactionDate.getDate();
      const weekIndex = Math.floor((day - 1) / 7);

      if (!weeks[weekIndex]) {
        return;
      }

      const amount = Number(transaction.amount || 0);

      if (!Number.isFinite(amount) || amount <= 0) {
        return;
      }

      if (transaction.type === "income") {
        weeks[weekIndex].income += amount;
      } else {
        weeks[weekIndex].expense += amount;
      }
    });

    return weeks;
  }, [monthlyTransactions, selectedYear, selectedMonthNumber]);

  const chartDisplayData = useMemo(() => {
    return weeklyChartData.map((week) => ({
      ...week,
      incomeDisplay: week.income > 0 ? Math.log10(week.income + 1) : 0,
      expenseDisplay: week.expense > 0 ? Math.log10(week.expense + 1) : 0,
    }));
  }, [weeklyChartData]);

  const displayedTransactions = useMemo(() => {
    return monthlyTransactions
      .filter((transaction) => transaction.type === transactionType)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
  }, [monthlyTransactions, transactionType]);

  function handleDeleteTransaction(transaction) {
    setDeleteError("");
    setTransactionToDelete(transaction);
    setShowDeleteModal(true);
  }

  function closeDeleteModal() {
    if (deleting) {
      return;
    }

    setShowDeleteModal(false);
    setTransactionToDelete(null);
    setDeleteError("");
  }

  function confirmDeleteTransaction() {
    if (!transactionToDelete || deleting) {
      return;
    }

    setDeleteError("");
    deleteTransactionMutation.mutate(transactionToDelete._id);
  }

  function handleEditTransaction(transactionId) {
    navigate(`/transactions?edit=${transactionId}`);
  }

  if (loading) {
    return (
      <div className="dashboard-new dashboard-skeleton-page">
        <div className="dashboard-top">
          <div className="dashboard-header-skeleton-content">
            <div className="skeleton-text dashboard-skeleton-label" />
            <div className="skeleton-text dashboard-skeleton-title" />
            <div className="skeleton-text dashboard-skeleton-description" />
          </div>
          <div className="dashboard-skeleton-add-button" />
        </div>

        <div className="dashboard-summary-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="dashboard-summary-card dashboard-summary-skeleton"
            >
              <div className="dashboard-summary-skeleton-icon" />
              <div className="dashboard-summary-skeleton-content">
                <div className="skeleton-text dashboard-summary-skeleton-label" />
                <div className="skeleton-text dashboard-summary-skeleton-value" />
              </div>
            </div>
          ))}
        </div>

        <section className="statistics-card dashboard-statistics-skeleton">
          <div className="statistics-header">
            <div className="dashboard-statistics-heading-skeleton">
              <div className="skeleton-text dashboard-statistics-small-title" />
              <div className="skeleton-text dashboard-statistics-title" />
              <div className="skeleton-text dashboard-statistics-description" />
            </div>
            <div className="statistics-filters">
              <div className="dashboard-skeleton-selector" />
              <div className="dashboard-skeleton-selector" />
            </div>
          </div>

          <div className="dashboard-chart dashboard-chart-skeleton">
            <div className="dashboard-chart-skeleton-grid">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="dashboard-chart-skeleton-bars">
              <div className="dashboard-chart-skeleton-group">
                <div className="dashboard-chart-skeleton-bar bar-short" />
                <div className="dashboard-chart-skeleton-bar bar-medium" />
              </div>
              <div className="dashboard-chart-skeleton-group">
                <div className="dashboard-chart-skeleton-bar bar-tall" />
                <div className="dashboard-chart-skeleton-bar bar-short" />
              </div>
              <div className="dashboard-chart-skeleton-group">
                <div className="dashboard-chart-skeleton-bar bar-medium" />
                <div className="dashboard-chart-skeleton-bar bar-tall" />
              </div>
              <div className="dashboard-chart-skeleton-group">
                <div className="dashboard-chart-skeleton-bar bar-short" />
                <div className="dashboard-chart-skeleton-bar bar-medium" />
              </div>
              <div className="dashboard-chart-skeleton-group">
                <div className="dashboard-chart-skeleton-bar bar-tall" />
                <div className="dashboard-chart-skeleton-bar bar-medium" />
              </div>
            </div>
          </div>

          <div className="chart-legend">
            <div className="dashboard-skeleton-legend-item">
              <span className="dashboard-skeleton-legend-dot" />
              <span className="skeleton-text dashboard-skeleton-legend-text" />
            </div>
            <div className="dashboard-skeleton-legend-item">
              <span className="dashboard-skeleton-legend-dot" />
              <span className="skeleton-text dashboard-skeleton-legend-text" />
            </div>
          </div>
        </section>

        <section className="dashboard-transactions-card dashboard-transactions-skeleton">
          <div className="transactions-header">
            <div className="dashboard-transactions-heading-skeleton">
              <div className="skeleton-text dashboard-statistics-small-title" />
              <div className="skeleton-text dashboard-transactions-title" />
              <div className="skeleton-text dashboard-transactions-description" />
            </div>
            <div className="skeleton-text dashboard-skeleton-view-all" />
          </div>

          <div className="transaction-toggle dashboard-toggle-skeleton">
            <div className="dashboard-toggle-button-skeleton" />
            <div className="dashboard-toggle-button-skeleton" />
          </div>

          <div className="dashboard-transaction-list">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="dashboard-transaction-item dashboard-transaction-skeleton-item"
              >
                <div className="transaction-info">
                  <div className="transaction-icon dashboard-transaction-skeleton-icon" />
                  <div className="dashboard-transaction-skeleton-details">
                    <div className="skeleton-text dashboard-transaction-skeleton-title" />
                    <div className="skeleton-text dashboard-transaction-skeleton-meta" />
                  </div>
                </div>
                <div className="transaction-right">
                  <div className="skeleton-text dashboard-transaction-skeleton-amount" />
                  <div className="dashboard-transaction-skeleton-actions">
                    <div className="dashboard-transaction-skeleton-action" />
                    <div className="dashboard-transaction-skeleton-action" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (isError && !showDeleteModal) {
    return (
      <div className="dashboard-error">
        <div className="dashboard-error-card">
          <div className="empty-state-icon">
            <AlertCircle size={24} />
          </div>
          <h2>Unable to load dashboard</h2>
          <p>{queryError}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => dashboardQuery.refetch()}
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-new">
      {/* HEADER */}
      <div className="dashboard-top">
        <div>
          <span className="dashboard-label">FINANCIAL OVERVIEW</span>
          <h1>Dashboard</h1>
          <p>
            {userName
              ? `Welcome back, ${userName}. Here is your cash flow summary.`
              : "Here is your cash flow summary."}
          </p>
        </div>

        <button
          type="button"
          className="dashboard-add-button btn-primary"
          onClick={() => navigate("/transactions?add=true")}
        >
          <Plus size={18} />
          <span>Add Transaction</span>
        </button>
      </div>

      {/* BUDGET ALERT CENTER */}
      {activeAlerts.length > 0 && (
        <div className="alert-center" ref={alertCenterRef}>
          <div className={`alert-center-bar ${alertCenterTone}`}>
            <button
              type="button"
              className="alert-center-toggle"
              onClick={() => setAlertCenterOpen((prev) => !prev)}
              aria-expanded={alertCenterOpen}
              aria-controls="dashboard-alert-center-dropdown"
            >
              <span className="alert-center-left">
                <Bell size={16} />
                <span className="alert-center-badge mono-amount">
                  {activeAlerts.length}
                </span>
                <span className="alert-center-title">
                  {activeAlerts.length === 1
                    ? "1 Budget Alert"
                    : `${activeAlerts.length} Budget Alerts`}
                </span>
              </span>
              <ChevronDown
                size={16}
                className={`alert-center-chevron ${
                  alertCenterOpen ? "open" : ""
                }`}
              />
            </button>

            <button
              type="button"
              className="alert-center-close"
              aria-label="Dismiss all budget alerts"
              title="Dismiss all"
              onClick={handleDismissAll}
            >
              <X size={16} />
            </button>
          </div>

          {alertCenterOpen && (
            <div
              id="dashboard-alert-center-dropdown"
              className="alert-center-dropdown"
              role="region"
              aria-label="Budget alerts list"
            >
              <div className="alert-center-list">
                {activeAlerts.map((alertItem) => (
                  <div className="alert-center-row" key={alertItem.id}>
                    <span
                      className={`alert-center-dot ${alertItem.color}`}
                      aria-hidden="true"
                    />
                    <div className="alert-center-row-info">
                      <strong className="alert-center-cat">
                        {alertItem.categoryName}
                      </strong>
                      <span className="alert-center-msg">
                        {alertItem.message}
                      </span>
                    </div>
                    <div className="alert-center-row-actions">
                      <button
                        type="button"
                        className="btn-secondary alert-center-row-view"
                        onClick={handleViewBudgets}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="alert-center-row-dismiss"
                        aria-label={`Dismiss ${alertItem.categoryName} alert`}
                        title="Dismiss alert"
                        onClick={() => handleDismissOne(alertItem)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="alert-center-footer">
                <button
                  type="button"
                  className="btn-secondary alert-center-footer-btn"
                  onClick={handleViewBudgets}
                >
                  View All Budgets
                </button>
                <button
                  type="button"
                  className="btn-secondary alert-center-footer-btn"
                  onClick={handleDismissAll}
                >
                  Dismiss All
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="dashboard-summary-grid">
        <div className="dashboard-summary-card balance-summary">
          <div className="summary-card-head">
            <span>Total Balance</span>
            <div className="summary-icon">
              <Wallet size={18} />
            </div>
          </div>
          <h2 className="mono-amount">
            ₹{Number(summary?.balance || 0).toLocaleString("en-IN")}
          </h2>
        </div>

        <div className="dashboard-summary-card income-summary">
          <div className="summary-card-head">
            <span>Total Income</span>
            <div className="summary-icon">
              <ArrowUpRight size={18} />
            </div>
          </div>
          <h2 className="mono-amount">
            ₹{Number(summary?.totalIncome || 0).toLocaleString("en-IN")}
          </h2>
        </div>

        <div className="dashboard-summary-card expense-summary">
          <div className="summary-card-head">
            <span>Total Expenses</span>
            <div className="summary-icon">
              <ArrowDownRight size={18} />
            </div>
          </div>
          <h2 className="mono-amount">
            ₹{Number(summary?.totalExpense || 0).toLocaleString("en-IN")}
          </h2>
        </div>
      </div>

      {/* STATISTICS */}
      <section className="statistics-card">
        <div className="statistics-header">
          <div>
            <span className="statistics-small-title">CASH FLOW</span>
            <h2>
              {monthName} {selectedYear}
            </h2>
            <p>
              01 {monthName} –{" "}
              {new Date(selectedYear, selectedMonthNumber, 0).getDate()}{" "}
              {monthName}
            </p>
          </div>

          <div className="statistics-filters">
            <label className="month-selector">
              <select
                aria-label="Select month"
                value={selectedMonthNumber}
                onChange={(event) => {
                  const month = String(event.target.value).padStart(2, "0");
                  setAlertCenterOpen(false);
                  setDismissedIds([]);
                  setSelectedMonth(`${selectedYear}-${month}`);
                }}
              >
                {[
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ].map((month, index) => (
                  <option key={month} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>

            <label className="month-selector">
              <select
                aria-label="Select year"
                value={selectedYear}
                onChange={(event) => {
                  const year = Number(event.target.value);
                  setAlertCenterOpen(false);
                  setDismissedIds([]);
                  setSelectedMonth(
                    `${year}-${String(selectedMonthNumber).padStart(2, "0")}`,
                  );
                }}
              >
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
        </div>

        <div className="dashboard-chart">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={chartDisplayData}
              margin={{ top: 12, right: 8, left: -12, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid
                strokeDasharray="4 4"
                vertical={false}
                stroke="var(--chart-grid)"
              />

              <XAxis
                dataKey="week"
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 12,
                  fill: "var(--color-text-muted)",
                  fontFamily: "var(--font-sans)",
                }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 11,
                  fill: "var(--color-text-muted)",
                  fontFamily: "var(--font-mono)",
                }}
                tickFormatter={(value) => {
                  if (value <= 0) return "₹0";
                  const original = Math.pow(10, value) - 1;
                  if (original >= 1000000000) {
                    return `₹${(original / 1000000000).toFixed(0)}B`;
                  }
                  if (original >= 1000000) {
                    return `₹${(original / 1000000).toFixed(0)}M`;
                  }
                  if (original >= 1000) {
                    return `₹${(original / 1000).toFixed(0)}k`;
                  }
                  return `₹${Math.round(original)}`;
                }}
              />

              <Tooltip
                cursor={{ fill: "var(--chart-cursor)" }}
                content={<DashboardTooltip />}
              />

              <Bar
                dataKey="incomeDisplay"
                name="Income"
                fill="var(--chart-emerald-1)"
                radius={[6, 6, 0, 0]}
                barSize={16}
              />

              <Bar
                dataKey="expenseDisplay"
                name="Expenses"
                fill="var(--chart-amber-1)"
                radius={[6, 6, 0, 0]}
                barSize={16}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-legend">
          <div className="chart-legend-item">
            <span className="legend-dot income-dot" />
            <span>Income</span>
          </div>
          <div className="chart-legend-item">
            <span className="legend-dot expense-dot" />
            <span>Expenses</span>
          </div>
        </div>
      </section>

      {/* RECENT TRANSACTIONS */}
      <section className="dashboard-transactions-card">
        <div className="transactions-header">
          <div>
            <span className="statistics-small-title">RECENT ACTIVITY</span>
            <h2>Recent Transactions</h2>
            <p>
              Latest {transactionType === "income" ? "income" : "expenses"} in{" "}
              {monthName}.
            </p>
          </div>

          <button
            type="button"
            className="view-all-button btn-secondary"
            onClick={() => navigate("/transactions")}
          >
            View All
          </button>
        </div>

        <div className="transaction-toggle">
          <button
            type="button"
            className={transactionType === "income" ? "active" : ""}
            onClick={() => setTransactionType("income")}
          >
            Income
          </button>
          <button
            type="button"
            className={transactionType === "expense" ? "active" : ""}
            onClick={() => setTransactionType("expense")}
          >
            Expenses
          </button>
        </div>

        <div className="dashboard-transaction-list">
          {displayedTransactions.length === 0 ? (
            <div className="dashboard-empty">
              <div className="empty-state-icon">
                <Receipt size={24} />
              </div>
              <p>
                No {transactionType === "income" ? "income" : "expenses"}{" "}
                recorded for {monthName}.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate("/transactions?add=true")}
              >
                <Plus size={16} />
                <span>Add Transaction</span>
              </button>
            </div>
          ) : (
            displayedTransactions.map((transaction) => {
              const transactionDate = new Date(transaction.date);

              return (
                <div
                  className="dashboard-transaction-item"
                  key={transaction._id}
                >
                  <div className="transaction-info">
                    <div
                      className={
                        transaction.type === "income"
                          ? "transaction-icon income-transaction-icon"
                          : "transaction-icon expense-transaction-icon"
                      }
                    >
                      {transaction.type === "income" ? (
                        <ArrowUpRight size={17} />
                      ) : (
                        <ArrowDownRight size={17} />
                      )}
                    </div>

                    <div className="transaction-meta-block">
                      <h3>{transaction.title}</h3>
                      <p>
                        <span className="category-pill">
                          {transaction.category?.name || "Uncategorized"}
                        </span>
                        <span className="dot-separator">·</span>
                        <span>{transaction.paymentMethod}</span>
                        <span className="dot-separator">·</span>
                        <span>
                          {transactionDate.toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                          })}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="transaction-right">
                    <strong
                      className={`mono-amount ${
                        transaction.type === "income"
                          ? "income-amount"
                          : "expense-amount"
                      }`}
                    >
                      {transaction.type === "income" ? "+" : "-"}₹
                      {Number(transaction.amount).toLocaleString("en-IN")}
                    </strong>

                    <div className="transaction-actions">
                      <button
                        type="button"
                        title="Edit transaction"
                        aria-label={`Edit ${transaction.title}`}
                        className="action-btn edit-btn"
                        onClick={() => handleEditTransaction(transaction._id)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        title="Delete transaction"
                        aria-label={`Delete ${transaction.title}`}
                        className="action-btn delete-btn"
                        onClick={() => handleDeleteTransaction(transaction)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {refreshing && (
          <div className="dashboard-refreshing">Updating dashboard...</div>
        )}
      </section>

      {/* DELETE MODAL */}
      {showDeleteModal && transactionToDelete && (
        <div className="delete-modal-overlay">
          <div className="delete-modal">
            <div className="delete-modal-icon">
              <Trash2 size={22} />
            </div>

            <h2>Delete Transaction?</h2>

            <p>
              Are you sure you want to delete{" "}
              <strong>&quot;{transactionToDelete.title}&quot;</strong>?
            </p>

            <p className="delete-modal-warning">
              This transaction will be removed from your ledger.
            </p>

            {deleteError && <p className="form-error">{deleteError}</p>}

            <div className="delete-modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={closeDeleteModal}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="delete-confirm-button"
                onClick={confirmDeleteTransaction}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
