import { env } from "#config/env.js";
import { ERROR_CODES } from "#constants/errorCodes.js";
import { logger as defaultLogger } from "#utils/logger.js";
import { ApiError } from "#utils/apiError.js";
import { mcqV1Prompt } from "./prompts/mcq-v1.prompt.js";
import { createMockProvider } from "./providers/mock.adapter.js";
import { createUnconfiguredProvider } from "./providers/unconfigured.adapter.js";
import { sanitizeLlmInput } from "./safeInput.js";

const prompts = Object.freeze({
    [mcqV1Prompt.version]: mcqV1Prompt,
});
const supportedTasks = new Set(
    Object.values(prompts).flatMap((prompt) => prompt.tasks)
);
const supportedPromptVersions = new Set(Object.keys(prompts));
const supportedProviders = new Set(["mock", "anthropic", "gemini", "openai"]);

class LlmServiceError extends ApiError {}

function safeLogLabel(value, supportedValues) {
    return supportedValues.has(value) ? value : "unsupported";
}

function resolvePrompt(task, promptVersion) {
    const prompt = prompts[promptVersion];
    if (!prompt || !prompt.tasks.includes(task)) {
        throw new LlmServiceError({
            statusCode: 400,
            code: ERROR_CODES.BAD_REQUEST,
            message: "The requested task or prompt version is not supported.",
        });
    }
    return prompt;
}

const tokenEstimate = (text) => Math.ceil(text.length / 4);

function validationIssues(error) {
    return error.issues.map(({ code, path }) => ({ code, path }));
}

function unavailable(cause, message = "The AI service is unavailable.") {
    return new LlmServiceError({
        statusCode: 503,
        code: ERROR_CODES.AI_UNAVAILABLE,
        message,
        cause,
    });
}

/**
 * Creates a reusable service. The injected provider map supports tests and future integrations.
 */
export function createLlmService({
    config = env.llm,
    log = defaultLogger,
    providers = {},
} = {}) {
    const mockProvider = providers.mock ?? createMockProvider();
    const provider =
        config.provider === "mock"
            ? mockProvider
            : (providers[config.provider] ??
              createUnconfiguredProvider(config.provider));

    return Object.freeze({
        async generate({ task, promptVersion, input, schema }) {
            let inputTokens = 0;
            let outputTokens = 0;
            const providerName = safeLogLabel(
                provider.name ?? config.provider,
                supportedProviders
            );
            const taskLabel = safeLogLabel(task, supportedTasks);
            const promptVersionLabel = safeLogLabel(
                promptVersion,
                supportedPromptVersions
            );

            try {
                const prompt = resolvePrompt(task, promptVersion);
                if (!schema || typeof schema.safeParseAsync !== "function") {
                    throw new LlmServiceError({
                        statusCode: 400,
                        code: ERROR_CODES.BAD_REQUEST,
                        message: "A Zod schema is required for LLM output.",
                    });
                }

                const safeInput = sanitizeLlmInput(input ?? {});
                const messages = [
                    { role: "system", content: prompt.system },
                    { role: "user", content: prompt.buildUser(safeInput) },
                ];
                const promptTokens = tokenEstimate(
                    messages.map(({ content }) => content).join("\n")
                );

                const request = {
                    task,
                    promptVersion: prompt.version,
                    messages,
                    schema,
                };
                const generateOnce = async (repair) => {
                    inputTokens += promptTokens;
                    let output;
                    try {
                        output = await provider.generate({
                            ...request,
                            ...(repair ? { repair } : {}),
                        });
                    } catch (error) {
                        throw unavailable(error);
                    }
                    let serialized;
                    try {
                        serialized = JSON.stringify(output);
                    } catch (error) {
                        throw unavailable(error);
                    }
                    outputTokens += tokenEstimate(serialized ?? "");
                    return output;
                };

                let output = await generateOnce();
                let parsed = await schema.safeParseAsync(output);
                if (!parsed.success) {
                    output = await generateOnce({
                        previousOutput: output,
                        validationIssues: validationIssues(parsed.error),
                    });
                    parsed = await schema.safeParseAsync(output);
                }
                if (!parsed.success) {
                    throw unavailable(
                        parsed.error,
                        "The generated output did not match the required schema."
                    );
                }

                log.info(
                    {
                        task: taskLabel,
                        promptVersion: prompt.version,
                        inputTokens,
                        outputTokens,
                        provider: providerName,
                        status: "success",
                    },
                    "llm generation completed"
                );
                return parsed.data;
            } catch (error) {
                const failure =
                    error instanceof LlmServiceError
                        ? error
                        : unavailable(error);
                log.error(
                    {
                        task: taskLabel,
                        promptVersion: promptVersionLabel,
                        inputTokens,
                        outputTokens,
                        provider: providerName,
                        status: "failure",
                        errorCode: failure.code,
                    },
                    "llm generation failed"
                );
                throw failure;
            }
        },
    });
}

const defaultService = createLlmService();

export const generate = (request) => defaultService.generate(request);
