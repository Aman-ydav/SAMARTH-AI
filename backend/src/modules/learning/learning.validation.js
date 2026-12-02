import { z } from "zod";
import { paginationQueryShape } from "#utils/pagination.js";
import { LEARNING_LIMITS } from "./learning.constants.js";

const SLUG_PATTERN = /^[A-Za-z0-9_-]+$/;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

const slug = z
    .string()
    .min(1)
    .max(LEARNING_LIMITS.idMaxLength)
    .regex(SLUG_PATTERN);

export const courseIdParams = z.object({ id: slug });

export const enrolmentIdParams = z.object({
    id: z.union([z.string().regex(OBJECT_ID_PATTERN), slug]),
});

/** `GET /learning/courses`: filters plus standard paging. Unknown keys are refused by `validate` (BE-23). */
export const listCoursesQuery = z.object({
    ...paginationQueryShape,
    source: z.enum(["igot", "tpac", "internal"]).optional(),
    domain: z
        .string()
        .trim()
        .min(1)
        .max(LEARNING_LIMITS.domainMaxLength)
        .optional(),
    competencyId: slug.optional(),
    provider: z
        .string()
        .trim()
        .min(1)
        .max(LEARNING_LIMITS.providerMaxLength)
        .optional(),
    search: z
        .string()
        .trim()
        .min(1)
        .max(LEARNING_LIMITS.searchMaxLength)
        .optional(),
});

export const emptyQuery = z.object({});

/** `GET /learning/me/recommendations` and `/me/learning-path`: which role profile to compare against. */
export const targetRoleQuery = z.object({ targetRole: slug.optional() });

export const enrolBody = z.object({ courseId: slug });

/** The learner reports how far they are; the service derives the status from it. */
export const progressBody = z.object({
    progressPercent: z.number().int().min(0).max(100),
});

export const courseSyncItemSchema = z.object({
    id: slug,
    externalId: slug.optional(),
    source: z.enum(["igot", "tpac", "internal"]).default("igot"),
    title: z.string().trim().min(1).max(200),
    provider: z
        .enum(["iGOT Karmayogi", "NSSTA TPAC", "MoSPI Portal"])
        .default("iGOT Karmayogi"),
    domain: z.string().trim().min(1).max(80),
    competencyId: slug,
    targetLevel: z.number().int().min(1).max(5),
    durationHours: z.number().min(1).max(500),
    rating: z.number().min(1).max(5).default(4.5),
    url: z.string().trim().min(1).max(500),
    thumbnail: z.string().trim().max(500).optional().default(""),
    description: z.string().trim().min(1).max(1000),
    curriculum: z
        .array(z.string().trim().min(1).max(200))
        .max(30)
        .optional()
        .default([]),
});
