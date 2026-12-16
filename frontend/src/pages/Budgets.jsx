import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Pencil,
  Trash2,
  Plus,
  X,
  WalletCards,
  ChevronDown,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "../services/api.js";
import {
  extractBudgetFields,
  getBudgetAlert,
  isBudgetAlertEnabled,
} from "../utils/budgetAlert.js";

function Budget() {
  const today = new Date();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);

  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [formError, setFormError] = useState("");

  const [formData, setFormData] = useState({
    category: "",
    amount: "",
    month: currentMonth,
    year: currentYear,
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const months = [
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

  const years = [];
  for (let i = currentYear - 5; i <= currentYear + 5; i++) {
    years.push(i);
  }

  const budgetsQuery = useQuery({
    queryKey: ["budgets", month, year],
    queryFn: () => apiRequest(`/budgets/summary?month=${month}&year=${year}`),
    staleTime: 60 * 1000,
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () =>
      apiRequest("/categories", {
        cache: "no-store",
      }),
    staleTime: 5 * 60 * 1000,
  });

  const rawSummary = budgetsQuery.data?.summary;
  const summary = Array.isArray(rawSummary) ? rawSummary.filter(Boolean) : [];
  const categories = useMemo(
    () =>
      (Array.isArray(categoriesQuery.data?.categories)
        ? categoriesQuery.data.categories
        : []
      ).filter((category) => category?.type === "expense"),
    [categoriesQuery.data],
  );
  const loading = budgetsQuery.isLoading || categoriesQuery.isLoading;
  const alertEnabled = isBudgetAlertEnabled();
  const queryError =
    (budgetsQuery.isError &&
      (budgetsQuery.error?.message || "Failed to load budgets.")) ||
    (categoriesQuery.isError &&
      (categoriesQuery.error?.message || "Failed to load categories.")) ||
    "";

  const saveBudgetMutation = useMutation({
    mutationFn: ({ id, body }) =>
      id
        ? apiRequest(`/budgets/${id}`, {
            method: "PUT",
            body: JSON.stringify(body),
          })
        : apiRequest("/budgets", {
            method: "POST",
            body: JSON.stringify(body),
          }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      setShowForm(false);
      setEditingBudget(null);

      setMonth(variables.body.month);
      setYear(variables.body.year);

      setFormData({
        category: "",
        amount: "",
        month: variables.body.month,
        year: variables.body.year,
      });

      setFormError("");
    },
    onError: (err) => {
      setFormError(err.message || "Failed to save budget.");
    },
  });

  const deleteBudgetMutation = useMutation({
    mutationFn: (budgetId) =>
      apiRequest(`/budgets/${budgetId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      setShowDeleteModal(false);
      setDeletingBudget(null);
      setDeleteError("");
    },
    onError: (err) => {
      setDeleteError(err.message || "Failed to delete budget.");
    },
  });

  const submitting = saveBudgetMutation.isPending;
  const deleting = deleteBudgetMutation.isPending;

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  function handleBudgetClick(budget) {
    const fields = extractBudgetFields(budget);
    const categoryId = fields?.categoryId;
    if (!categoryId) {
      return;
    }

    navigate(
      `/transactions?month=${month}&year=${year}&category=${categoryId}&type=expense`,
    );
  }

  function handleAddBudget() {
    if (submitting) {
      return;
    }

    setFormError("");
    setEditingBudget(null);

    setFormData({
      category: "",
      amount: "",
      month: month,
      year: year,
    });

    setShowForm(true);
  }

  function handleEditBudget(budget) {
    const fields = extractBudgetFields(budget);
    setFormError("");
    setEditingBudget(budget);

    setFormData({
      category: fields?.categoryId || "",
      amount:
        budget?.budgetAmount ?? budget?.limit ?? budget?.amount ?? "",
      month: month,
      year: year,
    });

    setShowForm(true);
  }

  function closeForm() {
    if (submitting) {
      return;
    }

    setShowForm(false);
    setEditingBudget(null);
    setFormError("");

    setFormData({
      category: "",
      amount: "",
      month: month,
      year: year,
    });
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setFormError("");

    if (!formData.category) {
      setFormError("Please select a category.");
      return;
    }

    if (!formData.amount || Number(formData.amount) <= 0) {
      setFormError("Budget amount must be greater than 0.");
      return;
    }

    const budgetMonth = Number(formData.month);

    if (
      !Number.isInteger(budgetMonth) ||
      budgetMonth < 1 ||
      budgetMonth > 12
    ) {
      setFormError("Please select a valid month.");
      return;
    }

    const budgetYear = Number(formData.year);

    if (
      !Number.isInteger(budgetYear) ||
      budgetYear < currentYear - 5 ||
      budgetYear > currentYear + 5
    ) {
      setFormError("Please select a valid year.");
      return;
    }

    const body = {
      category: formData.category,
      amount: Number(formData.amount),
      month: budgetMonth,
      year: budgetYear,
    };

    saveBudgetMutation.mutate({
      id: editingBudget?.budgetId || editingBudget?._id || null,
      body,
    });
  }

  function handleDeleteClick(budget) {
    setDeleteError("");
    setDeletingBudget(budget);
    setShowDeleteModal(true);
  }

  function closeDeleteModal() {
    if (deleting) {
      return;
    }

    setShowDeleteModal(false);
    setDeletingBudget(null);
    setDeleteError("");
  }

  function handleDeleteBudget() {
    const budgetId = deletingBudget?.budgetId || deletingBudget?._id;
    if (!budgetId || deleting) {
      return;
    }

    setDeleteError("");
    deleteBudgetMutation.mutate(budgetId);
  }

  if (loading) {
    return (
      <div className="budget-page budget-page-loading">
        <div className="budget-header">
          <div className="budget-header-content-skeleton">
            <div className="skeleton-text skeleton-label" />
            <div className="skeleton-text skeleton-budget-title" />
            <div className="skeleton-text skeleton-budget-description" />
          </div>
          <div className="skeleton-budget-button" />
        </div>

        <div className="budget-period">
          <div className="form-group">
            <div className="skeleton-text skeleton-form-label" />
            <div className="skeleton-select-budget" />
          </div>
          <div className="form-group">
            <div className="skeleton-text skeleton-form-label" />
            <div className="skeleton-select-budget" />
          </div>
        </div>

        <div className="budget-current-period">
          <div className="skeleton-text skeleton-current-period" />
        </div>

        <div className="budget-list budget-list-loading">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="budget-card budget-card-skeleton" key={index}>
              <div className="budget-card-header">
                <div className="budget-card-title-skeleton">
                  <div className="skeleton-text skeleton-category-name" />
                  <div className="skeleton-text skeleton-category-period" />
                </div>
                <div className="budget-actions">
                  <div className="skeleton-icon-button" />
                  <div className="skeleton-icon-button" />
                </div>
              </div>

              <div className="budget-amounts">
                <div className="budget-amount-skeleton">
                  <div className="skeleton-text skeleton-amount-label" />
                  <div className="skeleton-text skeleton-amount-value" />
                </div>
                <div className="budget-amount-skeleton">
                  <div className="skeleton-text skeleton-amount-label" />
                  <div className="skeleton-text skeleton-amount-value" />
                </div>
                <div className="budget-amount-skeleton">
                  <div className="skeleton-text skeleton-amount-label" />
                  <div className="skeleton-text skeleton-amount-value" />
                </div>
              </div>

              <div className="budget-progress">
                <div className="budget-progress-header">
                  <div className="skeleton-text skeleton-progress-label" />
                  <div className="skeleton-text skeleton-progress-percentage" />
                </div>
                <div className="budget-progress-track skeleton-progress-track">
                  <div className="skeleton-progress-fill" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const budgetedCategoryIds = summary
    .map((budget) => extractBudgetFields(budget)?.categoryId)
    .filter(Boolean);

  const editingCategoryId = extractBudgetFields(editingBudget)?.categoryId;

  const availableCategories = categories.filter((category) => {
    if (editingBudget) {
      return category._id === editingCategoryId;
    }
    return !budgetedCategoryIds.includes(category._id);
  });

  return (
    <div className="budget-page">
      <div className="budget-header">
        <div>
          <span className="form-label">FINANCIAL PLANNING</span>
          <h1>Budgets</h1>
          <p>Set monthly spending caps by category and monitor progress.</p>
        </div>

        <button
          type="button"
          className="btn-primary add-budget-button"
          onClick={handleAddBudget}
          disabled={submitting}
        >
          <Plus size={16} />
          <span>Add Budget</span>
        </button>
      </div>

      <div className="budget-period">
        <div className="form-group">
          <label htmlFor="budget-filter-month">Month</label>
          <div className="custom-select-wrapper">
            <select
              id="budget-filter-month"
              value={month}
              onChange={(event) => setMonth(Number(event.target.value))}
            >
              {months.map((monthName, index) => (
                <option key={monthName} value={index + 1}>
                  {monthName}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="select-chevron" />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="budget-filter-year">Year</label>
          <div className="custom-select-wrapper">
            <select
              id="budget-filter-year"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
            >
              {years.map((yearValue) => (
                <option key={yearValue} value={yearValue}>
                  {yearValue}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="select-chevron" />
          </div>
        </div>
      </div>

      <div className="budget-current-period">
        {months[month - 1]} {year}
      </div>

      {queryError && !showForm && !showDeleteModal && (
        <div className="form-error" role="alert">
          <AlertCircle size={16} />
          <span>{queryError}</span>
        </div>
      )}

      <div className="budget-list">
        {summary.length === 0 ? (
          <div className="budget-empty">
            <div className="empty-state-icon">
              <WalletCards size={24} />
            </div>
            <p>
              No budgets set for{" "}
              <strong>
                {months[month - 1]} {year}
              </strong>
              .
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleAddBudget}
            >
              <Plus size={16} />
              <span>Add Budget</span>
            </button>
          </div>
        ) : (
          summary.map((budget, index) => {
            const fields = extractBudgetFields(budget);
            if (!fields) {
              return null;
            }

            const budgetAmount = fields.limit;
            const spent = fields.spent;
            const remaining = Number.isFinite(Number(budget.remaining))
              ? Number(budget.remaining)
              : budgetAmount - spent;
            const alert = getBudgetAlert({
              categoryName: fields.categoryName,
              spent,
              limit: budgetAmount,
            });
            const progress = alert
              ? Math.min(Math.max(alert.barWidth || 0, 0), 100)
              : 0;
            const displayPercent = alert ? alert.percent : 0;
            const barState =
              alertEnabled && alert
                ? alert.color === "red"
                  ? "exceeded"
                  : alert.color === "amber"
                    ? "warning"
                    : "healthy"
                : "healthy";

            return (
              <div
                className="budget-card"
                key={budget.budgetId || budget._id || `${fields.id}-${index}`}
                onClick={() => handleBudgetClick(budget)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleBudgetClick(budget);
                  }
                }}
              >
                <div className="budget-card-header">
                  <div>
                    <h2>{fields.categoryName}</h2>
                    <p>
                      {months[month - 1]} {year}
                    </p>
                  </div>

                  <div className="budget-actions">
                    <button
                      type="button"
                      title="Edit budget"
                      aria-label={`Edit ${fields.categoryName} budget`}
                      className="action-btn edit-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleEditBudget(budget);
                      }}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      title="Delete budget"
                      aria-label={`Delete ${fields.categoryName} budget`}
                      className="action-btn delete-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDeleteClick(budget);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="budget-amounts">
                  <div>
                    <span>Budget</span>
                    <strong className="mono-amount">
                      ₹{budgetAmount.toLocaleString("en-IN")}
                    </strong>
                  </div>

                  <div>
                    <span>Spent</span>
                    <strong className="mono-amount">
                      ₹{spent.toLocaleString("en-IN")}
                    </strong>
                  </div>

                  <div>
                    <span>{remaining >= 0 ? "Remaining" : "Exceeded"}</span>
                    <strong
                      className={`mono-amount ${
                        remaining < 0 ? "expense-amount" : "income-amount"
                      }`}
                    >
                      ₹{Math.abs(remaining).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                <div className="budget-progress">
                  <div className="budget-progress-header">
                    <span>Utilization</span>
                    <span className="mono-amount">
                      {displayPercent}%
                    </span>
                  </div>

                  <div className="budget-progress-track">
                    <div
                      className={`budget-progress-bar ${barState}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <p className="budget-progress-caption mono-amount">
                    ₹{spent.toLocaleString("en-IN")} / ₹
                    {budgetAmount.toLocaleString("en-IN")} - {displayPercent}%
                  </p>
                </div>

                {alertEnabled && alert?.message && (
                  <p
                    className={`budget-warning ${
                      alert.color === "amber" ? "warning" : ""
                    }`}
                  >
                    {alert.message}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ADD / EDIT MODAL */}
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
                {editingBudget ? "UPDATE BUDGET" : "NEW BUDGET"}
              </span>
              <h2>{editingBudget ? "Edit Budget" : "Add Budget"}</h2>
              <p>
                {editingBudget
                  ? "Update your monthly spending limit."
                  : "Set a spending limit for an expense category."}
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
                <label htmlFor="budget-category">Category</label>
                <div className="custom-select-wrapper">
                  <select
                    id="budget-category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    disabled={!!editingBudget}
                  >
                    <option value="">Select category</option>
                    {availableCategories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>

                {!editingBudget && availableCategories.length === 0 && (
                  <small>
                    All expense categories already have a budget for{" "}
                    {months[Number(formData.month) - 1]} {formData.year}.
                  </small>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="budget-amount">Budget Amount</label>
                <div className="amount-input-wrapper">
                  <span className="currency-symbol">₹</span>
                  <input
                    id="budget-amount"
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    placeholder="Enter budget amount"
                    min="1"
                    step="0.01"
                    className="form-input amount-input mono-amount"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="budget-month">Budget Month</label>
                  <div className="custom-select-wrapper">
                    <select
                      id="budget-month"
                      name="month"
                      value={formData.month}
                      onChange={handleChange}
                      disabled={!!editingBudget}
                    >
                      {months.map((monthName, index) => (
                        <option key={monthName} value={index + 1}>
                          {monthName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} className="select-chevron" />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="budget-year">Budget Year</label>
                  <div className="custom-select-wrapper">
                    <select
                      id="budget-year"
                      name="year"
                      value={formData.year}
                      onChange={handleChange}
                      disabled={!!editingBudget}
                    >
                      {years.map((yearValue) => (
                        <option key={yearValue} value={yearValue}>
                          {yearValue}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} className="select-chevron" />
                  </div>
                </div>
              </div>

              <div className="budget-form-period">
                Budget period:{" "}
                <strong>
                  {months[Number(formData.month) - 1]} {formData.year}
                </strong>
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
                  disabled={
                    submitting ||
                    (!editingBudget && availableCategories.length === 0)
                  }
                  className="btn-primary"
                >
                  {submitting
                    ? editingBudget
                      ? "Updating..."
                      : "Adding..."
                    : editingBudget
                      ? "Update Budget"
                      : "Add Budget"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {showDeleteModal && deletingBudget && (
        <div
          className="delete-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDeleteModal();
            }
          }}
        >
          <div className="delete-modal">
            <div className="delete-modal-icon">
              <Trash2 size={22} />
            </div>

            <h2>Delete Budget?</h2>

            <p>
              Are you sure you want to delete the{" "}
              <strong>{deletingBudget.category?.name}</strong> budget?
            </p>

            <p className="delete-modal-warning">
              This will remove the budget for{" "}
              <strong>
                {months[month - 1]} {year}
              </strong>
              .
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
                onClick={closeDeleteModal}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="delete-confirm-button"
                onClick={handleDeleteBudget}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Budget"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Budget;
