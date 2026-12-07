import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import {
    learnerCompetenciesLookup,
    learnerScopeStages,
} from "./analytics.common.js";

export function buildHeatmapPipeline({ orgId }) {
    return [
        ...learnerScopeStages(orgId),
        learnerCompetenciesLookup(),
        { $unwind: "$userCompetencies" },
        {
            $group: {
                _id: {
                    department: { $ifNull: ["$department", "Unassigned"] },
                    competencyId: "$userCompetencies.competencyId",
                },
                averageLevel: { $avg: "$userCompetencies.currentLevel" },
                learnerCount: { $sum: 1 },
            },
        },
        {
            $sort: {
                "_id.department": 1,
                "_id.competencyId": 1,
            },
        },
        { $limit: ANALYTICS_LIMITS.heatmapRows },
        {
            $project: {
                _id: 0,
                department: "$_id.department",
                competencyId: "$_id.competencyId",
                averageLevel: { $round: ["$averageLevel", 2] },
                learnerCount: 1,
            },
        },
    ];
}
