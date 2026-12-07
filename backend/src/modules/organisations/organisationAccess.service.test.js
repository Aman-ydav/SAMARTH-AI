import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_ORG_ID } from "#constants/org.js";
import { resetAuthDb, startAuthDb, stopTestDb } from "#tests/helpers/authDb.js";
import {
    assertGoogleLoginAllowed,
    assertOrganisationActive,
    assertOrganisationEmailAllowed,
    ensureDefaultOrganisation,
    getActiveOrganisationById,
    resolveOrganisationForSignup,
} from "./organisationAccess.service.js";
import { Organisation } from "./organisation.model.js";

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

const settings = {
    allowSelfRegistration: true,
    allowedEmailDomains: [],
    requireEmailVerification: true,
    allowGoogleLogin: true,
};

async function createOrganisation(overrides = {}) {
    return Organisation.create({
        name: "Regional Statistics",
        nameKey: "regional statistics",
        code: "regional",
        settings,
        ...overrides,
    });
}

describe("organisation access service", () => {
    it("ensures the stable default organisation idempotently", async () => {
        const first = await ensureDefaultOrganisation();
        const second = await ensureDefaultOrganisation();

        expect(first.id).toBe(DEFAULT_ORG_ID);
        expect(second.id).toBe(DEFAULT_ORG_ID);
        expect(first.settings.allowSelfRegistration).toBe(true);
        expect(await Organisation.countDocuments({})).toBe(1);
    });

    it("resolves only active organisations and validates active ids", async () => {
        const active = await getActiveOrganisationById(DEFAULT_ORG_ID);
        expect(active._id.toString()).toBe(DEFAULT_ORG_ID);
        await expect(
            assertOrganisationActive(DEFAULT_ORG_ID)
        ).resolves.toMatchObject({ _id: active._id });

        const inactive = await createOrganisation({
            deletedAt: new Date(),
        });
        await expect(
            getActiveOrganisationById(inactive.id)
        ).resolves.toBeNull();
        await expect(
            assertOrganisationActive(inactive.id)
        ).rejects.toMatchObject({
            statusCode: 403,
            code: "ORGANISATION_INACTIVE",
        });
    });

    it("allows exact and subdomain matches, and rejects other email domains", async () => {
        const organisation = await createOrganisation({
            settings: {
                ...settings,
                allowedEmailDomains: ["example.gov.in"],
            },
        });

        expect(() =>
            assertOrganisationEmailAllowed("USER@EXAMPLE.GOV.IN", organisation)
        ).not.toThrow();
        expect(() =>
            assertOrganisationEmailAllowed(
                "user@stats.example.gov.in",
                organisation
            )
        ).not.toThrow();
        expect(() =>
            assertOrganisationEmailAllowed("user@other.gov.in", organisation)
        ).toThrow(
            expect.objectContaining({
                statusCode: 403,
                code: "DOMAIN_NOT_ALLOWED",
            })
        );
        expect(() =>
            assertOrganisationEmailAllowed("user@example.test", {
                settings: { allowedEmailDomains: [] },
            })
        ).not.toThrow();
    });

    it("uses the default for signup and enforces registration and domain policy", async () => {
        await expect(
            resolveOrganisationForSignup({ email: "learner@example.test" })
        ).resolves.toMatchObject({ _id: expect.anything() });

        const restricted = await createOrganisation({
            settings: {
                ...settings,
                allowedEmailDomains: ["example.gov.in"],
            },
        });
        await expect(
            resolveOrganisationForSignup({
                organisationCode: restricted.code,
                email: "learner@stats.example.gov.in",
            })
        ).resolves.toMatchObject({ _id: restricted._id });
        await expect(
            resolveOrganisationForSignup({
                organisationCode: restricted.code,
                email: "learner@example.test",
            })
        ).rejects.toMatchObject({
            statusCode: 403,
            code: "DOMAIN_NOT_ALLOWED",
        });
        await expect(
            resolveOrganisationForSignup({
                organisationCode: "missing",
                email: "learner@example.test",
            })
        ).rejects.toMatchObject({
            statusCode: 403,
            code: "ORGANISATION_UNAVAILABLE",
        });

        const closed = await createOrganisation({
            name: "Closed Statistics",
            nameKey: "closed statistics",
            code: "closed",
            settings: { ...settings, allowSelfRegistration: false },
        });
        await expect(
            resolveOrganisationForSignup({
                organisationCode: closed.code,
                email: "learner@example.test",
            })
        ).rejects.toMatchObject({
            statusCode: 403,
            code: "ORGANISATION_UNAVAILABLE",
        });
    });

    it("enforces organisation Google-login settings", async () => {
        await expect(
            assertGoogleLoginAllowed(DEFAULT_ORG_ID)
        ).resolves.toMatchObject({ _id: expect.anything() });

        const restricted = await createOrganisation({
            settings: { ...settings, allowGoogleLogin: false },
        });
        await expect(
            assertGoogleLoginAllowed(restricted.id)
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("does not allow a malformed organisation id to reach a query", async () => {
        await expect(
            getActiveOrganisationById("invalid")
        ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_ID" });
    });
});
