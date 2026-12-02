import { ERROR_CODES } from "#constants/errorCodes.js";
import {
    getActiveOrganisationById,
    toOrganisationView,
    updateOrganisation,
} from "#modules/organisations/index.js";
import { ApiError } from "#utils/apiError.js";
import { ApiResponse } from "#utils/apiResponse.js";
import { asyncHandler } from "#utils/asyncHandler.js";

export const getOwnOrganisationHandler = asyncHandler(async (req, res) => {
    const organisation = await getActiveOrganisationById(req.auth.orgId);
    if (!organisation) throw ApiError.notFound(ERROR_CODES.NOT_FOUND);
    return ApiResponse.ok(
        { organisation: toOrganisationView(organisation) },
        "Organisation"
    ).send(res);
});

export const updateOwnOrganisationSettingsHandler = asyncHandler(
    async (req, res) => {
        const { settings, expectedVersion } = req.validated.body;
        const organisation = await updateOrganisation(
            req.auth.orgId,
            { settings, expectedVersion },
            req.auth
        );
        return ApiResponse.ok(
            { organisation },
            "Organisation settings updated"
        ).send(res);
    }
);
