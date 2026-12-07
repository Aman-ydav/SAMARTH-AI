import { Router } from "express";
import { ROLES } from "#constants/roles.js";
import { createAuthenticate } from "#middlewares/authenticate.js";
import { authorize } from "#middlewares/authorize.js";
import { validate } from "#middlewares/validate.js";
import { emptyAnalyticsQuery } from "#modules/analytics/analytics.validation.js";
import {
    getDepartments,
    getEffectiveness,
    getHeatmap,
    getSummary,
    getTopGaps,
} from "./adminAnalytics.controller.js";

export function createAdminAnalyticsRoutes({ config, limiters }) {
    const router = Router();
    const authenticate = createAuthenticate({ config });
    const adminOnly = authorize(ROLES.ADMIN, ROLES.SUPERADMIN);

    router.get(
        "/analytics/heatmap",
        authenticate,
        adminOnly,
        limiters.read,
        validate({ query: emptyAnalyticsQuery }),
        getHeatmap
    );
    router.get(
        "/analytics/top-gaps",
        authenticate,
        adminOnly,
        limiters.read,
        validate({ query: emptyAnalyticsQuery }),
        getTopGaps
    );
    router.get(
        "/analytics/summary",
        authenticate,
        adminOnly,
        limiters.read,
        validate({ query: emptyAnalyticsQuery }),
        getSummary
    );
    router.get(
        "/analytics/effectiveness",
        authenticate,
        adminOnly,
        limiters.read,
        validate({ query: emptyAnalyticsQuery }),
        getEffectiveness
    );
    router.get(
        "/analytics/departments",
        authenticate,
        adminOnly,
        limiters.read,
        validate({ query: emptyAnalyticsQuery }),
        getDepartments
    );
    return router;
}
