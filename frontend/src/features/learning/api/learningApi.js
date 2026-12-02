import { apiClient } from "@/lib/apiClient";

function cleanParams(params) {
    const clean = {};
    for (const [key, value] of Object.entries(params ?? {})) {
        if (value !== undefined && value !== null && value !== "") {
            clean[key] = value;
        }
    }
    return clean;
}

/** `GET /learning/me/recommendations` answers `data.recommendations`, best match first; an empty list when absent. */
export async function getRecommendations(targetRole, { signal } = {}) {
    const { data } = await apiClient.get("/learning/me/recommendations", {
        params: cleanParams({ targetRole }),
        signal,
    });
    return data?.recommendations ?? [];
}

/** `POST /learning/me/enrolments` is idempotent: enrolling twice returns the same enrolment. */
export async function enrolInCourse(courseId, { signal } = {}) {
    const { data } = await apiClient.post(
        "/learning/me/enrolments",
        { courseId },
        { signal }
    );
    return data?.enrolment ?? null;
}

export async function listCourses(query = {}, { signal } = {}) {
    const { data, meta } = await apiClient.get("/learning/courses", {
        params: cleanParams(query),
        signal,
    });
    return {
        items: data?.courses ?? [],
        meta: meta ?? { total: (data?.courses ?? []).length },
    };
}

export async function getCourse(id, { signal } = {}) {
    const { data } = await apiClient.get(
        `/learning/courses/${encodeURIComponent(id)}`,
        { signal }
    );
    return data?.course ?? null;
}

export async function listEnrolments({ signal } = {}) {
    const { data } = await apiClient.get("/learning/me/enrolments", { signal });
    return data?.enrolments ?? [];
}

export async function simulateCompletion(enrolmentId, { signal } = {}) {
    const { data } = await apiClient.post(
        `/learning/me/enrolments/${encodeURIComponent(enrolmentId)}/simulate-completion`,
        {},
        { signal }
    );
    return data ?? null;
}

export async function getLearningPath(targetRole, { signal } = {}) {
    const { data } = await apiClient.get("/learning/me/learning-path", {
        params: cleanParams({ targetRole }),
        signal,
    });
    return data?.learningPath ?? null;
}
