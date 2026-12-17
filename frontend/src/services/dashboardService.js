import { API_URL, trackSlowRequest } from "./api";

export async function getDashboardSummary(token) {
    return trackSlowRequest(async () => {
        const response = await fetch(`${API_URL}/dashboard/summary`, {
            method: "GET",
            cache: "no-store",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to fetch dashboard summary");
        }

        return data;
    });
}