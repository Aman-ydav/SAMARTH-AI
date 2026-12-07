import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { resetAuthDb, startAuthDb, stopTestDb } from "#tests/helpers/authDb.js";
import { Organisation } from "./organisation.model.js";

beforeAll(startAuthDb);
afterAll(stopTestDb);
beforeEach(resetAuthDb);

describe("Organisation timestamps", () => {
    it("sets creation and update timestamps when a document is saved", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        try {
            vi.setSystemTime(new Date("2025-01-01T00:00:00.000Z"));
            const organisation = await Organisation.create({
                name: "Regional Statistics",
                nameKey: "regional statistics",
                code: "regional",
            });
            const createdAt = organisation.createdAt;

            vi.setSystemTime(new Date("2025-01-01T00:00:01.000Z"));
            organisation.name = "Regional Data Statistics";
            organisation.nameKey = "regional data statistics";
            await organisation.save();

            expect(createdAt).toEqual(new Date("2025-01-01T00:00:00.000Z"));
            expect(organisation.updatedAt).toEqual(
                new Date("2025-01-01T00:00:01.000Z")
            );
            expect(organisation.updatedAt.getTime()).toBeGreaterThan(
                createdAt.getTime()
            );
        } finally {
            vi.useRealTimers();
        }
    });
});
