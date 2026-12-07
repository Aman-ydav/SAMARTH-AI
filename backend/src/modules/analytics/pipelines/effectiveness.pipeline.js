import { ANALYTICS_LIMITS } from "../analytics.constants.js";
import { learnerScopeStages } from "./analytics.common.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const periodFacet = (days, cutoff) => [
    { $match: { "competencyEvents.evidence.earnedAt": { $gte: cutoff(days) } } },
    {
        $group: {
            _id: null,
            eventCount: { $sum: 1 },
            averageLevelChange: {
                $avg: {
                    $subtract: [
                        "$competencyEvents.evidence.level",
                        "$competencyEvents.evidence.previousLevel",
                    ],
                },
            },
            courseCompletions: {
                $sum: {
                    $cond: [
                        {
                            $eq: [
                                "$competencyEvents.evidence.type",
                                "course_completion",
                            ],
                        },
                        1,
                        0,
                    ],
                },
            },
            quizPasses: {
                $sum: {
                    $cond: [
                        {
                            $eq: [
                                "$competencyEvents.evidence.type",
                                "quiz_attempt",
                            ],
                        },
                        1,
                        0,
                    ],
                },
            },
        },
    },
];

export function buildEffectivenessPipeline({ orgId, now }) {
    const cutoff = (days) => new Date(now.getTime() - days * DAY_MS);
    return [
        ...learnerScopeStages(orgId),
        {
            $lookup: {
                from: "userCompetencies",
                let: { learnerId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$userId", "$$learnerId"] } } },
                    { $unwind: "$evidence" },
                    {
                        $match: {
                            "evidence.type": {
                                $in: ["course_completion", "quiz_attempt"],
                            },
                            "evidence.earnedAt": { $gte: cutoff(90) },
                            "evidence.level": { $type: "number" },
                            "evidence.previousLevel": { $type: "number" },
                        },
                    },
                    { $project: { _id: 0, evidence: 1 } },
                    { $limit: ANALYTICS_LIMITS.competenciesPerLearner * 50 },
                ],
                as: "competencyEvents",
            },
        },
        { $unwind: "$competencyEvents" },
        {
            $facet: {
                last30Days: periodFacet(30, cutoff),
                last60Days: periodFacet(60, cutoff),
                last90Days: periodFacet(90, cutoff),
            },
        },
        {
            $project: {
                buckets: [
                    {
                        bucket: { $literal: "30-day" },
                        days: { $literal: 30 },
                        stats: { $arrayElemAt: ["$last30Days", 0] },
                    },
                    {
                        bucket: { $literal: "60-day" },
                        days: { $literal: 60 },
                        stats: { $arrayElemAt: ["$last60Days", 0] },
                    },
                    {
                        bucket: { $literal: "90-day" },
                        days: { $literal: 90 },
                        stats: { $arrayElemAt: ["$last90Days", 0] },
                    },
                ],
            },
        },
        { $unwind: "$buckets" },
        {
            $project: {
                _id: 0,
                bucket: "$buckets.bucket",
                days: "$buckets.days",
                eventCount: { $ifNull: ["$buckets.stats.eventCount", 0] },
                averageLevelChange: {
                    $round: [
                        { $ifNull: ["$buckets.stats.averageLevelChange", 0] },
                        2,
                    ],
                },
                courseCompletions: {
                    $ifNull: ["$buckets.stats.courseCompletions", 0],
                },
                quizPasses: { $ifNull: ["$buckets.stats.quizPasses", 0] },
            },
        },
    ];
}
