import { ERROR_CODES } from "#constants/errorCodes.js";
import { ApiError } from "#utils/apiError.js";

/**
 * Fails closed for real providers until the team selects and configures an integration.
 */
export function createUnconfiguredProvider(provider) {
    return Object.freeze({
        name: provider,
        async generate() {
            throw ApiError.serviceUnavailable(ERROR_CODES.AI_UNAVAILABLE, {
                message:
                    "No real LLM provider integration is configured. Select and configure an approved provider.",
            });
        },
    });
}
