import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import {
    learnerScopeStages,
    readinessStages,
} from "./analytics.common.js";

export function buildDepartmentsPipeline({ orgId }) {
    return [
        ...learnerScopeStages(orgId),
        ...readinessStages(),
        {
            $group: {
                _id: { $ifNull: ["$department", "Unassigned"] },
                learnerCount: { $sum: 1 },
                averageReadiness: { $avg: "$roleReadiness" },
            },
        },
        { $sort: { learnerCount: -1, _id: 1 } },
        { $limit: ANALYTICS_LIMITS.departments },
        {
            $project: {
                _id: 0,
                department: "$_id",
                learnerCount: 1,
                averageReadiness: { $round: ["$averageReadiness", 1] },
            },
        },
    ];
}
