import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";
import {
    createUser,
    newObjectId,
} from "#tests/factories/user.factory.js";
import {
    resetAuthDb,
    startAuthDb,
    stopTestDb,
} from "#tests/helpers/authDb.js";
import { UserCompetency } from "../competency/userCompetency.model.js";
import { Course } from "./course.model.js";
import {
    enrollInCourse,
    getCourseById,
    getCourses,
    getUserEnrolments,
    simulateCourseCompletion,
    syncCourseCatalogue,
} from "./learning.service.js";

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

describe("Learning Service", () => {
    it("fetches courses with domain and search filters", async () => {
        const all = await getCourses();
        expect(all.length).toBeGreaterThanOrEqual(100);

        const statOnly = await getCourses({ domain: "Statistical" });
        expect(statOnly.length).toBeGreaterThan(0);
        expect(statOnly.every((c) => c.domain === "Statistical")).toBe(true);

        const search = await getCourses({ search: "Sampling" });
        expect(search.length).toBeGreaterThan(0);
    });

    it("retrieves a single course by id", async () => {
        const course = await getCourseById("igot_stat_01");
        expect(course.id).toBe("igot_stat_01");
        expect(course.provider).toBe("iGOT Karmayogi");
        expect(course.curriculum.length).toBeGreaterThan(0);
    });

    it("syncs adapter courses into MongoDB idempotently without changes or duplicates on re-run", async () => {
        const run1 = await syncCourseCatalogue();
        expect(run1.total).toBeGreaterThanOrEqual(100);
        expect(run1.upsertedCount).toBe(run1.total);

        const totalStored1 = await Course.countDocuments();
        expect(totalStored1).toBe(run1.total);

        const tpacCount = await Course.countDocuments({ source: "tpac" });
        expect(tpacCount).toBeGreaterThan(0);

        // Second run must introduce zero upserts, zero modifications, zero duplicates
        const run2 = await syncCourseCatalogue();
        expect(run2.upsertedCount).toBe(0);
        expect(run2.modifiedCount).toBe(0);
        expect(run2.matchedCount).toBe(run1.total);
        expect(await Course.countDocuments()).toBe(totalStored1);
    });

    it("simulateCourseCompletion raises competency level via $max and returns updated gap summary", async () => {
        await syncCourseCatalogue();
        const userId = newObjectId();
        await createUser({ _id: userId, passwordHash: null });

        // Learner starts at level 1 on S02
        await UserCompetency.create({
            userId,
            competencyId: "S02",
            currentLevel: 1,
            confidenceScore: 0.5,
        });

        // igot_stat_01 targets S02 level 3
        const enrolment = await enrollInCourse(userId, "igot_stat_01");
        const result = await simulateCourseCompletion(userId, enrolment.id, {
            config: { igot: { mode: "mock" } },
        });

        expect(result.enrolment.status).toBe("completed");
        expect(result.enrolment.progressPercent).toBe(100);
        expect(result.updatedCompetency.competencyId).toBe("S02");
        expect(result.updatedCompetency.currentLevel).toBe(3);

        const storedComp = await UserCompetency.findOne({
            userId,
            competencyId: "S02",
        }).lean();
        expect(storedComp.currentLevel).toBe(3);
        expect(
            storedComp.evidence.some(
                (ev) =>
                    ev.type === "course_completion" &&
                    ev.sourceId === "igot_stat_01"
            )
        ).toBe(true);

        // Gap summary reflects elevated level for S02
        const s02Gap = result.gapSummary.gaps.find(
            (g) => g.competencyId === "S02"
        );
        expect(s02Gap.currentLevel).toBe(3);
    });

    it("simulateCourseCompletion never lowers an already higher competency level ($max)", async () => {
        await syncCourseCatalogue();
        const userId = newObjectId();
        await createUser({ _id: userId, passwordHash: null });

        // Learner already has Level 5 in S02
        await UserCompetency.create({
            userId,
            competencyId: "S02",
            currentLevel: 5,
            confidenceScore: 0.95,
        });

        // igot_stat_01 targets level 3
        const enrolment = await enrollInCourse(userId, "igot_stat_01");
        const result = await simulateCourseCompletion(userId, enrolment.id, {
            config: { igot: { mode: "mock" } },
        });

        expect(result.updatedCompetency.currentLevel).toBe(5);
        const stored = await UserCompetency.findOne({
            userId,
            competencyId: "S02",
        }).lean();
        expect(stored.currentLevel).toBe(5);
    });

    it("simulateCourseCompletion is idempotent when invoked repeatedly", async () => {
        await syncCourseCatalogue();
        const userId = newObjectId();
        await createUser({ _id: userId, passwordHash: null });
        const enrolment = await enrollInCourse(userId, "igot_stat_01");

        await simulateCourseCompletion(userId, enrolment.id, {
            config: { igot: { mode: "mock" } },
        });
        const second = await simulateCourseCompletion(userId, enrolment.id, {
            config: { igot: { mode: "mock" } },
        });

        expect(second.enrolment.status).toBe("completed");
        expect(second.enrolment.progressPercent).toBe(100);

        const storedComp = await UserCompetency.findOne({
            userId,
            competencyId: "S02",
        }).lean();
        expect(storedComp.evidence).toHaveLength(1);
    });

    it("simulateCourseCompletion returns 404 in non-mock mode and for other learners' enrolments", async () => {
        await syncCourseCatalogue();
        const ownerId = newObjectId();
        const otherId = newObjectId();
        const enrolment = await enrollInCourse(ownerId, "igot_stat_01");

        await expect(
            simulateCourseCompletion(ownerId, enrolment.id, {
                config: { igot: { mode: "live" } },
            })
        ).rejects.toMatchObject({ statusCode: 404 });

        await expect(
            simulateCourseCompletion(otherId, enrolment.id, {
                config: { igot: { mode: "mock" } },
            })
        ).rejects.toMatchObject({ statusCode: 404 });

        const list = await getUserEnrolments(ownerId);
        expect(list).toHaveLength(1);
        expect(list[0].course?.id).toBe("igot_stat_01");
    });
});
