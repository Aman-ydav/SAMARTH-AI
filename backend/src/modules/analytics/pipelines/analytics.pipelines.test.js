import { describe, expect, it } from "vitest";
import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import {
    buildDepartmentsPipeline,
    buildEffectivenessPipeline,
    buildHeatmapPipeline,
    buildSummaryPipeline,
    buildTopGapsPipeline,
} from "./analytics.pipelines.js";

const orgId = "demo-org-id";
const now = new Date("2026-12-01T00:00:00.000Z");
const builders = [
    buildHeatmapPipeline,
    buildTopGapsPipeline,
    buildSummaryPipeline,
    buildEffectivenessPipeline,
    buildDepartmentsPipeline,
];

describe("analytics pipeline builders", () => {
    it.each(builders)("%s starts with caller-organisation scope", (builder) => {
        const pipeline = builder({ orgId, now });
        expect(pipeline[0]).toEqual({
            $match: {
                orgId,
                deletedAt: null,
                role: "learner",
                status: "active",
            },
        });
    });

    it("builds deterministic independent pipelines without changing its inputs", () => {
        const options = { orgId, now };
        const before = structuredClone(options);
        expect(buildHeatmapPipeline(options)).toEqual(
            buildHeatmapPipeline(options)
        );
        expect(options).toEqual(before);
        expect(buildEffectivenessPipeline(options)).toEqual(
            buildEffectivenessPipeline(options)
        );
    });

    it("bounds learner scans, heatmap rows, top gaps and department results", () => {
        for (const builder of builders) {
            const pipeline = builder({ orgId, now });
            expect(pipeline.slice(0, 3)).toContainEqual({
                $limit: ANALYTICS_LIMITS.learners,
            });
        }
        expect(buildHeatmapPipeline({ orgId, now })).toContainEqual({
            $limit: ANALYTICS_LIMITS.heatmapRows,
        });
        expect(buildTopGapsPipeline({ orgId, now })).toContainEqual({
            $limit: ANALYTICS_LIMITS.topGaps,
        });
        expect(buildDepartmentsPipeline({ orgId, now })).toContainEqual({
            $limit: ANALYTICS_LIMITS.departments,
        });
    });

    it("uses fixed rolling effectiveness cutoffs and role-weighted readiness", () => {
        const effectiveness = buildEffectivenessPipeline({ orgId, now });
        const bucketStage = effectiveness.find((stage) => stage.$facet);
        expect(Object.keys(bucketStage.$facet)).toEqual([
            "last30Days",
            "last60Days",
            "last90Days",
        ]);
        expect(JSON.stringify(buildSummaryPipeline({ orgId, now }))).toContain(
            "readinessTotals"
        );
        expect(JSON.stringify(buildDepartmentsPipeline({ orgId }))).toContain(
            "roleReadiness"
        );
    });
});
