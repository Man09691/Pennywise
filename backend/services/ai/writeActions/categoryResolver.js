const CATEGORY_ALIASES = {
  groceries: "Food",
  dining: "Food",
  restaurant: "Food",
  medicine: "Health",
  medical: "Health",
  utilities: "Bills",
  paycheck: "Income",
  salary: "Income",
};

function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

function isAvailable(category) {
  return category && category.isDeleted !== true;
}

function matchesType(category, type) {
  return !type || category.type === type;
}

export function resolveCategory(
  input,
  {
    categories = [],
    type = null,
    modelSuggestion = null,
  } = {}
) {
  const availableCategories = categories
    .filter(isAvailable)
    .filter((category) => matchesType(category, type));

  const name = normalize(input);

  const exact = availableCategories.find(
    (category) => normalize(category.name) === name
  );

  if (exact) {
    return {
      status: "exact",
      category: exact,
      availableCategories,
    };
  }

  const aliasTarget = CATEGORY_ALIASES[name];

  if (aliasTarget) {
    const aliasMatch = availableCategories.find(
      (category) =>
        normalize(category.name) === normalize(aliasTarget)
    );

    if (aliasMatch) {
      return {
        status: "alias",
        category: aliasMatch,
        alias: name,
        availableCategories,
      };
    }
  }

  // A model suggestion is never auto-selected.
  const suggestedName =
    typeof modelSuggestion === "string"
      ? modelSuggestion
      : modelSuggestion?.name;

  const suggestion = availableCategories.find(
    (category) =>
      suggestedName &&
      normalize(category.name) === normalize(suggestedName)
  );

  if (suggestion) {
    return {
      status: "suggested",
      category: suggestion,
      availableCategories,
    };
  }

  return {
    status: "not_found",
    category: null,
    availableCategories,
  };
}