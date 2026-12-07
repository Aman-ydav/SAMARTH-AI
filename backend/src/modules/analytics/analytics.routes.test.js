import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { Competency } from "#modules/competency/competency.model.js";
import { RoleProfile } from "#modules/competency/roleProfile.model.js";
import { UserCompetency } from "#modules/competency/userCompetency.model.js";
import { Enrolment } from "#modules/learning/enrolment.model.js";
import { createUser, newObjectId } from "#tests/factories/user.factory.js";
import { createAuthAgent } from "#tests/helpers/authAgent.js";
import { buildAuthApp, loginAs } from "#tests/helpers/authApp.js";
import {
    resetAuthDb,
    startAuthDb,
    stopTestDb,
} from "#tests/helpers/authDb.js";

vi.mock("bcryptjs", async () =>
    (await import("#tests/helpers/fastBcrypt.js")).fastBcryptMock()
);

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

const BASE = "/api/v1/admin/analytics";

async function setupWorld() {
    const built = buildAuthApp();
    const admin = await createUser({
        role: "admin",
        email: "analytics-admin@example.test",
    });
    const learner = await createUser({
        orgId: admin.orgId,
        email: "analytics-learner@example.test",
        department: "Research",
        targetRole: "analyst",
        lastLoginAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    });
    const foreign = await createUser({
        orgId: newObjectId(),
        email: "analytics-foreign@example.test",
        department: "Foreign",
        targetRole: "analyst",
    });
    const profile = await createUser({
        role: "superadmin",
        orgId: admin.orgId,
        email: "analytics-superadmin@example.test",
    });
    const competencyIds = ["A01", "A02"];
    await Promise.all(
        competencyIds.map((id) =>
            Competency.create({
                _id: id,
                name: `Competency ${id}`,
                domain: "Statistical",
                description: `Description ${id}`,
                levels: Array.from({ length: 6 }, (_, level) => ({
                    level,
                    name: `Level ${level}`,
                    description: `Level ${level} description`,
                })),
            })
        )
    );
    await RoleProfile.create({
        _id: "analyst",
        title: "Analyst",
        department: "Research",
        description: "Analyst role",
        requiredCompetencies: [
            { competencyId: "A01", minimumLevel: 3, weight: 1 },
            { competencyId: "A02", minimumLevel: 2, weight: 2 },
        ],
    });
    await UserCompetency.create([
        {
            userId: learner._id,
            competencyId: "A01",
            currentLevel: 2,
            evidence: [
                {
                    type: "course_completion",
                    previousLevel: 1,
                    level: 2,
                    earnedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
                },
                {
                    type: "quiz_attempt",
                    previousLevel: 2,
                    level: 3,
                    earnedAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
                },
                {
                    type: "course_completion",
                    previousLevel: 3,
                    level: 4,
                    earnedAt: new Date(Date.now() - 75 * 24 * 60 * 60 * 1000),
                },
            ],
        },
        {
            userId: learner._id,
            competencyId: "A02",
            currentLevel: 1,
        },
        {
            userId: foreign._id,
            competencyId: "A01",
            currentLevel: 0,
        },
    ]);
    await Enrolment.create([
        {
            userId: learner._id,
            courseId: "course-complete",
            status: "completed",
        },
        {
            userId: learner._id,
            courseId: "course-active",
            status: "in_progress",
        },
        {
            userId: foreign._id,
            courseId: "course-foreign",
            status: "completed",
        },
    ]);

    return {
        ...built,
        admin,
        learner,
        foreign,
        profile,
        asAdmin: await loginAs(built.app, admin.email),
        asSuperadmin: await loginAs(built.app, profile.email),
    };
}

describe("GET /admin/analytics/*", () => {
    it("requires an admin role and allows both admin roles", async () => {
        const { app, asAdmin, asSuperadmin } = await setupWorld();
        const anonymous = await createAuthAgent(app);
        expect((await anonymous.get(`${BASE}/summary`)).status).toBe(401);

        const learner = await createUser({ email: "analytics-reader@example.test" });
        const asLearner = await loginAs(app, learner.email);
        expect((await asLearner.agent.get(`${BASE}/summary`)).status).toBe(403);
        expect((await asAdmin.agent.get(`${BASE}/summary`)).status).toBe(200);
        expect((await asSuperadmin.agent.get(`${BASE}/summary`)).status).toBe(
            200
        );
    });

    it("returns tenant-scoped heatmap and top-gap results", async () => {
        const { asAdmin } = await setupWorld();
        const heatmap = await asAdmin.agent.get(`${BASE}/heatmap`);
        expect(heatmap.status).toBe(200);
        expect(heatmap.body.data.rows).toEqual([
            {
                department: "Research",
                competencyId: "A01",
                averageLevel: 2,
                learnerCount: 1,
            },
            {
                department: "Research",
                competencyId: "A02",
                averageLevel: 1,
                learnerCount: 1,
            },
        ]);

        const gaps = await asAdmin.agent.get(`${BASE}/top-gaps`);
        expect(gaps.status).toBe(200);
        expect(gaps.body.data.gaps).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    competencyId: "A01",
                    learnerCountBelowRequired: 1,
                }),
                expect.objectContaining({
                    competencyId: "A02",
                    learnerCountBelowRequired: 1,
                }),
            ])
        );
        expect(JSON.stringify(heatmap.body)).not.toContain("Foreign");
    });

    it("returns the summary, rolling training outcomes, and department readiness", async () => {
        const { asAdmin } = await setupWorld();
        const summary = await asAdmin.agent.get(`${BASE}/summary`);
        expect(summary.status).toBe(200);
        expect(summary.body.data.summary).toMatchObject({
            totalLearners: 1,
            activeLearnersLast30Days: 1,
            averageRoleReadiness: 57.1,
            courseCompletionRate: 50,
        });

        const effectiveness = await asAdmin.agent.get(
            `${BASE}/effectiveness`
        );
        expect(effectiveness.status).toBe(200);
        expect(effectiveness.body.data.buckets).toEqual([
            expect.objectContaining({
                bucket: "30-day",
                eventCount: 1,
                averageLevelChange: 1,
            }),
            expect.objectContaining({
                bucket: "60-day",
                eventCount: 2,
                averageLevelChange: 1,
            }),
            expect.objectContaining({
                bucket: "90-day",
                eventCount: 3,
                averageLevelChange: 1,
            }),
        ]);

        const departments = await asAdmin.agent.get(`${BASE}/departments`);
        expect(departments.status).toBe(200);
        expect(departments.body.data.departments).toEqual([
            {
                department: "Research",
                learnerCount: 1,
                averageReadiness: 57.1,
            },
        ]);
    });

    it("rejects unknown query parameters", async () => {
        const { asAdmin } = await setupWorld();
        expect(
            (await asAdmin.agent.get(`${BASE}/heatmap?orgId=other`)).status
        ).toBe(400);
    });
});
