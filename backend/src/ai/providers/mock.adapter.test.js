import { describe, expect, it } from "vitest";
import { createMockProvider } from "./mock.adapter.js";

describe("mock LLM provider", () => {
    it("returns deterministic structured output without any network dependency", async () => {
        const provider = createMockProvider();
        const request = { task: "mcq-generation", promptVersion: "mcq-v1" };

        const first = await provider.generate(request);
        const second = await provider.generate(request);

        expect(first).toEqual(second);
        expect(first.questions[0]).toMatchObject({
            correctKey: "B",
            sourceChunkId: expect.any(String),
            competencyId: expect.any(String),
        });
        expect(first.questions[0].options).toHaveLength(4);
    });
});
