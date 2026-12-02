import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.resolve(__dirname, "data/courses.seed.json");

let cachedCourses = null;

function loadSeedCourses() {
    if (!cachedCourses) {
        const raw = readFileSync(SEED_PATH, "utf-8");
        cachedCourses = JSON.parse(raw);
    }
    return cachedCourses;
}

/**
 * Creates a deterministic, zero-network mock adapter for iGOT Karmayogi & NSSTA TPAC.
 */
export function createMockIgotAdapter() {
    const courses = loadSeedCourses();

    return Object.freeze({
        mode: "mock",

        async listCourses({
            source,
            domain,
            competencyId,
            provider,
            search,
            limit = 200,
            offset = 0,
        } = {}) {
            let filtered = courses;

            if (source) {
                const s = String(source).toLowerCase();
                filtered = filtered.filter(
                    (c) => String(c.source || "igot").toLowerCase() === s
                );
            }
            if (domain) {
                const d = String(domain).toLowerCase();
                filtered = filtered.filter(
                    (c) => String(c.domain || "").toLowerCase() === d
                );
            }
            if (competencyId) {
                const cid = String(competencyId).toLowerCase();
                filtered = filtered.filter(
                    (c) => String(c.competencyId || "").toLowerCase() === cid
                );
            }
            if (provider) {
                const p = String(provider).toLowerCase();
                filtered = filtered.filter((c) =>
                    String(c.provider || "").toLowerCase().includes(p)
                );
            }
            if (search) {
                const q = String(search).toLowerCase();
                filtered = filtered.filter(
                    (c) =>
                        String(c.title || "").toLowerCase().includes(q) ||
                        String(c.description || "").toLowerCase().includes(q) ||
                        String(c.competencyId || "").toLowerCase().includes(q)
                );
            }

            const start = Math.max(0, Number(offset) || 0);
            const size = Math.max(1, Math.min(500, Number(limit) || 200));

            return {
                items: filtered.slice(start, start + size),
                total: filtered.length,
            };
        },

        async getCourse(courseId) {
            const id = String(courseId || "");
            return (
                courses.find((c) => c.id === id || c.externalId === id) ?? null
            );
        },

        async getProgress(userId, externalCourseId) {
            const course = await this.getCourse(externalCourseId);
            if (!course) return null;
            return {
                userId: String(userId),
                externalId: course.externalId,
                status: "enrolled",
                progressPercent: 0,
                lastAccessedAt: null,
            };
        },
    });
}
