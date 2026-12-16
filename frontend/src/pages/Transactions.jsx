import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Upload,
  Pencil,
  Trash2,
  CalendarDays,
  Plus,
  X,
  ChevronDown,
  Filter,
  Receipt,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import { apiRequest } from "../services/api";
import {
  extractBudgetFields,
  getBudgetAlert,
  isBudgetAlertEnabled,
} from "../utils/budgetAlert";

function Transactions() {
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [formError, setFormError] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const now = new Date();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const urlMonth = Number(searchParams.get("month"));
  const urlYear = Number(searchParams.get("year"));
  const urlCategory = searchParams.get("category") || "";
  const urlType = searchParams.get("type") || "";

  const [selectedMonth, setSelectedMonth] = useState(
    urlMonth >= 1 && urlMonth <= 12 ? urlMonth : now.getMonth() + 1,
  );

  const [selectedYear, setSelectedYear] = useState(
    urlYear >= now.getFullYear() - 5 && urlYear <= now.getFullYear() + 5
      ? urlYear
      : now.getFullYear(),
  );

  const [selectedDate, setSelectedDate] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [selectedType, setSelectedType] = useState(urlType);

  const [formData, setFormData] = useState({
    title: "",
    amount: "",
    type: "expense",
    category: "",
    paymentMethod: "",
    date: "",
    note: "",
  });

  const transactionsQuery = useQuery({
    queryKey: [
      "transactions",
      selectedMonth,
      selectedYear,
      selectedType,
      selectedCategory,
      selectedDate,
    ],
    queryFn: () =>
      apiRequest("/transactions", {
        cache: "no-store",
      }),
    staleTime: 30 * 1000,
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () =>
      apiRequest("/categories", {
        cache: "no-store",
      }),
    staleTime: 5 * 60 * 1000,
  });

  const transactions = useMemo(
    () => transactionsQuery.data?.transactions || [],
    [transactionsQuery.data],
  );
  const categories = useMemo(
    () => categoriesQuery.data?.categories || [],
    [categoriesQuery.data],
  );
  const loading = transactionsQuery.isLoading || categoriesQuery.isLoading;
  const isError = transactionsQuery.isError || categoriesQuery.isError;
  const queryError =
    transactionsQuery.error?.message ||
    categoriesQuery.error?.message ||
    "";

  const saveTransactionMutation = useMutation({
    mutationFn: ({ id, transactionData }) =>
      id
        ? apiRequest(`/transactions/${id}`, {
            method: "PUT",
            body: JSON.stringify(transactionData),
          })
        : apiRequest("/transactions", {
            method: "POST",
            body: JSON.stringify(transactionData),
          }),
    onSuccess: async (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setShowForm(false);
      resetForm();
      setFormError("");

      const defaultMessage = variables.id
        ? "Transaction updated successfully."
        : "Transaction added successfully.";

      if (
        variables.transactionData.type === "expense" &&
        isBudgetAlertEnabled()
      ) {
        try {
          const txDate = variables.transactionData.date
            ? new Date(variables.transactionData.date)
            : new Date();
          const txMonth = !Number.isNaN(txDate.getTime())
            ? txDate.getMonth() + 1
            : selectedMonth;
          const txYear = !Number.isNaN(txDate.getTime())
            ? txDate.getFullYear()
            : selectedYear;

          const summaryRes = await queryClient.fetchQuery({
            queryKey: ["budgets", txMonth, txYear],
            queryFn: () =>
              apiRequest(`/budgets/summary?month=${txMonth}&year=${txYear}`),
            staleTime: 0,
          });

          const matchedBudget = (summaryRes?.summary || []).find((item) => {
            const fields = extractBudgetFields(item);
            return fields?.categoryId === variables.transactionData.category;
          });

          const matchedFields = extractBudgetFields(matchedBudget);
          const alert = matchedFields
            ? getBudgetAlert({
                categoryName: matchedFields.categoryName,
                spent: matchedFields.spent,
                limit: matchedFields.limit,
              })
            : null;

          if (alert && alert.status !== "safe") {
            setToast({
              type: alert.color === "red" ? "danger" : "warning",
              message: alert.message,
            });
            return;
          }
        } catch {
          // Fallback to normal success toast if budget check fails
        }
      }

      setToast({
        type: "success",
        message: defaultMessage,
      });
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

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

  const submitting = saveTransactionMutation.isPending;
  const deleting = deleteTransactionMutation.isPending;

  const availableYears = [];
  for (let year = now.getFullYear(); year >= now.getFullYear() - 5; year--) {
    availableYears.push(year);
  }

  const monthNames = [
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
  ];

  const selectedMonthName = monthNames[selectedMonth - 1];

  const monthStartDate = `${selectedYear}-${String(selectedMonth).padStart(
    2,
    "0",
  )}-01`;

  const monthEndDay = new Date(selectedYear, selectedMonth, 0).getDate();

  const monthEndDate = `${selectedYear}-${String(selectedMonth).padStart(
    2,
    "0",
  )}-${String(monthEndDay).padStart(2, "0")}`;

  useEffect(() => {
    const monthFromUrl = Number(searchParams.get("month"));
    const yearFromUrl = Number(searchParams.get("year"));
    const categoryFromUrl = searchParams.get("category") || "";
    const typeFromUrl = searchParams.get("type") || "";

    if (monthFromUrl >= 1 && monthFromUrl <= 12) {
      setSelectedMonth(monthFromUrl);
    }

    if (
      yearFromUrl >= now.getFullYear() - 5 &&
      yearFromUrl <= now.getFullYear() + 5
    ) {
      setSelectedYear(yearFromUrl);
    }

    setSelectedCategory(categoryFromUrl);
    setSelectedType(typeFromUrl);

    if (monthFromUrl || yearFromUrl || categoryFromUrl) {
      setSelectedDate("");
    }
  }, [searchParams]);

  useEffect(() => {
    const restoredFormData = location.state?.transactionFormData;

    if (!restoredFormData) {
      return;
    }

    setEditingTransaction(null);

    setFormData({
      title: restoredFormData.title || "",
      amount: restoredFormData.amount || "",
      type: restoredFormData.type || "expense",
      category: restoredFormData.category || "",
      paymentMethod: restoredFormData.paymentMethod || "",
      date: restoredFormData.date || "",
      note: restoredFormData.note || "",
    });

    setFormError("");
    setShowForm(true);

    navigate("/transactions", {
      replace: true,
      state: null,
    });
  }, [location.state, navigate]);

  const filteredTransactions = transactions.filter((transaction) => {
    if (!transaction.date) {
      return false;
    }

    const transactionDate = new Date(transaction.date);

    if (Number.isNaN(transactionDate.getTime())) {
      return false;
    }

    if (transactionDate.getMonth() + 1 !== selectedMonth) {
      return false;
    }

    if (transactionDate.getFullYear() !== selectedYear) {
      return false;
    }

    if (selectedType && transaction.type !== selectedType) {
      return false;
    }

    if (selectedCategory) {
      const transactionCategoryId =
        transaction.category?._id || transaction.category;

      if (transactionCategoryId !== selectedCategory) {
        return false;
      }
    }

    if (!selectedDate) {
      return true;
    }

    const selectedDateObject = new Date(selectedDate + "T00:00:00");

    if (Number.isNaN(selectedDateObject.getTime())) {
      return false;
    }

    return (
      transactionDate.getFullYear() === selectedDateObject.getFullYear() &&
      transactionDate.getMonth() === selectedDateObject.getMonth() &&
      transactionDate.getDate() === selectedDateObject.getDate()
    );
  });

  const sortedTransactions = [...filteredTransactions].sort(
    (a, b) => new Date(b.date) - new Date(a.date),
  );

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  function resetForm() {
    setFormData({
      title: "",
      amount: "",
      type: "expense",
      category: "",
      paymentMethod: "",
      date: "",
      note: "",
    });

    setEditingTransaction(null);
  }

  function handleAddTransaction() {
    resetForm();
    setFormError("");
    setShowForm(true);
  }

  function handleEditTransaction(transaction) {
    setFormError("");
    setEditingTransaction(transaction);

    setFormData({
      title: transaction.title || "",
      amount: transaction.amount ?? "",
      type: transaction.type || "expense",
      category: transaction.category?._id || transaction.category || "",
      paymentMethod: transaction.paymentMethod || "",
      date: transaction.date
        ? new Date(transaction.date).toISOString().split("T")[0]
        : "",
      note: transaction.note || "",
    });

    setShowForm(true);
  }

  useEffect(() => {
    const editId = searchParams.get("edit");

    if (!editId || transactions.length === 0) {
      return;
    }

    const transaction = transactions.find((item) => item._id === editId);

    if (transaction) {
      handleEditTransaction(transaction);
      setSearchParams({});
    }
  }, [transactions, searchParams, setSearchParams]);

  useEffect(() => {
    const addTransaction = searchParams.get("add");

    if (addTransaction !== "true") {
      return;
    }

    setEditingTransaction(null);

    setFormData({
      title: "",
      amount: "",
      type: "expense",
      category: "",
      paymentMethod: "",
      date: "",
      note: "",
    });

    setFormError("");
    setShowForm(true);
    setSearchParams({});
  }, [searchParams, setSearchParams]);

  function handleDeleteTransaction(transaction) {
    setDeleteError("");
    setTransactionToDelete(transaction);
    setShowDeleteModal(true);
  }

  function confirmDeleteTransaction() {
    if (!transactionToDelete || deleting) {
      return;
    }

    setDeleteError("");
    deleteTransactionMutation.mutate(transactionToDelete._id);
  }

  function handleAddCategory() {
    navigate("/categories", {
      state: {
        from: "transaction",
        transactionFormData: formData,
      },
    });
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setFormError("");

    if (
      !formData.title.trim() ||
      !formData.amount ||
      !formData.category ||
      !formData.paymentMethod
    ) {
      setFormError("Please fill in all required fields.");
      return;
    }

    const amount = Number(formData.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Please enter a valid amount greater than 0.");
      return;
    }

    const transactionData = {
      title: formData.title.trim(),
      amount,
      type: formData.type,
      category: formData.category,
      paymentMethod: formData.paymentMethod,
      ...(formData.date ? { date: formData.date } : {}),
      ...(formData.note.trim() ? { note: formData.note.trim() } : {}),
    };

    saveTransactionMutation.mutate({
      id: editingTransaction?._id || null,
      transactionData,
    });
  }

  const filteredCategories = categories.filter(
    (category) => category.type === formData.type,
  );

  const filterDropdownCategories = categories.filter((category) =>
    selectedType ? category.type === selectedType : true,
  );

  const selectedCategoryObject = categories.find(
    (category) => category._id === selectedCategory,
  );

  const selectedCategoryName = selectedCategoryObject?.name;

  function closeForm() {
    if (submitting) {
      return;
    }

    setShowForm(false);
    resetForm();
    setFormError("");

    const preservedParams = new URLSearchParams(searchParams);
    preservedParams.delete("add");
    preservedParams.delete("edit");
    setSearchParams(preservedParams);
  }

  function clearDateFilter() {
    setSelectedDate("");
  }

  function clearCategoryFilter() {
    setSelectedCategory("");
    const params = new URLSearchParams(searchParams);
    params.delete("category");
    setSearchParams(params);
  }

  function getFormattedSelectedDate() {
    if (!selectedDate) {
      return `${selectedMonthName} ${selectedYear}`;
    }

    const date = new Date(selectedDate + "T00:00:00");

    if (Number.isNaN(date.getTime())) {
      return `${selectedMonthName} ${selectedYear}`;
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  if (loading) {
    return (
      <div className="transactions-page">
        <div className="transactions-header-skeleton">
          <div className="skeleton-text skeleton-title" />
          <div className="skeleton-button" />
        </div>

        <div className="transaction-filter-card skeleton-filter">
          <div className="skeleton-text skeleton-subtitle" />
          <div className="skeleton-filters">
            <div className="skeleton-select" />
            <div className="skeleton-select" />
            <div className="skeleton-select" />
          </div>
        </div>

        <div className="transactions-list-card skeleton-list">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton-transaction-item">
              <div className="skeleton-icon" />
              <div className="skeleton-details">
                <div className="skeleton-text skeleton-line-short" />
                <div className="skeleton-text skeleton-line-long" />
              </div>
              <div className="skeleton-amount" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError && !showForm && !showDeleteModal) {
    return (
      <div className="transactions-page">
        <div className="transactions-error-state">
          <div className="empty-state-icon">
            <Receipt size={24} />
          </div>
          <h2>Unable to load transactions</h2>
          <p>{queryError}</p>
          <button
            type="button"
            onClick={() => {
              transactionsQuery.refetch();
              categoriesQuery.refetch();
            }}
            className="btn-primary"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="transactions-page">
      {toast && (
        <div
          className={`tx-toast ${toast.type}`}
          role={toast.type === "success" ? "status" : "alert"}
        >
          <div className="tx-toast-content">
            {toast.type === "success" ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertTriangle size={17} />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            className="tx-toast-close"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* HEADER */}
      <div className="transactions-header">
        <div className="transactions-header-left">
          <span className="transactions-label">MONEY ACTIVITY</span>
          <h1>Transactions</h1>
          <p>Review, filter, and record your income and expenses.</p>
        </div>

        <div className="transactions-header-actions">
          <button
            type="button"
            className="btn-secondary transactions-import-button"
            onClick={() => navigate("/transactions/import")}
          >
            <Upload size={16} />
            <span>Import Statement</span>
          </button>

          <button
            type="button"
            className="btn-primary add-transaction-button"
            onClick={handleAddTransaction}
          >
            <Plus size={16} />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* FILTER CARD */}
      <section className="transaction-filter-card">
        <div className="transaction-filter-heading">
          <div>
            <h2>Ledger Filters</h2>
            <p>Filter entries by period, type, category, or exact date.</p>
          </div>

          <div className="transaction-count">
            <span className="count-number mono-amount">
              {sortedTransactions.length}
            </span>
            <span className="count-label">
              {sortedTransactions.length === 1 ? "entry" : "entries"}
            </span>
          </div>
        </div>

        <div className="transaction-filters">
          <div className="filter-group">
            <label htmlFor="tx-filter-month">Month</label>
            <div className="custom-select-wrapper">
              <select
                id="tx-filter-month"
                value={selectedMonth}
                onChange={(event) => {
                  setSelectedMonth(Number(event.target.value));
                  setSelectedDate("");
                }}
              >
                {monthNames.map((monthName, index) => (
                  <option key={monthName} value={index + 1}>
                    {monthName}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="select-chevron" />
            </div>
          </div>

          <div className="filter-group">
            <label htmlFor="tx-filter-year">Year</label>
            <div className="custom-select-wrapper">
              <select
                id="tx-filter-year"
                value={selectedYear}
                onChange={(event) => {
                  setSelectedYear(Number(event.target.value));
                  setSelectedDate("");
                }}
              >
                {availableYears.map((yearValue) => (
                  <option key={yearValue} value={yearValue}>
                    {yearValue}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="select-chevron" />
            </div>
          </div>

          <div className="filter-group">
            <label htmlFor="tx-filter-type">Type</label>
            <div className="custom-select-wrapper">
              <select
                id="tx-filter-type"
                value={selectedType}
                onChange={(event) => {
                  setSelectedType(event.target.value);
                  setSelectedCategory("");
                }}
              >
                <option value="">All Types</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
              </select>
              <ChevronDown size={15} className="select-chevron" />
            </div>
          </div>

          <div className="filter-group">
            <label htmlFor="tx-filter-category">Category</label>
            <div className="custom-select-wrapper">
              <select
                id="tx-filter-category"
                value={selectedCategory}
                onChange={(event) => {
                  setSelectedCategory(event.target.value);
                }}
              >
                <option value="">All Categories</option>
                {filterDropdownCategories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="select-chevron" />
            </div>
          </div>

          <div className="filter-group date-filter-group">
            <label htmlFor="tx-filter-date">
              Specific Date <span className="optional-badge">Optional</span>
            </label>
            <div className="date-input-wrapper">
              <CalendarDays size={16} />
              <input
                id="tx-filter-date"
                type="date"
                value={selectedDate}
                min={monthStartDate}
                max={monthEndDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            </div>
          </div>

          {(selectedDate || selectedCategory) && (
            <div className="filter-clear-actions">
              {selectedDate && (
                <button
                  type="button"
                  className="clear-date-button"
                  onClick={clearDateFilter}
                >
                  <X size={14} />
                  <span>Clear Date</span>
                </button>
              )}
              {selectedCategory && (
                <button
                  type="button"
                  className="clear-date-button"
                  onClick={clearCategoryFilter}
                >
                  <X size={14} />
                  <span>Clear Category</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="active-filter">
          <Filter size={14} />
          <span>Showing:</span>
          <strong>{getFormattedSelectedDate()}</strong>
          {selectedCategoryName && (
            <>
              <span>·</span>
              <strong>{selectedCategoryName}</strong>
            </>
          )}
          {selectedType && (
            <>
              <span>·</span>
              <strong>
                {selectedType === "expense" ? "Expenses" : "Income"}
              </strong>
            </>
          )}
        </div>
      </section>

      {/* TRANSACTION TABLE */}
      <section className="transactions-list-card">
        {sortedTransactions.length === 0 ? (
          <div className="transactions-empty">
            <div className="empty-state-icon">
              <Receipt size={24} />
            </div>
            <p>
              No transactions found for{" "}
              <strong>{getFormattedSelectedDate()}</strong>
              {selectedCategoryName ? ` in ${selectedCategoryName}` : ""}.
            </p>
            <button
              type="button"
              onClick={handleAddTransaction}
              className="btn-primary"
            >
              <Plus size={16} />
              <span>Add Transaction</span>
            </button>
          </div>
        ) : (
          <div className="transactions-table-wrapper">
            <table className="transactions-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Method</th>
                  <th className="col-amount">Amount</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedTransactions.map((transaction) => {
                  const transactionDate = new Date(transaction.date);
                  const formattedDate = transactionDate.toLocaleDateString(
                    "en-IN",
                    {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    },
                  );

                  return (
                    <tr key={transaction._id}>
                      <td className="col-date mono-amount">{formattedDate}</td>

                      <td className="col-title">
                        <span className="tx-title">{transaction.title}</span>
                        {transaction.note && (
                          <span className="tx-note">{transaction.note}</span>
                        )}
                      </td>

                      <td className="col-category">
                        <span className="category-pill">
                          {transaction.category?.name || "Uncategorized"}
                        </span>
                      </td>

                      <td className="col-method">
                        {transaction.paymentMethod || "—"}
                      </td>

                      <td className="col-amount">
                        <span
                          className={`mono-amount ${
                            transaction.type === "income"
                              ? "income-amount"
                              : "expense-amount"
                          }`}
                        >
                          {transaction.type === "income" ? "+" : "-"}₹
                          {Number(transaction.amount).toLocaleString("en-IN")}
                        </span>
                      </td>

                      <td className="col-actions">
                        <div className="transaction-actions">
                          <button
                            type="button"
                            title="Edit transaction"
                            aria-label={`Edit ${transaction.title}`}
                            onClick={() => handleEditTransaction(transaction)}
                            className="action-btn edit-btn"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            title="Delete transaction"
                            aria-label={`Delete ${transaction.title}`}
                            onClick={() =>
                              handleDeleteTransaction(transaction)
                            }
                            className="action-btn delete-btn"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ADD / EDIT TRANSACTION FORM */}
      {showForm && (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div className="transaction-form" role="dialog" aria-modal="true">
            <button
              type="button"
              className="modal-close"
              aria-label="Close modal"
              onClick={closeForm}
              disabled={submitting}
            >
              <X size={18} />
            </button>

            <div className="transaction-form-header">
              <span className="form-label">
                {editingTransaction ? "UPDATE ENTRY" : "NEW ENTRY"}
              </span>
              <h2>
                {editingTransaction ? "Edit Transaction" : "Add Transaction"}
              </h2>
              <p>
                {editingTransaction
                  ? "Update the details of this ledger entry."
                  : "Record an expense or income entry."}
              </p>
            </div>

            {formError && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="modal-form-body">
              <div className="form-group">
                <label>Transaction Type</label>
                <div className="type-toggle">
                  <button
                    type="button"
                    className={formData.type === "expense" ? "active" : ""}
                    onClick={() => {
                      setFormData((previousData) => ({
                        ...previousData,
                        type: "expense",
                        category: "",
                      }));
                    }}
                  >
                    Expense
                  </button>

                  <button
                    type="button"
                    className={formData.type === "income" ? "active" : ""}
                    onClick={() => {
                      setFormData((previousData) => ({
                        ...previousData,
                        type: "income",
                        category: "",
                      }));
                    }}
                  >
                    Income
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="tx-title">Title</label>
                <input
                  id="tx-title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Grocery shopping"
                  className="form-input"
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="tx-amount">Amount</label>
                  <div className="amount-input-wrapper">
                    <span className="currency-symbol">₹</span>
                    <input
                      id="tx-amount"
                      type="number"
                      name="amount"
                      value={formData.amount}
                      onChange={handleChange}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="form-input amount-input mono-amount"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="tx-date">Transaction Date</label>
                  <input
                    id="tx-date"
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="form-input"
                  />
                  <small>Leave empty to use today&apos;s date.</small>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="tx-category">Category</label>
                  <div className="custom-select-wrapper">
                    <select
                      id="tx-category"
                      name="category"
                      value={formData.category}
                      onChange={(event) => {
                        const value = event.target.value;

                        if (value === "other") {
                          handleAddCategory();
                          return;
                        }

                        setFormData((previousData) => ({
                          ...previousData,
                          category: value,
                        }));
                      }}
                    >
                      <option value="">Select category</option>
                      {filteredCategories.map((category) => (
                        <option key={category._id} value={category._id}>
                          {category.name}
                        </option>
                      ))}
                      <option value="other">+ Add new category</option>
                    </select>
                    <ChevronDown size={15} className="select-chevron" />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="tx-method">Payment Method</label>
                  <div className="custom-select-wrapper">
                    <select
                      id="tx-method"
                      name="paymentMethod"
                      value={formData.paymentMethod}
                      onChange={handleChange}
                    >
                      <option value="">Select payment method</option>
                      <option value="Cash">Cash</option>
                      <option value="Debit Card">Debit Card</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                    <ChevronDown size={15} className="select-chevron" />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="tx-note">
                  Note <span className="optional-text">(Optional)</span>
                </label>
                <textarea
                  id="tx-note"
                  name="note"
                  value={formData.note}
                  onChange={handleChange}
                  placeholder="Add context about this transaction..."
                  rows="3"
                  className="form-textarea"
                />
              </div>

              <div className="transaction-form-actions">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="btn-secondary"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary"
                >
                  {submitting
                    ? editingTransaction
                      ? "Updating..."
                      : "Adding..."
                    : editingTransaction
                      ? "Update Transaction"
                      : "Add Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

            {deleteError && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="delete-modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  if (deleting) return;
                  setShowDeleteModal(false);
                  setTransactionToDelete(null);
                  setDeleteError("");
                }}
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

export default Transactions;
