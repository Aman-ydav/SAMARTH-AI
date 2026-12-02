import { apiClient } from "@/lib/apiClient";

/* Notification preferences (`/me/notifications/preferences`). Both calls answer `data.preferences`. */

export const defaultPreferences = Object.freeze({
    inApp: true,
    email: true,
    mutedTypes: [],
});

/** Defensive read (FE-37): anything missing falls back to "on" so a bad response never hides a notification. */
export function readPreferences(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
        inApp: raw.inApp !== false,
        email: raw.email !== false,
        mutedTypes: Array.isArray(raw.mutedTypes)
            ? raw.mutedTypes.filter((type) => typeof type === "string")
            : [],
    };
}

export async function getPreferences({ signal } = {}) {
    const { data } = await apiClient.get("/me/notifications/preferences", {
        signal,
    });
    return readPreferences(data?.preferences);
}

export async function savePreferences(body, { signal } = {}) {
    const { data } = await apiClient.put(
        "/me/notifications/preferences",
        body,
        { signal }
    );
    return readPreferences(data?.preferences);
}
