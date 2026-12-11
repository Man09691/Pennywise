import { resolveDate } from "./dateResolver.js";
import { resolveType } from "./typeResolver.js";
import { resolveCategory } from "./categoryResolver.js";

export const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Bank Transfer",
  "Cheque",
  "ATM",
  "Other",
];

const REQUIRED_ORDER = [
  "amount",
  "type",
  "category",
  "paymentMethod",
];

function normalizePaymentMethod(value) {
  const input = String(value ?? "").trim().toLowerCase();

  return PAYMENT_METHODS.find(
    (method) => method.toLowerCase() === input
  ) ?? null;
}

export function validateDraft(
  draft = {},
  {
    categories = [],
    referenceDate = new Date(),
    timeZone = "Asia/Kolkata",
    maxAmount = 10_000_000,
    modelCategorySuggestion = null,
    typeHint = "",
  } = {}
) {
  const data = { ...draft };
  const errors = [];
  const missing = [];

  // Amount
  const amount =
    data.amount === "" || data.amount == null
      ? NaN
      : Number(data.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    if (data.amount == null || data.amount === "") {
      missing.push("amount");
    } else {
      errors.push({
        field: "amount",
        code: "INVALID_AMOUNT",
        message: "Amount must be a finite number greater than zero.",
      });
      missing.push("amount");
    }
  } else if (amount > maxAmount) {
    errors.push({
      field: "amount",
      code: "AMOUNT_LIMIT_EXCEEDED",
      message: `Amount must not exceed ${maxAmount}.`,
    });
    missing.push("amount");
  } else {
    data.amount = amount;
  }

  // Type: explicit draft value first, then infer from user text.
  let type = ["income", "expense"].includes(data.type)
    ? data.type
    : null;

  let typeSource = type ? "explicit" : null;

  if (!type) {
    const typeResult = resolveType(
      `${typeHint} ${data.title ?? ""}`
    );

    if (typeResult.status === "resolved") {
      type = typeResult.type;
      typeSource = typeResult.source;
    }
  }

  if (!type) {
    missing.push("type");
  } else {
    data.type = type;
  }

  // Category: only a confirmed exact/alias match is selected.
  const categoryResult = resolveCategory(data.category, {
    categories,
    type,
    modelSuggestion: modelCategorySuggestion,
  });

  if (
    categoryResult.status === "exact" ||
    categoryResult.status === "alias"
  ) {
    data.category = categoryResult.category.name;
  } else {
    missing.push("category");
  }

  // Payment method
  const paymentMethod = normalizePaymentMethod(data.paymentMethod);

  if (!paymentMethod) {
    missing.push("paymentMethod");
  } else {
    data.paymentMethod = paymentMethod;
  }

  // Missing date defaults to the local calendar date.
  const dateResult = resolveDate(data.dateText ?? data.date, {
    referenceDate,
    timeZone,
  });

  if (dateResult.status === "unresolved") {
    errors.push({
      field: "date",
      code: "UNRESOLVED_DATE",
      message: "The supplied date could not be resolved.",
    });
  } else {
    data.dateISO = dateResult.dateISO;
  }

  data.note = String(data.note ?? "").trim();

  // Use the category name as title only when no title was supplied.
  if (!String(data.title ?? "").trim() && data.category) {
    data.title = data.category;
  }

  return {
    valid: missing.length === 0 && errors.length === 0,
    data,
    missing: REQUIRED_ORDER.filter((field) =>
      missing.includes(field)
    ),
    errors,
    typeSource,
    categoryResolution: categoryResult,
    dateResolution: dateResult,
  };
}