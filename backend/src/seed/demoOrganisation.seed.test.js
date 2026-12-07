import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { UserCompetency } from "#modules/competency/userCompetency.model.js";
import { Quiz } from "#modules/assessment/quiz.model.js";
import { QuizAttempt } from "#modules/assessment/quizAttempt.model.js";
import { Enrolment } from "#modules/learning/enrolment.model.js";
import { Course } from "#modules/learning/course.model.js";
import { Organisation } from "#modules/organisations/organisation.model.js";
import { User } from "#modules/users/user.model.js";
import {
    resetAuthDb,
    startAuthDb,
    stopTestDb,
} from "#tests/helpers/authDb.js";
import { seed as seedCompetencies } from "./competencies.seed.js";
import { seed } from "./demoOrganisation.seed.js";

vi.mock("bcryptjs", async () =>
    (await import("#tests/helpers/fastBcrypt.js")).fastBcryptMock()
);

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const testConfig = { isProduction: false };

describe("demo analytics seed", () => {
    it("creates one fake organisation with 60 learners and synthetic learning history", async () => {
        await seedCompetencies({ log });
        const result = await seed({ log, config: testConfig });

        expect(result).toMatchObject({
            learners: 60,
            competenciesPerLearner: 8,
            courseEnrolments: 480,
            quizAttempts: 480,
        });
        expect(await Organisation.countDocuments({ isDemo: true })).toBe(1);
        expect(await User.countDocuments({ isDemo: true })).toBe(60);
        expect(await User.countDocuments({ isDemo: true, role: "learner" })).toBe(
            60
        );
        expect(await UserCompetency.countDocuments({ isDemo: true })).toBe(480);
        expect(await Course.countDocuments({ isDemo: true })).toBe(8);
        expect(await Quiz.countDocuments({ isDemo: true })).toBe(8);
        expect(await Enrolment.countDocuments({ isDemo: true })).toBe(480);
        expect(await QuizAttempt.countDocuments({ isDemo: true })).toBe(480);

        const demoQuiz = await Quiz.findOne({ isDemo: true })
            .select("+isDemo +questions.isDemo")
            .lean();
        const demoAttempt = await QuizAttempt.findOne({ isDemo: true })
            .select("+isDemo +answers.isDemo")
            .lean();
        expect(demoQuiz.questions.every((question) => question.isDemo)).toBe(
            true
        );
        expect(demoAttempt.answers.every((answer) => answer.isDemo)).toBe(true);

        const demoUser = await User.findOne({ isDemo: true })
            .select("+passwordHash")
            .lean();
        expect(demoUser).toMatchObject({
            name: "Demo Learner 01",
            email: "demo.learner.01@demo.example.com",
            passwordHash: "!unusable-demo-seed-password!",
        });
        expect(
            await User.distinct("department", { isDemo: true })
        ).toHaveLength(5);
        const userComp = await UserCompetency.findOne({ isDemo: true })
            .select("+isDemo +evidence.isDemo")
            .lean();
        expect(userComp.evidence.length).toBeGreaterThan(1);
        expect(userComp.evidence.every((item) => item.isDemo)).toBe(true);
        expect(
            userComp.evidence.every(
                (item) =>
                    item.earnedAt >= new Date(Date.now() - 90 * 86400000) &&
                    item.earnedAt <= new Date()
            )
        ).toBe(true);
    });

    it("is idempotent and keeps every generated collection free of duplicates", async () => {
        await seedCompetencies({ log });
        await seed({ log, config: testConfig });
        await seed({ log, config: testConfig });

        expect(await Organisation.countDocuments({ code: "demo-analytics" })).toBe(
            1
        );
        expect(await User.countDocuments({ isDemo: true })).toBe(60);
        expect(await UserCompetency.countDocuments({ isDemo: true })).toBe(480);
        expect(await Enrolment.countDocuments({ isDemo: true })).toBe(480);
        expect(await QuizAttempt.countDocuments({ isDemo: true })).toBe(480);
    }, 30000);

    it("refuses to create demo records in production", async () => {
        await expect(
            seed({ log, config: { isProduction: true } })
        ).rejects.toThrow("never allowed in production");
        expect(await Organisation.countDocuments({ isDemo: true })).toBe(0);
        expect(await User.countDocuments({ isDemo: true })).toBe(0);
    });

    it("does not convert an existing organisation with the demo code", async () => {
        await seedCompetencies({ log });
        const existing = await Organisation.create({
            name: "Existing organisation",
            nameKey: "existing organisation",
            code: "demo-analytics",
        });

        await expect(seed({ log, config: testConfig })).rejects.toThrow(
            "already in use"
        );
        const unchanged = await Organisation.findById(existing._id)
            .select("+isDemo")
            .lean();
        expect(unchanged.isDemo).toBe(false);
        expect(await User.countDocuments({ isDemo: true })).toBe(0);
    });
});
