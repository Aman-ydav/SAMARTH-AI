import request from "supertest";
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { createOrganisation as createOrganisationService } from "#modules/organisations/organisation.service.js";
import { createUser } from "#tests/factories/user.factory.js";
import { createAuthAgent } from "#tests/helpers/authAgent.js";
import { buildAuthApp, loginAs } from "#tests/helpers/authApp.js";
import { resetAuthDb, startAuthDb, stopTestDb } from "#tests/helpers/authDb.js";
import { expectError, expectSuccess } from "#tests/helpers/envelopes.js";

vi.mock("bcryptjs", async () =>
    (await import("#tests/helpers/fastBcrypt.js")).fastBcryptMock()
);

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

const OWN_ORGANISATION = "/api/v1/admin/organisation";
const SETTINGS = `${OWN_ORGANISATION}/settings`;

async function world() {
    const built = buildAuthApp();
    const platform = await createUser({ role: "superadmin" });
    const first = await createOrganisationService(
        {
            name: "First Statistics",
            code: "first-statistics",
        },
        { userId: platform._id, orgId: platform.orgId }
    );
    const second = await createOrganisationService(
        {
            name: "Second Statistics",
            code: "second-statistics",
        },
        { userId: platform._id, orgId: platform.orgId }
    );
    const admin = await createUser({ role: "admin", orgId: first.id });
    const learner = await createUser({ orgId: first.id });
    return {
        ...built,
        first,
        second,
        asAdmin: await loginAs(built.app, admin.email),
        asLearner: await loginAs(built.app, learner.email),
    };
}

describe("admin organisation routes", () => {
    it("requires authentication and an admin role", async () => {
        const { app, asLearner } = await world();
        const anonymous = await createAuthAgent(app);
        const routes = [
            { method: "get", path: OWN_ORGANISATION },
            {
                method: "patch",
                path: SETTINGS,
                body: {
                    settings: { allowGoogleLogin: false },
                    expectedVersion: 0,
                },
            },
        ];
        for (const { method, path, body } of routes) {
            let anonymousRequest =
                method === "get"
                    ? request(app).get(path)
                    : anonymous[method](path);
            let forbiddenRequest = asLearner.agent[method](path);
            if (body) {
                anonymousRequest = anonymousRequest.send(body);
                forbiddenRequest = forbiddenRequest.send(body);
            }
            expectError(await anonymousRequest, 401, "AUTH_REQUIRED");
            expectError(await forbiddenRequest, 403, "FORBIDDEN");
        }
    });

    it("reads and updates only the organisation bound to the session", async () => {
        const { asAdmin, first, second } = await world();
        const own = expectSuccess(await asAdmin.agent.get(OWN_ORGANISATION))
            .data.organisation;
        expect(own.id).toBe(first.id);
        expect(own.id).not.toBe(second.id);

        const updated = expectSuccess(
            await asAdmin.agent.patch(SETTINGS).send({
                settings: { allowGoogleLogin: false },
                expectedVersion: 0,
            })
        ).data.organisation;
        expect(updated.id).toBe(first.id);
        expect(updated.settings.allowGoogleLogin).toBe(false);
    });

    it("rejects unknown tenant fields and invalid settings", async () => {
        const { asAdmin, second } = await world();
        const base = {
            settings: { allowGoogleLogin: false },
            expectedVersion: 0,
        };
        expectError(
            await asAdmin.agent
                .patch(SETTINGS)
                .send({ ...base, orgId: second.id }),
            400,
            "VALIDATION_ERROR"
        );
        expectError(
            await asAdmin.agent.patch(SETTINGS).send({
                settings: { allowGoogleLogin: "false" },
                expectedVersion: 0,
            }),
            400,
            "VALIDATION_ERROR"
        );
    });

    it("returns a conflict for a stale settings version", async () => {
        const { asAdmin } = await world();
        const body = {
            settings: { allowSelfRegistration: false },
            expectedVersion: 8,
        };
        expectError(
            await asAdmin.agent.patch(SETTINGS).send(body),
            409,
            "CONFLICT"
        );
    });
});
