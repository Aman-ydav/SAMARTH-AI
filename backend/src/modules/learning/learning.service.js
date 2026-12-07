import mongoose from "mongoose";
import { env } from "#config/env.js";
import { ERROR_CODES } from "#constants/errorCodes.js";
import { igotAdapter } from "#integrations/igot/index.js";
import { ApiError } from "#utils/apiError.js";
import { issueCertificate } from "#modules/certificates/index.js";
import { anyOf } from "#utils/mongoOps.js";
import { calculateGapAnalysis } from "../competency/competencyGap.service.js";
import {
    MAX_EVIDENCE_ENTRIES,
    UserCompetency,
} from "../competency/userCompetency.model.js";
import { Course } from "./course.model.js";
import { Enrolment } from "./enrolment.model.js";
import { LEARNING_LIMITS } from "./learning.constants.js";
import { courseSyncItemSchema } from "./learning.validation.js";

const isDbConnected = () => mongoose.connection.readyState === 1;

function mapCourse(c) {
    return {
        id: c._id || c.id,
        externalId: c.externalId || c._id || c.id,
        source:
            c.source || (c.provider === "NSSTA TPAC" ? "tpac" : "igot"),
        title: c.title,
        provider: c.provider,
        domain: c.domain,
        competencyId: c.competencyId,
        targetLevel: c.targetLevel,
        durationHours: c.durationHours,
        rating: c.rating,
        url: c.url,
        thumbnail: c.thumbnail,
        description: c.description,
        curriculum: c.curriculum,
    };
}

/**
 * Syncs courses from the active iGOT adapter into MongoDB.
 * Bounded to `LEARNING_LIMITS.syncMaxCourses` and completely idempotent on repeated runs.
 */
export async function syncCourseCatalogue({
    adapter = igotAdapter,
    limit = LEARNING_LIMITS.syncMaxCourses,
} = {}) {
    const cappedLimit = Math.max(
        1,
        Math.min(LEARNING_LIMITS.syncMaxCourses, Number(limit) || 200)
    );
    const { items } = await adapter.listCourses({ limit: cappedLimit });

    if (!Array.isArray(items) || items.length === 0) {
        return { total: 0, upsertedCount: 0, modifiedCount: 0, matchedCount: 0 };
    }

    const bounded = items.slice(0, LEARNING_LIMITS.syncMaxCourses);
    const validatedItems = bounded.map((raw) => {
        const validated = courseSyncItemSchema.parse({
            ...raw,
            id: raw.id || raw._id || raw.externalId,
        });
        return {
            ...validated,
            externalId: validated.externalId || validated.id,
        };
    });

    const ids = validatedItems.map((c) => c.id);
    const existingDocs = await Course.find({ _id: anyOf(ids) })
        .limit(LEARNING_LIMITS.syncMaxCourses)
        .lean();
    const existingMap = new Map(existingDocs.map((d) => [d._id, d]));

    const fieldsMatch = (existing, incoming) =>
        existing &&
        existing.externalId === incoming.externalId &&
        existing.source === incoming.source &&
        existing.title === incoming.title &&
        existing.provider === incoming.provider &&
        existing.domain === incoming.domain &&
        existing.competencyId === incoming.competencyId &&
        existing.targetLevel === incoming.targetLevel &&
        existing.durationHours === incoming.durationHours &&
        existing.rating === incoming.rating &&
        existing.url === incoming.url &&
        (existing.thumbnail || "") === (incoming.thumbnail || "") &&
        existing.description === incoming.description &&
        JSON.stringify(existing.curriculum || []) ===
            JSON.stringify(incoming.curriculum || []);

    const operations = [];
    let unchangedCount = 0;

    for (const c of validatedItems) {
        const existing = existingMap.get(c.id);
        if (fieldsMatch(existing, c)) {
            unchangedCount++;
            continue;
        }
        operations.push({
            updateOne: {
                filter: { _id: c.id },
                update: {
                    $set: {
                        externalId: c.externalId,
                        source: c.source,
                        title: c.title,
                        provider: c.provider,
                        domain: c.domain,
                        competencyId: c.competencyId,
                        targetLevel: c.targetLevel,
                        durationHours: c.durationHours,
                        rating: c.rating,
                        url: c.url,
                        thumbnail: c.thumbnail,
                        description: c.description,
                        curriculum: c.curriculum,
                    },
                },
                upsert: true,
            },
        });
    }

    const bulkResult =
        operations.length > 0
            ? await Course.bulkWrite(operations, { ordered: false })
            : { upsertedCount: 0, modifiedCount: 0, matchedCount: 0 };

    return {
        total: bounded.length,
        upsertedCount: bulkResult.upsertedCount || 0,
        modifiedCount: bulkResult.modifiedCount || 0,
        matchedCount: (bulkResult.matchedCount || 0) + unchangedCount,
    };
}

export async function getCourses({
    source,
    domain,
    competencyId,
    provider,
    search,
} = {}) {
    let courses = [];
    if (isDbConnected()) {
        try {
            courses = await Course.find()
                .limit(LEARNING_LIMITS.catalogueMax)
                .lean();
        } catch {
            courses = [];
        }
    }
    if (!courses || courses.length === 0) {
        const result = await igotAdapter.listCourses({
            limit: LEARNING_LIMITS.catalogueMax,
        });
        courses = result?.items ?? [];
    }

    let filtered = courses.map(mapCourse);

    if (source) {
        filtered = filtered.filter(
            (c) => c.source.toLowerCase() === source.toLowerCase()
        );
    }
    if (domain) {
        filtered = filtered.filter(
            (c) => c.domain.toLowerCase() === domain.toLowerCase()
        );
    }
    if (competencyId) {
        filtered = filtered.filter(
            (c) => c.competencyId.toLowerCase() === competencyId.toLowerCase()
        );
    }
    if (provider) {
        filtered = filtered.filter((c) =>
            c.provider.toLowerCase().includes(provider.toLowerCase())
        );
    }
    if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
            (c) =>
                c.title.toLowerCase().includes(q) ||
                c.description.toLowerCase().includes(q) ||
                c.competencyId.toLowerCase().includes(q)
        );
    }

    return filtered;
}

/** One page of the filtered catalogue plus the total, for the paged `GET /learning/courses`. */
export async function listCourses(filters, { skip, limit }) {
    const all = await getCourses(filters);
    return { items: all.slice(skip, skip + limit), total: all.length };
}

export async function getCourseById(courseId) {
    let course = null;
    if (isDbConnected()) {
        try {
            course = await Course.findById(courseId).lean();
        } catch {
            course = null;
        }
    }
    if (!course) {
        course = await igotAdapter.getCourse(courseId);
    }
    if (!course) {
        throw ApiError.notFound(ERROR_CODES.COURSE_NOT_FOUND);
    }
    return mapCourse(course);
}

export async function enrollInCourse(userId, courseId) {
    const course = await getCourseById(courseId);
    const enrolment = await Enrolment.findOneAndUpdate(
        { userId, courseId: course.id },
        {
            $setOnInsert: {
                status: "enrolled",
                progressPercent: 0,
                enrolledAt: new Date(),
            },
        },
        { upsert: true, returnDocument: "after" }
    );

    return {
        id: String(enrolment._id),
        courseId: enrolment.courseId,
        status: enrolment.status,
        progressPercent: enrolment.progressPercent,
        enrolledAt: enrolment.enrolledAt,
        completedAt: enrolment.completedAt ?? null,
        course,
    };
}

export async function getUserEnrolments(userId) {
    let enrolments = [];
    if (isDbConnected()) {
        try {
            enrolments = await Enrolment.find({ userId })
                .sort({ enrolledAt: -1 })
                .limit(LEARNING_LIMITS.listMax)
                .lean();
        } catch {
            enrolments = [];
        }
    }

    const courseIds = [...new Set(enrolments.map((e) => e.courseId))];
    const dbCourses =
        isDbConnected() && courseIds.length > 0
            ? await Course.find({ _id: anyOf(courseIds) })
                  .limit(LEARNING_LIMITS.listMax)
                  .lean()
            : [];
    const courseMap = new Map(dbCourses.map((c) => [c._id, mapCourse(c)]));

    for (const cid of courseIds) {
        if (!courseMap.has(cid)) {
            const fallback = await igotAdapter.getCourse(cid);
            if (fallback) courseMap.set(cid, mapCourse(fallback));
        }
    }

    return enrolments.map((e) => ({
        id: String(e._id || e.id),
        courseId: e.courseId,
        status: e.status,
        progressPercent: e.progressPercent,
        enrolledAt: e.enrolledAt,
        completedAt: e.completedAt ?? null,
        course: courseMap.get(e.courseId) ?? null,
    }));
}

export async function updateEnrolmentProgress(
    userId,
    courseId,
    progressPercent
) {
    // `progressPercent` is an integer 0 to 100 by the time it gets here (strict body validation).
    const status =
        progressPercent >= 100
            ? "completed"
            : progressPercent > 0
              ? "in_progress"
              : "enrolled";
    const completedAt = progressPercent >= 100 ? new Date() : null;

    const enrolment = await Enrolment.findOneAndUpdate(
        { userId, courseId },
        {
            $set: {
                progressPercent,
                status,
                ...(completedAt ? { completedAt } : {}),
            },
        },
        { returnDocument: "after" }
    );

    if (!enrolment) {
        throw ApiError.notFound(ERROR_CODES.ENROLMENT_NOT_FOUND);
    }

    if (status === "completed") await issueCompletionCertificate(userId, courseId);

    return enrolment;
}

/** Completing a course issues its certificate once (idempotent); the title comes from the catalogue. */
async function issueCompletionCertificate(userId, courseId) {
    let course;
    try {
        course = await getCourseById(courseId);
    } catch (error) {
        // A course missing from the catalogue has no title to print: skip the certificate, keep the progress saved.
        if (error?.statusCode === 404) return;
        throw error;
    }
    await issueCertificate({ userId, courseId, courseTitle: course.title });
}

/**
 * Simulates course completion in mock mode (`IGOT_MODE=mock`):
 * - Returns 404 when running in any mode other than `mock`.
 * - Enforces ownership scoping (returns 404 if enrolment does not belong to `userId`).
 * - Sets progressPercent = 100 and status = "completed".
 * - Records `course_completion` evidence and atomically raises `currentLevel` via MongoDB `$max` (never lowers).
 * - Returns updated gap summary so recommendations and learning path reflect the change.
 */
export async function simulateCourseCompletion(
    userId,
    enrolmentOrCourseId,
    { config = env } = {}
) {
    if (config?.igot?.mode !== "mock") {
        throw ApiError.notFound(
            ERROR_CODES.NOT_FOUND,
            "Course completion simulation is only available in mock mode."
        );
    }

    const filter = mongoose.Types.ObjectId.isValid(enrolmentOrCourseId)
        ? { _id: enrolmentOrCourseId, userId }
        : { courseId: enrolmentOrCourseId, userId };

    const enrolment = await Enrolment.findOne(filter);
    if (!enrolment) {
        throw ApiError.notFound(ERROR_CODES.ENROLMENT_NOT_FOUND);
    }

    const course = await getCourseById(enrolment.courseId);

    enrolment.progressPercent = 100;
    enrolment.status = "completed";
    enrolment.completedAt = enrolment.completedAt || new Date();
    await enrolment.save();
    await issueCertificate({
        userId,
        courseId: enrolment.courseId,
        courseTitle: course.title,
    });

    const now = new Date();
    const existingComp = await UserCompetency.findOne({
        userId,
        competencyId: course.competencyId,
    })
        .select("currentLevel evidence")
        .lean();

    const alreadyRecorded = existingComp?.evidence?.some(
        (ev) =>
            ev.type === "course_completion" && ev.sourceId === String(course.id)
    );

    const updateDoc = {
        $max: { currentLevel: course.targetLevel },
        $set: { lastAssessedAt: now, confidenceScore: 0.9 },
    };

    if (!alreadyRecorded) {
        updateDoc.$push = {
            evidence: {
                $each: [
                    {
                        type: "course_completion",
                        sourceId: String(course.id),
                        score: 100,
                        previousLevel: existingComp?.currentLevel ?? 0,
                        level: Math.max(
                            existingComp?.currentLevel ?? 0,
                            course.targetLevel
                        ),
                        notes: `Completed ${course.title} (Target Level ${course.targetLevel})`,
                        earnedAt: now,
                    },
                ],
                $slice: -MAX_EVIDENCE_ENTRIES,
            },
        };
    }

    const updatedComp = await UserCompetency.findOneAndUpdate(
        { userId, competencyId: course.competencyId },
        updateDoc,
        { upsert: true, returnDocument: "after" }
    ).lean();

    const gapSummary = await calculateGapAnalysis(userId);

    return {
        enrolment: {
            id: String(enrolment._id),
            courseId: enrolment.courseId,
            status: enrolment.status,
            progressPercent: enrolment.progressPercent,
            enrolledAt: enrolment.enrolledAt,
            completedAt: enrolment.completedAt,
        },
        course,
        updatedCompetency: {
            competencyId: updatedComp.competencyId,
            currentLevel: updatedComp.currentLevel,
            confidenceScore: updatedComp.confidenceScore,
        },
        gapSummary,
    };
}
