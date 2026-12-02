import { apiClient } from "@/lib/apiClient";

/** Both calls answer `data.organisation` (id, name, code, version, settings); null when the response has none. */
const readOrganisation = (data) => {
    const organisation = data?.organisation;
    return organisation && typeof organisation === "object"
        ? organisation
        : null;
};

export async function getOrganisation({ signal } = {}) {
    const { data } = await apiClient.get("/admin/organisation", { signal });
    return readOrganisation(data);
}

/** `settings` is the partial change; `expectedVersion` is the version the admin was editing (a stale one is a 409). */
export async function saveOrganisationSettings(
    { settings, expectedVersion },
    { signal } = {}
) {
    const { data } = await apiClient.patch(
        "/admin/organisation/settings",
        { settings, expectedVersion },
        { signal }
    );
    return readOrganisation(data);
}
