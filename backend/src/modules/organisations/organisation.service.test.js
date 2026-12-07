import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { DEFAULT_ORG_ID } from "#constants/org.js";
import { AUDIT_ACTIONS } from "#constants/auditActions.js";
import { AuditLog } from "#modules/audit/auditLog.model.js";
import { createUser, newObjectId } from "#tests/factories/user.factory.js";
import { resetAuthDb, startAuthDb, stopTestDb } from "#tests/helpers/authDb.js";
import {
    createOrganisation,
    deactivateOrganisation,
    listOrganisations,
    restoreOrganisation,
    updateOrganisation,
} from "./organisation.service.js";

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

vi.mock("bcryptjs", async () =>
    (await import("#tests/helpers/fastBcrypt.js")).fastBcryptMock()
);

const settings = {
    allowSelfRegistration: true,
    allowedEmailDomains: [],
    requireEmailVerification: true,
    allowGoogleLogin: true,
};

async function actor() {
    const user = await createUser({ role: "superadmin" });
    return { userId: user._id, orgId: user.orgId };
}

async function create(input, who) {
    return createOrganisation(
        {
            name: "National Statistics Office",
            code: "national-statistics",
            settings,
            ...input,
        },
        who
    );
}

describe("organisation management service", () => {
    it("creates and lists active organisations with normalized search and pagination", async () => {
        const who = await actor();
        const created = await create({}, who);

        expect(created).toMatchObject({
            name: "National Statistics Office",
            code: "national-statistics",
            active: true,
            version: 0,
            settings,
        });
        expect(created.createdAt).toBeInstanceOf(Date);
        expect(created.updatedAt).toBeInstanceOf(Date);
        expect(
            await AuditLog.countDocuments({
                action: AUDIT_ACTIONS.ORGANISATION_CREATED,
                entityId: created.id,
            })
        ).toBe(1);

        const result = await listOrganisations({
            q: "NATIONAL",
            status: "active",
            page: 1,
            limit: 1,
        });
        expect(result.items.map(({ id }) => id)).toEqual([created.id]);
        expect(result.meta).toMatchObject({
            page: 1,
            limit: 1,
            total: 1,
            totalPages: 1,
        });
    });

    it("updates only supplied fields and rejects stale versions", async () => {
        const who = await actor();
        const created = await create({}, who);

        const updated = await updateOrganisation(
            created.id,
            {
                name: "National Data Office",
                expectedVersion: 0,
            },
            who
        );
        expect(updated).toMatchObject({
            name: "National Data Office",
            code: "national-statistics",
            version: 1,
        });
        expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(
            created.updatedAt.getTime()
        );
        expect(
            await AuditLog.countDocuments({
                action: AUDIT_ACTIONS.ORGANISATION_UPDATED,
                entityId: created.id,
            })
        ).toBe(1);

        await expect(
            updateOrganisation(
                created.id,
                { code: "changed-code", expectedVersion: 0 },
                who
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });
    });

    it("maps duplicate names and codes to conflicts on create and update", async () => {
        const who = await actor();
        await create({}, who);
        const other = await create(
            {
                name: "Regional Statistics Office",
                code: "regional-statistics",
            },
            who
        );

        await expect(
            create(
                {
                    name: "Another Statistics Office",
                    code: "national-statistics",
                },
                who
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });

        await expect(
            updateOrganisation(
                other.id,
                { name: "National Statistics Office", expectedVersion: 0 },
                who
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });
    });

    it("reports invalid identifiers and missing organisations", async () => {
        const who = await actor();
        await expect(
            updateOrganisation(
                "not-an-object-id",
                { name: "Changed Name", expectedVersion: 0 },
                who
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_ID" });

        const missingId = String(newObjectId());
        await expect(
            updateOrganisation(
                missingId,
                { name: "Changed Name", expectedVersion: 0 },
                who
            )
        ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
        await expect(
            deactivateOrganisation(missingId, who)
        ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
        await expect(restoreOrganisation(missingId, who)).rejects.toMatchObject(
            { statusCode: 404, code: "NOT_FOUND" }
        );
    });

    it("protects the default organisation and validates lifecycle transitions", async () => {
        const who = await actor();
        await expect(
            deactivateOrganisation(DEFAULT_ORG_ID, who)
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });

        const created = await create({}, who);
        await expect(
            restoreOrganisation(created.id, who)
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });
        const inactive = await deactivateOrganisation(created.id, who);
        expect(inactive.active).toBe(false);
        const restored = await restoreOrganisation(created.id, who);
        expect(restored.active).toBe(true);
        await expect(
            restoreOrganisation(created.id, who)
        ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });
    });

    it("filters deleted records and searches by organisation code", async () => {
        const who = await actor();
        const created = await create({}, who);
        await deactivateOrganisation(created.id, who);

        const inactive = await listOrganisations({ status: "inactive" });
        expect(inactive.items.map(({ id }) => id)).toContain(created.id);
        expect(
            (
                await listOrganisations({
                    status: "active",
                    q: "NATIONAL-STATISTICS",
                })
            ).items
        ).toEqual([]);
        expect(
            (
                await listOrganisations({
                    status: "inactive",
                    q: "national-statistics",
                })
            ).items.map(({ id }) => id)
        ).toContain(created.id);
    });
});
