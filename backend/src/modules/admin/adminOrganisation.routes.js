import { Router } from "express";
import { createAuthenticate } from "#middlewares/authenticate.js";
import { authorize } from "#middlewares/authorize.js";
import { validate } from "#middlewares/validate.js";
import { updateOrganisationSettingsBody } from "#modules/organisations/index.js";
import { ADMIN_AREA_ROLES } from "./admin.constants.js";
import { emptyQuery } from "./admin.validation.js";
import {
    getOwnOrganisationHandler,
    updateOwnOrganisationSettingsHandler,
} from "./adminOrganisation.controller.js";

/**
 * The signed-in admin's OWN organisation (`/admin/organisation`): read it and change its sign-up settings. The organisation is
 * always the one in the verified session (`req.auth.orgId`), never an id from the request, so an admin cannot touch another
 * tenant. Creating, renaming and deactivating organisations stays with the platform admin under `/organisations`.
 */
export function createOrganisationSettingsRoutes({ config, limiters }) {
    const router = Router();
    const authenticate = createAuthenticate({ config });
    const staff = authorize(...ADMIN_AREA_ROLES);

    router.get(
        "/organisation",
        authenticate,
        staff,
        limiters.read,
        validate({ query: emptyQuery }),
        getOwnOrganisationHandler
    );
    router.patch(
        "/organisation/settings",
        authenticate,
        staff,
        limiters.organisationWrite,
        validate({ body: updateOrganisationSettingsBody }),
        updateOwnOrganisationSettingsHandler
    );
    return router;
}
