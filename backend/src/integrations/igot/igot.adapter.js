import { env } from "#config/env.js";
import { ERROR_CODES } from "#constants/errorCodes.js";
import { ApiError } from "#utils/apiError.js";
import { createMockIgotAdapter } from "./mock.adapter.js";

export const IGOT_MODES = Object.freeze({
    MOCK: "mock",
    LIVE: "live",
});

function createLivePlaceholderAdapter() {
    const unavailable = () => {
        throw ApiError.badGateway(
            ERROR_CODES.INTEGRATION_ERROR,
            "Live iGOT integration is not configured in this environment."
        );
    };
    return Object.freeze({
        mode: IGOT_MODES.LIVE,
        listCourses: unavailable,
        getCourse: unavailable,
        getProgress: unavailable,
    });
}

/**
 * Selects the iGOT adapter strictly through validated `config.igot.mode` (default: "mock").
 */
export function createIgotAdapter({ config = env } = {}) {
    const mode = config?.igot?.mode ?? IGOT_MODES.MOCK;
    if (mode === IGOT_MODES.LIVE) {
        return createLivePlaceholderAdapter();
    }
    return createMockIgotAdapter();
}

export const igotAdapter = createIgotAdapter();
