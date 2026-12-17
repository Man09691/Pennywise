import { API_URL, trackSlowRequest } from "./api";

export async function getTransactions(token) {
    return trackSlowRequest(async () => {
        const response = await fetch(`${API_URL}/transactions`,{
            method: "GET",
            headers: {
                authorization: `Bearer ${token}`,
            },
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Failed to fetch transactions"
            );
        }
        return data;
    });
}