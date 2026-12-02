import { describe, expect, it, vi } from "vitest";
import { createIgotAdapter, IGOT_MODES } from "./igot.adapter.js";
import { createMockIgotAdapter } from "./mock.adapter.js";

describe("iGOT Adapter Contract Tests", () => {
    it("defaults to mock adapter through config and requires zero network", async () => {
        const fetchSpy = vi.spyOn(globalThis, "fetch");
        const adapter = createIgotAdapter();

        expect(adapter.mode).toBe(IGOT_MODES.MOCK);
        expect(typeof adapter.listCourses).toBe("function");
        expect(typeof adapter.getCourse).toBe("function");
        expect(typeof adapter.getProgress).toBe("function");

        const res = await adapter.listCourses();
        expect(res.total).toBeGreaterThanOrEqual(100);
        expect(Array.isArray(res.items)).toBe(true);
        expect(fetchSpy).not.toHaveBeenCalled();
        fetchSpy.mockRestore();
    });

    it("provides at least 100 seed courses including NSSTA TPAC courses marked source: 'tpac'", async () => {
        const adapter = createMockIgotAdapter();
        const all = await adapter.listCourses({ limit: 200 });

        expect(all.total).toBeGreaterThanOrEqual(100);
        expect(all.items.length).toBeGreaterThanOrEqual(100);

        const tpacCourses = await adapter.listCourses({
            source: "tpac",
            limit: 200,
        });
        expect(tpacCourses.total).toBeGreaterThan(0);
        expect(tpacCourses.items.every((c) => c.source === "tpac")).toBe(true);
    });

    it("implements getCourse and returns null for unknown IDs", async () => {
        const adapter = createMockIgotAdapter();
        const course = await adapter.getCourse("igot_stat_01");

        expect(course).not.toBeNull();
        expect(course.id).toBe("igot_stat_01");
        expect(course.title).toBeTruthy();

        const missing = await adapter.getCourse("does_not_exist_999");
        expect(missing).toBeNull();
    });

    it("implements getProgress returning structured mock learner progress", async () => {
        const adapter = createMockIgotAdapter();
        const progress = await adapter.getProgress("user_123", "igot_stat_01");

        expect(progress).toEqual({
            userId: "user_123",
            externalId: "igot_stat_01",
            status: "enrolled",
            progressPercent: 0,
            lastAccessedAt: null,
        });
    });

    it("selects live adapter placeholder when config.igot.mode is 'live'", async () => {
        const adapter = createIgotAdapter({ config: { igot: { mode: "live" } } });
        expect(adapter.mode).toBe(IGOT_MODES.LIVE);
        expect(() => adapter.listCourses()).toThrow();
    });
});
