export function createPendingAction(type, data) {
    return {
        type,
        data,
        status: "PENDING",
    };
}