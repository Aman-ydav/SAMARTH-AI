import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import { learnerScopeStages, roleProfileLookup } from "./analytics.common.js";

export function buildTopGapsPipeline({ orgId }) {
    return [
        ...learnerScopeStages(orgId),
        roleProfileLookup(),
        { $unwind: "$roleProfile" },
        { $unwind: "$roleProfile.requiredCompetencies" },
        {
            $lookup: {
                from: "userCompetencies",
                let: {
                    learnerId: "$_id",
                    competencyId:
                        "$roleProfile.requiredCompetencies.competencyId",
                },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$userId", "$$learnerId"] },
                                    {
                                        $eq: [
                                            "$competencyId",
                                            "$$competencyId",
                                        ],
                                    },
                                ],
                            },
                        },
                    },
                    { $project: { _id: 0, currentLevel: 1 } },
                    { $limit: 1 },
                ],
                as: "learnerCompetency",
            },
        },
        {
            $set: {
                currentLevel: {
                    $ifNull: [
                        {
                            $arrayElemAt: [
                                "$learnerCompetency.currentLevel",
                                0,
                            ],
                        },
                        0,
                    ],
                },
            },
        },
        {
            $match: {
                $expr: {
                    $lt: [
                        "$currentLevel",
                        "$roleProfile.requiredCompetencies.minimumLevel",
                    ],
                },
            },
        },
        {
            $group: {
                _id: "$roleProfile.requiredCompetencies.competencyId",
                learnerIds: { $addToSet: "$_id" },
                averageGap: {
                    $avg: {
                        $subtract: [
                            "$roleProfile.requiredCompetencies.minimumLevel",
                            "$currentLevel",
                        ],
                    },
                },
            },
        },
        {
            $set: {
                learnerCountBelowRequired: { $size: "$learnerIds" },
            },
        },
        {
            $sort: {
                learnerCountBelowRequired: -1,
                _id: 1,
            },
        },
        { $limit: ANALYTICS_LIMITS.topGaps },
        {
            $lookup: {
                from: "competencies",
                localField: "_id",
                foreignField: "_id",
                pipeline: [{ $project: { _id: 0, name: 1 } }],
                as: "competency",
            },
        },
        {
            $project: {
                _id: 0,
                competencyId: "$_id",
                name: {
                    $ifNull: [
                        { $arrayElemAt: ["$competency.name", 0] },
                        "$_id",
                    ],
                },
                learnerCountBelowRequired: 1,
                averageGap: { $round: ["$averageGap", 2] },
            },
        },
    ];
}
