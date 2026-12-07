import mongoose from "mongoose";
import { ApiResponse } from "#utils/apiResponse.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import * as analyticsService from "#modules/analytics/analytics.service.js";

const organisationIdOf = (req) => new mongoose.Types.ObjectId(req.auth.orgId);

export const getHeatmap = asyncHandler(async (req, res) => {
    const result = await analyticsService.getHeatmap(organisationIdOf(req));
    return ApiResponse.ok(result, "Department competency heatmap").send(res);
});

export const getTopGaps = asyncHandler(async (req, res) => {
    const result = await analyticsService.getTopGaps(organisationIdOf(req));
    return ApiResponse.ok(result, "Top competency gaps").send(res);
});

export const getSummary = asyncHandler(async (req, res) => {
    const result = await analyticsService.getSummary(organisationIdOf(req));
    return ApiResponse.ok(result, "Organisation analytics summary").send(res);
});

export const getEffectiveness = asyncHandler(async (req, res) => {
    const result = await analyticsService.getEffectiveness(
        organisationIdOf(req)
    );
    return ApiResponse.ok(result, "Training effectiveness").send(res);
});

export const getDepartments = asyncHandler(async (req, res) => {
    const result = await analyticsService.getDepartments(organisationIdOf(req));
    return ApiResponse.ok(result, "Department readiness").send(res);
});
