const TIME_ZONE = "Asia/Kolkata";

function getLocalDateISO(date, timeZone = TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(dateISO, days) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function isValidDateISO(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function resolveDate(
  input,
  {
    referenceDate = new Date(),
    timeZone = TIME_ZONE,
  } = {}
) {
  const todayISO = getLocalDateISO(referenceDate, timeZone);
  const text = String(input ?? "").trim().toLowerCase();

  if (!text) {
    return {
      status: "defaulted",
      dateISO: todayISO,
      source: "today_default",
    };
  }

  const relativeDates = {
    today: 0,
    yesterday: -1,
    "day before yesterday": -2,
    tomorrow: 1,
    "day after tomorrow": 2,
  };

  if (Object.hasOwn(relativeDates, text)) {
    return {
      status: "resolved",
      dateISO: shiftDate(todayISO, relativeDates[text]),
      source: "relative",
    };
  }

  // YYYY-MM-DD
  if (isValidDateISO(text)) {
    return {
      status: "resolved",
      dateISO: text,
      source: "explicit",
    };
  }

  // D/M/YYYY, DD/MM/YYYY, D-M-YYYY, DD-MM-YYYY
  const numericMatch = text.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
  );

  if (numericMatch) {
    const [, first, second, year] = numericMatch;
    const day = Number(first);
    const month = Number(second);

    const dateISO = [
      year,
      String(month).padStart(2, "0"),
      String(day).padStart(2, "0"),
    ].join("-");

    if (isValidDateISO(dateISO)) {
      return {
        status: "resolved",
        dateISO,
        source: "explicit",
      };
    }
  }

  return {
    status: "unresolved",
    dateISO: null,
    source: "unknown",
    input: text,
  };
}