export const BUDGET_ALERT_STORAGE_KEY = "pennywise_budget_alert";
const LEGACY_BUDGET_ALERT_STORAGE_KEY = "budgetAlert";

/**
 * Read whether Budget Alerts are enabled in Settings.
 * Defaults to true when not explicitly set to "off".
 */
export function isBudgetAlertEnabled() {
  try {
    const current = localStorage.getItem(BUDGET_ALERT_STORAGE_KEY);
    if (current !== null) {
      return current !== "off";
    }
    const legacy = localStorage.getItem(LEGACY_BUDGET_ALERT_STORAGE_KEY);
    if (legacy !== null) {
      return legacy !== "off";
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Persist the Budget Alert toggle state to localStorage.
 */
export function setBudgetAlertEnabled(enabled) {
  const value = enabled ? "on" : "off";
  try {
    localStorage.setItem(BUDGET_ALERT_STORAGE_KEY, value);
    localStorage.setItem(LEGACY_BUDGET_ALERT_STORAGE_KEY, value);
  } catch {
    // Ignore storage quota or access errors
  }
}

/**
 * Safely extract category name, spent, limit, and id from a budget summary item.
 */
export function extractBudgetFields(budget) {
  if (!budget || typeof budget !== "object") {
    return null;
  }

  const rawLimit = Number(
    budget.budgetAmount ?? budget.limit ?? budget.amount ?? 0,
  );
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 0;

  const rawSpent = Number(budget.spent ?? budget.totalSpent ?? 0);
  const spent = Number.isFinite(rawSpent) && rawSpent > 0 ? rawSpent : 0;

  const categoryObj =
    typeof budget.category === "object" && budget.category !== null
      ? budget.category
      : null;

  const categoryName =
    categoryObj?.name ??
    budget.categoryName ??
    (typeof budget.category === "string" ? budget.category : null) ??
    "Budget";

  const categoryId =
    categoryObj?._id ??
    (typeof budget.category === "string" ? budget.category : null) ??
    "";

  const id = String(budget.budgetId ?? budget._id ?? categoryId ?? categoryName);

  return {
    id,
    categoryId,
    categoryName,
    spent,
    limit,
  };
}

/**
 * Single source of truth for budget utilization & alert state.
 * Returns null if limit is not finite or <= 0.
 */
export function getBudgetAlert({ categoryName = "Budget", spent = 0, limit = 0 }) {
  const numericLimit = Number(limit);
  if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
    return null;
  }

  const rawSpent = Number(spent);
  const numericSpent = Number.isFinite(rawSpent) && rawSpent > 0 ? rawSpent : 0;

  const rawPercent = (numericSpent / numericLimit) * 100;
  const percent = Math.floor(rawPercent + 1e-9);
  const barWidth = Math.min(Math.max(rawPercent || 0, 0), 100);
  const name = categoryName || "Budget";

  if (rawPercent < 80) {
    return {
      status: "safe",
      color: "green",
      percent,
      rawPercent,
      barWidth,
      spent: numericSpent,
      limit: numericLimit,
      excess: 0,
      message: null,
    };
  }

  if (rawPercent < 100) {
    return {
      status: "warning",
      color: "amber",
      percent,
      rawPercent,
      barWidth,
      spent: numericSpent,
      limit: numericLimit,
      excess: 0,
      message: `${name} budget is ${percent}% used`,
    };
  }

  if (rawPercent <= 100) {
    return {
      status: "danger",
      color: "red",
      percent: 100,
      rawPercent,
      barWidth: 100,
      spent: numericSpent,
      limit: numericLimit,
      excess: 0,
      message: `${name} budget reached 100%`,
    };
  }

  const excess = Math.round((numericSpent - numericLimit) * 100) / 100;

  return {
    status: "over",
    color: "red",
    percent,
    rawPercent,
    barWidth: 100,
    spent: numericSpent,
    limit: numericLimit,
    excess,
    message: `${name} budget exceeded by ₹${excess.toLocaleString("en-IN")}`,
  };
}

/**
 * Build the single top banner payload for Dashboard from a month's budget summary list.
 * Returns null when no budget is >= 80%.
 */
export function getDashboardBudgetBanner(summaryList = []) {
  if (!Array.isArray(summaryList) || summaryList.length === 0) {
    return null;
  }

  const alerted = summaryList
    .map((budget) => {
      const fields = extractBudgetFields(budget);
      if (!fields) return null;
      const alert = getBudgetAlert({
        categoryName: fields.categoryName,
        spent: fields.spent,
        limit: fields.limit,
      });
      if (!alert || alert.status === "safe") return null;
      return { id: fields.id, alert };
    })
    .filter(Boolean);

  if (alerted.length === 0) {
    return null;
  }

  const items = alerted.map((entry) => ({
    id: entry.id,
    status: entry.alert.status,
  }));

  if (alerted.length === 1) {
    const { alert } = alerted[0];
    return {
      count: 1,
      status: alert.status,
      color: alert.color,
      message: alert.message,
      items,
    };
  }

  const allExceeded = alerted.every(
    (entry) =>
      entry.alert.status === "danger" || entry.alert.status === "over",
  );
  const hasRed = alerted.some((entry) => entry.alert.color === "red");

  return {
    count: alerted.length,
    status: hasRed ? "danger" : "warning",
    color: hasRed ? "red" : "amber",
    message: allExceeded
      ? `${alerted.length} budgets exceeded`
      : `${alerted.length} budgets are over 80%`,
    items,
  };
}

/**
 * Session storage helpers for dismissing Dashboard budget banners per month/year.
 */
export function getDismissedBannerStorageKey(month, year) {
  return `dismissed_budget_banner_${month}_${year}`;
}

export function readDismissedBudgetAlerts(month, year) {
  try {
    const raw = sessionStorage.getItem(
      getDismissedBannerStorageKey(month, year),
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeDismissedBudgetAlerts(month, year, items = []) {
  try {
    sessionStorage.setItem(
      getDismissedBannerStorageKey(month, year),
      JSON.stringify(items),
    );
  } catch {
    // Ignore storage quota or access errors
  }
}

export function isBannerDismissedForAlerts(banner, dismissedItems = []) {
  if (!banner || !Array.isArray(banner.items) || banner.items.length === 0) {
    return true;
  }
  if (!Array.isArray(dismissedItems) || dismissedItems.length === 0) {
    return false;
  }
  return banner.items.every((item) =>
    dismissedItems.some(
      (dismissed) =>
        dismissed &&
        dismissed.id === item.id &&
        dismissed.status === item.status,
    ),
  );
}
