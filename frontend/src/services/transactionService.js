import { API_URL } from "./api";

export async function getTransactions(token) {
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
}