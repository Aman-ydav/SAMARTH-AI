import { beforeEach, describe, expect, it, vi } from "vitest";
import { runAggregate } from "#db/runAggregate.js";
import { User } from "#modules/users/user.model.js";
import {
    getDepartments,
    getEffectiveness,
    getHeatmap,
    getSummary,
    getTopGaps,
} from "./analytics.service.js";

vi.mock("#db/runAggregate.js", async (importOriginal) => {
    const actual = await importOriginal();
    return { ...actual, runAggregate: vi.fn() };
});

const orgId = "analytics-service-org";
const now = new Date("2026-12-01T00:00:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
});

describe("analytics service", () => {
    it("executes every report through runAggregate with the caller's organisation", async () => {
        runAggregate.mockResolvedValue([]);

        await getHeatmap(orgId);
        await getTopGaps(orgId);
        await getSummary(orgId, now);
        await getEffectiveness(orgId, now);
        await getDepartments(orgId);

        expect(runAggregate).toHaveBeenCalledTimes(5);
        for (const [model, pipeline] of runAggregate.mock.calls) {
            expect(model).toBe(User);
            expect(pipeline[0].$match).toMatchObject({
                orgId,
                role: "learner",
                status: "active",
            });
        }
    });

    it("returns a zeroed summary when the organisation has no learners", async () => {
        runAggregate.mockResolvedValue([]);

        await expect(getSummary(orgId, now)).resolves.toEqual({
            summary: {
                totalLearners: 0,
                activeLearnersLast30Days: 0,
                averageRoleReadiness: 0,
                courseCompletionRate: 0,
            },
        });
    });
});
