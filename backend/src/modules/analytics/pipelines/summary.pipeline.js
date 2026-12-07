import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import {
    learnerScopeStages,
    readinessStages,
} from "./analytics.common.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export function buildSummaryPipeline({ orgId, now }) {
    const activeSince = new Date(now.getTime() - 30 * DAY_MS);
    return [
        ...learnerScopeStages(orgId),
        ...readinessStages(),
        {
            $lookup: {
                from: "enrolments",
                let: { learnerId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$userId", "$$learnerId"] } } },
                    { $project: { _id: 0, status: 1 } },
                    { $limit: ANALYTICS_LIMITS.enrolmentsPerLearner },
                ],
                as: "learnerEnrolments",
            },
        },
        {
            $group: {
                _id: null,
                totalLearners: { $sum: 1 },
                activeLearnersLast30Days: {
                    $sum: {
                        $cond: [
                            { $gte: ["$lastLoginAt", activeSince] },
                            1,
                            0,
                        ],
                    },
                },
                averageRoleReadiness: { $avg: "$roleReadiness" },
                totalEnrolments: { $sum: { $size: "$learnerEnrolments" } },
                completedEnrolments: {
                    $sum: {
                        $size: {
                            $filter: {
                                input: "$learnerEnrolments",
                                as: "enrolment",
                                cond: {
                                    $eq: ["$$enrolment.status", "completed"],
                                },
                            },
                        },
                    },
                },
            },
        },
        {
            $project: {
                _id: 0,
                totalLearners: 1,
                activeLearnersLast30Days: 1,
                averageRoleReadiness: {
                    $round: [{ $ifNull: ["$averageRoleReadiness", 0] }, 1],
                },
                courseCompletionRate: {
                    $cond: [
                        { $gt: ["$totalEnrolments", 0] },
                        {
                            $round: [
                                {
                                    $multiply: [
                                        {
                                            $divide: [
                                                "$completedEnrolments",
                                                "$totalEnrolments",
                                            ],
                                        },
                                        100,
                                    ],
                                },
                                1,
                            ],
                        },
                        0,
                    ],
                },
            },
        },
    ];
}
