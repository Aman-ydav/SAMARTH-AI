import { DEFAULT_ORG_ID } from "#constants/org.js";
import { ERROR_CODES } from "#constants/errorCodes.js";
import { ApiError } from "#utils/apiError.js";
import { toObjectId } from "#utils/mongo.js";
import { normalizeEmail } from "#utils/strings.js";
import { Organisation } from "./organisation.model.js";
import { toOrganisationView } from "./organisation.service.js";

const DEFAULT_ORGANISATION = Object.freeze({
    name: "SAMARTH AI",
    nameKey: "samarth ai",
    code: "default",
});

const unavailable = () =>
    ApiError.forbidden(ERROR_CODES.ORGANISATION_UNAVAILABLE);

/** Idempotent bootstrap for the stable tenant used by existing accounts. */
export async function ensureDefaultOrganisation() {
    const organisation = await Organisation.findByIdAndUpdate(
        DEFAULT_ORG_ID,
        {
            $setOnInsert: {
                ...DEFAULT_ORGANISATION,
                settings: {
                    allowSelfRegistration: true,
                    allowedEmailDomains: [],
                    requireEmailVerification: true,
                    allowGoogleLogin: true,
                },
            },
            $set: { deletedAt: null },
        },
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
            setDefaultsOnInsert: true,
            withDeleted: true,
        }
    );
    return toOrganisationView(organisation);
}

export async function getActiveOrganisationById(id) {
    return Organisation.findById(toObjectId(id));
}

export async function assertOrganisationActive(id) {
    const organisation = await getActiveOrganisationById(id);
    if (!organisation)
        throw ApiError.forbidden(ERROR_CODES.ORGANISATION_INACTIVE);
    return organisation;
}

export function assertOrganisationEmailAllowed(email, organisation) {
    const allowed = organisation.settings.allowedEmailDomains;
    if (allowed.length === 0) return;
    const domain = normalizeEmail(email).split("@").pop();
    if (allowed.some((item) => domain === item || domain.endsWith(`.${item}`)))
        return;
    throw ApiError.forbidden(ERROR_CODES.DOMAIN_NOT_ALLOWED, {
        errors: [
            {
                field: "email",
                message: "This email domain is not allowed.",
                code: ERROR_CODES.DOMAIN_NOT_ALLOWED,
            },
        ],
    });
}

export async function resolveOrganisationForSignup({
    organisationCode,
    email,
}) {
    const organisation = organisationCode
        ? await Organisation.findOne({
              code: organisationCode.trim().toLowerCase(),
          })
        : await Organisation.findById(DEFAULT_ORG_ID);
    if (!organisation || !organisation.settings.allowSelfRegistration)
        throw unavailable();
    assertOrganisationEmailAllowed(email, organisation);
    return organisation;
}

export async function assertGoogleLoginAllowed(id) {
    const organisation = await assertOrganisationActive(id);
    if (!organisation.settings.allowGoogleLogin)
        throw ApiError.forbidden(ERROR_CODES.FORBIDDEN);
    return organisation;
}
