import { ROLES } from "#constants/roles.js";
import { USER_STATUSES } from "#constants/statuses.js";
import { scopeStage } from "#db/runAggregate.js";
import { ANALYTICS_LIMITS } from "../analytics.constants.js";

export function learnerScopeStages(orgId) {
    return [
        scopeStage({
            orgId,
            extra: { role: ROLES.LEARNER, status: USER_STATUSES.ACTIVE },
        }),
        { $sort: { _id: 1 } },
        { $limit: ANALYTICS_LIMITS.learners },
    ];
}

export function learnerCompetenciesLookup() {
    return {
        $lookup: {
            from: "userCompetencies",
            let: { learnerId: "$_id" },
            pipeline: [
                { $match: { $expr: { $eq: ["$userId", "$$learnerId"] } } },
                {
                    $project: {
                        _id: 0,
                        competencyId: 1,
                        currentLevel: 1,
                    },
                },
                { $limit: ANALYTICS_LIMITS.competenciesPerLearner },
            ],
            as: "userCompetencies",
        },
    };
}

export function roleProfileLookup() {
    return {
        $lookup: {
            from: "roleProfiles",
            let: { targetRole: { $ifNull: ["$targetRole", "statistical_officer"] } },
            pipeline: [
                { $match: { $expr: { $eq: ["$_id", "$$targetRole"] } } },
                { $project: { _id: 0, requiredCompetencies: 1 } },
                { $limit: 1 },
            ],
            as: "roleProfile",
        },
    };
}

export function readinessStages() {
    return [
        roleProfileLookup(),
        {
            $set: {
                roleRequirements: {
                    $ifNull: [
                        { $arrayElemAt: ["$roleProfile.requiredCompetencies", 0] },
                        [],
                    ],
                },
            },
        },
        learnerCompetenciesLookup(),
        {
            $set: {
                readinessTotals: {
                    $reduce: {
                        input: "$roleRequirements",
                        initialValue: { required: 0, attained: 0 },
                        in: {
                            required: {
                                $add: [
                                    "$$value.required",
                                    {
                                        $multiply: [
                                            "$$this.minimumLevel",
                                            { $ifNull: ["$$this.weight", 1] },
                                        ],
                                    },
                                ],
                            },
                            attained: {
                                $add: [
                                    "$$value.attained",
                                    {
                                        $multiply: [
                                            {
                                                $min: [
                                                    {
                                                        $let: {
                                                            vars: {
                                                                record: {
                                                                    $arrayElemAt: [
                                                                        {
                                                                            $filter: {
                                                                                input: "$userCompetencies",
                                                                                as: "entry",
                                                                                cond: {
                                                                                    $eq: [
                                                                                        "$$entry.competencyId",
                                                                                        "$$this.competencyId",
                                                                                    ],
                                                                                },
                                                                            },
                                                                        },
                                                                        0,
                                                                    ],
                                                                },
                                                            },
                                                            in: {
                                                                $ifNull: [
                                                                    "$$record.currentLevel",
                                                                    0,
                                                                ],
                                                            },
                                                        },
                                                    },
                                                    "$$this.minimumLevel",
                                                ],
                                            },
                                            { $ifNull: ["$$this.weight", 1] },
                                        ],
                                    },
                                ],
                            },
                        },
                    },
                },
            },
        },
        {
            $set: {
                roleReadiness: {
                    $cond: [
                        { $gt: ["$readinessTotals.required", 0] },
                        {
                            $multiply: [
                                {
                                    $divide: [
                                        "$readinessTotals.attained",
                                        "$readinessTotals.required",
                                    ],
                                },
                                100,
                            ],
                        },
                        100,
                    ],
                },
            },
        },
    ];
}
