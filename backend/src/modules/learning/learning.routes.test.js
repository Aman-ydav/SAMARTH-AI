import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { createUser } from "#tests/factories/user.factory.js";
import { createAuthAgent } from "#tests/helpers/authAgent.js";
import { buildAuthApp, loginAs } from "#tests/helpers/authApp.js";
import {
    resetAuthDb,
    startAuthDb,
    stopTestDb,
} from "#tests/helpers/authDb.js";
import { UserCompetency } from "../competency/userCompetency.model.js";
import { Enrolment } from "./enrolment.model.js";

vi.mock("bcryptjs", async () =>
    (await import("#tests/helpers/fastBcrypt.js")).fastBcryptMock()
);

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

async function setupWorld(configOverrides) {
    const built = buildAuthApp(
        configOverrides ? { env: configOverrides } : undefined
    );
    const admin = await createUser({
        role: "admin",
        email: "admin-learn@example.test",
    });
    const superadmin = await createUser({
        role: "superadmin",
        email: "super-learn@example.test",
    });
    const learner = await createUser({
        role: "learner",
        email: "learner-learn@example.test",
    });
    const intruder = await createUser({
        role: "learner",
        email: "intruder-learn@example.test",
    });

    return {
        ...built,
        admin,
        superadmin,
        learner,
        intruder,
        asAdmin: await loginAs(built.app, admin.email),
        asSuperadmin: await loginAs(built.app, superadmin.email),
        asLearner: await loginAs(built.app, learner.email),
        asIntruder: await loginAs(built.app, intruder.email),
    };
}

describe("POST /api/v1/learning/admin/sync", () => {
    it("returns 401 without session and 403 for non-admin learners", async () => {
        const { app, asLearner } = await setupWorld();
        const anon = await createAuthAgent(app);
        const resAnon = await anon.post("/api/v1/learning/admin/sync");
        expect(resAnon.status).toBe(401);

        const resLearner = await asLearner.agent.post(
            "/api/v1/learning/admin/sync"
        );
        expect(resLearner.status).toBe(403);
    });

    it("returns HTTP 202 with sync summary for admin and is idempotent on repeat", async () => {
        const { asAdmin, asSuperadmin } = await setupWorld();

        const res1 = await asAdmin.agent.post("/api/v1/learning/admin/sync");
        expect(res1.status).toBe(202);
        expect(res1.body.success).toBe(true);
        expect(res1.body.data.total).toBeGreaterThanOrEqual(100);
        expect(res1.body.data.upsertedCount).toBe(res1.body.data.total);

        const res2 = await asSuperadmin.agent.post(
            "/api/v1/learning/admin/sync"
        );
        expect(res2.status).toBe(202);
        expect(res2.body.data.upsertedCount).toBe(0);
        expect(res2.body.data.modifiedCount).toBe(0);
    });
});

describe("POST /api/v1/learning/me/enrolments/:id/simulate-completion", () => {
    it("enrols learner, simulates completion in mock mode, raises competency, and returns gap summary", async () => {
        const { asAdmin, asLearner, asIntruder, learner } = await setupWorld();
        await asAdmin.agent.post("/api/v1/learning/admin/sync");

        await UserCompetency.create({
            userId: learner._id,
            competencyId: "S02",
            currentLevel: 1,
        });

        const enrolRes = await asLearner.agent
            .post("/api/v1/learning/me/enrolments")
            .send({ courseId: "igot_stat_01" });
        expect(enrolRes.status).toBe(200);
        const enrolmentId = enrolRes.body.data.enrolment.id;

        // Intruder receives 404 (ownership scoping)
        const intruderRes = await asIntruder.agent.post(
            `/api/v1/learning/me/enrolments/${enrolmentId}/simulate-completion`
        );
        expect(intruderRes.status).toBe(404);

        // Owner receives 200 and updated gap summary
        const simRes = await asLearner.agent.post(
            `/api/v1/learning/me/enrolments/${enrolmentId}/simulate-completion`
        );
        expect(simRes.status).toBe(200);
        expect(simRes.body.success).toBe(true);
        expect(simRes.body.data.enrolment.status).toBe("completed");
        expect(simRes.body.data.enrolment.progressPercent).toBe(100);
        expect(simRes.body.data.updatedCompetency.currentLevel).toBe(3);
        expect(simRes.body.data.gapSummary.readinessScore).toBeGreaterThan(0);
    });

    it("returns 404 when IGOT_MODE is not mock", async () => {
        const { asLearner, learner } = await setupWorld({
            IGOT_MODE: "live",
        });
        const enrolment = await Enrolment.create({
            userId: learner._id,
            courseId: "igot_stat_01",
            status: "enrolled",
            progressPercent: 0,
        });

        const res = await asLearner.agent.post(
            `/api/v1/learning/me/enrolments/${enrolment._id}/simulate-completion`
        );
        expect(res.status).toBe(404);
    });
});
