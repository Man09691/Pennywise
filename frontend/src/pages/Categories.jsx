import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/api.js";

import {
  Pencil,
  Trash2,
  Plus,
  Tag,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  Layers,
  X,
  AlertCircle,
  PieChart as PieChartIcon,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

const PIE_COLORS = [
  "var(--chart-emerald-1)",
  "var(--chart-amber-1)",
  "var(--chart-grey-1)",
  "var(--chart-emerald-3)",
  "var(--chart-amber-2)",
  "var(--chart-grey-2)",
  "var(--chart-red-1)",
  "var(--chart-emerald-2)",
];

function Categories() {
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formError, setFormError] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    type: "expense",
  });

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [chartType, setChartType] = useState("expense");

  const navigate = useNavigate();
  const location = useLocation();

  const fromTransaction = location.state?.from === "transaction";
  const transactionFormData = location.state?.transactionFormData || null;

  const fromBankImport = location.state?.from === "bank-import";
  const bankImportRowId = location.state?.rowId || null;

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

  const availableYears = [];
  for (let year = now.getFullYear(); year >= now.getFullYear() - 5; year--) {
    availableYears.push(year);
  }

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiRequest("/categories"),
    staleTime: 5 * 60 * 1000,
  });

  const transactionsQuery = useQuery({
    queryKey: [
      "transactions",
      selectedMonth,
      selectedYear,
      chartType,
      "",
      "",
    ],
    queryFn: () =>
      apiRequest("/transactions", {
        cache: "no-store",
      }),
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData,
  });

  const categories = useMemo(
    () => categoriesQuery.data?.categories || [],
    [categoriesQuery.data],
  );
  const transactions = useMemo(
    () => transactionsQuery.data?.transactions || [],
    [transactionsQuery.data],
  );
  const loading = categoriesQuery.isLoading || transactionsQuery.isLoading;
  const queryError = categoriesQuery.isError
    ? categoriesQuery.error?.message || "Failed to load categories."
    : "";

  const saveCategoryMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? apiRequest(`/categories/${id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          })
        : apiRequest("/categories", {
            method: "POST",
            body: JSON.stringify(payload),
          }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      if (!variables.id && fromTransaction) {
        returnToTransaction(data.category._id);
        return;
      }

      if (!variables.id && fromBankImport) {
        returnToBankImport(data.category._id);
        return;
      }

      setShowForm(false);
      setEditingCategory(null);
      setFormData({ name: "", type: "expense" });
      setFormError("");
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (categoryId) =>
      apiRequest(`/categories/${categoryId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setShowDeleteModal(false);
      setDeletingCategory(null);
      setDeleteError("");
    },
    onError: (err) => {
      setDeleteError(err.message);
    },
  });

  const submitting = saveCategoryMutation.isPending;
  const deleting = deleteCategoryMutation.isPending;

  useEffect(() => {
    if (!fromTransaction && !fromBankImport) {
      return;
    }

    setEditingCategory(null);
    setFormData({
      name: "",
      type: transactionFormData?.type || "expense",
    });

    setFormError("");
    setShowForm(true);
  }, [fromTransaction, fromBankImport, transactionFormData?.type]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories],
  );

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === "income"),
    [categories],
  );

  const customCategories = useMemo(
    () => categories.filter((c) => !c.isDefault),
    [categories],
  );

  const pieChartData = useMemo(() => {
    const filtered = transactions.filter((t) => {
      if (!t.date) return false;
      const d = new Date(t.date);
      if (Number.isNaN(d.getTime())) return false;

      return (
        d.getFullYear() === selectedYear &&
        d.getMonth() + 1 === selectedMonth &&
        t.type === chartType
      );
    });

    const map = {};

    filtered.forEach((t) => {
      const catName = t.category?.name || "Unknown";
      const catId = t.category?._id || "unknown";

      if (!map[catId]) {
        map[catId] = {
          name: catName,
          value: 0,
        };
      }

      map[catId].value += Number(t.amount || 0);
    });

    return Object.values(map)
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [transactions, selectedMonth, selectedYear, chartType]);

  const totalPieValue = useMemo(
    () => pieChartData.reduce((sum, d) => sum + d.value, 0),
    [pieChartData],
  );

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleAddCategory() {
    setFormError("");
    setEditingCategory(null);
    setFormData({
      name: "",
      type: "expense",
    });
    setShowForm(true);
  }

  function returnToTransaction(categoryId = null) {
    navigate("/transactions", {
      state: {
        transactionFormData: {
          ...(transactionFormData || {}),
          ...(categoryId ? { category: categoryId } : {}),
        },
      },
    });
  }

  function returnToBankImport(categoryId = null) {
    navigate("/transactions/import", {
      state: {
        from: "bank-import",
        newCategoryId: categoryId || null,
        rowId: bankImportRowId || null,
      },
    });
  }

  function closeForm() {
    if (fromTransaction && !editingCategory) {
      returnToTransaction();
      return;
    }

    if (fromBankImport && !editingCategory) {
      returnToBankImport();
      return;
    }

    setShowForm(false);
    setEditingCategory(null);
    setFormError("");
    setFormData({
      name: "",
      type: "expense",
    });
  }

  function handleEditCategory(category) {
    setFormError("");
    setEditingCategory(category);
    setFormData({
      name: category.name,
      type: category.type,
    });
    setShowForm(true);
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setFormError("");
    const categoryName = formData.name.trim();

    if (!categoryName) {
      setFormError("Category name is required.");
      return;
    }

    saveCategoryMutation.mutate({
      id: editingCategory?._id || null,
      payload: {
        name: categoryName,
        type: formData.type,
      },
    });
  }

  function handleDeleteClick(category) {
    setDeleteError("");
    setDeletingCategory(category);
    setShowDeleteModal(true);
  }

  function closeDeleteModal() {
    if (deleting) {
      return;
    }

    setShowDeleteModal(false);
    setDeletingCategory(null);
    setDeleteError("");
  }

  function handleDeleteCategory() {
    if (!deletingCategory || deleting) {
      return;
    }

    setDeleteError("");
    deleteCategoryMutation.mutate(deletingCategory._id);
  }

  function CustomPieTooltip({ active, payload }) {
    if (!active || !payload || payload.length === 0) {
      return null;
    }

    const data = payload[0];
    const percentage =
      totalPieValue > 0
        ? ((data.value / totalPieValue) * 100).toFixed(1)
        : "0";

    return (
      <div className="cat-pie-tooltip">
        <p className="cat-pie-tooltip-name">{data.name}</p>
        <p className="cat-pie-tooltip-value mono-amount">
          ₹{Number(data.value).toLocaleString("en-IN")}
        </p>
        <p className="cat-pie-tooltip-percent mono-amount">{percentage}%</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="categories-page categories-page-loading">
        <div className="categories-header">
          <div className="cat-header-skeleton-content">
            <div className="skeleton-text cat-skeleton-label" />
            <div className="skeleton-text cat-skeleton-title" />
            <div className="skeleton-text cat-skeleton-description" />
          </div>
          <div className="cat-skeleton-add-button" />
        </div>

        <div className="categories-summary-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="cat-summary-card cat-summary-skeleton"
            >
              <div className="cat-summary-skeleton-icon" />
              <div className="cat-summary-skeleton-content">
                <div className="skeleton-text cat-summary-skeleton-label" />
                <div className="skeleton-text cat-summary-skeleton-value" />
              </div>
            </div>
          ))}
        </div>

        <section className="cat-chart-section cat-chart-skeleton">
          <div className="cat-chart-skeleton-circle" />
        </section>

        <div className="categories-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="category-card category-card-skeleton"
            >
              <div className="cat-card-skeleton-header">
                <div className="cat-card-skeleton-icon" />
                <div>
                  <div className="skeleton-text cat-card-skeleton-name" />
                  <div className="skeleton-text cat-card-skeleton-type" />
                </div>
              </div>
              <div className="cat-card-skeleton-badge" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="categories-page">
      <div className="categories-header">
        <div>
          <span className="categories-label">ORGANIZATION</span>
          <h1>Categories</h1>
          <p>Organize your expense and income categories.</p>
        </div>

        <button
          type="button"
          className="btn-primary categories-add-button"
          onClick={handleAddCategory}
        >
          <Plus size={16} />
          <span>Add Category</span>
        </button>
      </div>

      {queryError && !showForm && !showDeleteModal && (
        <div className="form-error" role="alert">
          <AlertCircle size={16} />
          <span>{queryError}</span>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="categories-summary-grid">
        <div className="cat-summary-card cat-summary-expense">
          <div className="cat-summary-icon">
            <ArrowDownRight size={18} />
          </div>
          <div>
            <span>Expense Categories</span>
            <h2 className="mono-amount">{expenseCategories.length}</h2>
          </div>
        </div>

        <div className="cat-summary-card cat-summary-income">
          <div className="cat-summary-icon">
            <ArrowUpRight size={18} />
          </div>
          <div>
            <span>Income Categories</span>
            <h2 className="mono-amount">{incomeCategories.length}</h2>
          </div>
        </div>

        <div className="cat-summary-card cat-summary-custom">
          <div className="cat-summary-icon">
            <Layers size={18} />
          </div>
          <div>
            <span>Custom Categories</span>
            <h2 className="mono-amount">{customCategories.length}</h2>
          </div>
        </div>
      </div>

      {/* PIE CHART SECTION */}
      <section className="cat-chart-section">
        <div className="cat-chart-header">
          <div>
            <span className="statistics-small-title">BREAKDOWN</span>
            <h2>
              {monthNames[selectedMonth - 1]} {selectedYear}
            </h2>
            <p>Category-wise {chartType} distribution.</p>
          </div>

          <div className="cat-chart-filters">
            <label className="month-selector">
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
              >
                {monthNames.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>

            <label className="month-selector">
              <select
                aria-label="Select year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
        </div>

        <div className="transaction-toggle">
          <button
            type="button"
            className={chartType === "expense" ? "active" : ""}
            onClick={() => setChartType("expense")}
          >
            Expenses
          </button>
          <button
            type="button"
            className={chartType === "income" ? "active" : ""}
            onClick={() => setChartType("income")}
          >
            Income
          </button>
        </div>

        {pieChartData.length === 0 ? (
          <div className="cat-chart-empty">
            <div className="empty-state-icon">
              <PieChartIcon size={24} />
            </div>
            <p>
              No {chartType} transactions found for{" "}
              {monthNames[selectedMonth - 1]}.
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate("/transactions?add=true")}
            >
              <Plus size={16} />
              <span>Add Transaction</span>
            </button>
          </div>
        ) : (
          <div className="cat-pie-container">
            <div className="cat-pie-chart">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={68}
                    outerRadius={112}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                    animationBegin={0}
                    animationDuration={600}
                  >
                    {pieChartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomPieTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              <div className="cat-pie-center">
                <span className="cat-pie-center-label">Total</span>
                <span className="cat-pie-center-value mono-amount">
                  ₹{totalPieValue.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="cat-pie-legend">
              {pieChartData.map((item, index) => {
                const percent =
                  totalPieValue > 0
                    ? ((item.value / totalPieValue) * 100).toFixed(1)
                    : "0";

                return (
                  <div key={item.name} className="cat-pie-legend-item">
                    <span
                      className="cat-pie-legend-dot"
                      style={{
                        backgroundColor: PIE_COLORS[index % PIE_COLORS.length],
                      }}
                    />
                    <span className="cat-pie-legend-name">{item.name}</span>
                    <span className="cat-pie-legend-value mono-amount">
                      ₹{item.value.toLocaleString("en-IN")}
                    </span>
                    <span className="cat-pie-legend-percent mono-amount">
                      {percent}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* CATEGORY LIST */}
      <section className="cat-list-section">
        <div className="cat-list-heading">
          <span className="statistics-small-title">ALL CATEGORIES</span>
          <h2>Your Categories</h2>
          <p>{categories.length} categories total.</p>
        </div>

        <div className="categories-grid">
          {categories.map((category) => (
            <div className="category-card" key={category._id}>
              <div className="category-card-top">
                <div
                  className={
                    category.type === "expense"
                      ? "category-card-icon expense-cat-icon"
                      : "category-card-icon income-cat-icon"
                  }
                >
                  <Tag size={17} />
                </div>

                <div className="category-card-info">
                  <h3>{category.name}</h3>
                  <span
                    className={
                      category.type === "expense"
                        ? "category-type-badge expense-badge"
                        : "category-type-badge income-badge"
                    }
                  >
                    {category.type === "expense" ? "Expense" : "Income"}
                  </span>
                </div>
              </div>

              <div className="category-card-bottom">
                {category.isDefault ? (
                  <span className="category-default-badge">Default</span>
                ) : (
                  <span className="category-custom-badge">Custom</span>
                )}

                {!category.isDefault && (
                  <div className="category-card-actions">
                    <button
                      type="button"
                      title="Edit category"
                      aria-label={`Edit ${category.name}`}
                      className="action-btn edit-btn"
                      onClick={() => handleEditCategory(category)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      title="Delete category"
                      aria-label={`Delete ${category.name}`}
                      className="action-btn delete-btn"
                      onClick={() => handleDeleteClick(category)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ADD / EDIT CATEGORY MODAL */}
      {showForm && (
        <div className="modal-overlay">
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
                {editingCategory ? "EDIT CATEGORY" : "NEW CATEGORY"}
              </span>
              <h2>{editingCategory ? "Edit Category" : "Add Category"}</h2>
              <p>
                {editingCategory
                  ? "Update this category's details."
                  : "Create a new category for your transactions."}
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
                <label htmlFor="cat-name">Category Name</label>
                <input
                  id="cat-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter category name"
                  autoFocus
                  disabled={submitting}
                />
              </div>

              <div className="form-group">
                <label htmlFor="cat-type">Type</label>
                <div className="custom-select-wrapper">
                  <select
                    id="cat-type"
                    name="type"
                    value={formData.type}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>
              </div>

              <div className="transaction-form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeForm}
                  disabled={submitting}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? editingCategory
                      ? "Updating..."
                      : "Adding..."
                    : editingCategory
                      ? "Update Category"
                      : "Add Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {showDeleteModal && deletingCategory && (
        <div className="delete-modal-overlay">
          <div className="delete-modal">
            <div className="delete-modal-icon">
              <Trash2 size={22} />
            </div>

            {deleteError ? (
              <>
                <h2>Cannot Delete Category</h2>
                <div className="form-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{deleteError}</span>
                </div>
                <div className="delete-modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={closeDeleteModal}
                    disabled={deleting}
                  >
                    Close
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Delete Category?</h2>
                <p>
                  Are you sure you want to delete{" "}
                  <strong>&quot;{deletingCategory.name}&quot;</strong>?
                </p>
                <p className="delete-modal-warning">
                  If this category is used by transactions, deletion will be
                  prevented.
                </p>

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
                    onClick={handleDeleteCategory}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Categories;
