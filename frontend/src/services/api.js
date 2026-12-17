export const BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export const API_URL = `${BASE_URL}/api`;

const SLOW_API_THRESHOLD_MS = 3000;
const slowRequests = new Set();
const slowListeners = new Set();

function notifySlowListeners() {
  const isSlow = slowRequests.size > 0;
  slowListeners.forEach((listener) => listener(isSlow));
}

export function subscribeSlowApi(listener) {
  slowListeners.add(listener);
  listener(slowRequests.size > 0);
  return () => {
    slowListeners.delete(listener);
  };
}

export async function trackSlowRequest(task) {
  const id = Symbol("apiRequest");
  const timer = setTimeout(() => {
    slowRequests.add(id);
    notifySlowListeners();
  }, SLOW_API_THRESHOLD_MS);

  try {
    return await task();
  } finally {
    clearTimeout(timer);
    if (slowRequests.delete(id)) {
      notifySlowListeners();
    }
  }
}

export async function checkHealth(signal) {
  const res = await fetch(`${BASE_URL}/health`, {
    method: "GET",
    cache: "no-store",
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

export async function apiRequest(endpoint, options = {}) {
  return trackSlowRequest(async () => {
    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token && {
          Authorization: `Bearer ${token}`,
        }),
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  });
}
