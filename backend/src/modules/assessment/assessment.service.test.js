import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";
import { newObjectId } from "#tests/factories/user.factory.js";
import {
    resetAuthDb,
    startAuthDb,
    stopTestDb,
} from "#tests/helpers/authDb.js";
import {
    createQuiz,
    getQuizForAttempt,
    getQuizResultsSummary,
    getQuizzes,
    submitQuizAttempt,
} from "./assessment.service.js";
import { Quiz } from "./quiz.model.js";

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

const sampleQuestions = [
    {
        id: "q1",
        question: "Which sampling scheme ensures equal selection probability?",
        options: [
            "Simple Random Sampling",
            "Convenience Sampling",
            "Snowball Sampling",
            "Quota Sampling",
        ],
        correctOptionIndex: 0,
        explanation: "SRS gives every unit equal probability of selection.",
    },
    {
        id: "q2",
        question: "Which index uses base-period quantities as weights?",
        options: [
            "Paasche Index",
            "Laspeyres Index",
            "Fisher Ideal Index",
            "Marshall-Edgeworth Index",
        ],
        correctOptionIndex: 1,
        explanation: "Laspeyres uses base-period quantities.",
    },
];

describe("Assessment & Quiz Service", () => {
    it("lists available quizzes with domain and question counts", async () => {
        const quizzes = await getQuizzes();
        expect(quizzes.length).toBeGreaterThan(0);

        const first = quizzes[0];
        expect(first.id).toBeDefined();
        expect(first.passingScorePercent).toBeGreaterThan(0);
        expect(first.questionCount).toBeGreaterThan(0);
    });

    it("sanitizes questions for attempts by concealing answers and explanations", async () => {
        const quiz = await getQuizForAttempt("quiz_s02_level3");
        expect(quiz.id).toBe("quiz_s02_level3");
        expect(quiz.questions.length).toBeGreaterThan(0);

        const q1 = quiz.questions[0];
        expect(q1.question).toBeDefined();
        expect(q1.options.length).toBe(4);
        // Sensitive fields must NOT be present
        expect(q1.correctOptionIndex).toBeUndefined();
        expect(q1.explanation).toBeUndefined();
    });

    it("creates a quiz with Zod validation and keeps correctOptionIndex select: false", async () => {
        const orgId = String(newObjectId());
        const creatorId = String(newObjectId());

        const created = await createQuiz({
            organisationId: orgId,
            createdBy: creatorId,
            title: "Sampling Design Checkpoint",
            competencyId: "S02",
            level: 3,
            timeLimitMinutes: 20,
            passingScorePercent: 50,
            questions: sampleQuestions,
        });

        expect(created.id).toBeDefined();
        expect(created.organisationId).toBe(orgId);
        expect(created.createdBy).toBe(creatorId);
        expect(created.questions).toHaveLength(2);
        expect(created.questions[0].correctOptionIndex).toBeUndefined();
        expect(created.questions[0].explanation).toBeUndefined();

        // Direct Mongoose read without explicit select must conceal answers
        const storedDefault = await Quiz.findById(created.id).lean();
        expect(storedDefault.questions[0].correctOptionIndex).toBeUndefined();
        expect(storedDefault.questions[0].explanation).toBeUndefined();

        // Explicit select retrieves answers for server-side scoring
        const storedWithKey = await Quiz.findById(created.id)
            .select("+questions.correctOptionIndex +questions.explanation")
            .lean();
        expect(storedWithKey.questions[0].correctOptionIndex).toBe(0);
    });

    it("rejects quiz creation with more than 100 questions", async () => {
        const tooMany = Array.from({ length: 101 }, (_, i) => ({
            question: `Question ${i + 1}`,
            options: ["A", "B"],
            correctOptionIndex: 0,
        }));

        await expect(
            createQuiz({
                organisationId: String(newObjectId()),
                createdBy: String(newObjectId()),
                title: "Oversized Quiz",
                competencyId: "S01",
                level: 2,
                questions: tooMany,
            })
        ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("computes bounded getQuizResultsSummary with pass rate, average score, and per-question correct rate", async () => {
        const orgId = String(newObjectId());
        const creatorId = String(newObjectId());

        const quiz = await createQuiz({
            organisationId: orgId,
            createdBy: creatorId,
            title: "Org Results Quiz",
            competencyId: "S02",
            level: 2,
            timeLimitMinutes: 15,
            passingScorePercent: 50,
            questions: sampleQuestions,
        });

        const learner1 = newObjectId();
        const learner2 = newObjectId();

        // Learner 1 gets both right (100%, passed)
        await submitQuizAttempt(learner1, quiz.id, [
            { questionId: "q1", selectedOptionIndex: 0 },
            { questionId: "q2", selectedOptionIndex: 1 },
        ]);

        // Learner 2 gets both wrong (0%, failed)
        await submitQuizAttempt(learner2, quiz.id, [
            { questionId: "q1", selectedOptionIndex: 2 },
            { questionId: "q2", selectedOptionIndex: 0 },
        ]);

        const summary = await getQuizResultsSummary(quiz.id, orgId);
        expect(summary.totalAttempts).toBe(2);
        expect(summary.passRate).toBe(50);
        expect(summary.averageScore).toBe(50);
        expect(summary.perQuestionCorrectRate).toEqual([
            {
                questionId: "q1",
                totalAnswered: 2,
                correctCount: 1,
                correctRate: 50,
            },
            {
                questionId: "q2",
                totalAnswered: 2,
                correctCount: 1,
                correctRate: 50,
            },
        ]);
    });

    it("returns 404 QUIZ_NOT_FOUND when getQuizResultsSummary is called for another organisation", async () => {
        const orgA = String(newObjectId());
        const orgB = String(newObjectId());

        const quiz = await createQuiz({
            organisationId: orgA,
            createdBy: String(newObjectId()),
            title: "Org A Private Quiz",
            competencyId: "S01",
            level: 1,
            questions: [sampleQuestions[0]],
        });

        await expect(
            getQuizResultsSummary(quiz.id, orgB)
        ).rejects.toMatchObject({
            statusCode: 404,
            code: "QUIZ_NOT_FOUND",
        });
    });
});
