import { Router } from "express";
import { env } from "#config/env.js";
import { ROLES } from "#constants/roles.js";
import { createAuthenticate } from "#middlewares/authenticate.js";
import { authorize } from "#middlewares/authorize.js";
import { createLimiter } from "#middlewares/rateLimit.js";
import { validate } from "#middlewares/validate.js";
import { CERTIFICATE_RATE_LIMITS } from "./certificates.constants.js";
import { listMineHandler, verifyHandler } from "./certificates.controller.js";
import { codeParams, emptyQuery } from "./certificates.validation.js";

/**
 * Router for `/certificates`. `GET /verify/:code` is PUBLIC (no session, IP rate limit) and returns only name, course,
 * date and status. `GET /me` lists the signed-in user's own certificates. `/me` is declared first so the fixed path wins.
 */
export function createCertificatesRouter({ config = env } = {}) {
    const router = Router();
    const authenticate = createAuthenticate({ config });
    const anyRole = authorize(
        ROLES.LEARNER,
        ROLES.TRAINER,
        ROLES.ADMIN,
        ROLES.SUPERADMIN
    );
    const verifyLimit = createLimiter({
        ...CERTIFICATE_RATE_LIMITS.verify,
        multiplier: config.rateLimit.ipMultiplier,
    });
    const readLimit = createLimiter({
        ...CERTIFICATE_RATE_LIMITS.read,
        ipScoped: false,
        key: (req) => req.auth?.userId ?? "anonymous",
    });

    router.get(
        "/me",
        authenticate,
        anyRole,
        readLimit,
        validate({ query: emptyQuery }),
        listMineHandler
    );
    // public: certificate verification needs no session; it is IP rate limited and returns no personal data beyond the name.
    router.get(
        "/verify/:code",
        verifyLimit,
        validate({ params: codeParams, query: emptyQuery }),
        verifyHandler
    );
    return router;
}
