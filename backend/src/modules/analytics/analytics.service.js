import { runAggregate } from "#db/runAggregate.js";
import { User } from "#modules/users/user.model.js";
import {
    buildDepartmentsPipeline,
    buildEffectivenessPipeline,
    buildHeatmapPipeline,
    buildSummaryPipeline,
    buildTopGapsPipeline,
} from "./pipelines/index.js";

export async function getHeatmap(orgId) {
    const rows = await runAggregate(
        User,
        buildHeatmapPipeline({ orgId })
    );
    return { rows };
}

export async function getTopGaps(orgId) {
    const gaps = await runAggregate(
        User,
        buildTopGapsPipeline({ orgId })
    );
    return { gaps };
}

export async function getSummary(orgId, now = new Date()) {
    const [summary] = await runAggregate(
        User,
        buildSummaryPipeline({ orgId, now })
    );
    return {
        summary: summary ?? {
            totalLearners: 0,
            activeLearnersLast30Days: 0,
            averageRoleReadiness: 0,
            courseCompletionRate: 0,
        },
    };
}

export async function getEffectiveness(orgId, now = new Date()) {
    const buckets = await runAggregate(
        User,
        buildEffectivenessPipeline({ orgId, now })
    );
    return { buckets };
}

export async function getDepartments(orgId) {
    const departments = await runAggregate(
        User,
        buildDepartmentsPipeline({ orgId })
    );
    return { departments };
}
