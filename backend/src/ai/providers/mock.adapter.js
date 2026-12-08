const mcqQuestion = Object.freeze({
    stem: "Which statement is supported by the supplied study material?",
    options: Object.freeze([
        Object.freeze({
            key: "A",
            text: "It supports an unrelated conclusion.",
        }),
        Object.freeze({ key: "B", text: "It supports the stated conclusion." }),
        Object.freeze({ key: "C", text: "It rejects every stated finding." }),
        Object.freeze({ key: "D", text: "It gives no relevant information." }),
    ]),
    correctKey: "B",
    explanation:
        "The material supports this statement directly. The other options are not supported by the material.",
    evidenceQuote: "The study material supports the stated conclusion.",
    sourceChunkId: "mock-chunk",
    difficulty: "medium",
    bloom: "understand",
    competencyId: "mock-competency",
});

const mockOutputs = Object.freeze({
    "mcq-v1": () => ({
        questions: [
            {
                ...mcqQuestion,
                options: mcqQuestion.options.map((option) => ({ ...option })),
            },
        ],
    }),
});

/**
 * Deterministic, zero-network provider for offline development and tests.
 * `respond` can be replaced in tests to exercise provider and repair failures.
 */
export function createMockProvider({ respond } = {}) {
    return Object.freeze({
        name: "mock",
        async generate(request) {
            if (respond) return respond(request);
            const createOutput = mockOutputs[request.promptVersion];
            if (!createOutput) {
                throw new Error(
                    "The mock provider does not support this prompt."
                );
            }
            return createOutput();
        },
    });
}
