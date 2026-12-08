import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { env } from "#config/env.js";
import { createLlmService } from "./llmService.js";
import { mcqV1Prompt } from "./prompts/mcq-v1.prompt.js";
import { createMockProvider } from "./providers/mock.adapter.js";

const request = (overrides = {}) => ({
    task: "mcq-generation",
    promptVersion: "mcq-v1",
    input: {
        competencyId: "sampling",
        competencyName: "Survey design",
        contentId: "content-opaque",
        chunks: [
            { id: "chunk-opaque", text: "Sampling uses a defined method." },
        ],
    },
    schema: z.object({ questions: z.array(z.object({ stem: z.string() })) }),
    ...overrides,
});

const silentLog = () => ({ info: vi.fn(), error: vi.fn() });

describe("llmService", () => {
    it("generates and returns schema-validated output with the default mock provider", async () => {
        const log = silentLog();
        const service = createLlmService({ log });
        const result = await service.generate(
            request({ schema: z.object({ questions: z.array(z.unknown()) }) })
        );

        expect(result.questions).toHaveLength(1);
        expect(log.info).toHaveBeenCalledWith(
            expect.objectContaining({
                task: "mcq-generation",
                promptVersion: "mcq-v1",
                inputTokens: expect.any(Number),
                outputTokens: expect.any(Number),
                provider: "mock",
                status: "success",
            }),
            "llm generation completed"
        );
        expect(env.llm.provider).toBe("mock");
    });

    it("performs exactly one repair with the original task and prompt version", async () => {
        const outputs = [
            { unexpected: true },
            { questions: [{ stem: "repaired" }] },
        ];
        const calls = [];
        const service = createLlmService({
            log: silentLog(),
            providers: {
                mock: createMockProvider({
                    respond: async (call) => {
                        calls.push(call);
                        return outputs[calls.length - 1];
                    },
                }),
            },
        });

        await expect(service.generate(request())).resolves.toEqual({
            questions: [{ stem: "repaired" }],
        });
        expect(calls).toHaveLength(2);
        expect(
            calls.map(({ task, promptVersion }) => [task, promptVersion])
        ).toEqual([
            ["mcq-generation", "mcq-v1"],
            ["mcq-generation", "mcq-v1"],
        ]);
        expect(calls[1].repair).toMatchObject({
            previousOutput: { unexpected: true },
            validationIssues: [
                expect.objectContaining({
                    code: "invalid_type",
                    path: ["questions"],
                }),
            ],
        });
    });

    it("returns a controlled error after a single unsuccessful repair", async () => {
        const respond = vi.fn(async () => ({ unexpected: true }));
        const log = silentLog();
        const service = createLlmService({
            log,
            providers: { mock: createMockProvider({ respond }) },
        });

        await expect(service.generate(request())).rejects.toMatchObject({
            code: "AI_UNAVAILABLE",
            statusCode: 503,
        });
        expect(respond).toHaveBeenCalledTimes(2);
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ status: "failure", provider: "mock" }),
            "llm generation failed"
        );
    });

    it("rejects missing and unsupported task or prompt versions", async () => {
        const service = createLlmService({ log: silentLog() });
        for (const input of [
            request({ promptVersion: undefined }),
            request({ promptVersion: "mcq-v2" }),
            request({ task: "unsupported-task" }),
        ]) {
            await expect(service.generate(input)).rejects.toMatchObject({
                code: "BAD_REQUEST",
                statusCode: 400,
            });
        }
    });

    it("does not log unsupported task or prompt values", async () => {
        const log = silentLog();
        const service = createLlmService({ log });
        const privateValue = "private@example.test";

        await expect(
            service.generate(
                request({ task: privateValue, promptVersion: privateValue })
            )
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });

        expect(JSON.stringify(log.error.mock.calls)).not.toContain(
            privateValue
        );
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({
                task: "unsupported",
                promptVersion: "unsupported",
            }),
            "llm generation failed"
        );
    });

    it("wraps provider errors without exposing the provider message", async () => {
        const service = createLlmService({
            log: silentLog(),
            providers: {
                mock: createMockProvider({
                    respond: async () => {
                        throw new Error("private provider response");
                    },
                }),
            },
        });

        await expect(service.generate(request())).rejects.toMatchObject({
            code: "AI_UNAVAILABLE",
            message: "The AI service is unavailable.",
        });
    });

    it("fails closed when a real provider is selected but has no adapter", async () => {
        const log = silentLog();
        const service = createLlmService({
            config: { provider: "openai" },
            log,
        });

        await expect(service.generate(request())).rejects.toMatchObject({
            code: "AI_UNAVAILABLE",
        });
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ provider: "openai", status: "failure" }),
            "llm generation failed"
        );
    });

    it("does not forward or log identifying fields, emails, employee IDs, or source text", async () => {
        const log = silentLog();
        let captured;
        const service = createLlmService({
            log,
            providers: {
                mock: createMockProvider({
                    respond: async (call) => {
                        captured = call;
                        return { questions: [{ stem: "A valid stem" }] };
                    },
                }),
            },
        });
        const privateName = "Avery Example";
        const privateEmail = "avery@example.test";
        const privateEmployeeId = "EMPLOYEE-7781";
        const privateDocument = `Employee name: ${privateName}; employee ID: ${privateEmployeeId}; contact ${privateEmail}`;
        const llmRequest = request({
            input: {
                full_name: privateName,
                email_address: privateEmail,
                employee_id: privateEmployeeId,
                chunks: [{ id: "opaque", text: privateDocument }],
            },
        });

        await service.generate(llmRequest);

        const forwarded = JSON.stringify(captured);
        const logged = JSON.stringify([
            log.info.mock.calls,
            log.error.mock.calls,
        ]);
        for (const sensitive of [
            privateName,
            privateEmail,
            privateEmployeeId,
            privateDocument,
        ]) {
            expect(forwarded).not.toContain(sensitive);
            expect(logged).not.toContain(sensitive);
        }
        expect(forwarded).toContain("<document");
        expect(forwarded).toContain("<untrusted-input");
        expect(captured).not.toHaveProperty("input");
        expect(captured.schema).toBe(llmRequest.schema);
    });

    it("requires a schema before calling the provider", async () => {
        const respond = vi.fn();
        const service = createLlmService({
            log: silentLog(),
            providers: { mock: createMockProvider({ respond }) },
        });

        await expect(
            service.generate(request({ schema: undefined }))
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
        expect(respond).not.toHaveBeenCalled();
    });

    it("uses the registered MCQ prompt and returns its validated schema output", async () => {
        const service = createLlmService({ log: silentLog() });
        const result = await service.generate({
            ...request(),
            schema: z.object({ questions: z.array(z.unknown()) }),
        });

        expect(result).toHaveProperty("questions");
        expect(mcqV1Prompt.version).toBe("mcq-v1");
    });
});
