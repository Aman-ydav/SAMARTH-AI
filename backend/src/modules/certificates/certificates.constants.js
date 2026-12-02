const MINUTE_MS = 60 * 1000;

/** Codes are 16 characters from an unambiguous alphabet, grouped by dashes: XXXX-XXXX-XXXX-XXXX. */
export const CERTIFICATE_CODE_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

/** `verify` is public, so it is keyed by IP and kept tight against code guessing; `read` is per user. */
export const CERTIFICATE_RATE_LIMITS = Object.freeze({
    verify: {
        name: "certificates-verify",
        windowMs: 15 * MINUTE_MS,
        limit: 60,
    },
    read: { name: "certificates-read", windowMs: 15 * MINUTE_MS, limit: 300 },
});
