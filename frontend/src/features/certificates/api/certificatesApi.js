import { apiClient } from "@/lib/apiClient";

/** `GET /certificates/verify/:code` (public, no session) answers `data.certificate`; null when the response has none. */
export async function verifyCertificate(code, { signal } = {}) {
    const { data } = await apiClient.get(
        `/certificates/verify/${encodeURIComponent(code)}`,
        { signal }
    );
    const certificate = data?.certificate;
    return certificate && typeof certificate === "object" ? certificate : null;
}

/** `GET /certificates/me` answers `data.certificates`, newest first; an empty list when absent. */
export async function listMyCertificates({ signal } = {}) {
    const { data } = await apiClient.get("/certificates/me", { signal });
    return Array.isArray(data?.certificates) ? data.certificates : [];
}
