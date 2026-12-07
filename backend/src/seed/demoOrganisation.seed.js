import crypto from "node:crypto";
import mongoose from "mongoose";
import { env } from "#config/env.js";
import { Competency } from "#modules/competency/competency.model.js";
import { UserCompetency } from "#modules/competency/userCompetency.model.js";
import { Quiz } from "#modules/assessment/quiz.model.js";
import { QuizAttempt } from "#modules/assessment/quizAttempt.model.js";
import { Enrolment } from "#modules/learning/enrolment.model.js";
import { Course } from "#modules/learning/course.model.js";
import { Organisation } from "#modules/organisations/organisation.model.js";
import { User } from "#modules/users/user.model.js";

const ORGANISATION = {
    name: "Demo Analytics Organisation",
    nameKey: "demo analytics organisation",
    code: "demo-analytics",
};
const DEPARTMENTS = Object.freeze([
    { name: "Survey Operations", role: "statistical_officer" },
    { name: "Data and Analytics", role: "data_analyst" },
    { name: "Field Operations", role: "field_investigator" },
    { name: "Programme Research", role: "iss_probationer" },
    { name: "Digital Services", role: "data_analyst" },
]);
const UNUSABLE_PASSWORD_HASH = "!unusable-demo-seed-password!";
const EVIDENCE_LIMIT = 50;

const daysAgo = (now, days) =>
    new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
const emailFor = (index) =>
    `demo.learner.${String(index).padStart(2, "0")}@demo.example.com`;
const courseIdFor = (competencyId) =>
    `demo-course-${competencyId.toLowerCase()}`;
const quizIdFor = (competencyId) =>
    `demo-quiz-${competencyId.toLowerCase()}`;
const stableAttemptId = (learnerIndex, skillIndex) => {
    const key = `${String(learnerIndex).padStart(2, "0")}${String(skillIndex).padStart(2, "0")}`;
    return new mongoose.Types.ObjectId(
        crypto.createHash("sha256").update(key).digest("hex").slice(0, 24)
    );
};

async function ensureDemoOrganisation() {
    const organisation = await Organisation.findOne({
        code: ORGANISATION.code,
    }).select("+isDemo");
    if (organisation) {
        if (!organisation.isDemo) {
            throw new Error(
                `Organisation code ${ORGANISATION.code} is already in use`
            );
        }
        return organisation;
    }

    const archived = await Organisation.findOne({ code: ORGANISATION.code })
        .setOptions({ withDeleted: true })
        .select("+isDemo")
        .sort({ updatedAt: -1 });
    if (archived) {
        if (!archived.isDemo) {
            throw new Error(
                `Organisation code ${ORGANISATION.code} is already in use`
            );
        }
        archived.deletedAt = null;
        await archived.save();
        return archived;
    }

    return Organisation.create({
        ...ORGANISATION,
        isDemo: true,
        settings: {
            allowSelfRegistration: false,
            requireEmailVerification: true,
            allowGoogleLogin: false,
        },
    });
}

function learnerRecord(index, orgId, now) {
    const department = DEPARTMENTS[(index - 1) % DEPARTMENTS.length];
    return {
        orgId,
        isDemo: true,
        email: emailFor(index),
        name: `Demo Learner ${String(index).padStart(2, "0")}`,
        passwordHash: UNUSABLE_PASSWORD_HASH,
        emailVerified: true,
        emailVerifiedAt: daysAgo(now, 120),
        authProviders: ["local"],
        role: "learner",
        status: "active",
        deletedAt: null,
        mustChangePassword: true,
        department: department.name,
        targetRole: department.role,
        designation: `Demo ${department.name} Officer`,
        lastLoginAt:
            index % 4 === 0
                ? daysAgo(now, 40 + (index % 50))
                : daysAgo(now, 2 + ((index * 3) % 28)),
        createdAt: daysAgo(now, 120 + (index % 30)),
    };
}

function courseRecord(competency) {
    return {
        _id: courseIdFor(competency._id),
        isDemo: true,
        externalId: courseIdFor(competency._id),
        source: "internal",
        title: `Demo learning: ${competency.name}`,
        provider: "MoSPI Portal",
        domain: competency.domain,
        competencyId: competency._id,
        targetLevel: 3,
        durationHours: 4 + (competency._id.charCodeAt(1) % 5),
        rating: 4.2,
        url: `https://example.com/demo/courses/${competency._id.toLowerCase()}`,
        description: `Synthetic demonstration course for ${competency.name}.`,
        curriculum: ["Foundations", "Applied practice", "Knowledge check"],
    };
}

function quizRecord(competency, orgId) {
    return {
        _id: quizIdFor(competency._id),
        isDemo: true,
        organisationId: orgId,
        title: `Demo assessment: ${competency.name}`,
        domain: competency.domain,
        competencyId: competency._id,
        level: 2,
        timeLimitMinutes: 10,
        passingScorePercent: 70,
        description: `Synthetic demonstration quiz for ${competency.name}.`,
        questions: [
            {
                id: "demo-question-1",
                isDemo: true,
                question: `Which statement best describes ${competency.name}?`,
                options: ["Option A", "Option B", "Option C"],
                correctOptionIndex: 1,
                explanation: "The second option is the synthetic answer key.",
            },
            {
                id: "demo-question-2",
                isDemo: true,
                question: `Choose the next step for ${competency.name}.`,
                options: ["Option A", "Option B", "Option C"],
                correctOptionIndex: 0,
                explanation: "The first option is the synthetic answer key.",
            },
            {
                id: "demo-question-3",
                isDemo: true,
                question: `Select a practical application of ${competency.name}.`,
                options: ["Option A", "Option B", "Option C"],
                correctOptionIndex: 2,
                explanation: "The third option is the synthetic answer key.",
            },
        ],
    };
}

function attemptRecord(learnerIndex, skillIndex, learnerId, competency, now) {
    const passed = (learnerIndex + skillIndex) % 4 !== 0;
    const scorePercent = passed ? 100 : 67;
    const submittedAt = daysAgo(
        now,
        50 + ((learnerIndex * 11 + skillIndex * 13) % 21)
    );
    return {
        _id: stableAttemptId(learnerIndex, skillIndex),
        isDemo: true,
        userId: learnerId,
        quizId: quizIdFor(competency._id),
        answers: [
            {
                questionId: "demo-question-1",
                isDemo: true,
                questionText: `Which statement best describes ${competency.name}?`,
                selectedOptionIndex: passed ? 1 : 0,
                isCorrect: passed,
                correctOptionIndex: 1,
                explanation: "Synthetic answer explanation.",
            },
            {
                questionId: "demo-question-2",
                isDemo: true,
                questionText: `Choose the next step for ${competency.name}.`,
                selectedOptionIndex: 0,
                isCorrect: true,
                correctOptionIndex: 0,
                explanation: "Synthetic answer explanation.",
            },
            {
                questionId: "demo-question-3",
                isDemo: true,
                questionText: `Select a practical application of ${competency.name}.`,
                selectedOptionIndex: 2,
                isCorrect: true,
                correctOptionIndex: 2,
                explanation: "Synthetic answer explanation.",
            },
        ],
        scorePercent,
        passed,
        feedback: passed
            ? "Synthetic passing attempt."
            : "Synthetic attempt below the passing threshold.",
        submittedAt,
        createdAt: submittedAt,
    };
}

function enrolmentRecord(learnerIndex, skillIndex, learnerId, competency, now) {
    const state = (learnerIndex + skillIndex) % 3;
    const completed = state !== 0;
    const enrolledAt = daysAgo(now, 80 + (learnerIndex % 10));
    const completedAt = completed
        ? daysAgo(now, 12 + ((learnerIndex + skillIndex) % 30))
        : undefined;
    return {
        userId: learnerId,
        courseId: courseIdFor(competency._id),
        isDemo: true,
        status: completed ? "completed" : state === 0 ? "in_progress" : "enrolled",
        progressPercent: completed ? 100 : state === 0 ? 35 + (learnerIndex % 50) : 0,
        enrolledAt,
        ...(completedAt ? { completedAt } : {}),
        createdAt: enrolledAt,
    };
}

function competencyRecord(
    learnerIndex,
    skillIndex,
    learnerId,
    competency,
    now
) {
    const initialLevel = 1 + ((learnerIndex + skillIndex) % 2);
    const quizPassed = (learnerIndex + skillIndex) % 4 !== 0;
    const courseCompleted = (learnerIndex + skillIndex) % 3 !== 0;
    const afterQuiz = quizPassed ? Math.min(5, initialLevel + 1) : initialLevel;
    const finalLevel = courseCompleted
        ? Math.max(afterQuiz, 3)
        : afterQuiz;
    const evidence = [
        {
            type: "self_assessment",
            score: initialLevel * 20,
            previousLevel: 0,
            level: initialLevel,
            isDemo: true,
            notes: "Synthetic baseline assessment.",
            earnedAt: daysAgo(now, 88),
        },
    ];
    if (quizPassed) {
        evidence.push({
            type: "quiz_attempt",
            sourceId: String(stableAttemptId(learnerIndex, skillIndex)),
            score: 100,
            previousLevel: initialLevel,
            level: afterQuiz,
            isDemo: true,
            notes: "Synthetic passing quiz evidence.",
            earnedAt: daysAgo(
                now,
                50 + ((learnerIndex * 11 + skillIndex * 13) % 21)
            ),
        });
    }
    if (courseCompleted) {
        evidence.push({
            type: "course_completion",
            sourceId: courseIdFor(competency._id),
            score: 100,
            previousLevel: afterQuiz,
            level: finalLevel,
            isDemo: true,
            notes: "Synthetic course completion evidence.",
            earnedAt: daysAgo(
                now,
                12 + ((learnerIndex + skillIndex) % 30)
            ),
        });
    }
    return {
        userId: learnerId,
        competencyId: competency._id,
        isDemo: true,
        currentLevel: finalLevel,
        confidenceScore: 0.65 + ((learnerIndex + 1) % 4) * 0.08,
        evidence: evidence.slice(-EVIDENCE_LIMIT),
        lastAssessedAt: evidence[evidence.length - 1].earnedAt,
        createdAt: daysAgo(now, 88),
    };
}

const insertOnly = (filter, document) => ({
    updateOne: {
        filter,
        update: { $setOnInsert: document },
        upsert: true,
    },
});

export async function seed({ log, config = env } = {}) {
    if (config.isProduction) {
        throw new Error("Demo seed data is never allowed in production");
    }

    const now = new Date();
    const organisation = await ensureDemoOrganisation();
    const competencies = await Competency.find()
        .sort({ _id: 1 })
        .limit(8)
        .lean();
    if (competencies.length < 8) {
        throw new Error("Seed the competency framework before demo analytics data");
    }

    await Course.bulkWrite(
        competencies.map((competency) =>
            insertOnly({ _id: courseIdFor(competency._id) }, courseRecord(competency))
        ),
        { ordered: true }
    );
    await Quiz.bulkWrite(
        competencies.map((competency) =>
            insertOnly({ _id: quizIdFor(competency._id) }, quizRecord(competency, organisation._id))
        ),
        { ordered: true }
    );

    const userOperations = Array.from({ length: 60 }, (_, offset) => {
        const index = offset + 1;
        return insertOnly(
            { email: emailFor(index) },
            learnerRecord(index, organisation._id, now)
        );
    });
    await User.bulkWrite(userOperations, { ordered: true });

    const users = await User.find({
        orgId: organisation._id,
        $or: userOperations.map((operation) => ({
            email: operation.updateOne.update.$setOnInsert.email,
        })),
    })
        .select("_id email")
        .limit(60)
        .lean();
    const userByEmail = new Map(users.map((user) => [user.email, user._id]));

    const competencyOperations = [];
    const enrolmentOperations = [];
    const attemptOperations = [];
    for (let learnerIndex = 1; learnerIndex <= 60; learnerIndex++) {
        const learnerId = userByEmail.get(emailFor(learnerIndex));
        if (!learnerId) {
            throw new Error(`Demo learner ${learnerIndex} was not created`);
        }
        for (const [skillIndex, competency] of competencies.entries()) {
            const attempt = attemptRecord(
                learnerIndex,
                skillIndex,
                learnerId,
                competency,
                now
            );
            competencyOperations.push(
                insertOnly(
                    { userId: learnerId, competencyId: competency._id },
                    competencyRecord(
                        learnerIndex,
                        skillIndex,
                        learnerId,
                        competency,
                        now
                    )
                )
            );
            enrolmentOperations.push(
                insertOnly(
                    { userId: learnerId, courseId: courseIdFor(competency._id) },
                    enrolmentRecord(
                        learnerIndex,
                        skillIndex,
                        learnerId,
                        competency,
                        now
                    )
                )
            );
            attemptOperations.push(
                insertOnly({ _id: attempt._id }, attempt)
            );
        }
    }

    await UserCompetency.bulkWrite(competencyOperations, { ordered: true });
    await Enrolment.bulkWrite(enrolmentOperations, { ordered: true });
    await QuizAttempt.bulkWrite(attemptOperations, { ordered: true });
    const result = {
        organisationId: String(organisation._id),
        learners: users.length,
        competenciesPerLearner: competencies.length,
        courseEnrolments: enrolmentOperations.length,
        quizAttempts: attemptOperations.length,
    };
    log?.info?.(result, "demo analytics organisation seeded");
    return result;
}
