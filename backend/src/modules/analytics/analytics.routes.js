import { Router } from "express";
import { ROLES } from "#constants/roles.js";
import { createAuthenticate } from "#middlewares/authenticate.js";
import { authorize } from "#middlewares/authorize.js";
import { validate } from "#middlewares/validate.js";
import {
    getDepartments,
    getEffectiveness,
    getHeatmap,
    getSummary,
    getTopGaps,
} from "./analytics.controller.js";
import { emptyAnalyticsQuery } from "./analytics.validation.js";

export function createAnalyticsRoutes({ config, limiters }) {
    const router = Router();
    const authenticate = createAuthenticate({ config });
    const adminOnly = authorize(ROLES.ADMIN, ROLES.SUPERADMIN);
    const read = (handler) =>
        [authenticate, adminOnly, limiters.read, validate({ query: emptyAnalyticsQuery }), handler];

    router.get("/analytics/heatmap", ...read(getHeatmap));
    router.get("/analytics/top-gaps", ...read(getTopGaps));
    router.get("/analytics/summary", ...read(getSummary));
    router.get("/analytics/effectiveness", ...read(getEffectiveness));
    router.get("/analytics/departments", ...read(getDepartments));
    return router;
}
